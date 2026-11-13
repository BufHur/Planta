import test from "node:test";
import assert from "node:assert/strict";
import { normalizeSceneInfo, sceneCode, sceneHeading, sceneTimeLabel, sequenceLabel } from "./sceneInfo.js";
import { normalizeProject } from "./projectModel.js";

test("la escena se numera con la secuencia y una letra", () => {
  const info = { sequenceNumber: "3", sequenceTitle: "El robo", sceneLetter: "b", setName: "Comisaría", intExt: "INT.", timeOfDay: "DÍA" };
  assert.equal(sceneCode(info), "ESC. 3B");
  assert.equal(sequenceLabel(info), "Secuencia 3 · El robo");
  assert.equal(sceneTimeLabel(info), "INT. DÍA");
  assert.equal(sceneHeading(info), "ESC. 3B · Comisaría · INT. DÍA");
  assert.equal(sceneCode({}), "");
  assert.equal(sceneHeading({ setName: "Banco" }), "Banco");
});

test("los proyectos guardan obra y escena y los antiguos se abren con los campos vacíos", () => {
  assert.deepEqual(normalizeSceneInfo({ workTitle: "Obra", extra: 1 }), { workTitle: "Obra", sequenceNumber: "", sequenceTitle: "", sceneLetter: "", setName: "", intExt: "", timeOfDay: "" });
  const project = normalizeProject({ scene: "Antiguo", metadata: { production: "P" }, objects: [] });
  assert.equal(project.metadata.production, "P");
  assert.equal(project.metadata.setName, "");
});

test("si la escena está en el proyecto común, manda el número de la numeración elegida", () => {
  const info = { sequenceNumber: "3", sceneLetter: "B" };
  assert.equal(sceneCode(info, "3A"), "ESC. 3A");
  assert.equal(sceneCode(info, "2"), "ESC. 2");
  assert.equal(sceneCode(info, ""), "");
  assert.equal(sceneHeading({ ...info, setName: "Salón", intExt: "INT.", timeOfDay: "DÍA" }, "7"), "ESC. 7 · Salón · INT. DÍA");
  assert.equal(sceneCode(info), "ESC. 3B");
});
