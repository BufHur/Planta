// Ida y vuelta con SET: ORDEN abre un .mordi tal como lo guarda SET (fixtures/la-cena-set.mordi,
// generado con el ejemplo «La cena» de SET), lo planifica, guarda encima y lo de SET sigue igual.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { readProjectFile, writeProjectFile } from "../../../core/shared-data/projectFile.js";
import { mergeOwn, migrateToContract, scenePages, setLocationFields, setScenePages, suggestedMinutes } from "./contract.js";
import { MODULE, normalizePlan, proposeByLocation, sceneInfo, unscheduledIds, emptyPlan, setSceneMinutes } from "./plan.js";
import { canEditScene } from "./scenes.js";

const diskText = fs.readFileSync(new URL("./fixtures/la-cena-set.mordi", import.meta.url), "utf8");

// Abre como lo hace la app: leer el archivo, normalizar y pasar al contrato lo antiguo.
const openInOrden = (text) => migrateToContract(readProjectFile(text).project).project;

test("ORDEN abre el .mordi de SET y ve su escena y su escenario", () => {
  const project = openInOrden(diskText);
  assert.equal(readProjectFile(diskText).readOnly, false);
  assert.equal(project.savedWith?.app ?? readProjectFile(diskText).project.savedWith?.app, "SET");
  const [id] = unscheduledIds(project, emptyPlan());
  const info = sceneInfo(project, id);
  assert.equal(info.code, "1A");
  assert.equal(info.location, "Salón");
  assert.equal(info.intExt, "INT.");
  assert.equal(info.timeOfDay, "NOCHE");
  // Los planos del ejemplo aún no tienen tiempos: ORDEN no sugiere nada (no se inventa un tiempo).
  assert.equal(suggestedMinutes(project, id), null);
  // Es una escena provisional de SET: ORDEN no la edita (solo rellena lo que el contrato permite).
  assert.equal(canEditScene(project, id), false);
});

test("ORDEN planifica, guarda encima y conserva intacto lo de SET", () => {
  const original = readProjectFile(diskText).project;
  const opened = openInOrden(diskText);
  const baseWork = opened.work;
  const [sceneId] = unscheduledIds(opened, emptyPlan());

  // Lo que hace una persona en ORDEN: una jornada, páginas, tiempo y la dirección del Salón.
  let plan = setSceneMinutes(proposeByLocation(opened, emptyPlan()), sceneId, 90);
  let local = setScenePages(opened, sceneId, 10);
  local = setLocationFields(local, original.locations[0].id, { address: "C. Mayor 1", kind: "estudio" });
  local = { ...local, modules: { ...local.modules, [MODULE]: normalizePlan(plan) } };

  // Guardar encima: releer el disco y aplicar solo lo de ORDEN.
  const savedText = writeProjectFile(mergeOwn(readProjectFile(diskText).project, local, baseWork), { app: MODULE });
  const saved = readProjectFile(savedText).project;

  assert.deepEqual(saved.modules.SET, original.modules.SET);
  assert.deepEqual(saved.shots, original.shots);
  assert.ok(saved.shots.length > 0, "el ejemplo de SET trae sus planos del guion técnico");
  assert.equal(saved.scenes.length, original.scenes.length);
  assert.equal(saved.scenes[0].origin.module, "SET");
  assert.equal(saved.savedWith.app, "ORDEN");
  assert.equal(saved.work.title, original.work.title);
  assert.equal(scenePages(saved, sceneId), 10);
  assert.equal(saved.locations[0].address, "C. Mayor 1");
  assert.equal(saved.locations[0].kind, "estudio");
  assert.equal(saved.locations[0].name, original.locations[0].name);
  assert.equal(normalizePlan(saved.modules.ORDEN).days[0].sceneIds[0], sceneId);

  // Y SET puede volver a guardar encima sin perder lo de ORDEN (el plan va en su apartado).
  const again = readProjectFile(writeProjectFile({ ...saved, modules: { ...saved.modules, SET: { ...saved.modules.SET, activePlanId: saved.modules.SET.activePlanId } } }, { app: "SET" })).project;
  assert.deepEqual(again.modules.ORDEN, saved.modules.ORDEN);
});

test("los personajes de SET salen en la tira, la orden del día y el calendario, y se les asigna actor", async () => {
  const { actorOf, setActor } = await import("./contract.js");
  const { castCallRows, castDayOutOfDays, createDay, numberedCast } = await import("./plan.js");
  const { canEditScene } = await import("./scenes.js");
  const original = readProjectFile(diskText).project;
  const opened = openInOrden(diskText);
  const sceneId = opened.scenes[0].id;
  const names = (list) => list.map((item) => item.name ?? item.character.name);

  // Tira: los personajes numerados y en la escena.
  assert.deepEqual(names(numberedCast(opened).map((row) => row.character)), ["Lucía", "Toni"]);
  assert.deepEqual(names(sceneInfo(opened, sceneId).characters), ["Lucía", "Toni"]);
  // La escena es de SET: ORDEN no mete ni saca personajes de ella.
  assert.equal(canEditScene(opened, sceneId), false);

  // Orden del día y calendario de actores, con una jornada.
  const plan = normalizePlan({ ...emptyPlan(), days: [createDay({ sceneIds: [sceneId], start: "09:00" })] });
  const rows = castCallRows(opened, plan, plan.days[0]);
  assert.deepEqual(rows.map((row) => [row.character.name, row.scenes.join(), row.status, row.firstTime]), [["Lucía", "1A", "E/T", "09:00"], ["Toni", "1A", "E/T", "09:00"]]);
  assert.deepEqual(castDayOutOfDays(opened, plan).map((row) => [row.character.name, row.statuses, row.worked]), [["Lucía", ["E/T"], 1], ["Toni", ["E/T"], 1]]);

  // Actor en people (de ORDEN), sin tocar el personaje (de SET).
  const lucia = opened.characters.find((character) => character.name === "Lucía");
  let local = setActor(opened, lucia.id, "Marta Pérez");
  assert.equal(actorOf(local, lucia.id), "Marta Pérez");
  assert.deepEqual(local.characters, opened.characters);
  local = { ...local, modules: { ...local.modules, [MODULE]: plan } };
  const saved = readProjectFile(writeProjectFile(mergeOwn(readProjectFile(diskText).project, local, opened.work), { app: MODULE })).project;
  assert.deepEqual(saved.characters, original.characters);
  assert.deepEqual(saved.modules.SET, original.modules.SET);
  assert.equal(actorOf(saved, lucia.id), "Marta Pérez");
  assert.equal(saved.people[0].kind, "reparto");
});
