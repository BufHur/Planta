import test from "node:test";
import assert from "node:assert/strict";
import { createStudioProject, sceneCode } from "../../../core/shared-data/studioProject.js";
import { addScene, removeScene, sceneForm, updateScene } from "./scenes.js";

test("crear un plan desde cero con escenas provisionales", () => {
  let project = createStudioProject({ title: "Sin guion" });
  let first;
  ({ project, sceneId: first } = addScene(project, { location: "Cocina", characters: "Ana, Luis" }));
  let second;
  ({ project, sceneId: second } = addScene(project, { location: "cocina", characters: "ana", timeOfDay: "NOCHE" }));
  assert.equal(project.locations.length, 1);
  assert.equal(project.characters.length, 2);
  assert.equal(sceneCode(project, project.scenes[0]), "1A");
  assert.equal(sceneCode(project, project.scenes[1]), "2A");
  assert.equal(project.scenes[1].heading, "INT. COCINA - NOCHE");
  assert.ok(project.scenes.every((scene) => scene.provisional && scene.origin.module === "ORDEN"));

  project = updateScene(project, first, { characters: "Ana", location: "Calle", number: "2", letter: "b" });
  assert.equal(sceneCode(project, project.scenes[0]), "2B");
  assert.deepEqual(project.characters.map((item) => item.name), ["ANA"]);
  assert.deepEqual(project.locations.map((item) => item.name).sort(), ["CALLE", "COCINA"]);
  assert.equal(project.sequences.length, 1);
  assert.equal(sceneForm(project, project.scenes[0]).characters, "ANA");

  project = removeScene(project, second);
  assert.deepEqual(project.locations.map((item) => item.name), ["CALLE"]);
});

test("las escenas del guion no se tocan", () => {
  const project = createStudioProject();
  project.scenes = [{ id: "s1", provisional: false, characterIds: [], status: "active" }];
  assert.equal(updateScene(project, "s1", { summary: "x" }), project);
  assert.equal(removeScene(project, "s1"), project);
});

test("casilla de personaje: meter y sacar", async () => {
  const { toggleCharacter } = await import("./scenes.js");
  let project = createStudioProject();
  let a, b;
  ({ project, sceneId: a } = addScene(project, { characters: "Ana, Luis" }));
  ({ project, sceneId: b } = addScene(project, {}));
  const luis = project.characters.find((item) => item.name === "LUIS").id;
  project = toggleCharacter(project, b, luis);
  assert.equal(project.scenes[1].characterIds.length, 1);
  project = toggleCharacter(project, a, luis);
  assert.ok(project.characters.some((item) => item.id === luis));
  project = toggleCharacter(project, b, luis);
  assert.ok(!project.characters.some((item) => item.id === luis));
});
