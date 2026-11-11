import { test } from "node:test";
import assert from "node:assert/strict";
import { createEntity, createStudioProject, importModuleData } from "./studioProject.js";
import { canWriteField, mergeOwnModule, writeFields } from "./mergeModule.js";

const base = () => importModuleData(createStudioProject({ title: "La cena" }), "TRAMA", {
  sequences: [{ ref: "q1", number: "1" }],
  locations: [{ ref: "l1", name: "Cocina" }],
  scenes: [{ ref: "s1", sequenceRef: "q1", letter: "A", locationRef: "l1" }],
}).project;

test("otra app guarda entretanto: se conservan su apartado, sus planos y su título", () => {
  const opened = base();
  let local = { ...opened, work: { ...opened.work, production: "Mordisquito" }, modules: { ORDEN: { days: [1] } } };
  local = writeFields(local, "locations", local.locations[0].id, { address: "Calle Mayor 1", name: "Otra" }, "ORDEN");
  const sceneId = opened.scenes[0].id;
  const disk = importModuleData({ ...opened, work: { ...opened.work, title: "La gran cena" } }, "SET", {
    shots: [{ ref: "p1", sceneRef: "x", number: "1" }],
    data: { plans: [1] },
  }).project;
  const merged = mergeOwnModule(disk, local, "ORDEN", { baseWork: opened.work });
  assert.equal(merged.work.title, "La gran cena");
  assert.equal(merged.work.production, "Mordisquito");
  assert.deepEqual(merged.modules, { SET: { plans: [1] }, ORDEN: { days: [1] } });
  assert.equal(merged.shots.length, 1);
  assert.equal(merged.locations[0].address, "Calle Mayor 1");
  assert.equal(merged.locations[0].name, "Cocina", "el nombre es de TRAMA");
  assert.equal(merged.scenes[0].id, sceneId);
});

test("campos FILLABLE: se rellenan con su anotación y se pueden vaciar", () => {
  const opened = base();
  const id = opened.scenes[0].id;
  let local = writeFields(opened, "scenes", id, { pageEighths: 10 }, "ORDEN");
  let merged = mergeOwnModule(opened, local, "ORDEN");
  assert.equal(merged.scenes[0].pageEighths, 10);
  assert.deepEqual(merged.scenes[0].filledBy, { pageEighths: "ORDEN" });
  assert.equal(canWriteField("scenes", merged.scenes[0], "pageEighths", "SET"), false);
  local = writeFields(merged, "scenes", id, { pageEighths: null }, "ORDEN");
  merged = mergeOwnModule(merged, local, "ORDEN");
  assert.equal(merged.scenes[0].pageEighths, null);
  assert.equal(merged.scenes[0].filledBy, undefined);
});

test("colecciones propias: la copia de la app, más lo que otras crearon entretanto", () => {
  const opened = base();
  const local = { ...opened, people: [createEntity("people", { kind: "equipo", name: "Leo" }, { module: "ORDEN" })] };
  const disk = { ...opened, people: [createEntity("people", { kind: "reparto", name: "Ana" }, { module: "SET", provisional: true })] };
  const names = mergeOwnModule(disk, local, "ORDEN").people.map((person) => person.name).sort();
  assert.deepEqual(names, ["Ana", "Leo"]);
});

test("un provisional propio que el dueño ya adoptó en el disco no se pisa", () => {
  const empty = createStudioProject();
  const { project: local } = importModuleData(empty, "ORDEN", { locations: [{ ref: "x", name: "Bar" }] });
  const { project: disk } = importModuleData(local, "TRAMA", { locations: [{ ref: "bar", name: "Bar" }] });
  const merged = mergeOwnModule(disk, local, "ORDEN");
  assert.equal(merged.locations.length, 1);
  assert.equal(merged.locations[0].provisional, false);
});

test("una app no reescribe el provisional de otra, solo los campos que le tocan", () => {
  const { project } = importModuleData(createStudioProject(), "SET", {
    sequences: [{ ref: "q", number: "1" }],
    scenes: [{ ref: "s", sequenceRef: "q", letter: "A", summary: "de SET" }],
  });
  const id = project.scenes[0].id;
  assert.equal(canWriteField("scenes", project.scenes[0], "summary", "ORDEN"), false);
  const local = writeFields(project, "scenes", id, { summary: "de ORDEN", pageEighths: 4 }, "ORDEN");
  const merged = mergeOwnModule(project, local, "ORDEN");
  assert.equal(merged.scenes[0].summary, "de SET");
  assert.equal(merged.scenes[0].pageEighths, 4);
});

test("TRAMA guarda también las fichas de personaje (BIBLIA); otras apps no", () => {
  const disk = { ...base(), modules: { SET: { plans: [1] }, BIBLIA: { old: true } } };
  const local = { ...disk, modules: { TRAMA: { screenplay: {} }, BIBLIA: { cards: [1] }, SET: { plans: [] } } };
  const merged = mergeOwnModule(disk, local, "TRAMA");
  assert.deepEqual(merged.modules, { SET: { plans: [1] }, BIBLIA: { cards: [1] }, TRAMA: { screenplay: {} } });
  assert.deepEqual(mergeOwnModule(disk, local, "ORDEN").modules.BIBLIA, { old: true });
});

test("B6: al guardar TRAMA no borra las direcciones ni las páginas que puso ORDEN", () => {
  const opened = base();
  const locId = opened.locations[0].id;
  const sceneId = opened.scenes[0].id;
  let disk = writeFields(opened, "locations", locId, { address: "Calle Mayor 1", kind: "natural" }, "ORDEN");
  disk = writeFields(disk, "scenes", sceneId, { storyDay: "2" }, "ORDEN");
  const local = { ...opened, locations: opened.locations.map((location) => ({ ...location, name: "Cocina grande" })) };
  const merged = mergeOwnModule(disk, local, "TRAMA");
  assert.equal(merged.locations[0].name, "Cocina grande");
  assert.equal(merged.locations[0].address, "Calle Mayor 1");
  assert.equal(merged.locations[0].kind, "natural");
  assert.equal(merged.scenes[0].storyDay, "2");
  assert.deepEqual(merged.scenes[0].filledBy, { storyDay: "ORDEN" });
});
