import test from "node:test";
import assert from "node:assert/strict";
import {
  LEGACY_SCHEMA_V1,
  createStudioProject,
  importModuleData,
  normalizeStudioProject,
  sceneCode,
  scenesByLocation,
  setModuleData,
} from "./studioProject.js";

// Guion de TRAMA con dos secuencias: el robo en el banco y la comisaría.
const tramaScript = (overrides = {}) => ({
  work: { title: "La noche del robo" },
  sequences: [
    { ref: "seq-1", number: "3", title: "El robo" },
    { ref: "seq-2", number: "4", title: "La huida" },
  ],
  locations: [{ ref: "banco", name: "Banco" }, { ref: "comisaria", name: "Comisaría" }],
  characters: [{ ref: "lucia", name: "Lucía" }, { ref: "toni", name: "Toni" }],
  scenes: [
    { ref: "b1", sequenceRef: "seq-1", letter: "A", locationRef: "banco", intExt: "INT.", timeOfDay: "DÍA", characterRefs: ["lucia", "toni"] },
    { ref: "b2", sequenceRef: "seq-1", letter: "B", locationRef: "comisaria", intExt: "INT.", timeOfDay: "DÍA", characterRefs: ["lucia"] },
    { ref: "b3", sequenceRef: "seq-2", letter: "A", locationRef: "banco", intExt: "EXT.", timeOfDay: "NOCHE", characterRefs: ["toni"] },
  ],
  ...overrides,
});

test("los ids son estables: renombrar o renumerar no los cambia", () => {
  const first = importModuleData(createStudioProject(), "TRAMA", tramaScript());
  const lucia = first.project.characters.find((item) => item.name === "Lucía");
  const scene = first.project.scenes.find((item) => item.origin.ref === "b2");
  assert.match(lucia.id, /^chr_[a-z0-9]+$/);
  assert.equal(sceneCode(first.project, scene), "3B");

  const renamed = tramaScript();
  renamed.characters[0] = { ref: "lucia", name: "Lucía Martín" };
  renamed.sequences[0] = { ref: "seq-1", number: "5", title: "El robo" };
  const second = importModuleData(first.project, "TRAMA", renamed).project;
  assert.equal(second.characters.find((item) => item.id === lucia.id).name, "Lucía Martín");
  assert.equal(sceneCode(second, second.scenes.find((item) => item.id === scene.id)), "5B");
});

test("reimportar conserva lo de otros módulos y marca las escenas desaparecidas sin borrarlas", () => {
  const { project } = importModuleData(createStudioProject(), "TRAMA", tramaScript());
  const comisaria = project.scenes.find((item) => item.origin.ref === "b2");
  const withPlans = setModuleData(project, "SET", { plans: [{ id: "plan-1", sceneId: comisaria.id }] });
  const shorter = tramaScript({ scenes: tramaScript().scenes.filter((scene) => scene.ref !== "b2") });
  const result = importModuleData(withPlans, "TRAMA", shorter);
  const kept = result.project.scenes.find((item) => item.id === comisaria.id);
  assert.equal(kept.status, "missing");
  assert.deepEqual(result.report.missing, [{ kind: "scenes", id: comisaria.id }]);
  assert.deepEqual(result.project.modules.SET.plans, [{ id: "plan-1", sceneId: comisaria.id }]);
  // Si vuelve al guion, recupera su id y deja de estar desaparecida.
  const back = importModuleData(result.project, "TRAMA", tramaScript());
  assert.equal(back.project.scenes.find((item) => item.id === comisaria.id).status, "active");
  assert.deepEqual(back.report.restored, [{ kind: "scenes", id: comisaria.id }]);
});

test("SET suelta crea escenas provisionales y TRAMA las adopta sin cambiar sus ids", () => {
  const alone = importModuleData(createStudioProject({ title: "Corto" }), "SET", {
    sequences: [{ ref: "s3", number: "3", title: "Robo" }],
    locations: [{ ref: "l1", name: "comisaria" }],
    scenes: [{ ref: "e1", sequenceRef: "s3", letter: "b", locationRef: "l1", intExt: "INT." }],
    data: { plans: [{ id: "plan-1", sceneRef: "e1" }] },
  });
  const provisional = alone.project.scenes[0];
  assert.equal(provisional.provisional, true);
  assert.equal(alone.refs.scenes.e1, provisional.id);

  const adopted = importModuleData(alone.project, "TRAMA", tramaScript());
  const scene = adopted.project.scenes.find((item) => item.id === provisional.id);
  assert.equal(scene.provisional, false);
  assert.deepEqual(scene.origin, { module: "TRAMA", ref: "b2" });
  assert.equal(adopted.project.locations.filter((item) => item.name === "Comisaría").length, 1, "la localización se reconoce por nombre");
  assert.equal(adopted.project.scenes.length, 3);
  assert.ok(adopted.report.adopted.some((entry) => entry.id === provisional.id));
  assert.deepEqual(adopted.project.modules.SET, { plans: [{ id: "plan-1", sceneRef: "e1" }] });
});

test("un módulo que no es dueño no modifica los datos del dueño", () => {
  const { project } = importModuleData(createStudioProject(), "TRAMA", tramaScript());
  const result = importModuleData(project, "SET", { characters: [{ ref: "x", name: "Lucía", aliases: ["Lu"] }] });
  const lucia = result.project.characters.find((item) => item.name === "Lucía");
  assert.deepEqual(lucia.aliases, []);
  assert.equal(result.report.ignored.length, 1);
});

test("las escenas se agrupan por escenario en orden de guion para el plan de rodaje", () => {
  const { project } = importModuleData(createStudioProject(), "TRAMA", tramaScript());
  const groups = scenesByLocation(project).map(({ location, scenes }) => [location.name, scenes.map((scene) => sceneCode(project, scene))]);
  assert.deepEqual(groups, [["Banco", ["3A", "4A"]], ["Comisaría", ["3B"]]]);
});

test("migra la v1: ids nuevos, el antiguo como origen y cada escena en su secuencia provisional", () => {
  const v1 = {
    schemaVersion: LEGACY_SCHEMA_V1,
    sourceModule: "TRAMA",
    project: { title: "Antiguo" },
    scenes: [{ id: "scene-012", number: 12, heading: "INT. COCINA - NOCHE", setting: "INT.", locationId: "location-cocina", timeOfDay: "NOCHE", characterIds: ["character-ana"], source: { module: "TRAMA", blockId: "blk-9" } }],
    characters: [{ id: "character-ana", name: "Ana" }],
    locations: [{ id: "location-cocina", name: "Cocina", settingTypes: ["INT."] }],
    screenplay: { blocks: [] },
  };
  const project = normalizeStudioProject(v1);
  assert.equal(project.schemaVersion, 2);
  assert.equal(project.work.title, "Antiguo");
  const [scene] = project.scenes;
  assert.match(scene.id, /^scn_/);
  assert.deepEqual(scene.origin, { module: "TRAMA", ref: "blk-9" });
  assert.equal(sceneCode(project, scene), "12A");
  assert.equal(project.sequences[0].provisional, true);
  assert.deepEqual(scene.characterIds, [project.characters[0].id]);
  assert.equal(scene.locationId, project.locations[0].id);
  assert.deepEqual(project.modules.TRAMA, { screenplay: { blocks: [] } });
});

test("un proyecto v2 se normaliza conservando ids y apartados", () => {
  const { project } = importModuleData(createStudioProject({ title: "Obra" }), "TRAMA", tramaScript());
  const reopened = normalizeStudioProject(JSON.parse(JSON.stringify(setModuleData(project, "ORDEN", { days: [] }))));
  assert.equal(reopened.id, project.id);
  assert.deepEqual(reopened.scenes.map((item) => item.id), project.scenes.map((item) => item.id));
  assert.deepEqual(reopened.modules.ORDEN, { days: [] });
});

test("ORDEN escribe la dirección de una localización de TRAMA, pero no su nombre", () => {
  const { project } = importModuleData(createStudioProject(), "TRAMA", tramaScript());
  const { project: next, report } = importModuleData(project, "ORDEN", {
    locations: [{ ref: "x", name: "Banco", address: "Calle Mayor 1", kind: "natural" }],
  });
  const banco = next.locations.find((location) => location.name === "Banco");
  assert.equal(banco.address, "Calle Mayor 1");
  assert.equal(banco.kind, "natural");
  assert.equal(banco.provisional, false);
  assert.equal(report.updated.length, 1);
});

test("páginas y día de ficción: cualquiera los rellena si están vacíos; luego manda TRAMA", () => {
  const { project } = importModuleData(createStudioProject(), "TRAMA", tramaScript());
  const sceneRef = (letter, sequence) => ({ ref: `o-${sequence}${letter}`, sequenceRef: sequence, letter });
  let { project: next } = importModuleData(project, "ORDEN", {
    sequences: [{ ref: "seq-1", number: "3" }],
    scenes: [{ ...sceneRef("A", "seq-1"), storyDay: "1", pageEighths: 10, intExt: "EXT." }],
  });
  let scene = next.scenes.find((item) => item.letter === "A" && item.intExt === "INT.");
  assert.equal(scene.storyDay, "1");
  assert.equal(scene.pageEighths, 10);
  ({ project: next } = importModuleData(next, "ORDEN", {
    sequences: [{ ref: "seq-1", number: "3" }],
    scenes: [{ ...sceneRef("A", "seq-1"), storyDay: "2" }],
  }));
  assert.equal(next.scenes.find((item) => item.id === scene.id).storyDay, "2", "quien lo rellenó puede corregirlo");
  assert.deepEqual(next.scenes.find((item) => item.id === scene.id).filledBy, { storyDay: "ORDEN", pageEighths: "ORDEN" });
  ({ project: next } = importModuleData(next, "SET", {
    sequences: [{ ref: "seq-1", number: "3" }],
    scenes: [{ ref: "s", sequenceRef: "seq-1", letter: "A", storyDay: "9" }],
  }));
  assert.equal(next.scenes.find((item) => item.id === scene.id).storyDay, "2", "otro módulo no lo pisa");
  ({ project: next } = importModuleData(next, "TRAMA", tramaScript({
    scenes: tramaScript().scenes.map((item) => (item.ref === "b1" ? { ...item, storyDay: "3" } : item)),
  })));
  const final = next.scenes.find((item) => item.id === scene.id);
  assert.equal(final.storyDay, "3");
  assert.deepEqual(final.filledBy, { pageEighths: "ORDEN" }, "el dueño pisa y borra la anotación");
});

test("reparto y equipo viven en people, enlazados a los personajes", () => {
  const { project } = importModuleData(createStudioProject(), "TRAMA", tramaScript());
  const { project: next } = importModuleData(project, "ORDEN", {
    characters: [{ ref: "lucia", name: "Lucía" }],
    people: [
      { ref: "a1", kind: "reparto", name: "Ana Ruiz", characterRefs: ["lucia"], phone: "600000000" },
      { ref: "e1", kind: "equipo", name: "Leo", department: "Fotografía", role: "Foquista" },
    ],
  });
  const lucia = next.characters.find((character) => character.name === "Lucía");
  assert.deepEqual(next.people.find((person) => person.name === "Ana Ruiz").characterIds, [lucia.id]);
  assert.equal(next.people.find((person) => person.name === "Leo").provisional, false);
});

test("con id, el dueño adopta un dato que creó otra app aunque no coincidan número ni letra", () => {
  const { project } = importModuleData(createStudioProject(), "SET", {
    sequences: [{ ref: "q", number: "3" }],
    scenes: [{ ref: "s", sequenceRef: "q", letter: "B" }],
  });
  const sceneId = project.scenes[0].id;
  const { project: next, report } = importModuleData(project, "TRAMA", {
    sequences: [{ ref: "seq-1", number: "1" }],
    scenes: [{ ref: "blk-1", id: sceneId, sequenceRef: "seq-1", letter: "A", heading: "INT. COCINA - NOCHE" }],
  });
  const scene = next.scenes.find((item) => item.id === sceneId);
  assert.equal(next.scenes.filter((item) => item.status === "active").length, 1);
  assert.equal(scene.provisional, false);
  assert.deepEqual(scene.origin, { module: "TRAMA", ref: "blk-1" });
  assert.equal(report.adopted.length, 1);
});

test("B5: insertar una escena en el guion no pasa las identidades a la escena de al lado", () => {
  const script = (scenes) => ({
    sequences: scenes.map((name, index) => ({ ref: `seq-${index + 1}`, number: String(index + 1) })),
    locations: scenes.map((name) => ({ ref: name, name })),
    scenes: scenes.map((name, index) => ({ ref: `blk-${name}`, sequenceRef: `seq-${index + 1}`, letter: "A", locationRef: name })),
  });
  const { project } = importModuleData(createStudioProject(), "TRAMA", script(["CASA", "BAR", "CALLE"]));
  const before = Object.fromEntries(project.scenes.map((scene) => [scene.origin.ref, scene.id]));
  const { project: next } = importModuleData(project, "TRAMA", script(["CASA", "PASILLO", "BAR", "CALLE"]));
  const after = Object.fromEntries(next.scenes.filter((scene) => scene.status === "active").map((scene) => [scene.origin.ref, scene.id]));
  assert.equal(after["blk-CASA"], before["blk-CASA"]);
  assert.equal(after["blk-BAR"], before["blk-BAR"]);
  assert.equal(after["blk-CALLE"], before["blk-CALLE"]);
  assert.ok(!Object.values(before).includes(after["blk-PASILLO"]));
  assert.equal(next.scenes.filter((scene) => scene.status === "active").length, 4);
});

test("B5 (SET → TRAMA): insertar una escena entre dos escenas de SET no le quita la identidad a la segunda", () => {
  const { project } = importModuleData(createStudioProject(), "SET", {
    sequences: [{ ref: "q1", number: "1" }, { ref: "q2", number: "2" }],
    scenes: [{ ref: "s1", sequenceRef: "q1", letter: "A" }, { ref: "s2", sequenceRef: "q2", letter: "A" }],
  });
  const [first, second] = project.scenes.map((scene) => scene.id);
  const { project: next } = importModuleData(project, "TRAMA", {
    sequences: [{ ref: "a", number: "1" }, { ref: "n", number: "2" }, { ref: "b", number: "3" }],
    scenes: [
      { ref: "blk-1", id: first, sequenceRef: "a", letter: "A" },
      { ref: "blk-new", sequenceRef: "n", letter: "A" },
      { ref: "blk-2", id: second, sequenceRef: "b", letter: "A" },
    ],
  });
  const active = next.scenes.filter((scene) => scene.status === "active");
  assert.equal(active.length, 3);
  assert.equal(active.find((scene) => scene.origin.ref === "blk-1").id, first);
  assert.equal(active.find((scene) => scene.origin.ref === "blk-2").id, second);
  assert.ok(![first, second].includes(active.find((scene) => scene.origin.ref === "blk-new").id));
});

test("título corto de la escena: lo publica TRAMA, vacío por defecto, y otra app no lo cambia", () => {
  const { project } = importModuleData(createStudioProject(), "TRAMA", tramaScript({
    scenes: [{ ref: "b1", sequenceRef: "seq-1", letter: "A", locationRef: "banco", title: "Lucía espera" }, { ref: "b2", sequenceRef: "seq-1", letter: "B", locationRef: "comisaria" }],
  }));
  const [first, second] = project.scenes.filter((scene) => scene.status === "active");
  assert.equal(first.title, "Lucía espera");
  assert.equal(second.title, "");
  assert.equal(normalizeStudioProject(project).scenes.find((scene) => scene.id === first.id).title, "Lucía espera");
  const { project: fromSet } = importModuleData(project, "SET", { complete: false, scenes: [{ id: first.id, title: "Otro" }] });
  assert.equal(fromSet.scenes.find((scene) => scene.id === first.id).title, "Lucía espera");
});

test("TRAMA publica quién solo suena fuera de plano en cada escena (voiceOnlyIds)", () => {
  const { project } = importModuleData(createStudioProject(), "TRAMA", tramaScript({
    scenes: [{ ref: "b1", sequenceRef: "seq-1", letter: "A", locationRef: "banco", characterRefs: ["lucia", "toni"], voiceOnlyRefs: ["toni"] }],
  }));
  const toni = project.characters.find((character) => character.name === "Toni");
  assert.deepEqual(project.scenes.find((scene) => scene.status === "active").voiceOnlyIds, [toni.id]);
});

test("numeración de escenas: sin números, escenas (con insertadas 2A) y secuencias", async () => {
  const { sceneLabel, sceneNumbering } = await import("./studioProject.js");
  const { project } = importModuleData(createStudioProject(), "TRAMA", {
    sequences: [{ ref: "q1", number: "1" }, { ref: "q2", number: "2" }],
    scenes: [
      { ref: "a", sequenceRef: "q1", letter: "A" },
      { ref: "b", sequenceRef: "q2", letter: "A" },
      { ref: "c", sequenceRef: "q2", letter: "B" },
    ],
  });
  const [a, b, c] = project.scenes;
  assert.equal(sceneNumbering(project), "sequences");
  assert.deepEqual([a, b, c].map((scene) => sceneLabel(project, scene)), ["1A", "2A", "2B"]);
  const scenes = { ...project, work: { ...project.work, sceneNumbering: "scenes" } };
  assert.deepEqual([a, b, c].map((scene) => sceneLabel(scenes, scene)), ["1", "2", "2A"]);
  const none = { ...project, work: { ...project.work, sceneNumbering: "none" } };
  assert.equal(sceneLabel(none, a, "script"), "");
  assert.equal(sceneLabel(none, c, "production"), "2A");
  const simple = importModuleData(createStudioProject(), "TRAMA", { sequences: [{ ref: "q", number: "1" }], scenes: [{ ref: "a", sequenceRef: "q", letter: "A" }] }).project;
  assert.equal(sceneNumbering(simple), "scenes");
  assert.equal(sceneLabel(simple, simple.scenes[0]), "1");
});
