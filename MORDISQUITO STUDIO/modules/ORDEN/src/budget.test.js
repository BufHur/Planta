import test from "node:test";
import assert from "node:assert/strict";
import { addLine, emptyBudget, lineEstimate, lineTotal, normalizeBudget, removeLine, setLineFree, updateLine } from "./budget.js";
import { emptyPlan, normalizePlan } from "./plan.js";

test("un plan sin presupuesto sale con uno vacío y completa lo que falte", () => {
  assert.deepEqual(normalizePlan({ days: [] }).budget, emptyBudget());
  const budget = normalizePlan({ budget: { contingency: "5", lines: [{ concept: "Guion" }] } }).budget;
  assert.equal(budget.contingency, 5);
  assert.equal(budget.vat, false);
  assert.equal(budget.lines[0].quantity, 1);
  assert.equal(budget.lines[0].unit, "unidad");
  assert.ok(budget.lines[0].id);
});

test("añadir, cambiar y quitar líneas", () => {
  let plan = emptyPlan();
  const added = addLine(plan, { chapter: 4, concept: "Permiso", quantity: 2, price: 30 });
  plan = updateLine(added.plan, added.lineId, { price: 50 });
  assert.equal(lineTotal(plan.budget.lines[0]), 100);
  assert.equal(plan.budget.lines[0].chapter, 4);
  assert.equal(removeLine(plan, added.lineId).budget.lines.length, 0);
});

test("una línea cedida cuenta 0 € pero guarda su valor estimado", () => {
  const line = { quantity: 3, price: 20, free: false, estimate: null };
  const free = setLineFree(line, true);
  assert.equal(lineTotal(free), 0);
  assert.equal(lineEstimate(free), 60);
  assert.equal(lineTotal(setLineFree(free, false)), 60);
  assert.equal(lineEstimate(setLineFree({ ...line, estimate: 45 }, true)), 45);
});

test("el presupuesto sobrevive a normalizar dos veces", () => {
  const once = normalizeBudget({ vat: true, lines: [{ concept: "A", price: 1.5, quantity: 2 }], funding: [{ name: "Beca", amount: 300 }] });
  assert.deepEqual(normalizeBudget(once), once);
});

// --- Líneas automáticas (parte 2) ---
import fs from "node:fs";
import { readProjectFile } from "../../../core/shared-data/projectFile.js";
import { addPerson } from "./contract.js";
import { budgetLines, dismissLine, editLine, restoreAuto, restoreDismissed } from "./budgetAuto.js";
import { addElement, updateElement } from "./desglose.js";
import { createDay } from "./plan.js";

const example = readProjectFile(fs.readFileSync(new URL("../../../examples/la-cena/La cena.mordi", import.meta.url), "utf8")).project;
const examplePlan = () => normalizePlan(example.modules.ORDEN);
const find = (lines, text) => lines.find((line) => line.concept.includes(text));

test("La cena: reparto con sus jornadas, dietas y localizaciones salen solos", () => {
  const lines = budgetLines(example, examplePlan());
  assert.equal(find(lines, "Marta Pérez").quantity, 1);
  assert.equal(find(lines, "Daniel Ruiz").quantity, 2);
  assert.equal(find(lines, "Marta Pérez").chapter, 3);
  assert.equal(find(lines, "Dietas").quantity, 3);
  assert.equal(find(lines, "SALÓN").quantity, 1);
  assert.equal(find(lines, "COCHE DE TONI").chapter, 4);
  assert.ok(lines.every((line) => line.auto));
});

test("el precio de una automática se guarda y sobrevive a que cambie el plan", () => {
  let plan = examplePlan();
  const marta = find(budgetLines(example, plan), "Marta Pérez");
  plan = editLine(plan, marta, { price: 100 });
  assert.equal(plan.budget.lines.length, 1);
  assert.equal(plan.budget.lines[0].manual, false);
  // Otra jornada con la escena de Lucía: la cantidad se recalcula y el precio se mantiene.
  const lucia = example.scenes.find((scene) => scene.characterIds.includes(example.characters[0].id)).id;
  plan = { ...plan, days: [...plan.days, createDay({ sceneIds: [lucia] })].map((day) => ({ ...day, call: { ...(day.call ?? {}), crew: day.call?.crew ?? [], castCalls: day.call?.castCalls ?? {} } })) };
  plan = normalizePlan(plan);
  const after = find(budgetLines(example, plan), "Marta Pérez");
  assert.equal(after.quantity, 2);
  assert.equal(after.price, 100);
});

test("cambiar la cantidad la pasa a manual y ya no se recalcula; se puede volver a automática", () => {
  let plan = examplePlan();
  plan = editLine(plan, find(budgetLines(example, plan), "Daniel Ruiz"), { quantity: 5, price: 80 });
  const manual = find(budgetLines(example, plan), "Daniel Ruiz");
  assert.equal(manual.manual, true);
  assert.equal(manual.quantity, 5);
  const lucia = example.scenes[0].id;
  plan = normalizePlan({ ...plan, days: [...plan.days, createDay({ sceneIds: [lucia] })] });
  assert.equal(find(budgetLines(example, plan), "Daniel Ruiz").quantity, 5);
  plan = restoreAuto(plan, find(budgetLines(example, plan), "Daniel Ruiz"));
  const back = find(budgetLines(example, plan), "Daniel Ruiz");
  assert.equal(back.auto, true);
  assert.equal(back.price, 80);
  assert.equal(back.quantity, 3);
});

test("una automática cedida cuenta 0 € y guarda su valor; quitar una automática la oculta y se recupera", () => {
  let plan = examplePlan();
  plan = editLine(plan, find(budgetLines(example, plan), "SALÓN"), { price: 50, free: true, estimate: 50 });
  const salon = find(budgetLines(example, plan), "SALÓN");
  assert.equal(lineTotal(salon), 0);
  assert.equal(lineEstimate(salon), 50);
  plan = dismissLine(plan, salon);
  assert.equal(find(budgetLines(example, plan), "SALÓN"), undefined);
  plan = restoreDismissed(plan);
  assert.equal(find(budgetLines(example, plan), "SALÓN").price, 50);
});

test("una automática sin origen desaparece y una manual se queda", () => {
  let plan = examplePlan();
  const lines = budgetLines(example, plan);
  plan = editLine(plan, find(lines, "Marta Pérez"), { price: 10 });
  plan = editLine(plan, find(lines, "Daniel Ruiz"), { price: 10, concept: "Daniel (a mano)" });
  const withoutCast = { ...example, people: [] };
  const left = budgetLines(withoutCast, plan);
  assert.equal(find(left, "Marta"), undefined);
  assert.ok(find(left, "Daniel (a mano)"));
});

test("equipo técnico: jornadas citadas, o todas si aún no se ha citado a nadie; arte y material", () => {
  let project = addPerson(example, { kind: "equipo", department: "Fotografía", role: "Director de fotografía", name: "Ana" }).project;
  let plan = examplePlan();
  assert.equal(find(budgetLines(project, plan), "Director de fotografía — Ana").quantity, 2);
  assert.equal(find(budgetLines(project, plan), "Director de fotografía — Ana").chapter, 2);
  plan = { ...plan, days: plan.days.map((day, index) => (index === 0 ? { ...day, call: { ...day.call, crew: [{ role: "Director de fotografía — Ana", time: "08:00" }] } } : day)) };
  assert.equal(find(budgetLines(project, plan), "Director de fotografía — Ana").quantity, 1);
  assert.equal(find(budgetLines(project, plan), "Dietas").quantity, 4);
  // Desglose: lo alquilado o comprado va a Arte; el equipo de los planos, a Material técnico.
  const sceneId = example.scenes[0].id;
  const added = addElement(plan, sceneId, "props", { name: "Mesa", qty: 2, source: "ALQUILADO" });
  plan = addElement(added.plan, sceneId, "props", { name: "Llaves", source: "PROPIO" }).plan;
  project = { ...project, shots: [{ ...example.shots[0], equipment: "Trípode, Reflector" }] };
  const lines = budgetLines(project, plan);
  assert.equal(find(lines, "Mesa (alquilado)").quantity, 2);
  assert.equal(find(lines, "Mesa (alquilado)").chapter, 5);
  assert.equal(find(lines, "Llaves"), undefined);
  assert.equal(find(lines, "Trípode").chapter, 6);
  assert.ok(find(lines, "Reflector"));
});

// --- Totales (parte 3) ---
import { budgetTotals } from "./budget.js";

test("totales por partida, imprevistos, IVA opcional y valor de lo cedido", () => {
  const line = (chapter, quantity, price, fields = {}) => ({ chapter, quantity, price, free: false, estimate: null, ...fields });
  const lines = [line(2, 2, 100), line(2, 1, 50.5), line(3, 3, 200), line(5, 1, 300, { free: true })];
  const budget = { ...emptyBudget(), contingency: 10 };
  const totals = budgetTotals(budget, lines);
  assert.equal(totals.chapters.find((chapter) => chapter.id === 2).total, 250.5);
  assert.equal(totals.chapters.find((chapter) => chapter.id === 5).total, 0);
  assert.equal(totals.subtotal, 850.5);
  assert.equal(totals.contingency, 85.05);
  assert.equal(totals.base, 935.55);
  assert.equal(totals.vat, 0);
  assert.equal(totals.total, 935.55);
  assert.equal(totals.inKind, 300);
  const withVat = budgetTotals({ ...budget, vat: true, vatRate: 21 }, lines);
  assert.equal(withVat.vat, 196.47);
  assert.equal(withVat.total, 1132.02);
  assert.equal(budgetTotals({ ...budget, contingency: 0 }, lines).total, 850.5);
});

// --- Financiación (parte 4) ---
import { addFunding, fundingBalance, removeFunding, updateFunding } from "./budget.js";

test("financiación: fuentes con estado y balance frente al presupuesto", () => {
  let plan = emptyPlan();
  plan = addFunding(plan, { kind: "Fondos propios", name: "Ahorros", amount: 200, status: "conseguido" });
  plan = addFunding(plan, { kind: "Subvención o ayuda", name: "Ayuda local", amount: 500, status: "pedido" });
  plan = addFunding(plan, { kind: "Micromecenazgo", name: "Verkami", amount: 300, status: "previsto" });
  assert.equal(plan.budget.funding.length, 3);
  const balance = fundingBalance(plan.budget, 1000);
  assert.deepEqual([balance.secured, balance.asked, balance.planned, balance.expected], [200, 500, 300, 1000]);
  assert.equal(balance.missingSecured, 800);
  assert.equal(balance.missingExpected, 0);
  const id = plan.budget.funding[1].id;
  plan = updateFunding(plan, id, { status: "conseguido", amount: "450" });
  assert.equal(fundingBalance(plan.budget, 1000).secured, 650);
  assert.equal(fundingBalance(plan.budget, 600).missingExpected, -350);
  assert.equal(removeFunding(plan, id).budget.funding.length, 2);
});
