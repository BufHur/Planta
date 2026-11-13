// El ejemplo común «La cena.mordi» se abre bien en las tres apps, con su propio código.
// Uso (desde MORDISQUITO STUDIO):  node --test examples/la-cena/la-cena.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { readProjectFile } from "../../core/shared-data/projectFile.js";
import { sceneCode } from "../../core/shared-data/studioProject.js";
import { openProjectText, shotsOf } from "../../modules/SET/src/mordiFile.js";
import { blocksFromProject } from "../../modules/TRAMA/src/studioExport.js";
import { normalizePlan, sceneInfo, unscheduledIds } from "../../modules/ORDEN/src/plan.js";
import { actorOf, suggestedMinutes } from "../../modules/ORDEN/src/contract.js";
import { EXAMPLE_FILE, buildExample } from "./build.mjs";

const text = fs.readFileSync(EXAMPLE_FILE, "utf8");
const { project, readOnly } = readProjectFile(text);
const active = (list) => list.filter((item) => item.status !== "missing");

test("el archivo es un proyecto común completo, sin duplicados", () => {
  assert.equal(readOnly, false);
  assert.equal(project.work.title, "La cena");
  assert.deepEqual(active(project.scenes).map((scene) => sceneCode(project, scene)), ["1A", "2A", "3A"]);
  assert.equal(active(project.scenes).filter((scene) => scene.provisional).length, 0);
  assert.deepEqual(active(project.characters).map((character) => character.name).sort(), ["LUCÍA", "MADRE", "TONI"]);
  assert.equal(active(project.locations).length, 2);
  assert.deepEqual(Object.keys(project.modules).sort(), ["BIBLIA", "ORDEN", "SET", "TRAMA"]);
});

test("TRAMA lo abre con su guion", () => {
  const blocks = blocksFromProject(project);
  assert.equal(blocks.filter((block) => block.type === "scene-heading").length, 3);
  assert.equal(blocks[0].text, "INT. SALÓN - NOCHE");
});

test("SET lo abre con la planta del salón, enlazada a la escena 1A, y sus planos con tiempos", () => {
  const opened = openProjectText(text);
  const salon = active(project.scenes)[0];
  const plans = opened.project.workspace.plans;
  assert.ok(plans.some((plan) => plan.sceneId === salon.id));
  const shots = shotsOf(opened.project.workspace).filter((shot) => shot.sceneId === salon.id);
  assert.equal(shots.length, 3);
  assert.ok(shots.every((shot) => shot.setupMinutes > 0 && shot.shootMinutes > 0));
});

test("ORDEN lo abre con dos jornadas, tiempos de SET, reparto y todas las escenas planificadas", () => {
  const plan = normalizePlan(project.modules.ORDEN);
  assert.equal(plan.days.length, 2);
  assert.deepEqual(unscheduledIds(project, plan), []);
  const salon = active(project.scenes)[0];
  assert.equal(sceneInfo(project, salon.id).code, "1A");
  assert.equal(suggestedMinutes(project, salon.id).minutes, 115);
  const lucia = active(project.characters).find((character) => character.name === "LUCÍA");
  assert.equal(actorOf(project, lucia.id), "Marta Pérez");
  // La madre solo es una voz al teléfono en la 2A: TRAMA lo marca y ORDEN no la cita.
  const madre = active(project.characters).find((character) => character.name === "MADRE");
  const coche = active(project.scenes)[1];
  assert.deepEqual(coche.voiceOnlyIds, [madre.id]);
  assert.ok(plan.days.every((day) => !Object.keys(day.call?.castCalls ?? {}).includes(madre.id)));
});

test("el archivo está al día con el código de las apps (si falla: node examples/la-cena/build.mjs)", () => {
  const fresh = buildExample();
  const shape = (p) => ({
    scenes: active(p.scenes).map((scene) => [scene.heading, scene.pageEighths, scene.storyDay]),
    characters: active(p.characters).map((character) => character.name).sort(),
    shots: p.shots.map((shot) => [shot.number, shot.setupMinutes, shot.shootMinutes]),
    days: p.modules.ORDEN.days.map((day) => day.items.length),
  });
  assert.deepEqual(shape(project), shape(fresh));
});
