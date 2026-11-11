// N2 (auditoría 11-11 tarde): insertar una escena en medio del guion en TRAMA no debe descolocar el
// plan de rodaje. Cada jornada tiene que seguir con su escena, aunque cambie su número.
import test from "node:test";
import assert from "node:assert/strict";
import { createStudioProject, importModuleData, sceneCode, setModuleData } from "../../../core/shared-data/studioProject.js";
import { MODULE, createDay, emptyPlan, normalizePlan, proposeByLocation, unscheduledIds } from "./plan.js";

// El guion tal como lo escribe TRAMA: ref = id del encabezado; el número va con la secuencia.
const guion = (escenas) => ({
  complete: true,
  sequences: escenas.map(([, , number]) => ({ ref: `sequence-${number}`, number: String(number) })),
  locations: escenas.map(([, place]) => ({ ref: place.toLowerCase(), name: place })),
  scenes: escenas.map(([ref, place, number], order) => ({
    ref, order, letter: "A", sequenceRef: `sequence-${number}`, locationRef: place.toLowerCase(),
    heading: `INT. ${place} - DÍA`, intExt: "INT.", timeOfDay: "DÍA", characterRefs: [],
  })),
});

test("insertar PASILLO entre COCINA y CALLE: cada jornada sigue con su escena", () => {
  // 1. Guion con 1A COCINA y 2A CALLE, y en ORDEN «Una jornada por localización».
  let { project } = importModuleData(createStudioProject({ title: "Casa" }), "TRAMA", guion([["h1", "COCINA", 1], ["h2", "CALLE", 2]]));
  const ids = Object.fromEntries(project.scenes.map((scene) => [scene.heading, scene.id]));
  const plan = proposeByLocation(project, emptyPlan());
  project = setModuleData(project, MODULE, normalizePlan(plan));
  const day = (name) => normalizePlan(project.modules[MODULE]).days.findIndex((item) => item.sceneIds.includes(ids[`INT. ${name} - DÍA`]));
  assert.deepEqual([day("COCINA"), day("CALLE")], [0, 1]);

  // 2. En TRAMA se escribe «INT. PASILLO - DÍA» entre las dos: CALLE pasa a ser la 3A.
  ({ project } = importModuleData(project, "TRAMA", guion([["h1", "COCINA", 1], ["h3", "PASILLO", 2], ["h2", "CALLE", 3]])));

  // Cada escena conserva su identidad y su jornada; la nueva es otra escena y queda sin jornada.
  const byHeading = Object.fromEntries(project.scenes.map((scene) => [scene.heading, scene]));
  assert.equal(byHeading["INT. COCINA - DÍA"].id, ids["INT. COCINA - DÍA"]);
  assert.equal(byHeading["INT. CALLE - DÍA"].id, ids["INT. CALLE - DÍA"]);
  assert.ok(!Object.values(ids).includes(byHeading["INT. PASILLO - DÍA"].id));
  assert.equal(sceneCode(project, byHeading["INT. CALLE - DÍA"]), "3A");
  assert.equal(sceneCode(project, byHeading["INT. PASILLO - DÍA"]), "2A");
  assert.deepEqual([day("COCINA"), day("CALLE")], [0, 1]);
  assert.deepEqual(unscheduledIds(project, normalizePlan(project.modules[MODULE])), [byHeading["INT. PASILLO - DÍA"].id]);
});
