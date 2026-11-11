import test from "node:test";
import assert from "node:assert/strict";
import { browserCopyIsNewer, newerCopyQuestion, writePlan } from "./fileOpen.js";

test("B8: se pregunta solo si la copia del navegador es del mismo proyecto y más reciente", () => {
  const file = { id: "prj_1", updatedAt: "2026-11-10T10:00:00.000Z", work: { title: "La cena" } };
  assert.equal(browserCopyIsNewer(null, file), false);
  assert.equal(browserCopyIsNewer({ ...file, updatedAt: "2026-11-09T10:00:00.000Z" }, file), false);
  assert.equal(browserCopyIsNewer({ ...file }, file), false);
  assert.equal(browserCopyIsNewer({ ...file, id: "prj_2", updatedAt: "2026-11-12T10:00:00.000Z" }, file), false);
  // X4: la misma copia con solo la hora más reciente (el almacén la pone al guardar) no es una versión nueva.
  assert.equal(browserCopyIsNewer({ ...file, updatedAt: "2026-11-11T18:30:00.000Z" }, file), false);
  assert.equal(browserCopyIsNewer({ ...file, updatedAt: "2026-11-11T18:30:00.000Z", savedWith: { app: "SET" } }, file), false);
  const local = { ...file, updatedAt: "2026-11-11T18:30:00.000Z", modules: { ORDEN: { version: 3, days: [{ id: "d" }] } } };
  assert.equal(browserCopyIsNewer(local, file), true);
  assert.match(newerCopyQuestion(local), /«La cena» más reciente que la del archivo/);
});

test("B7: qué se hace al escribir según lo que hay en el archivo", () => {
  assert.equal(writePlan({ exists: false }), "write");
  assert.equal(writePlan({ exists: true, otherProject: false, readOnly: false }), "merge");
  assert.equal(writePlan({ exists: true, otherProject: false, readOnly: true }), "readOnly");
  assert.equal(writePlan({ exists: true, otherProject: true }), "ask");
  assert.equal(writePlan({ exists: true, otherProject: true, notAProject: true }), "ask");
});
