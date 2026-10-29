import { test } from "node:test";
import assert from "node:assert/strict";
import { createProjectStore, memoryBackend, projectIdFromUrl, usedModules } from "./projectStore.js";

test("crea, lista y recupera proyectos v2", async () => {
  const store = createProjectStore(memoryBackend());
  const first = await store.createProject({ title: "El robo" });
  const second = await store.createProject({ title: "La huida" });
  assert.equal(first.schemaVersion, 2);
  assert.equal((await store.getProject(first.id)).work.title, "El robo");
  await store.saveProject({ ...first, work: { ...first.work, title: "El gran robo" } });
  const titles = (await store.listProjects()).map((project) => project.work.title);
  assert.deepEqual(titles.sort(), ["El gran robo", "La huida"].sort());
  assert.equal((await store.listProjects())[0].id, first.id);
  await store.deleteProject(second.id);
  assert.equal(await store.getProject(second.id), null);
});

test("cada app solo cambia su apartado", async () => {
  const store = createProjectStore(memoryBackend());
  const project = await store.createProject({ title: "Corto" });
  await store.saveModuleData(project.id, "TRAMA", { screenplay: ["FADE IN"] });
  await store.saveModuleData(project.id, "SET", { stages: [] , plans: [1] });
  const saved = await store.getProject(project.id);
  assert.deepEqual(saved.modules.TRAMA, { screenplay: ["FADE IN"] });
  assert.deepEqual(usedModules(saved).sort(), ["SET", "TRAMA"]);
  await assert.rejects(store.saveModuleData("prj_no", "SET", {}));
});

test("lee el id del proyecto de la dirección", () => {
  assert.equal(projectIdFromUrl("http://localhost/modules/SET/dist/app.html?proyecto=prj_1"), "prj_1");
  assert.equal(projectIdFromUrl("http://localhost/modules/SET/dist/app.html"), null);
});
