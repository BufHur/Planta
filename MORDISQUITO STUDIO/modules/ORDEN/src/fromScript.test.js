// El desglose que llega de TRAMA (modules.TRAMA.breakdown, escrito aquí a mano) a la hoja de cada
// escena de ORDEN: aparece solo, se actualiza sin pisar lo de ORDEN, se une con lo escrito a mano
// y nunca se borra solo.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { readProjectFile, writeProjectFile } from "../../../core/shared-data/projectFile.js";
import { setModuleData } from "../../../core/shared-data/studioProject.js";
import { addElement, elementsOf, sceneSheet, updateElement } from "./desglose.js";
import { applyScriptBreakdown, detachFromScript, dropElement, isFromScript } from "./fromScript.js";
import { budgetLines } from "./budgetAuto.js";
import { mergeOwn } from "./contract.js";
import { normalizePlan } from "./plan.js";

const example = readProjectFile(fs.readFileSync(new URL("../../../examples/la-cena/La cena.mordi", import.meta.url), "utf8")).project;
const [sceneA, sceneB] = example.scenes;
const toni = example.characters.find((character) => character.name === "TONI").id;

const vela = (fields = {}) => ({ key: "props|vela|", category: "props", name: "Vela", characterId: null, qty: null, tagIds: ["tag_1"], ...fields });
const camisa = (fields = {}) => ({ key: `wardrobe|camisa|${toni}`, category: "wardrobe", name: "Camisa", characterId: toni, qty: null, tagIds: ["tag_2"], ...fields });
const withScript = (project, breakdown) => ({ ...project, modules: { ...project.modules, TRAMA: { ...(project.modules.TRAMA ?? {}), breakdown } } });
const planOf = (project) => normalizePlan(project.modules.ORDEN);
const apply = (project) => applyScriptBreakdown(project);
const elements = (project, sceneId) => sceneSheet(planOf(project), sceneId).elements;
const setPlan = (project, plan) => setModuleData(project, "ORDEN", plan);

test("llegan vela y camisa (Toni) a la hoja de la escena, marcadas del guion, y TRAMA no se escribe", () => {
  const project = withScript(example, { [sceneA.id]: [vela(), camisa()] });
  const before = JSON.stringify(project.modules.TRAMA);
  const { project: next, changed } = apply(project);
  assert.equal(changed, true);
  const list = elements(next, sceneA.id);
  const candle = list.find((element) => element.name === "Vela");
  const shirt = list.find((element) => element.name === "Camisa");
  assert.equal(candle.category, "props");
  assert.ok(isFromScript(candle) && isFromScript(shirt));
  assert.equal(shirt.category, "wardrobe");
  assert.equal(shirt.characterId, toni);
  assert.equal(JSON.stringify(next.modules.TRAMA), before);
  // Otra escena sin etiquetas no cambia.
  assert.equal(elements(next, sceneB.id).length, 0);
  // Aplicarlo otra vez no cambia nada (para no guardar de más).
  assert.equal(apply(next).changed, false);
  assert.equal(apply(next).project, next);
});

test("sin desglose en TRAMA todo sigue como antes", () => {
  assert.deepEqual(apply(example), { project: example, changed: false });
});

test("se renombra en TRAMA y conserva COMPRADO y la cantidad 2 de ORDEN", () => {
  let project = apply(withScript(example, { [sceneA.id]: [vela()] })).project;
  const id = elements(project, sceneA.id)[0].id;
  project = setPlan(project, updateElement(planOf(project), sceneA.id, id, { source: "COMPRADO", qty: 2 }));
  // En TRAMA la etiqueta pasa a «Vela roja» (la clave cambia, la etiqueta es la misma).
  project = withScript(project, { [sceneA.id]: [vela({ key: "props|vela roja|", name: "Vela roja" })] });
  const next = apply(project).project;
  const list = elements(next, sceneA.id);
  assert.equal(list.length, 1);
  assert.equal(list[0].id, id);
  assert.equal(list[0].name, "Vela roja");
  assert.equal(list[0].source, "COMPRADO");
  assert.equal(list[0].qty, 2);
  assert.equal(list[0].fromScript, "props|vela roja|");
});

test("la cantidad viene del guion mientras ORDEN no la cambie; si la cambia, manda ORDEN", () => {
  let project = apply(withScript(example, { [sceneA.id]: [vela({ qty: 3 })] })).project;
  const id = elements(project, sceneA.id)[0].id;
  assert.equal(elements(project, sceneA.id)[0].qty, 3);
  project = apply(withScript(project, { [sceneA.id]: [vela({ qty: 4 })] })).project;
  assert.equal(elements(project, sceneA.id)[0].qty, 4);
  project = setPlan(project, updateElement(planOf(project), sceneA.id, id, { qty: 9 }));
  project = apply(withScript(project, { [sceneA.id]: [vela({ qty: 5 })] })).project;
  assert.equal(elements(project, sceneA.id)[0].qty, 9);
});

test("uno escrito a mano con el mismo nombre se une (sin artículo ni mayúsculas), sin repetidos y conservando lo suyo", () => {
  let plan = planOf(example);
  plan = addElement(plan, sceneA.id, "props", { name: "la vela ", qty: 2, source: "ALQUILADO" }).plan;
  plan = addElement(plan, sceneA.id, "props", { name: "Vela", characterId: toni }).plan; // otro personaje: no se une
  plan = addElement(plan, sceneA.id, "props", { name: " VELA", source: "PRESTADO", qty: 5 }).plan; // coincide también, pero es posterior
  const project = apply(withScript(setPlan(example, plan), { [sceneA.id]: [vela()] })).project;
  const props = elementsOf(planOf(project), sceneA.id, "props");
  // Cuando varios escritos a mano coinciden, se une el primero de la lista (el más antiguo) y los demás se quedan como están.
  assert.equal(props.length, 3);
  const merged = props.filter((element) => isFromScript(element));
  assert.equal(merged.length, 1);
  assert.equal(merged[0].source, "ALQUILADO");
  assert.equal(merged[0].qty, 2);
  assert.equal(merged[0].name, "Vela");
  const others = props.filter((element) => !isFromScript(element));
  assert.deepEqual(others.map((element) => [element.name, element.source, element.qty]), [["Vela", "", null], [" VELA", "PRESTADO", 5]]);
});

test("«una vela» del guion y «Vela» escrita a mano se unen", () => {
  let plan = planOf(example);
  plan = addElement(plan, sceneA.id, "props", { name: "Vela", source: "COMPRADO", qty: 3 }).plan;
  const project = apply(withScript(setPlan(example, plan), { [sceneA.id]: [vela({ key: "props|una vela|", name: "una vela" })] })).project;
  const props = elementsOf(planOf(project), sceneA.id, "props");
  assert.equal(props.length, 1);
  assert.ok(isFromScript(props[0]));
  assert.equal(props[0].source, "COMPRADO");
  assert.equal(props[0].qty, 3);
});

test("si desaparece del guion no se borra: queda marcado; «Quitar» lo borra y «Mantener» lo deja de ORDEN", () => {
  let project = apply(withScript(example, { [sceneA.id]: [vela(), camisa()] })).project;
  const candle = elements(project, sceneA.id).find((element) => element.name === "Vela");
  project = setPlan(project, updateElement(planOf(project), sceneA.id, candle.id, { source: "COMPRADO" }));
  project = apply(withScript(project, { [sceneA.id]: [camisa()] })).project;
  const gone = elements(project, sceneA.id).find((element) => element.id === candle.id);
  assert.equal(gone.goneFromScript, true);
  assert.equal(gone.source, "COMPRADO");
  assert.equal(elements(project, sceneA.id).length, 2);
  // Mantener
  const kept = detachFromScript(planOf(project), sceneA.id, candle.id);
  const keptElement = sceneSheet(kept, sceneA.id).elements.find((element) => element.id === candle.id);
  assert.ok(!isFromScript(keptElement) && !keptElement.goneFromScript);
  assert.equal(keptElement.source, "COMPRADO");
  // Quitar
  const dropped = dropElement(planOf(project), sceneA.id, candle.id);
  assert.equal(sceneSheet(dropped, sceneA.id).elements.some((element) => element.id === candle.id), false);
  // Si vuelve a aparecer en el guion, el que estaba marcado se recupera sin duplicarse.
  const back = apply(withScript(project, { [sceneA.id]: [vela(), camisa()] })).project;
  const again = elements(back, sceneA.id).filter((element) => element.name === "Vela");
  assert.equal(again.length, 1);
  assert.ok(!again[0].goneFromScript && isFromScript(again[0]));
});

test("«Separar del guion» deja el elemento de ORDEN y no vuelve a unirse ni a repetirse", () => {
  let project = apply(withScript(example, { [sceneA.id]: [vela({ qty: 1 })] })).project;
  const id = elements(project, sceneA.id)[0].id;
  project = setPlan(project, detachFromScript(planOf(project), sceneA.id, id));
  project = apply(withScript(project, { [sceneA.id]: [vela({ name: "Vela grande", key: "props|vela grande|", qty: 6 })] })).project;
  const list = elements(project, sceneA.id);
  assert.equal(list.length, 1);
  assert.equal(list[0].name, "Vela");
  assert.ok(!isFromScript(list[0]));
  // Quitar con la × un elemento que sigue en el guion tampoco hace que vuelva solo.
  const second = apply(withScript(example, { [sceneA.id]: [camisa()] })).project;
  const shirt = elements(second, sceneA.id)[0];
  const removed = setPlan(second, dropElement(planOf(second), sceneA.id, shirt.id));
  assert.equal(elements(apply(withScript(removed, { [sceneA.id]: [camisa()] })).project, sceneA.id).length, 0);
});

test("la línea del presupuesto del desglose sigue saliendo con un elemento del guion", () => {
  let project = apply(withScript(example, { [sceneA.id]: [vela({ qty: 2 })] })).project;
  const id = elements(project, sceneA.id)[0].id;
  project = setPlan(project, updateElement(planOf(project), sceneA.id, id, { source: "COMPRADO" }));
  const line = budgetLines(project, planOf(project)).find((item) => item.concept.includes("Vela"));
  assert.equal(line.concept, "Vela (comprado)");
  assert.equal(line.quantity, 2);
  assert.equal(line.chapter, 5);
});

test(".mordi y mergeOwn: el desglose del guion y la marca vuelven iguales y ninguna app pierde lo de otra", () => {
  let project = apply(withScript(example, { [sceneA.id]: [vela(), camisa()] })).project;
  const id = elements(project, sceneA.id)[0].id;
  project = setPlan(project, updateElement(planOf(project), sceneA.id, id, { source: "PROPIO" }));
  const reopened = readProjectFile(writeProjectFile(project)).project;
  assert.deepEqual(elements(reopened, sceneA.id), elements(project, sceneA.id));
  assert.deepEqual(reopened.modules.TRAMA.breakdown, project.modules.TRAMA.breakdown);
  // En el almacén, TRAMA ya guardó un guion nuevo mientras ORDEN trabajaba: se queda lo de TRAMA y entra lo de ORDEN.
  const stored = withScript(project, { [sceneA.id]: [vela(), camisa(), vela({ key: "props|llave|", name: "Llave", tagIds: ["tag_9"] })] });
  const merged = mergeOwn(stored, project);
  assert.equal(merged.modules.TRAMA.breakdown[sceneA.id].length, 3);
  assert.ok(elements(merged, sceneA.id).some((element) => element.source === "PROPIO" && isFromScript(element)));
});
