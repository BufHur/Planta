import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { readProjectFile } from "../../../core/shared-data/projectFile.js";
import { addLine, budgetTotals, emptyBudget } from "./budget.js";
import { budgetLines, editLine } from "./budgetAuto.js";
import { addPerson } from "./contract.js";
import { ICAA_NOTE, buildIcaa, effectiveIcaa, icaaCover, icaaOptions, isIcaaCode, suggestIcaa, updateIcaaInfo } from "./icaa.js";
import { ICAA_MODEL } from "./icaaModel.js";
import { normalizePlan } from "./plan.js";

const example = readProjectFile(fs.readFileSync(new URL("../../../examples/la-cena/La cena.mordi", import.meta.url), "utf8")).project;
const examplePlan = () => normalizePlan(example.modules.ORDEN);
const find = (lines, text) => lines.find((line) => line.concept.includes(text));
const rows = (view) => view.chapters.flatMap((chapter) => chapter.subchapters.flatMap((sub) => sub.rows));
const row = (view, code) => rows(view).find((item) => item.code === code);

// Lo mismo que el JSON oficial que mantiene el chat central.
test("el modelo copiado coincide con docs/icaa/modelo-icaa-2025.json", () => {
  const official = JSON.parse(fs.readFileSync(new URL("../../../docs/icaa/modelo-icaa-2025.json", import.meta.url), "utf8"));
  assert.deepEqual(ICAA_MODEL, official);
  assert.equal(ICAA_MODEL.chapters.length, 12);
  assert.equal(icaaOptions().length, 12);
  const codes = ICAA_MODEL.chapters.flatMap((chapter) => chapter.subchapters.flatMap((sub) => sub.accounts.map((account) => account.code)));
  assert.equal(new Set(codes).size, codes.length, "no hay cuentas repetidas");
  ["03.02.07", "03.04.09", "04.02.04", "06.01.19", "09.03.01"].forEach((code) => assert.ok(codes.includes(code), code));
});

test("La cena en el modelo: reparto en 02.02 numerado, dietas en 07.03.03, salón en 04.01.08, imprevistos fuera", () => {
  let plan = examplePlan();
  const lines = budgetLines(example, plan);
  plan = editLine(plan, find(lines, "Marta Pérez"), { price: 200 });
  plan = editLine(plan, find(lines, "Daniel Ruiz"), { price: 100 });
  plan = editLine(plan, find(lines, "Dietas"), { price: 10 });
  plan = editLine(plan, find(lines, "SALÓN"), { price: 150 });
  const view = buildIcaa(example, plan);
  assert.equal(row(view, "02.02.01").label, "Marta Pérez (LUCÍA)");
  assert.equal(row(view, "02.02.01").total, 200);
  assert.equal(row(view, "02.02.02").label, "Daniel Ruiz (TONI)");
  assert.equal(row(view, "02.02.02").total, 200);
  assert.equal(row(view, "07.03.03").total, 30);
  assert.equal(row(view, "07.03.03").label, "Comidas en fechas de rodaje");
  assert.equal(row(view, "04.01.08").total, 150);
  // Solo salen cuentas con importe.
  assert.ok(rows(view).every((item) => item.total !== 0));
  // Total del modelo = suma de líneas, sin imprevistos ni IVA, que van aparte.
  const simple = budgetTotals({ ...emptyBudget(), contingency: 10 }, budgetLines(example, plan));
  assert.equal(view.total, simple.subtotal);
  assert.equal(view.total, 580);
  assert.equal(view.outside.contingency, 58);
  assert.equal(view.chapters.find((chapter) => chapter.code === "02").remuneration, 400);
  assert.equal(view.chapters.find((chapter) => chapter.code === "04").remuneration, null);
});

test("cambiar a Marta a 02.01 la numera 02.01.01; una cuenta concreta se suma en su fila", () => {
  let plan = examplePlan();
  const lines = budgetLines(example, plan);
  plan = editLine(plan, find(lines, "Marta Pérez"), { price: 200, icaa: "02.01" });
  plan = editLine(plan, find(lines, "Daniel Ruiz"), { price: 100 });
  const view = buildIcaa(example, plan);
  assert.equal(row(view, "02.01.01").label, "Marta Pérez (LUCÍA)");
  assert.equal(row(view, "02.02.01").label, "Daniel Ruiz (TONI)");
  // Dos líneas en la misma cuenta se listan debajo y se suman.
  plan = addLine(plan, { chapter: 9, concept: "Seguro de rodaje A", price: 20, icaa: "10.01.03" }).plan;
  plan = addLine(plan, { chapter: 9, concept: "Seguro de rodaje B", price: 30, icaa: "10.01.03" }).plan;
  const seguros = row(buildIcaa(example, plan), "10.01.03");
  assert.equal(seguros.total, 50);
  assert.equal(seguros.lines.length, 2);
});

test("equipo técnico: cuenta oficial si el puesto coincide y, si no, subcapítulo numerado tras las oficiales", () => {
  let project = addPerson(example, { kind: "equipo", department: "Fotografía", role: "Director de fotografía", name: "Ana Gil" }).project;
  project = addPerson(project, { kind: "equipo", department: "Producción", role: "Productor ejecutivo", name: "Leo" }).project;
  project = addPerson(project, { kind: "equipo", department: "Fotografía", role: "Operador de cámara", name: "Rita" }).project;
  let plan = examplePlan();
  const all = budgetLines(project, plan);
  assert.equal(suggestIcaa(project, find(all, "Director de fotografía")), "03.03.01");
  assert.equal(suggestIcaa(project, find(all, "Productor ejecutivo")), "03.02.01");
  assert.equal(suggestIcaa(project, find(all, "Operador de cámara")), "03.03");
  plan = editLine(plan, find(all, "Director de fotografía"), { price: 300 });
  plan = editLine(plan, find(all, "Operador de cámara"), { price: 100 });
  const view = buildIcaa(project, plan);
  assert.equal(row(view, "03.03.01").total, 2 * 300);
  assert.match(row(view, "03.03.01").lines[0].concept, /Ana Gil/);
  assert.equal(row(view, "03.03.06").label, "Operador de cámara — Rita");
});

test("sugerencias del desglose, material de SET, plató y localización natural", () => {
  const set = (concept, source) => ({ concept, chapter: 5, source, manual: false });
  assert.equal(suggestIcaa(example, set("Mesa", { kind: "breakdown", id: "ALQUILADO|set|mesa" })), "04.02.01");
  assert.equal(suggestIcaa(example, set("Mesa", { kind: "breakdown", id: "COMPRADO|props|llaves" })), "04.02.04");
  assert.equal(suggestIcaa(example, set("Abrigo", { kind: "breakdown", id: "ALQUILADO|wardrobe|abrigo" })), "04.03.01");
  assert.equal(suggestIcaa(example, set("Trípode", { kind: "equipment", id: "trípode" })), "06.01.08");
  assert.equal(suggestIcaa(example, set("Micro", { kind: "equipment", id: "micro de pértiga" })), "06.01.21");
  const studio = { ...example, locations: example.locations.map((location, index) => (index ? location : { ...location, kind: "estudio" })) };
  assert.equal(suggestIcaa(studio, { chapter: 4, source: { kind: "location", id: example.locations[0].id } }), "05.01.01");
  assert.equal(suggestIcaa(studio, { chapter: 4, source: { kind: "location", id: example.locations[1].id } }), "04.01.08");
  // Un código mal escrito no vale: se usa el sugerido.
  assert.equal(effectiveIcaa(example, { chapter: 9, concept: "Seguro", icaa: "99.99" }), "10.01.03");
  assert.ok(isIcaaCode("03.03.01") && isIcaaCode("02.01") && !isIcaaCode("03.03.99"));
});

test("lo cedido cuenta 0 € y verlo todo enseña el modelo entero", () => {
  let plan = examplePlan();
  const lines = budgetLines(example, plan);
  plan = editLine(plan, find(lines, "SALÓN"), { price: 150, free: true, estimate: 150 });
  assert.equal(buildIcaa(example, plan).total, 0);
  const all = buildIcaa(example, plan, { showAll: true });
  assert.equal(all.chapters.length, 12);
  assert.equal(rows(all).filter((item) => item.code === "01.01.01").length, 1);
  assert.ok(rows(all).length > 300);
});

test("resumen complementario: límites sobre el coste de realización, con avisos que no bloquean", () => {
  let plan = examplePlan();
  plan = addLine(plan, { chapter: 3, concept: "Actriz", price: 1000, icaa: "02.02" }).plan;
  plan = addLine(plan, { chapter: 9, concept: "Gastos generales", price: 100, icaa: "11.01" }).plan;
  let view = buildIcaa(example, plan);
  // Sin productor ejecutivo: realización = 1000, generales 100 > 7 % (70) → aviso.
  assert.equal(view.summary.realization, 1000);
  assert.deepEqual(view.summary.warnings.map((item) => item.key), ["general"]);
  assert.equal(view.summary.limits.find((item) => item.key === "general").limit, 70);
  // Productor ejecutivo por encima del 5 %: aviso, y no entra en el coste de realización.
  const project = addPerson(example, { kind: "equipo", department: "Producción", role: "Productor ejecutivo", name: "Leo" }).project;
  const exec = find(budgetLines(project, plan), "Productor ejecutivo");
  plan = editLine(plan, exec, { price: 400, quantity: 1, concept: "Productor ejecutivo — Leo" });
  view = buildIcaa(project, plan);
  assert.equal(view.summary.realization, 1000);
  assert.ok(view.summary.warnings.some((item) => item.key === "executive"));
  assert.equal(view.total, 1500);
  // Publicidad al 40 % y sin pasarse: sin aviso.
  plan = addLine(plan, { chapter: 9, concept: "Tráiler", price: 400, icaa: "12.02.04" }).plan;
  assert.ok(!buildIcaa(project, plan).summary.warnings.some((item) => item.key === "advertising"));
});

test("portada: la obra y el equipo se toman del proyecto; el resto, de icaaInfo", () => {
  let project = { ...example, work: { ...example.work, title: "La cena", production: "El Mordisquito Films", direction: "Juan" } };
  project = addPerson(project, { kind: "equipo", department: "Dirección", role: "Director", name: "Ana Gil" }).project;
  let plan = examplePlan();
  plan = updateIcaaInfo(plan, { format: "Cortometraje", color: "Color", countries: "España" });
  const cover = icaaCover(project, plan);
  assert.deepEqual([cover.title, cover.format, cover.color, cover.company, cover.director, cover.countries], ["La cena", "Cortometraje", "Color", "El Mordisquito Films", "Ana Gil", "España"]);
  assert.equal(icaaCover(example, examplePlan()).format, "");
  assert.match(ICAA_NOTE, /ICAA/);
});

import { icaaCsv } from "./icaaExport.js";
import { updateBudgetSettings } from "./budget.js";

test("la hoja de cálculo ICAA cuadra con la pantalla y avisa del disclaimer", () => {
  let plan = examplePlan();
  const lines = budgetLines(example, plan);
  plan = editLine(plan, find(lines, "Marta Pérez"), { price: 200 });
  plan = editLine(plan, find(lines, "Daniel Ruiz"), { price: 100 });
  plan = updateBudgetSettings(plan, { icaaView: true });
  const view = buildIcaa(example, plan);
  const csv = icaaCsv(example, plan);
  assert.ok(csv.startsWith("﻿Presupuesto/coste (modelo ICAA)"));
  assert.ok(csv.includes("no lo sustituye"));
  assert.ok(csv.includes("02.02.01;Marta Pérez (LUCÍA);;200;200"));
  assert.ok(csv.includes("02.02.02;Daniel Ruiz (TONI);;200;200"));
  assert.ok(csv.includes("02;TOTAL Personal artístico;;400;400"));
  assert.ok(csv.includes(`;TOTAL MODELO ICAA;;;${view.total}`));
  assert.ok(csv.includes("Fuera del modelo: imprevistos (10 %);;;"));
  assert.ok(csv.includes("Coste de realización"));
});

// Los huecos vacíos del modelo se ocupan primero y ningún código sale dos veces.
const duplicates = (view) => { const seen = new Set(); return rows(view).map((item) => item.code).filter((code) => (seen.has(code) ? true : (seen.add(code), false))); };

test("con todas las cuentas ningún código se repite y Marta ocupa el hueco 02.02.01", () => {
  let plan = examplePlan();
  const lines = budgetLines(example, plan);
  plan = editLine(plan, find(lines, "Marta Pérez"), { price: 200 });
  plan = editLine(plan, find(lines, "Daniel Ruiz"), { price: 100, icaa: "02.01" });
  for (const showAll of [true, false]) {
    const view = buildIcaa(example, plan, { showAll });
    assert.deepEqual(duplicates(view), [], `showAll=${showAll}`);
    assert.equal(row(view, "02.02.01").label, "Marta Pérez (LUCÍA)");
    assert.equal(row(view, "02.01.01").label, "Daniel Ruiz (TONI)");
  }
  // Los huecos que sobran siguen vacíos detrás, y las cuentas con nombre no se tocan.
  const all = buildIcaa(example, plan, { showAll: true });
  assert.equal(row(all, "02.02.02").lines.length, 0);
  assert.equal(row(all, "03.03.01").label, "Director de fotografía.");
  assert.equal(rows(all).filter((item) => item.code.startsWith("02.02.")).length, 8);
});

test("con 9 personas en 02.02 (Marta, Daniel y 7 más), las 8 primeras llenan los huecos y la novena sale 02.02.09", () => {
  let plan = examplePlan();
  const lines = budgetLines(example, plan);
  plan = editLine(plan, find(lines, "Marta Pérez"), { price: 10 });
  plan = editLine(plan, find(lines, "Daniel Ruiz"), { price: 10 });
  for (let n = 1; n <= 7; n += 1) plan = addLine(plan, { chapter: 3, concept: `Actor ${n}`, price: 10, icaa: "02.02" }).plan;
  for (const showAll of [true, false]) {
    const view = buildIcaa(example, plan, { showAll });
    assert.deepEqual(duplicates(view), []);
    assert.equal(row(view, "02.02.01").label, "Marta Pérez (LUCÍA)");
    assert.equal(row(view, "02.02.02").label, "Daniel Ruiz (TONI)");
    assert.equal(row(view, "02.02.08").label, "Actor 6");
    assert.equal(row(view, "02.02.09").label, "Actor 7");
    assert.equal(row(view, "02.02.10"), undefined);
  }
});

test("un hueco sin nombre en una cuenta con nombres (03.01.06) también se ocupa antes de seguir numerando", () => {
  let plan = examplePlan();
  plan = addLine(plan, { chapter: 2, concept: "Script — Eva", price: 50, icaa: "03.01" }).plan;
  plan = addLine(plan, { chapter: 2, concept: "Ayudante extra", price: 50, icaa: "03.01" }).plan;
  const view = buildIcaa(example, plan);
  assert.equal(row(view, "03.01.06").label, "Script — Eva");
  assert.equal(row(view, "03.01.07").label, "Ayudante extra");
  assert.deepEqual(duplicates(buildIcaa(example, plan, { showAll: true })), []);
});

test("la hoja de cálculo ICAA no repite códigos con los huecos del modelo", () => {
  let plan = examplePlan();
  const lines = budgetLines(example, plan);
  plan = editLine(plan, find(lines, "Marta Pérez"), { price: 200 });
  const codes = icaaCsv(example, plan).split("\r\n").map((line) => line.split(";")[0]).filter((code) => /^\d\d\.\d\d\.\d\d$/.test(code));
  assert.equal(new Set(codes).size, codes.length);
  assert.ok(codes.includes("02.02.01"));
});

test("varias líneas en una cuenta: la hoja de cálculo lleva el importe de cada una debajo", () => {
  let plan = examplePlan();
  const lines = budgetLines(example, plan);
  plan = editLine(plan, find(lines, "SALÓN"), { price: 150 });
  const csv = icaaCsv(example, plan).split("\r\n");
  const at = csv.findIndex((line) => line.startsWith("04.01.08;"));
  assert.ok(at > 0);
  assert.equal(csv[at + 1], ";Localización: SALÓN;;;150");
  assert.equal(csv[at + 2], ";Localización: COCHE DE TONI;;;0");
});
