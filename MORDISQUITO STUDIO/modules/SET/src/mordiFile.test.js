import test from "node:test";
import assert from "node:assert/strict";
import { STUDIO_SCHEMA_VERSION, createEntity, createStudioProject } from "../../../core/shared-data/studioProject.js";
import { readProjectFile, writeProjectFile } from "../../../core/shared-data/projectFile.js";
import { createExampleProject } from "./exampleProject.js";
import { createObject, normalizeProject } from "./projectModel.js";
import { newProjectText, openProjectText, projectFilenameFor, saveOverProjectText } from "./mordiFile.js";

const names = (project) => project.objects.map((object) => object.name).sort();

test("un proyecto guardado como .mordi se abre igual", () => {
  const original = createExampleProject();
  const { project, readOnly, legacy } = openProjectText(newProjectText(original, { appVersion: "prueba" }));
  assert.equal(readOnly, false);
  assert.equal(legacy, false);
  assert.deepEqual(names(project), names(original));
  assert.equal(project.scene, original.scene);
  assert.equal(project.metadata.setName, original.metadata.setName);
  assert.deepEqual(project.actionAxes.map((axis) => axis.id), original.actionAxes.map((axis) => axis.id));
});

test("el archivo es el proyecto común, con lo de SET en su apartado", () => {
  const original = createExampleProject();
  const { project } = readProjectFile(newProjectText(original));
  assert.equal(project.work.title, original.workspace.studio.work.title);
  assert.equal(project.modules.SET.plans.length, 1);
  assert.equal(project.savedWith.app, "SET");
  assert.ok(project.modules.SET.sets[0].objects.some((object) => object.type === "wall"));
});

test("las imágenes viajan dentro del archivo", () => {
  const src = "data:image/png;base64,AAAA";
  const base = normalizeProject({ objects: [createObject("image", "Foto", { src, width: 100, height: 100 })] });
  const { project } = openProjectText(newProjectText(base));
  assert.equal(project.objects[0].src, src);
});

test("los archivos antiguos de SET se abren y no se sobrescriben", () => {
  const old = JSON.stringify(createExampleProject());
  const { project, legacy } = openProjectText(old);
  assert.equal(legacy, true);
  assert.ok(project.objects.length > 0);
  assert.ok(readProjectFile(newProjectText(project)).project.modules.SET);
});

test("guardar encima conserva lo que otras apps escribieron entretanto", () => {
  const text = newProjectText(createExampleProject());
  const { project, baseWork } = openProjectText(text);
  const disk = readProjectFile(text).project;
  disk.modules.ORDEN = { days: [{ id: "d1" }] };
  disk.work.logo = "data:image/png;base64,BBBB";
  const saved = readProjectFile(saveOverProjectText(writeProjectFile(disk, { app: "ORDEN" }), { ...project, scene: "Cambiada" }, baseWork)).project;
  assert.deepEqual(saved.modules.ORDEN, { days: [{ id: "d1" }] });
  assert.equal(saved.work.logo, "data:image/png;base64,BBBB");
  assert.equal(saved.modules.SET.scene, "Cambiada");
  assert.equal(saved.savedWith.app, "SET");
});

test("un proyecto más nuevo se abre en solo lectura y no deja guardar encima", () => {
  const text = newProjectText(createExampleProject());
  const newer = JSON.stringify({ ...JSON.parse(text), schemaVersion: STUDIO_SCHEMA_VERSION + 1 });
  const { project, readOnly, baseWork } = openProjectText(newer);
  assert.equal(readOnly, true);
  assert.throws(() => saveOverProjectText(newer, project, baseWork), /versión más nueva/);
});

test("cada escena con escenario de un guion recibe su planta", () => {
  let studio = createStudioProject({ title: "La cena", createdBy: "TRAMA" });
  const location = createEntity("locations", { name: "Salón" }, { module: "TRAMA" });
  const scene = createEntity("scenes", { locationId: location.id, letter: "A" }, { module: "TRAMA" });
  const loose = createEntity("scenes", { letter: "B" }, { module: "TRAMA" });
  studio = { ...studio, locations: [location], scenes: [scene, loose] };
  const { project } = openProjectText(writeProjectFile(studio, { app: "TRAMA" }));
  assert.deepEqual(project.workspace.plans.map((plan) => plan.sceneId), [scene.id]);
  assert.equal(project.metadata.setName, "Salón");
});

test("un proyecto sin escenas se abre con una planta lista para dibujar", () => {
  const { project } = openProjectText(writeProjectFile(createStudioProject({ title: "Corto", createdBy: "ORDEN" }), { app: "ORDEN" }));
  assert.equal(project.workspace.plans.length, 1);
  assert.equal(project.objects.length, 0);
});

test("los archivos que no son proyectos se rechazan con un mensaje claro", () => {
  assert.throws(() => openProjectText("no es json"), /dañado/);
  assert.throws(() => openProjectText('{"hola":1}'), /no es un proyecto/);
});

test("el archivo se llama como la obra o, sin título, como la planta", () => {
  const example = createExampleProject();
  assert.equal(projectFilenameFor(example), `${example.workspace.studio.work.title}.mordi`);
  assert.equal(projectFilenameFor(normalizeProject({ objects: [], scene: "Salón" })), "Salón.mordi");
});
