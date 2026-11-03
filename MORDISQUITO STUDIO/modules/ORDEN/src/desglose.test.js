import test from "node:test";
import assert from "node:assert/strict";
import { emptyPlan } from "./plan.js";
import { addElement, elementText, extrasCount, parseLine, removeElement, sceneSheet, sourcingSummary, updateElement } from "./desglose.js";

test("el desglose de texto de antes pasa a elementos con cantidad", () => {
  const plan = { ...emptyPlan(), scenes: { s1: { minutes: 30, breakdown: { props: "Mechero (1)\nReloj roto", extras: "Hombres (5)", sfx: "Lluvia" } } } };
  const { elements } = sceneSheet(plan, "s1");
  assert.deepEqual(elements.map((element) => [element.category, element.name, element.qty]), [["props", "Mechero", 1], ["props", "Reloj roto", null], ["extras", "Hombres", 5], ["fx", "Lluvia", null]]);
  assert.deepEqual(parseLine("Sillas (20)"), { name: "Sillas", qty: 20 });
});

test("elementos con procedencia, personaje y figuración", () => {
  const project = { characters: [{ id: "c1", name: "TOM" }] };
  let plan = emptyPlan();
  let id;
  ({ plan, elementId: id } = addElement(plan, "s1", "set", { name: "Cuadro de Dalí", qty: 1, source: "ALQUILADO" }));
  ({ plan } = addElement(plan, "s1", "makeup", { name: "Cicatriz", characterId: "c1" }));
  ({ plan } = addElement(plan, "s1", "extras", { name: "Hombres", qty: 5 }));
  ({ plan } = addElement(plan, "s1", "extras", { name: "Mujeres", qty: 5 }));
  assert.equal(elementText(project, sceneSheet(plan, "s1").elements[0]), "Cuadro de Dalí (1) · ALQUILADO");
  assert.equal(elementText(project, sceneSheet(plan, "s1").elements[1]), "TOM: Cicatriz");
  assert.deepEqual(extrasCount(plan, "s1"), { present: true, total: 10 });
  plan = updateElement(plan, "s1", id, { qty: 2 });
  assert.equal(sceneSheet(plan, "s1").elements[0].qty, 2);
  assert.ok(sceneSheet(plan, "s1").sheetDate);
  plan = removeElement(plan, "s1", id);
  assert.equal(sceneSheet(plan, "s1").elements.length, 3);
});

test("resumen por procedencia y aviso de alquiler en jornadas no seguidas", () => {
  let plan = emptyPlan();
  ({ plan } = addElement(plan, "s1", "equipment", { name: "Dron", source: "ALQUILADO" }));
  ({ plan } = addElement(plan, "s2", "equipment", { name: "dron", source: "ALQUILADO" }));
  ({ plan } = addElement(plan, "s2", "props", { name: "Mechero", source: "COMPRADO" }));
  const summary = sourcingSummary(plan, [{ id: "s1", dayNumber: 1 }, { id: "s2", dayNumber: 3 }]);
  assert.deepEqual(summary.map((entry) => [entry.source, entry.name, entry.sceneIds.length, entry.days, entry.gaps]), [["ALQUILADO", "Dron", 2, [1, 3], true], ["COMPRADO", "Mechero", 1, [3], false]]);
});
