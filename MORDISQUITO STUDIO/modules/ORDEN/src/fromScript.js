// Desglose que llega del guion (TRAMA → ORDEN, ver docs/ETIQUETAS-DESGLOSE.md).
//
// ORDEN lee `modules.TRAMA.breakdown` sin escribirlo:
//   { [sceneId]: [{ key, category, name, characterId, qty, tagIds }] }
// y lo convierte en elementos normales de la hoja de cada escena (`plan.scenes[id].elements`) con
// `fromScript: key` (más `scriptTags` y `scriptQty`, para reconocerlos y saber si la cantidad es
// del guion). Así el presupuesto, el PDF y la continuidad de SET los ven como cualquier otro.
//
// Mientras el elemento siga en el guion, nombre, categoría y personaje vienen de TRAMA, y la
// cantidad también salvo que ORDEN la haya cambiado. Procedencia, FX o VFX y notas son solo de
// ORDEN. Si desaparece del guion no se borra: queda marcado (`goneFromScript`) hasta que la
// persona pulse «Quitar» o «Mantener». Uno escrito a mano con el mismo nombre, categoría y
// personaje se une al del guion.

import { breakdownNameKey } from "../../../core/shared-data/breakdownCategories.js";
import { setModuleData } from "../../../core/shared-data/studioProject.js";
import { createElement, removeElement, sceneSheet, updateElement } from "./desglose.js";
import { MODULE, emptyPlan, normalizePlan } from "./plan.js";

// Lo que TRAMA entrega (o null si no hay: ORDEN suelta o un guion sin etiquetar).
export const scriptBreakdown = (project) => project.modules?.TRAMA?.breakdown ?? null;

export const isFromScript = (element) => Boolean(element.fromScript);

const sameCharacter = (a, b) => (a || "") === (b || "");
const sameNumber = (a, b) => (a ?? null) === (b ?? null);

// Pone al día los elementos de una escena con lo que dice el guion. Devuelve la lista nueva.
export function syncSceneElements(elements, allItems, separated = []) {
  // Lo que la persona separó del guion o quitó de la hoja no vuelve a entrar.
  const items = allItems.filter((item) => !separated.some((old) => old.key === item.key || (old.tagIds ?? []).some((id) => (item.tagIds ?? []).includes(id))));
  const taken = new Set(); // posiciones de `elements` ya emparejadas
  const matched = new Map(); // posición del item → posición del elemento
  const claim = (index, find) => {
    const at = elements.findIndex((element, position) => !taken.has(position) && find(element, position));
    if (at >= 0) { taken.add(at); matched.set(index, at); }
  };
  // 1. El mismo elemento del guion: por su clave y, si lo renombraron en TRAMA, por alguna de sus etiquetas.
  items.forEach((item, index) => claim(index, (element) => element.fromScript === item.key));
  items.forEach((item, index) => {
    if (!matched.has(index)) claim(index, (element) => isFromScript(element) && (element.scriptTags ?? []).some((id) => (item.tagIds ?? []).includes(id)));
  });
  // 2. Uno escrito a mano con el mismo nombre, categoría y personaje: se une al del guion.
  items.forEach((item, index) => {
    if (matched.has(index)) return;
    claim(index, (element) => !isFromScript(element) && element.category === item.category
      && breakdownNameKey(element.name) === breakdownNameKey(item.name) && sameCharacter(element.characterId, item.characterId));
  });

  const result = elements.map((element, position) => {
    if (!isFromScript(element) || [...matched.values()].includes(position)) return element;
    return element.goneFromScript ? element : { ...element, goneFromScript: true };
  });
  const added = [];
  items.forEach((item, index) => {
    const qty = item.qty ?? null;
    const at = matched.get(index);
    if (at === undefined) {
      added.push(createElement(item.category, { name: item.name, characterId: item.characterId ?? "", qty, fromScript: item.key, scriptTags: item.tagIds ?? [], scriptQty: qty }));
      return;
    }
    const { goneFromScript, ...element } = result[at];
    // La cantidad sigue al guion mientras ORDEN no la haya cambiado.
    const follows = sameNumber(element.qty, element.scriptQty);
    result[at] = {
      ...element, category: item.category, name: item.name, characterId: item.characterId ?? "",
      qty: follows ? qty : element.qty, scriptQty: qty, fromScript: item.key, scriptTags: item.tagIds ?? [],
    };
  });
  return [...result, ...added];
}

// Aplica el desglose del guion a todas las escenas. Devuelve { project, changed }; si no cambia
// nada, devuelve el mismo proyecto (para no guardar de más).
export function applyScriptBreakdown(project) {
  const breakdown = scriptBreakdown(project);
  if (!breakdown) return { project, changed: false };
  const plan = normalizePlan(project.modules?.[MODULE] ?? emptyPlan());
  const known = new Set(project.scenes.map((scene) => scene.id));
  const ids = new Set([...Object.keys(breakdown), ...Object.keys(plan.scenes).filter((id) => plan.scenes[id]?.elements?.some(isFromScript))]);
  let scenes = plan.scenes;
  [...ids].filter((id) => known.has(id)).forEach((id) => {
    const sheet = sceneSheet(plan, id);
    const elements = syncSceneElements(sheet.elements, breakdown[id] ?? [], scenes[id]?.scriptSeparated ?? []);
    if (JSON.stringify(elements) === JSON.stringify(sheet.elements)) return;
    const { breakdown: legacy, ...rest } = scenes[id] ?? {};
    scenes = { ...scenes, [id]: { ...rest, elements, notes: sheet.notes, sheetDate: sheet.sheetDate } };
  });
  if (scenes === plan.scenes) return { project, changed: false };
  return { project: setModuleData(project, MODULE, { ...plan, scenes }), changed: true };
}

// Apunta que la persona separó (o quitó) un elemento del guion, para que no vuelva a entrar solo.
function rememberSeparated(plan, sceneId, element) {
  if (!isFromScript(element) || element.goneFromScript) return plan;
  const data = plan.scenes[sceneId] ?? {};
  const entry = { key: element.fromScript, tagIds: element.scriptTags ?? [] };
  return { ...plan, scenes: { ...plan.scenes, [sceneId]: { ...data, scriptSeparated: [...(data.scriptSeparated ?? []), entry] } } };
}

const elementOf = (plan, sceneId, elementId) => sceneSheet(plan, sceneId).elements.find((element) => element.id === elementId);

// «Separar del guion» / «Mantener»: el elemento pasa a ser de ORDEN del todo y deja de cambiar con el guion.
export function detachFromScript(plan, sceneId, elementId) {
  const element = elementOf(plan, sceneId, elementId);
  if (!element) return plan;
  return updateElement(rememberSeparated(plan, sceneId, element), sceneId, elementId, { fromScript: "", scriptTags: [], scriptQty: null, goneFromScript: false });
}

// «Quitar» un elemento (el × o el botón de «Ya no está en el guion»). Uno que sigue en el guion no vuelve solo.
export function dropElement(plan, sceneId, elementId) {
  const element = elementOf(plan, sceneId, elementId);
  return removeElement(element ? rememberSeparated(plan, sceneId, element) : plan, sceneId, elementId);
}
