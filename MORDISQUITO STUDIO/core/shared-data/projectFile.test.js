import { test } from "node:test";
import assert from "node:assert/strict";
import { createStudioProject, importModuleData, STUDIO_SCHEMA_VERSION } from "./studioProject.js";
import { ProjectFileError, projectFileName, readProjectFile, saveIntoProjectFile, writeProjectFile } from "./projectFile.js";

const sample = () => importModuleData(createStudioProject({ title: "La cena" }), "SET", {
  sequences: [{ ref: "q1", number: "1" }],
  locations: [{ ref: "l1", name: "Cocina" }],
  scenes: [{ ref: "s1", sequenceRef: "q1", letter: "A", locationRef: "l1" }],
  data: { plans: [{ id: "p1" }] },
}).project;

test("escribir y leer devuelve el mismo proyecto", () => {
  const project = sample();
  const text = writeProjectFile(project, { app: "SET" });
  const { project: read, readOnly } = readProjectFile(text);
  assert.equal(readOnly, false);
  assert.equal(read.id, project.id);
  assert.deepEqual(read.scenes, project.scenes);
  assert.deepEqual(read.modules.SET, { plans: [{ id: "p1" }] });
  assert.equal(JSON.parse(text).savedWith.app, "SET");
});

test("no se pierde lo que la app no conoce", () => {
  const data = JSON.parse(writeProjectFile(sample()));
  data.futuro = { algo: 1 };
  data.scenes[0].campoNuevo = "x";
  const again = JSON.parse(writeProjectFile(readProjectFile(JSON.stringify(data)).project));
  assert.deepEqual(again.futuro, { algo: 1 });
  assert.equal(again.scenes[0].campoNuevo, "x");
});

test("un proyecto de una versión más nueva se abre en solo lectura", () => {
  const data = JSON.parse(writeProjectFile(sample()));
  data.schemaVersion = STUDIO_SCHEMA_VERSION + 1;
  const text = JSON.stringify(data);
  assert.equal(readProjectFile(text).readOnly, true);
  assert.throws(() => saveIntoProjectFile(text, "ORDEN", {}), ProjectFileError);
});

test("guardar desde otra app conserva lo de SET", () => {
  const disk = writeProjectFile(sample(), { app: "SET" });
  const { text } = saveIntoProjectFile(disk, "ORDEN", { data: { days: [1] } });
  const { project } = readProjectFile(text);
  assert.deepEqual(project.modules.SET, { plans: [{ id: "p1" }] });
  assert.deepEqual(project.modules.ORDEN, { days: [1] });
});

test("archivos que no son proyecto dan un mensaje claro", () => {
  assert.throws(() => readProjectFile("no es json"), /dañado/);
  assert.throws(() => readProjectFile(JSON.stringify({ version: 11, workspace: {} })), /SET/);
  assert.throws(() => readProjectFile("{}"), /no es un proyecto/);
});

test("nombre de archivo a partir del título", () => {
  assert.equal(projectFileName(sample()), "La cena.mordi");
  assert.equal(projectFileName(createStudioProject({ title: 'A/B: "C"' })), "AB C.mordi");
});

test("antes de escribir: mismo proyecto, otro proyecto o archivo nuevo", async () => {
  const { inspectTarget } = await import("./projectFile.js");
  const project = sample();
  const text = writeProjectFile(project);
  assert.equal(inspectTarget("", project.id).exists, false);
  assert.equal(inspectTarget(text, project.id).otherProject, false);
  assert.equal(inspectTarget(text, project.id).project.id, project.id);
  assert.equal(inspectTarget(text, "prj_otro").otherProject, true);
  assert.equal(inspectTarget("no es json", project.id).notAProject, true);
});
