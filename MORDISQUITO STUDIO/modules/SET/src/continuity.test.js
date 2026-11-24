import test from "node:test";
import assert from "node:assert/strict";
import { createEntity, createStudioProject } from "../../../core/shared-data/studioProject.js";
import {
  addAsset, characterData, continuityBytes, copyCharacter, copySources, emptyContinuity, normalizeContinuity,
  ordenSuggestions, overBudget, patchCharacter, patchScene, pruneAssets,
} from "./continuity.js";

// Toni sale en 1A y 2A (día 1) y Lucía en 2A y 3A (día 2 la 3A), como «La cena».
function story() {
  let studio = createStudioProject({ title: "La cena", createdBy: "TRAMA" });
  const seq = (number, order) => createEntity("sequences", { number, order }, { module: "TRAMA" });
  const [s1, s2, s3] = [seq("1", 0), seq("2", 1), seq("3", 2)];
  const loc = createEntity("locations", { name: "Salón" }, { module: "TRAMA" });
  const toni = createEntity("characters", { name: "Toni" }, { module: "TRAMA" });
  const lucia = createEntity("characters", { name: "Lucía" }, { module: "TRAMA" });
  const scene = (sequence, order, characterIds, storyDay) => createEntity("scenes", { sequenceId: sequence.id, letter: "A", order, locationId: loc.id, characterIds, storyDay }, { module: "TRAMA" });
  const a1 = scene(s1, 0, [toni.id], "1");
  const a2 = scene(s2, 1, [toni.id, lucia.id], "1");
  const a3 = scene(s3, 2, [lucia.id], "2");
  studio = { ...studio, sequences: [s1, s2, s3], locations: [loc], characters: [toni, lucia], scenes: [a1, a2, a3] };
  return { studio, toni, lucia, a1, a2, a3 };
}

test("la continuidad vacía se normaliza y sobrevive a datos raros", () => {
  assert.deepEqual(normalizeContinuity(null), emptyContinuity());
  const messy = normalizeContinuity({ scenes: { x: { characters: { c: { wardrobe: "camisa azul", photos: ["a", 3] } }, props: [{ name: "Vela" }] } }, assets: { a: "data:x", b: 5 } });
  assert.deepEqual(messy.scenes.x.characters.c.photos, ["a"]);
  assert.equal(messy.scenes.x.props[0].name, "Vela");
  assert.deepEqual(Object.keys(messy.assets), ["a"]);
});

test("la ficha de un personaje se escribe por id de escena y de personaje", () => {
  const { toni, a1 } = story();
  const next = patchCharacter(emptyContinuity(), a1.id, toni.id, { wardrobe: "Camisa azul", state: "cansado" });
  assert.equal(characterData(next, a1.id, toni.id).wardrobe, "Camisa azul");
  assert.equal(characterData(next, "otra", toni.id).wardrobe, "");
});

test("«Igual que en…» solo ofrece escenas del mismo día de ficción donde sale el personaje", () => {
  const { studio, toni, lucia, a1, a2, a3 } = story();
  let continuity = patchCharacter(emptyContinuity(), a1.id, toni.id, { wardrobe: "Camisa azul" });
  continuity = patchCharacter(continuity, a3.id, lucia.id, { wardrobe: "Vestido rojo" });
  assert.deepEqual(copySources(studio, continuity, a2.id, toni.id).map((scene) => scene.id), [a1.id]);
  // Lucía en la 2A (día 1) no puede copiar de la 3A (día 2).
  assert.deepEqual(copySources(studio, continuity, a2.id, lucia.id), []);
  // Sin ficha en la escena de origen no hay nada que copiar.
  assert.deepEqual(copySources(studio, emptyContinuity(), a2.id, toni.id), []);
  const copied = copyCharacter(continuity, a2.id, toni.id, a1.id);
  assert.equal(characterData(copied, a2.id, toni.id).wardrobe, "Camisa azul");
  assert.equal(characterData(copied, a2.id, toni.id).sameAs, a1.id);
});

test("sin día de ficción no se ofrece copiar", () => {
  const { studio, toni, a1, a2 } = story();
  const bare = { ...studio, scenes: studio.scenes.map((scene) => ({ ...scene, storyDay: "" })) };
  const continuity = patchCharacter(emptyContinuity(), a1.id, toni.id, { wardrobe: "Camisa azul" });
  assert.deepEqual(copySources(bare, continuity, a2.id, toni.id), []);
});

test("el desglose de ORDEN se ofrece como sugerencia, sin escribir", () => {
  const { studio, toni, a1 } = story();
  const withOrden = { ...studio, modules: { ORDEN: { scenes: { [a1.id]: { elements: [
    { category: "wardrobe", name: "Camisa azul", characterId: toni.id },
    { category: "makeup", name: "Cicatriz en la ceja", characterId: toni.id },
    { category: "hair", name: "Pelo engominado", characterId: toni.id },
    { category: "props", name: "Llaves", characterId: toni.id },
  ] } } } } };
  assert.deepEqual(ordenSuggestions(withOrden, a1.id, toni.id), { wardrobe: ["Camisa azul"], makeup: ["Cicatriz en la ceja", "Pelo engominado"] });
  assert.deepEqual(ordenSuggestions(studio, a1.id, toni.id), { wardrobe: [], makeup: [] });
});

test("las fotos se guardan aparte, se comparten por id y se limpian si nadie las usa", () => {
  const { toni, a1, a2 } = story();
  let { continuity, id } = addAsset(emptyContinuity(), "data:image/jpeg;base64,AAAA");
  continuity = patchCharacter(continuity, a1.id, toni.id, { photos: [id] });
  continuity = copyCharacter(continuity, a2.id, toni.id, a1.id);
  assert.deepEqual(characterData(continuity, a2.id, toni.id).photos, [id]);
  assert.equal(Object.keys(pruneAssets(continuity).assets).length, 1);
  continuity = patchScene(continuity, a1.id, (scene) => ({ ...scene, characters: {} }));
  continuity = patchScene(continuity, a2.id, (scene) => ({ ...scene, characters: {} }));
  assert.equal(Object.keys(pruneAssets(continuity).assets).length, 0);
  assert.equal(continuityBytes({ assets: { a: "x".repeat(10) } }), 10);
  assert.equal(overBudget({ assets: { a: "x".repeat(21 * 1024 * 1024) } }), true);
});

test("el atrezo de la planta se trae a la lista, enlazado por id y sin duplicarse", async () => {
  const { missingPlanProps, addPlanProps, addManualProp, patchProp, removeProp, propIsOnPlan } = await import("./continuity.js");
  const objects = [{ id: "o1", type: "prop", name: "Vela" }, { id: "o2", type: "prop", name: "Copa" }, { id: "o3", type: "person", name: "Toni" }, { id: "o4", type: "prop", name: "Oculto", visible: false }];
  const { a1 } = story();
  assert.deepEqual(missingPlanProps(emptyContinuity(), a1.id, objects).map((object) => object.id), ["o1", "o2"]);
  let continuity = addPlanProps(emptyContinuity(), a1.id, objects);
  assert.deepEqual(continuity.scenes[a1.id].props.map((prop) => [prop.objectId, prop.name]), [["o1", "Vela"], ["o2", "Copa"]]);
  // Traerlos otra vez no duplica.
  assert.equal(addPlanProps(continuity, a1.id, objects), continuity);
  const vela = continuity.scenes[a1.id].props[0];
  continuity = patchProp(continuity, a1.id, vela.id, { start: "entera", end: "por la mitad" });
  continuity = addManualProp(continuity, a1.id);
  assert.equal(continuity.scenes[a1.id].props.length, 3);
  assert.equal(continuity.scenes[a1.id].props[0].end, "por la mitad");
  assert.equal(propIsOnPlan(vela, objects), true);
  assert.equal(propIsOnPlan(vela, []), false);
  assert.equal(propIsOnPlan(continuity.scenes[a1.id].props[2], []), true);
  continuity = removeProp(continuity, a1.id, vela.id);
  assert.equal(continuity.scenes[a1.id].props.length, 2);
});

test("cada plano (cámara) guarda su nota de raccord y sus fotos por su ref", async () => {
  const { shotRefOf, shotData, patchShot } = await import("./continuity.js");
  const { a1 } = story();
  const ref = shotRefOf("pln_1", "cam_1");
  assert.equal(ref, "pln_1:cam_1");
  assert.deepEqual(shotData(emptyContinuity(), a1.id, ref), { notes: "", photos: [] });
  let { continuity, id } = addAsset(emptyContinuity(), "data:image/jpeg;base64,BBBB");
  continuity = patchShot(continuity, a1.id, ref, { notes: "Levanta el vaso con la derecha; mira a cámara" });
  continuity = patchShot(continuity, a1.id, ref, { photos: [id] });
  assert.equal(shotData(continuity, a1.id, ref).notes, "Levanta el vaso con la derecha; mira a cámara");
  assert.deepEqual(shotData(continuity, a1.id, ref).photos, [id]);
  // La foto del plano cuenta como usada: no se limpia.
  assert.equal(Object.keys(pruneAssets(continuity).assets).length, 1);
  // Otro plano no se mezcla.
  assert.equal(shotData(continuity, a1.id, shotRefOf("pln_1", "cam_2")).notes, "");
});

test("avisos: vestuario distinto el mismo día, ficha que falta y «cambio intencionado»", async () => {
  const { continuityWarnings, acceptWarning, unacceptWarning } = await import("./continuity.js");
  const { studio, toni, lucia, a1, a2, a3 } = story();
  // Toni lleva camisa azul en la 1A y en la 2A (mismo día): sin aviso.
  let continuity = patchCharacter(emptyContinuity(), a1.id, toni.id, { wardrobe: "Camisa azul" });
  continuity = patchCharacter(continuity, a2.id, toni.id, { wardrobe: "camisa AZUL" });
  assert.deepEqual(continuityWarnings(studio, continuity, a2.id).filter((warning) => warning.kind === "wardrobe"), []);
  // Cambia la camisa en la 2A: aviso con la escena anterior y la prenda.
  continuity = patchCharacter(continuity, a2.id, toni.id, { wardrobe: "Camisa roja" });
  const [warning] = continuityWarnings(studio, continuity, a2.id).filter((item) => item.kind === "wardrobe");
  assert.equal(warning.message, "¿Seguro? En la 1 Toni llevaba Camisa azul.");
  assert.equal(warning.accepted, false);
  // «Cambio intencionado» lo da por bueno; se puede volver a avisar.
  continuity = acceptWarning(continuity, a2.id, warning.key);
  assert.equal(continuityWarnings(studio, continuity, a2.id).find((item) => item.key === warning.key).accepted, true);
  assert.equal(acceptWarning(continuity, a2.id, warning.key).scenes[a2.id].accepted.length, 1); // darlo por bueno dos veces no lo duplica
  continuity = unacceptWarning(continuity, a2.id, warning.key);
  assert.equal(continuityWarnings(studio, continuity, a2.id).find((item) => item.key === warning.key).accepted, false);
  // Otro día de ficción: no hay aviso aunque cambie (Lucía en 3A, día 2, no compara con la 2A, día 1).
  let other = patchCharacter(emptyContinuity(), a2.id, lucia.id, { wardrobe: "Vestido rojo" });
  other = patchCharacter(other, a3.id, lucia.id, { wardrobe: "Pijama" });
  assert.deepEqual(continuityWarnings(studio, other, a3.id).filter((item) => item.kind === "wardrobe"), []);
  // Un personaje del guion sin ficha: aviso suave.
  const missing = continuityWarnings(studio, emptyContinuity(), a2.id).filter((item) => item.kind === "missing").map((item) => item.characterId).sort();
  assert.deepEqual(missing, [toni.id, lucia.id].sort());
});
