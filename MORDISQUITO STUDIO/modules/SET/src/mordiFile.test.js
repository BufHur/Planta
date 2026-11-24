import test from "node:test";
import assert from "node:assert/strict";
import { STUDIO_SCHEMA_VERSION, createEntity, createStudioProject } from "../../../core/shared-data/studioProject.js";
import { readProjectFile, writeProjectFile } from "../../../core/shared-data/projectFile.js";
import { createExampleProject } from "./exampleProject.js";
import { createObject, normalizeProject } from "./projectModel.js";
import { mergeIntoStore, newProjectText, openProjectText, openStudioProject, projectFilenameFor, saveOverProjectText, writePlan } from "./mordiFile.js";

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

test("cada cámara se publica como plano de su escena, con los campos del guion técnico", async () => {
  const { shotListTotals, suggestedMinutes, durationLabel } = await import("./equipment.js");
  const example = createExampleProject();
  const camera = example.objects.find((object) => object.type === "camera");
  const edited = {
    ...example,
    objects: example.objects.map((object) => (object.id === camera.id ? { ...object, shotFps: "24", shotSound: "Directo", shotSetupMinutes: 20, shotShootMinutes: 10, cameraEquipment: "Trípode" } : object)),
  };
  const { project: studio } = readProjectFile(newProjectText(edited));
  const cameras = edited.objects.filter((object) => object.type === "camera");
  assert.equal(studio.shots.length, cameras.length);
  const shot = studio.shots.find((item) => item.origin.ref.endsWith(camera.id));
  assert.equal(shot.sceneId, edited.workspace.plans[0].sceneId);
  assert.deepEqual([shot.fps, shot.sound, shot.setupMinutes, shot.shootMinutes, shot.equipment], ["24", "Directo", 20, 10, "Trípode"]);
  assert.match(shot.lens, /^\d+ mm$/);
  // Al quitar una cámara, su plano queda como desaparecido para ORDEN.
  const removed = { ...edited, objects: edited.objects.filter((object) => object.id !== camera.id) };
  const again = readProjectFile(saveOverProjectText(writeProjectFile(studio, { app: "ORDEN" }), removed, studio.work)).project;
  assert.equal(again.shots.find((item) => item.id === shot.id).status, "missing");
  // Tiempos: solo se suman los decididos.
  assert.deepEqual(shotListTotals([{ setupMinutes: 20, shootMinutes: 10 }, { setupMinutes: null, shootMinutes: 5 }]), { setup: 20, shoot: 15, total: 35, pending: 1 });
  assert.deepEqual(suggestedMinutes({ shotMovement: "Steadicam" }), { setup: 30, shoot: 15 });
  assert.deepEqual(suggestedMinutes({ shotSize: "Plano secuencia" }), { setup: 15, shoot: 30 });
  assert.deepEqual([durationLabel(45), durationLabel(60), durationLabel(65)], ["45 min", "1 h", "1 h 05"]);
});

test("cada figura con nombre se publica como personaje y su escena lo recibe", () => {
  const example = createExampleProject();
  const { project: studio } = readProjectFile(newProjectText(example));
  const names = studio.characters.filter((character) => character.status !== "missing").map((character) => character.name).sort();
  assert.deepEqual(names, ["Lucía", "Toni"]);
  assert.ok(studio.characters.every((character) => character.provisional && character.origin.module === "SET"));
  const scene = studio.scenes.find((item) => item.id === example.workspace.plans[0].sceneId);
  assert.deepEqual(scene.characterIds.slice().sort(), studio.characters.map((character) => character.id).sort());

  // Renombrar la figura conserva el id del personaje provisional.
  const toni = studio.characters.find((character) => character.name === "Toni");
  const renamed = { ...example, objects: example.objects.map((object) => (object.name === "Toni" ? { ...object, name: "Antonio" } : object)) };
  const disk = writeProjectFile(studio, { app: "SET" });
  const again = readProjectFile(saveOverProjectText(disk, renamed, studio.work)).project;
  assert.equal(again.characters.find((character) => character.id === toni.id).name, "Antonio");
  assert.equal(again.characters.filter((character) => character.status !== "missing").length, 2);

  // Quitar la figura deja su personaje provisional como desaparecido.
  const without = { ...example, objects: example.objects.filter((object) => object.name !== "Toni") };
  const after = readProjectFile(saveOverProjectText(disk, without, studio.work)).project;
  assert.equal(after.characters.find((character) => character.id === toni.id).status, "missing");
});

test("una figura con el nombre de un personaje de TRAMA se enlaza a él sin tocarlo", () => {
  const example = createExampleProject();
  const studio = readProjectFile(newProjectText(example)).project;
  const lucia = createEntity("characters", { name: "Lucía", aliases: ["Lu"] }, { module: "TRAMA" });
  const disk = { ...studio, characters: [lucia] };
  const saved = readProjectFile(saveOverProjectText(writeProjectFile(disk, { app: "TRAMA" }), example, studio.work)).project;
  const sameName = saved.characters.filter((character) => character.name === "Lucía");
  assert.equal(sameName.length, 1);
  assert.equal(sameName[0].id, lucia.id);
  assert.deepEqual(sameName[0].aliases, ["Lu"]);
  const scene = saved.scenes.find((item) => item.id === example.workspace.plans[0].sceneId);
  assert.ok(scene.characterIds.includes(lucia.id));
});

test("regla al escribir: lee antes y decide (nuevo, mismo proyecto, otro proyecto, solo lectura)", () => {
  const original = createExampleProject();
  const text = newProjectText(original);
  const { project, baseWork } = openProjectText(text);
  assert.equal(writePlan("", project, baseWork).kind, "new");
  assert.equal(writePlan("   ", project, baseWork).kind, "new");
  // Mismo proyecto: se conserva lo que otra app guardó después.
  const disk = readProjectFile(text).project;
  disk.modules.ORDEN = { days: [{ id: "d1" }] };
  const merged = writePlan(writeProjectFile(disk, { app: "ORDEN" }), { ...project, scene: "Nueva" }, baseWork);
  assert.equal(merged.kind, "merge");
  const saved = readProjectFile(merged.text).project;
  assert.deepEqual(saved.modules.ORDEN, { days: [{ id: "d1" }] });
  assert.equal(saved.modules.SET.scene, "Nueva");
  // Otro proyecto o un archivo que no es un proyecto: hay que preguntar.
  const other = newProjectText(createExampleProject());
  const asked = writePlan(other, project, baseWork);
  assert.equal(asked.kind, "other");
  assert.ok(asked.text);
  assert.equal(writePlan("esto no es un proyecto", project, baseWork).kind, "other");
  // Versión más nueva: no se escribe.
  const newer = JSON.stringify({ ...JSON.parse(text), schemaVersion: STUDIO_SCHEMA_VERSION + 1 });
  assert.equal(writePlan(newer, project, baseWork).kind, "readonly");
});

test("si TRAMA renombra un personaje (nombre anterior en aliases), la figura toma el nombre nuevo sin duplicar", () => {
  const { project: studio } = readProjectFile(newProjectText(createExampleProject()));
  const lucia = studio.characters.find((character) => character.name === "Lucía");
  const renamed = { ...studio, characters: studio.characters.map((character) => (character.id === lucia.id ? { ...character, name: "Lucía Martín", aliases: ["Lucía"], provisional: false, origin: { module: "TRAMA", ref: "lucia" } } : character)) };
  const text = writeProjectFile(renamed, { app: "TRAMA" });
  const { project } = openProjectText(text);
  const people = project.objects.filter((object) => object.type === "person").map((object) => object.name).sort();
  assert.deepEqual(people, ["Lucía Martín", "Toni"]);
  const again = readProjectFile(saveOverProjectText(text, project, null)).project;
  const active = again.characters.filter((character) => character.status !== "missing");
  assert.deepEqual(active.map((character) => character.name).sort(), ["Lucía Martín", "Toni"]);
  assert.ok(active.some((character) => character.id === lucia.id));
});

test("modo incrustado: se abre el proyecto del almacén y se guarda solo lo de SET sin pisar a las demás", () => {
  let studio = createStudioProject({ title: "La cena", createdBy: "TRAMA" });
  const location = createEntity("locations", { name: "Salón" }, { module: "TRAMA" });
  const scene = createEntity("scenes", { locationId: location.id, letter: "A" }, { module: "TRAMA" });
  studio = { ...studio, locations: [location], scenes: [scene], modules: { TRAMA: { screenplay: { blocks: [] } } } };
  const { project, baseWork } = openStudioProject(studio);
  assert.equal(project.workspace.plans.length, 1);
  assert.equal(project.workspace.plans[0].sceneId, scene.id);
  // Se dibuja una cámara; entretanto ORDEN guardó sus jornadas en el almacén.
  const edited = { ...project, objects: [...project.objects, createObject("camera", "Cámara 1")] };
  const stored = { ...studio, modules: { ...studio.modules, ORDEN: { days: [{ id: "d1" }] } } };
  const merged = mergeIntoStore(stored, edited, baseWork);
  assert.deepEqual(merged.modules.ORDEN, { days: [{ id: "d1" }] });
  assert.deepEqual(merged.modules.TRAMA, { screenplay: { blocks: [] } });
  assert.equal(merged.modules.SET.plans[0].objects.filter((object) => object.type === "camera").length, 1);
  assert.equal(merged.shots.filter((shot) => shot.sceneId === scene.id).length, 1);
  assert.equal(merged.scenes.length, 1);
});

test("una figura con el nombre automático («Personaje 1») no se publica como personaje", () => {
  const example = createExampleProject();
  const withUnnamed = { ...example, objects: [...example.objects, createObject("person", "Personaje 1")] };
  const { project: studio } = readProjectFile(newProjectText(withUnnamed));
  const names = studio.characters.filter((character) => character.status !== "missing").map((character) => character.name).sort();
  assert.deepEqual(names, ["Lucía", "Toni"]);
  // Al ponerle nombre, entra.
  const named = { ...withUnnamed, objects: withUnnamed.objects.map((object) => (object.name === "Personaje 1" ? { ...object, name: "Marta" } : object)) };
  const again = readProjectFile(saveOverProjectText(writeProjectFile(studio, { app: "ORDEN" }), named, null)).project;
  assert.deepEqual(again.characters.filter((character) => character.status !== "missing").map((character) => character.name).sort(), ["Lucía", "Marta", "Toni"]);
});

test("al guardar, una figura con el nombre anterior de un personaje renombrado en TRAMA no crea un duplicado", () => {
  const example = createExampleProject();
  const { project: studio } = readProjectFile(newProjectText(example));
  const lucia = studio.characters.find((character) => character.name === "Lucía");
  // SET suelta seguía abierta con «Lucía» cuando TRAMA la renombró en el archivo.
  const renamed = { ...studio, characters: studio.characters.map((character) => (character.id === lucia.id ? { ...character, name: "LUCÍA MARTÍN", aliases: ["Lucía"], provisional: false, origin: { module: "TRAMA", ref: "lucia" } } : character)) };
  const saved = readProjectFile(saveOverProjectText(writeProjectFile(renamed, { app: "TRAMA" }), example, null)).project;
  const active = saved.characters.filter((character) => character.status !== "missing");
  assert.deepEqual(active.map((character) => character.name).sort(), ["LUCÍA MARTÍN", "Toni"]);
  const scene = saved.scenes.find((item) => item.id === example.workspace.plans[0].sceneId);
  assert.ok(scene.characterIds.includes(lucia.id));
});

test("la continuidad viaja en modules.SET, vuelve igual y ORDEN o TRAMA no la pierden al guardar", () => {
  const example = createExampleProject();
  const sceneId = example.workspace.plans[0].sceneId;
  const personId = "per_x";
  const withContinuity = { ...example, workspace: { ...example.workspace, continuity: { scenes: { [sceneId]: { notes: "Cena", characters: { [personId]: { wardrobe: "Camisa azul", state: "cansado", photos: ["img_1"] } } } }, assets: { img_1: "data:image/jpeg;base64,AAAA" } } } };
  const text = newProjectText(withContinuity);
  const saved = readProjectFile(text).project;
  assert.equal(saved.modules.SET.continuity.scenes[sceneId].characters[personId].wardrobe, "Camisa azul");
  const reopened = openProjectText(text).project;
  assert.equal(reopened.workspace.continuity.scenes[sceneId].characters[personId].state, "cansado");
  assert.equal(reopened.workspace.continuity.assets.img_1, "data:image/jpeg;base64,AAAA");
  // Otra app guarda lo suyo encima: la continuidad sigue en modules.SET.
  const orden = { ...saved, modules: { ...saved.modules, ORDEN: { days: [] } } };
  const again = readProjectFile(writeProjectFile(orden, { app: "ORDEN" })).project;
  assert.equal(again.modules.SET.continuity.scenes[sceneId].notes, "Cena");
  // Y SET guarda encima sin perder lo de ORDEN.
  const merged = readProjectFile(saveOverProjectText(writeProjectFile(orden, { app: "ORDEN" }), reopened, null)).project;
  assert.deepEqual(merged.modules.ORDEN, { days: [] });
  assert.equal(merged.modules.SET.continuity.scenes[sceneId].characters[personId].wardrobe, "Camisa azul");
});
