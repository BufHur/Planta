// Numeración de escenas a elegir (work.sceneNumbering, decidido en TRAMA): ORDEN enseña el número
// con sceneLabel(…, "production") en todas partes y no ordena nunca por el texto del número.
import test from "node:test";
import assert from "node:assert/strict";
import { createStudioProject } from "../../../core/shared-data/studioProject.js";
import { createDay, emptyPlan, normalizePlan, scriptOrder, sceneInfo, sheetNumber } from "./plan.js";
import { parseSceneLabel } from "./scenes.js";

// Guion con 3 secuencias: la 2 tiene dos escenas (la B es una escena insertada con numeración bloqueada).
function guion(numbering) {
  const project = createStudioProject({ title: "Casa" });
  project.work.sceneNumbering = numbering;
  project.sequences = [1, 2, 3].map((number, order) => ({ id: `seq${number}`, number: String(number), title: "", order, status: "active" }));
  const scene = (id, sequenceId, letter, order) => ({ id, sequenceId, letter, order, heading: id, locationId: null, characterIds: [], status: "active" });
  project.scenes = [scene("a", "seq1", "A", 0), scene("b", "seq2", "A", 1), scene("c", "seq2", "B", 2), scene("d", "seq3", "A", 3)];
  return project;
}
const labels = (project) => project.scenes.map((scene) => sceneInfo(project, scene.id).code);

test("lo que enseña ORDEN en cada modo de numeración", () => {
  assert.deepEqual(labels(guion("sequences")), ["1A", "2A", "2B", "3A"]);
  assert.deepEqual(labels(guion("scenes")), ["1", "2", "2A", "3"]);
  // Sin números en el guion, producción los enseña igualmente (1, 2, 2A, 3): nunca vacío.
  assert.deepEqual(labels(guion("none")), ["1", "2", "2A", "3"]);
  // La escena sin secuencia no sale vacía.
  const loose = guion("scenes");
  loose.scenes.push({ id: "x", sequenceId: null, letter: "A", order: 4, heading: "x", characterIds: [], status: "active" });
  assert.equal(sceneInfo(loose, "x").code, "—");
  // El código interno sigue siendo el mismo en todos los modos.
  assert.deepEqual(guion("scenes").scenes.map((scene) => sceneInfo(guion("scenes"), scene.id).internalCode), ["1A", "2A", "2B", "3A"]);
});

test("lo que se escribe en la casilla del número se entiende tal como se ve", () => {
  const sequences = guion("sequences");
  assert.deepEqual(parseSceneLabel(sequences, "3B"), { number: "3", letter: "B" });
  assert.deepEqual(parseSceneLabel(sequences, "3"), { number: "3", letter: "A" });
  const scenes = guion("scenes");
  assert.deepEqual(parseSceneLabel(scenes, "3"), { number: "3", letter: "A" });
  assert.deepEqual(parseSceneLabel(scenes, "3A"), { number: "3", letter: "B" });
  assert.deepEqual(parseSceneLabel(guion("none"), "2b"), { number: "2", letter: "C" });
  assert.equal(parseSceneLabel(scenes, "tres"), null);
  assert.equal(parseSceneLabel(scenes, ""), null);
  // Ida y vuelta: lo que se ve se puede volver a escribir y da la misma escena.
  scenes.scenes.forEach((scene) => {
    const parsed = parseSceneLabel(scenes, sceneInfo(scenes, scene.id).code);
    assert.deepEqual(parsed, { number: scenes.sequences.find((item) => item.id === scene.sequenceId).number, letter: scene.letter });
  });
});

test("el orden es el del guion, no el del texto del número", () => {
  // Con la secuencia 10, el texto «10» va antes que «2»; el orden real no.
  const project = guion("scenes");
  project.sequences.push({ id: "seq10", number: "10", title: "", order: 3, status: "active" });
  project.scenes.push({ id: "e", sequenceId: "seq10", letter: "A", order: 4, heading: "e", characterIds: [], status: "active" });
  assert.deepEqual(scriptOrder(project).map((scene) => scene.id), ["a", "b", "c", "d", "e"]);
  assert.ok(["10", "2"].sort()[0] === "10"); // por texto saldría mal: por eso no se usa
  // Una escena nueva insertada con una letra «de más» (2B) se ordena por su orden de guion.
  const moved = guion("scenes");
  moved.scenes.find((scene) => scene.id === "c").order = 1.5;
  moved.scenes.find((scene) => scene.id === "b").order = 1.2;
  assert.deepEqual(scriptOrder(moved).map((scene) => scene.id), ["a", "b", "c", "d"]);
  assert.equal(sheetNumber(moved, "d"), "04");
  // El plan agrupa por jornada sin mirar el número.
  const plan = normalizePlan({ ...emptyPlan(), days: [createDay({ sceneIds: ["d", "a"] })] });
  assert.deepEqual(plan.days[0].sceneIds, ["d", "a"]);
});
