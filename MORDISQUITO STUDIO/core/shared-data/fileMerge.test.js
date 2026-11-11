import { test } from "node:test";
import assert from "node:assert/strict";
import { createStudioProject, setModuleData } from "./studioProject.js";
import { applyFileSave, contentSignature, planFileSave } from "./fileMerge.js";

const at = (project, updatedAt) => ({ ...project, updatedAt });
const base = () => at(setModuleData(setModuleData(createStudioProject({ title: "Corto" }), "SET", { plans: [1] }), "ORDEN", { days: [1] }), "2026-01-01T10:00:00.000Z");

test("X3: ORDEN suelta cambia el archivo y la carcasa guarda: se conserva lo de ORDEN", () => {
  const b = base();
  const disk = at(setModuleData(b, "ORDEN", { days: [1, 2] }), "2026-01-01T11:00:00.000Z");
  const local = at(setModuleData(b, "SET", { plans: [1, 2] }), "2026-01-01T12:00:00.000Z");
  const plan = planFileSave(b, disk, local);
  assert.deepEqual(plan, { takeLocal: ["SET"], takeDisk: ["ORDEN"], conflicts: [] });
  const result = applyFileSave(b, disk, local, plan);
  assert.deepEqual(result.modules.SET, { plans: [1, 2] });
  assert.deepEqual(result.modules.ORDEN, { days: [1, 2] });
});

test("si cambiaron las dos copias de la misma app hay conflicto", () => {
  const b = base();
  const disk = at(setModuleData(b, "ORDEN", { days: [1, 2] }), "2026-01-01T11:00:00.000Z");
  const local = at(setModuleData(b, "ORDEN", { days: [1, 3] }), "2026-01-01T12:00:00.000Z");
  assert.deepEqual(planFileSave(b, disk, local).conflicts, ["ORDEN"]);
});

test("el título que cambió la carcasa se escribe y el que cambió otra app se conserva", () => {
  const b = base();
  const disk = at({ ...b, work: { ...b.work, writer: "Ana" } }, "2026-01-01T11:00:00.000Z");
  const local = at({ ...b, work: { ...b.work, title: "Corto nuevo" } }, "2026-01-01T12:00:00.000Z");
  const result = applyFileSave(b, disk, local, planFileSave(b, disk, local));
  assert.equal(result.work.title, "Corto nuevo");
  assert.equal(result.work.writer, "Ana");
});

test("sin base (tras recargar): archivo anterior a la copia → gana la copia; si no, conflicto", () => {
  const b = base();
  const local = at(setModuleData(b, "SET", { plans: [9] }), "2026-01-01T12:00:00.000Z");
  assert.deepEqual(planFileSave(null, b, local).takeLocal, ["SET"]);
  const newerDisk = at(setModuleData(b, "SET", { plans: [7] }), "2026-01-01T13:00:00.000Z");
  assert.deepEqual(planFileSave(null, newerDisk, local).conflicts, ["SET"]);
});

test("la firma ignora la hora de guardado y detecta cambios de contenido", () => {
  const b = base();
  assert.equal(contentSignature(b), contentSignature(at(b, "2030-01-01T00:00:00.000Z")));
  assert.notEqual(contentSignature(b), contentSignature(setModuleData(b, "SET", { plans: [2] })));
});
