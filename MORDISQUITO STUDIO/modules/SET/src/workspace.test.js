import test from "node:test";
import assert from "node:assert/strict";
import { createObject, createProject, createWall, normalizeProject } from "./projectModel.js";
import { activatePlan, addPlan, applyMetadata, commitWorkspace, duplicatePlan, groupPlans, metadataForPlan, objectScope, planLabel, removePlan } from "./workspace.js";
import { importModuleData } from "../../../core/shared-data/studioProject.js";

const metadata = { workTitle: "La noche del robo", sequenceNumber: "3", sequenceTitle: "El robo", sceneLetter: "b", setName: "Comisaría", intExt: "INT.", timeOfDay: "DÍA", production: "Mordisquito", author: "Juan", shootingDate: "2026-11-12", notes: "" };
const scene = () => {
  const wall = createWall("fixed", { x1: 0, y1: 0, x2: 400, y2: 0 });
  const desk = createObject("prop", "Mesa", { propKind: "table-rectangular" });
  const suitcase = createObject("prop", "Maleta", { scope: "plan" });
  const lucia = createObject("person", "Lucía");
  const camera = createObject("camera", "CAM 1", { trackingTargetId: lucia.id });
  return { wall, desk, suitcase, lucia, camera, objects: [wall, desk, suitcase, lucia, camera] };
};

test("muros, puertas, ventanas, rótulos y muebles son del escenario; lo demás, de la escena", () => {
  const { wall, desk, suitcase, lucia, camera } = scene();
  assert.deepEqual([wall, desk, suitcase, lucia, camera].map(objectScope), ["set", "set", "plan", "plan", "plan"]);
  assert.equal(objectScope(createObject("text", "Estancia", { textRole: "room" })), "set");
  assert.equal(objectScope(createObject("text", "Nota")), "plan");
});

test("un proyecto de una planta se convierte en un escenario con una escena", () => {
  const { objects } = scene();
  const project = normalizeProject({ objects, scene: "Antiguo", metadata });
  const { workspace } = project;
  assert.equal(workspace.plans.length, 1);
  assert.equal(planLabel(workspace, workspace.plans[0]), "ESC. 3B");
  assert.equal(workspace.studio.locations[0].name, "Comisaría");
  assert.equal(workspace.studio.scenes[0].provisional, true);
  assert.deepEqual(metadataForPlan(workspace, workspace.plans[0]), { ...metadata, sceneLetter: "B" });
  assert.equal(project.metadata.setName, "Comisaría");
});

test("una escena nueva en el mismo escenario hereda su arquitectura, no sus personajes", () => {
  const { objects, wall, desk, lucia } = scene();
  const project = normalizeProject({ objects, metadata });
  const committed = commitWorkspace(project.workspace, project);
  const location = committed.studio.locations[0];
  const added = addPlan(committed, { locationId: location.id });
  const { active } = activatePlan(added.workspace, added.planId);
  assert.deepEqual(active.objects.map((object) => object.id), [wall.id, desk.id]);
  assert.equal(active.metadata.setName, "Comisaría");
  assert.ok(!active.objects.some((object) => object.id === lucia.id));
});

test("al volver a una escena se recupera su planta y los cambios del escenario llegan a todas", () => {
  const { objects, wall, lucia } = scene();
  const project = normalizeProject({ objects, metadata });
  const firstPlanId = project.workspace.activePlanId;
  const added = addPlan(commitWorkspace(project.workspace, project), { locationId: project.workspace.studio.locations[0].id });
  // En la segunda escena se alarga el muro y se añade a Toni.
  const second = activatePlan(added.workspace, added.planId);
  const toni = createObject("person", "Toni");
  const edited = second.active.objects.map((object) => (object.id === wall.id ? { ...object, x2: 800 } : object)).concat(toni);
  const back = activatePlan(commitWorkspace(second.workspace, { ...second.active, objects: edited }), firstPlanId);
  assert.equal(back.active.objects.find((object) => object.id === wall.id).x2, 800);
  assert.ok(back.active.objects.some((object) => object.id === lucia.id));
  assert.ok(!back.active.objects.some((object) => object.id === toni.id));
});

test("renombrar el escenario lo cambia en todas sus escenas; la secuencia se crea al numerarla", () => {
  const project = normalizeProject({ objects: [], metadata });
  const added = addPlan(project.workspace, { locationId: project.workspace.studio.locations[0].id });
  const renamed = applyMetadata(added.workspace, added.planId, { ...metadata, setName: "Comisaría central", sequenceNumber: "7", sceneLetter: "a" });
  assert.equal(renamed.studio.locations.length, 1);
  assert.deepEqual(renamed.plans.map((plan) => metadataForPlan(renamed, plan).setName), ["Comisaría central", "Comisaría central"]);
  assert.deepEqual(renamed.plans.map((plan) => planLabel(renamed, plan)), ["ESC. 3B", "ESC. 7A"]);
});

test("agrupa las escenas por escenario o por secuencia en orden de guion", () => {
  let workspace = normalizeProject({ objects: [], metadata }).workspace;
  const banco = addPlan(workspace, { locationName: "Banco" });
  workspace = applyMetadata(banco.workspace, banco.planId, { ...metadata, setName: "Banco", sequenceNumber: "3", sceneLetter: "A" });
  const huida = addPlan(workspace, { locationId: workspace.studio.locations.find((location) => location.name === "Banco").id });
  workspace = applyMetadata(huida.workspace, huida.planId, { ...metadata, setName: "Banco", sequenceNumber: "4", sequenceTitle: "La huida", sceneLetter: "A" });
  const byLocation = groupPlans(workspace, "location").map((group) => [group.title, group.plans.map((plan) => planLabel(workspace, plan))]);
  assert.deepEqual(byLocation, [["Comisaría", ["ESC. 3B"]], ["Banco", ["ESC. 3A", "ESC. 4A"]]]);
  const bySequence = groupPlans(workspace, "sequence").map((group) => [group.title, group.plans.map((plan) => planLabel(workspace, plan))]);
  assert.deepEqual(bySequence, [["Secuencia 3 · El robo", ["ESC. 3A", "ESC. 3B"]], ["Secuencia 4 · La huida", ["ESC. 4A"]]]);
});

test("duplicar y quitar escenas; siempre queda una", () => {
  const { objects, lucia, camera } = scene();
  const project = normalizeProject({ objects, metadata });
  const committed = commitWorkspace(project.workspace, project);
  const copy = duplicatePlan(committed, committed.activePlanId);
  const plan = copy.workspace.plans.find((item) => item.id === copy.planId);
  const copiedCamera = plan.objects.find((object) => object.type === "camera");
  assert.notEqual(copiedCamera.id, camera.id);
  assert.equal(copiedCamera.trackingTargetId, plan.objects.find((object) => object.type === "person").id);
  assert.notEqual(copiedCamera.trackingTargetId, lucia.id);
  const removed = removePlan(copy.workspace, committed.activePlanId);
  assert.equal(removed.plans.length, 1);
  assert.equal(removed.activePlanId, copy.planId);
  assert.equal(removePlan(removed, copy.planId).plans.length, 1);
});

test("al guardar, la planta activa y su escenario no se duplican en el archivo y se recuperan al abrir", () => {
  const { objects, wall, lucia } = scene();
  const project = normalizeProject({ objects, metadata });
  const added = addPlan(commitWorkspace(project.workspace, project), { locationName: "Banco" });
  const saved = createProject(project.objects, project.viewport, "Robo", project.timeline, project.metadata, [], [], added.workspace);
  const activePlan = saved.workspace.plans.find((plan) => plan.id === saved.workspace.activePlanId);
  assert.equal(activePlan.objects, null);
  const reopened = normalizeProject(JSON.parse(JSON.stringify(saved)));
  assert.equal(reopened.workspace.plans.length, 2);
  assert.deepEqual(reopened.objects.map((object) => object.id), objects.map((object) => object.id));
  const plan = reopened.workspace.plans.find((item) => item.id === reopened.workspace.activePlanId);
  assert.ok(plan.objects.some((object) => object.id === lucia.id));
  assert.ok(reopened.workspace.sets[0].objects.some((object) => object.id === wall.id));
});

test("si el guion de TRAMA adopta la escena, SET ya no cambia sus datos de escena", () => {
  const project = normalizeProject({ objects: [], metadata });
  const { project: studio } = importModuleData(project.workspace.studio, "TRAMA", {
    sequences: [{ ref: "s3", number: "3", title: "El robo" }],
    locations: [{ ref: "c", name: "Comisaría" }],
    scenes: [{ ref: "b2", sequenceRef: "s3", letter: "B", locationRef: "c", intExt: "INT.", timeOfDay: "NOCHE" }],
  });
  const workspace = { ...project.workspace, studio };
  const planId = workspace.activePlanId;
  assert.equal(metadataForPlan(workspace, workspace.plans[0]).timeOfDay, "NOCHE", "la planta sigue enlazada a la escena adoptada");
  const edited = applyMetadata(workspace, planId, { ...metadata, timeOfDay: "DÍA", workTitle: "Otro título" });
  assert.equal(metadataForPlan(edited, edited.plans[0]).timeOfDay, "NOCHE");
  assert.equal(edited.studio.work.title, "Otro título");
});

test("al abrir un archivo se comprueban también las escenas que no están activas", () => {
  const project = normalizeProject({ objects: [], metadata });
  const added = addPlan(commitWorkspace(project.workspace, project), { locationName: "Banco" });
  const saved = JSON.parse(JSON.stringify(createProject([], project.viewport, "Robo", project.timeline, project.metadata, [], [], added.workspace)));
  const other = saved.workspace.plans.find((plan) => plan.id !== saved.workspace.activePlanId);
  other.objects = [{ id: "img", type: "image", name: "Foto", x: 0, y: 0, width: 10, height: 10, src: "https://example.com/foto.png" }];
  assert.throws(() => normalizeProject(saved), /imágenes del proyecto/);
});

test("la etiqueta de cada escena en la lista sigue la numeración elegida en TRAMA", () => {
  const { workspace } = normalizeProject({ objects: [], metadata });
  const withNumbering = (sceneNumbering) => ({ ...workspace, studio: { ...workspace.studio, work: { ...workspace.studio.work, sceneNumbering } } });
  const label = (view) => planLabel(view, view.plans[0]);
  // La escena guardada por dentro es 3B (secuencia 3, letra B).
  assert.equal(label(withNumbering("sequences")), "ESC. 3B");
  assert.equal(label(withNumbering("scenes")), "ESC. 3A");
  // Sin numerar en el guion, SET y sus hojas siempre enseñan un número.
  assert.equal(label(withNumbering("none")), "ESC. 3A");
});
