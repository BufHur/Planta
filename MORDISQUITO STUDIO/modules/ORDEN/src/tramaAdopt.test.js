// Cuando TRAMA abre un proyecto empezado en ORDEN, adopta sus escenas sin cambiarles el id y manda
// en páginas, página del guion y día de ficción (pisa lo que ORDEN rellenó). El plan de ORDEN no
// pierde nada: sigue apuntando a las mismas escenas.
import test from "node:test";
import assert from "node:assert/strict";
import { createStudioProject, importModuleData, sceneCode, setModuleData } from "../../../core/shared-data/studioProject.js";
import { canEditPages, scenePages, setScenePages } from "./contract.js";
import { MODULE, createDay, emptyPlan, normalizePlan, unscheduledIds } from "./plan.js";
import { addScene, canEditScene } from "./scenes.js";

test("TRAMA adopta una escena creada en ORDEN y el plan la conserva", () => {
  let project = createStudioProject({ title: "Sin guion" });
  let sceneId;
  ({ project, sceneId } = addScene(project, { location: "Cocina", characters: "Ana", number: "3", letter: "A" }));
  project = setScenePages(project, sceneId, 10);
  project = setModuleData(project, MODULE, normalizePlan({ ...emptyPlan(), days: [createDay({ sceneIds: [sceneId] })] }));
  assert.equal(canEditScene(project, sceneId), true);

  // TRAMA guarda su guion: adopta la escena por id, con su secuencia, letra B y sus páginas.
  const { project: adopted, report } = importModuleData(project, "TRAMA", {
    complete: false,
    sequences: [{ ref: "seq3", number: "3" }],
    scenes: [{ ref: "esc3b", id: sceneId, sequenceRef: "seq3", letter: "B", heading: "INT. COCINA - DÍA", intExt: "INT.", timeOfDay: "DÍA", pageEighths: 12, pageRange: "5-6", storyDay: "2" }],
  });

  const scene = adopted.scenes.find((item) => item.id === sceneId);
  assert.ok(report.adopted.some((entry) => entry.id === sceneId));
  assert.equal(scene.provisional, false);
  assert.equal(sceneCode(adopted, scene), "3B");
  assert.equal(scenePages(adopted, sceneId), 12);
  assert.equal(scene.storyDay, "2");
  assert.equal(scene.filledBy?.pageEighths, undefined);
  // Ahora la escena es de TRAMA: ORDEN ya no la edita ni pisa sus páginas.
  assert.equal(canEditScene(adopted, sceneId), false);
  assert.equal(canEditPages(adopted, sceneId), false);
  // El plan sigue igual: la escena está en su jornada, no vuelve a «Sin jornada».
  const plan = normalizePlan(adopted.modules[MODULE]);
  assert.deepEqual(plan.days[0].sceneIds, [sceneId]);
  assert.equal(unscheduledIds(adopted, plan).includes(sceneId), false);
});
