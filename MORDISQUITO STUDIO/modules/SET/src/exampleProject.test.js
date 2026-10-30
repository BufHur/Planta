import test from "node:test";
import assert from "node:assert/strict";
import { createExampleProject } from "./exampleProject.js";
import { shotListRows } from "./equipment.js";
import { createProject, normalizeProject } from "./projectModel.js";

test("el ejemplo trae una escena completa y coherente para enseñar SET", () => {
  const project = createExampleProject();
  const rows = shotListRows(project.objects, project.actionAxes);
  assert.deepEqual(rows.map((row) => [row.number, row.inFrame, row.axisWarning]), [["1", "Lucía, Toni", ""], ["2", "Lucía", ""], ["3", "Toni", ""]]);
  assert.ok(project.objects.filter((object) => object.type === "door" || object.type === "window").every((object) => object.wallId), "puerta y ventana van en sus muros");
  assert.equal(project.objects.find((object) => object.name === "Lucía").positions.length, 2);
  assert.equal(project.actionAxes.length, 1);
  assert.equal(project.metadata.setName, "Salón");
  assert.equal(project.workspace.plans.length, 1);
});

test("el ejemplo se guarda y se vuelve a abrir igual", () => {
  const project = createExampleProject();
  const saved = createProject(project.objects, project.viewport, project.scene, project.timeline, project.metadata, project.layerFolders, project.actionAxes, project.workspace);
  const reopened = normalizeProject(JSON.parse(JSON.stringify(saved)));
  assert.deepEqual(reopened.objects.map((object) => object.id), project.objects.map((object) => object.id));
  assert.equal(reopened.metadata.sequenceTitle, "La cena");
});
