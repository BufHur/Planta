import test from "node:test";
import assert from "node:assert/strict";
import { createStudioProject } from "../../../core/shared-data/studioProject.js";
import { actorOf, canEditPages, mergeOwn, migrateToContract, scenePages, setActor, setLocationFields, setScenePages } from "./contract.js";

// Proyecto con una escena y una localización de TRAMA (no provisionales).
function scripted() {
  const project = createStudioProject({ title: "Guion" });
  project.sequences = [{ id: "seq1", number: "1", provisional: false, status: "active" }];
  project.locations = [{ id: "loc1", name: "COCINA", address: "", kind: "", provisional: false, status: "active" }];
  project.characters = [{ id: "c1", name: "ANA" }, { id: "c2", name: "LUIS" }];
  project.scenes = [{ id: "s1", sequenceId: "seq1", letter: "A", locationId: "loc1", characterIds: ["c1"], pageEighths: null, provisional: false, status: "active" }];
  return project;
}

test("páginas en la escena del contrato: ORDEN las rellena y las corrige hasta que llegan de TRAMA", () => {
  let project = setScenePages(scripted(), "s1", 10);
  assert.equal(scenePages(project, "s1"), 10);
  assert.deepEqual(project.scenes[0].filledBy, { pageEighths: "ORDEN" });
  project = setScenePages(project, "s1", 11);
  assert.equal(scenePages(project, "s1"), 11);
  project = setScenePages(project, "s1", 0);
  assert.equal(project.scenes[0].pageEighths, null);
  assert.equal("filledBy" in project.scenes[0], false);
  // Páginas que manda TRAMA (sin anotación): ORDEN no las toca.
  const fromScript = { ...project, scenes: [{ ...project.scenes[0], pageEighths: 9 }] };
  assert.equal(canEditPages(fromScript, "s1"), false);
  assert.equal(scenePages(setScenePages(fromScript, "s1", 12), "s1"), 9);
});

test("dirección y tipo de localización son de ORDEN", () => {
  const project = setLocationFields(scripted(), "loc1", { address: "C. Mayor 1", kind: "estudio", name: "OTRA" });
  assert.equal(project.locations[0].address, "C. Mayor 1");
  assert.equal(project.locations[0].kind, "estudio");
  assert.equal(project.locations[0].name, "COCINA");
});

test("reparto en people: un actor puede doblar personajes", () => {
  let project = setActor(scripted(), "c1", "Sergi");
  project = setActor(project, "c2", "sergi");
  assert.equal(project.people.length, 1);
  assert.deepEqual(project.people[0].characterIds, ["c1", "c2"]);
  assert.equal(actorOf(project, "c2"), "Sergi");
  project = setActor(project, "c2", "");
  assert.equal(actorOf(project, "c1"), "Sergi");
  assert.equal(actorOf(project, "c2"), "");
  project = setActor(setActor(project, "c2", "Sergi"), "c2", "Alberto");
  assert.equal(actorOf(project, "c1"), "Sergi");
  assert.equal(actorOf(project, "c2"), "Alberto");
});

test("migración: páginas, direcciones y actores salen del apartado de ORDEN", () => {
  const project = scripted();
  project.modules.ORDEN = { version: 2, days: [], scenes: { s1: { pages: 10, minutes: 30 } }, production: { credits: [], cast: { c1: "Sergi" }, addresses: { loc1: "C. Mayor 1" } } };
  const { project: next, changed } = migrateToContract(project);
  assert.equal(changed, true);
  assert.equal(scenePages(next, "s1"), 10);
  assert.equal(next.locations[0].address, "C. Mayor 1");
  assert.equal(actorOf(next, "c1"), "Sergi");
  assert.deepEqual(next.modules.ORDEN.scenes.s1, { minutes: 30 });
  assert.equal("cast" in next.modules.ORDEN.production, false);
  assert.equal(migrateToContract(next).changed, false);
});

test("al guardar se respeta lo que TRAMA cambió y solo entra lo de ORDEN", () => {
  const stored = scripted();
  stored.scenes[0].summary = "Nueva sinopsis de TRAMA";
  let local = setLocationFields(setScenePages(scripted(), "s1", 10), "loc1", { address: "C. Mayor 1" });
  local = { ...local, scenes: local.scenes.map((scene) => ({ ...scene, summary: "vieja" })) };
  const merged = mergeOwn(stored, local);
  assert.equal(merged.scenes[0].summary, "Nueva sinopsis de TRAMA");
  assert.equal(merged.scenes[0].pageEighths, 10);
  assert.deepEqual(merged.scenes[0].filledBy, { pageEighths: "ORDEN" });
  assert.equal(merged.locations[0].address, "C. Mayor 1");
});

test("equipo técnico por departamentos y cabecera de la orden", async () => {
  const { addUsualRoles, crew, updatePerson, creditsFromCrew, addPerson } = await import("./contract.js");
  let project = addUsualRoles(scripted(), "Dirección");
  assert.equal(crew(project).length, 5);
  assert.equal(crew(addUsualRoles(project, "Dirección")).length, 5);
  const director = crew(project).find((person) => person.role === "Director");
  project = updatePerson(project, director.id, { name: "Eva Ferradas" });
  project = addPerson(project, { kind: "equipo", department: "Sonido", role: "Microfonista", name: "Luis" }).project;
  assert.deepEqual(creditsFromCrew(project), [{ department: "Dirección", names: "Eva Ferradas" }, { department: "Sonido", names: "Luis" }]);
});

test("sugerencia de tiempo desde los planos de SET", async () => {
  const { suggestedMinutes } = await import("./contract.js");
  const project = scripted();
  assert.equal(suggestedMinutes(project, "s1"), null);
  project.shots = [
    { id: "p1", sceneId: "s1", setupMinutes: 20, shootMinutes: 10, status: "active" },
    { id: "p2", sceneId: "s1", setupMinutes: 5, shootMinutes: null, status: "active" },
    { id: "p3", sceneId: "s1", setupMinutes: null, shootMinutes: null, status: "active" },
    { id: "p4", sceneId: "otra", setupMinutes: 60, shootMinutes: 60, status: "active" },
  ];
  assert.deepEqual(suggestedMinutes(project, "s1"), { minutes: 35, shots: 3, timed: 2 });
});

test("guardar encima del archivo de proyecto: solo cambia lo de ORDEN y respeta lo que guardó SET", async () => {
  const { readProjectFile, writeProjectFile } = await import("../../../core/shared-data/projectFile.js");
  const opened = readProjectFile(writeProjectFile(scripted(), { app: "TRAMA" })).project;
  // Mientras ORDEN trabaja, SET guarda sus plantas y un plano en el mismo archivo.
  const disk = { ...opened, modules: { ...opened.modules, SET: { plantas: 3 } }, shots: [{ id: "p1", sceneId: "s1", number: "1", status: "active" }] };
  const diskText = writeProjectFile(disk, { app: "SET" });
  // ORDEN, con su copia de cuando abrió, cambia su plan y la dirección de la localización.
  const local = setLocationFields({ ...opened, modules: { ...opened.modules, ORDEN: { version: 3, days: [] } } }, "loc1", { address: "C. Mayor 1" });
  const { project: onDisk } = readProjectFile(diskText);
  const saved = readProjectFile(writeProjectFile(mergeOwn(onDisk, local), { app: "ORDEN" })).project;
  assert.deepEqual(saved.modules.SET, { plantas: 3 });
  assert.equal(saved.shots.length, 1);
  assert.deepEqual(saved.modules.ORDEN, { version: 3, days: [] });
  assert.equal(saved.locations[0].address, "C. Mayor 1");
});

test("la obra no tiene dueño: al guardar solo van los campos que cambió ORDEN", () => {
  const opened = { ...scripted(), work: { title: "La cena", production: "", direction: "", logo: "" } };
  const base = opened.work;
  // Mientras ORDEN cambia el logo, SET cambia el título en el disco.
  const disk = { ...opened, work: { ...opened.work, title: "La cena (versión 2)" } };
  const local = { ...opened, work: { ...opened.work, logo: "data:image/png;base64,AAA" } };
  const merged = mergeOwn(disk, local, base);
  assert.equal(merged.work.title, "La cena (versión 2)");
  assert.equal(merged.work.logo, "data:image/png;base64,AAA");
  assert.equal(mergeOwn(disk, local).work.title, "La cena");
});
