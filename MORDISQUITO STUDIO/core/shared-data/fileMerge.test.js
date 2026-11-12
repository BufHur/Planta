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

test("sin base (no se sabe qué había) y distintas: conflicto, nunca gana una por la hora", () => {
  const b = base();
  const local = at(setModuleData(b, "SET", { plans: [9] }), "2026-01-01T12:00:00.000Z");
  assert.deepEqual(planFileSave(null, b, local).conflicts, ["SET"]);
});

test("H2: el reparto y las direcciones de ORDEN cuentan como cambios de ORDEN", async () => {
  const { createEntity, importModuleData } = await import("./studioProject.js");
  const { writeFields } = await import("./mergeModule.js");
  let b = importModuleData(base(), "TRAMA", { locations: [{ ref: "s", name: "SALÓN" }] }).project;
  b = at(b, "2026-01-01T10:00:00.000Z");
  const loc = b.locations[0].id;
  // En el navegador: se añade una actriz y una dirección.
  let local = { ...b, people: [createEntity("people", { kind: "reparto", name: "Marta" }, { module: "ORDEN" })] };
  local = at(writeFields(local, "locations", loc, { address: "Calle 1" }, "ORDEN"), "2026-01-01T12:00:00.000Z");
  const plan = planFileSave(b, b, local);
  assert.deepEqual(plan.takeLocal, ["ORDEN"]);
  const result = applyFileSave(b, b, local, plan);
  assert.equal(result.people[0].name, "Marta");
  assert.equal(result.locations[0].address, "Calle 1");
  // Al revés: ORDEN suelta añadió a alguien en el archivo y en el navegador se tocó SET.
  const disk = at({ ...b, people: [createEntity("people", { kind: "equipo", name: "Leo" }, { module: "ORDEN" })] }, "2026-01-01T11:00:00.000Z");
  const local2 = at(setModuleData(b, "SET", { plans: [2] }), "2026-01-01T12:00:00.000Z");
  const plan2 = planFileSave(b, disk, local2);
  assert.deepEqual(plan2, { takeLocal: ["SET"], takeDisk: ["ORDEN"], conflicts: [] });
  assert.equal(applyFileSave(b, disk, local2, plan2).people[0].name, "Leo");
});

test("las direcciones que pone ORDEN no cuentan como cambios de TRAMA (dueña de las localizaciones)", async () => {
  const { importModuleData } = await import("./studioProject.js");
  const { writeFields } = await import("./mergeModule.js");
  const b = importModuleData(base(), "TRAMA", { locations: [{ ref: "s", name: "SALÓN" }] }).project;
  const local = writeFields(b, "locations", b.locations[0].id, { address: "Calle 1" }, "ORDEN");
  const plan = planFileSave(b, b, local);
  assert.deepEqual(plan.takeLocal, ["ORDEN"]);
});

test("la firma ignora la hora de guardado y detecta cambios de contenido", () => {
  const b = base();
  assert.equal(contentSignature(b), contentSignature(at(b, "2030-01-01T00:00:00.000Z")));
  assert.notEqual(contentSignature(b), contentSignature(setModuleData(b, "SET", { plans: [2] })));
});
