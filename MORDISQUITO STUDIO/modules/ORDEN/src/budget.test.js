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
