// Escenas creadas en ORDEN para planificar sin guion.
//
// Escenas, secuencias, personajes y localizaciones son de TRAMA. Según el contrato, ORDEN solo
// puede crearlas como provisionales (con origen ORDEN) y editar las suyas; cuando llegue el
// guion, TRAMA las reconoce y se queda con ellas sin cambiar su id.

import { canEdit, createEntity, nameKey, sceneNumbering } from "../../../core/shared-data/studioProject.js";
import { MODULE } from "./plan.js";

export const INT_EXT = ["INT", "EXT", "INT/EXT", "EXT/INT"];
export const TIMES_OF_DAY = ["DÍA", "NOCHE", "ATARDECER", "AMANECER"];

const provisional = (kind, fields) => createEntity(kind, fields, { module: MODULE, provisional: true });
const mine = (entity) => entity.provisional && entity.origin?.module === MODULE;

// ORDEN solo edita sus propias escenas provisionales: las de TRAMA son suyas y las provisionales
// de otra app (p. ej. SET) las sigue editando esa app; en ellas ORDEN solo rellena lo que el
// contrato permite (páginas, día de ficción…, ver contract.js).
const editable = (scene) => Boolean(scene) && mine(scene) && canEdit("scenes", scene, MODULE);
export const canEditScene = (project, sceneId) => editable(project.scenes.find((scene) => scene.id === sceneId));

// Busca por nombre (sin tildes ni mayúsculas) o crea uno provisional.
function resolveByName(project, kind, name) {
  const key = nameKey(name);
  if (!key) return { project, id: null };
  const found = project[kind].find((entity) => entity.status !== "missing" && nameKey(entity.name) === key);
  if (found) return { project, id: found.id };
  const entity = provisional(kind, { name: name.trim().toUpperCase() });
  return { project: { ...project, [kind]: [...project[kind], entity] }, id: entity.id };
}

function resolveSequence(project, number) {
  const value = String(number ?? "").trim();
  if (!value) return { project, id: null };
  const found = project.sequences.find((sequence) => sequence.status !== "missing" && String(sequence.number).trim() === value);
  if (found) return { project, id: found.id };
  const sequence = provisional("sequences", { number: value });
  return { project: { ...project, sequences: [...project.sequences, sequence] }, id: sequence.id };
}

export const splitNames = (value) => String(value ?? "").split(",").map((name) => name.trim()).filter(Boolean);

// Siguiente número de secuencia libre (1, 2, 3…).
export function nextSequenceNumber(project) {
  return Math.max(0, ...project.sequences.map((sequence) => Number.parseInt(sequence.number, 10) || 0)) + 1;
}

// Pasa los campos del formulario (con nombres en texto) a la escena y sus datos enlazados.
// Campos: number, letter, intExt, timeOfDay, location (nombre), characters (nombres separados
// por comas), summary.
function applyForm(project, scene, form) {
  let next = project;
  const fields = {};
  if ("number" in form) ({ project: next, id: fields.sequenceId } = resolveSequence(next, form.number));
  if ("location" in form) ({ project: next, id: fields.locationId } = resolveByName(next, "locations", form.location));
  if ("characters" in form) {
    fields.characterIds = [];
    splitNames(form.characters).forEach((name) => {
      const result = resolveByName(next, "characters", name);
      next = result.project;
      if (!fields.characterIds.includes(result.id)) fields.characterIds.push(result.id);
    });
  }
  ["letter", "intExt", "timeOfDay", "summary"].forEach((key) => {
    if (key in form) fields[key] = key === "letter" ? String(form[key]).trim().toUpperCase() : form[key];
  });
  const updated = { ...scene, ...fields };
  const location = next.locations.find((item) => item.id === updated.locationId);
  updated.heading = [updated.intExt && `${updated.intExt}.`, location?.name, updated.timeOfDay && `- ${updated.timeOfDay}`].filter(Boolean).join(" ");
  return { project: next, scene: updated };
}

// Quita secuencias, personajes y localizaciones provisionales de ORDEN que ya no usa ninguna escena.
function prune(project) {
  const used = { sequences: new Set(), locations: new Set(), characters: new Set() };
  project.scenes.forEach((scene) => {
    used.sequences.add(scene.sequenceId);
    used.locations.add(scene.locationId);
    scene.characterIds.forEach((id) => used.characters.add(id));
  });
  const keep = (kind) => project[kind].filter((entity) => !mine(entity) || used[kind].has(entity.id));
  return { ...project, sequences: keep("sequences"), locations: keep("locations"), characters: keep("characters") };
}

export function addScene(project, form = {}) {
  const base = provisional("scenes", { letter: "A", intExt: "INT", timeOfDay: "DÍA" });
  const { project: next, scene } = applyForm(project, base, { number: nextSequenceNumber(project), ...form });
  return { project: prune({ ...next, scenes: [...next.scenes, scene] }), sceneId: scene.id };
}

export function updateScene(project, sceneId, form) {
  const current = project.scenes.find((scene) => scene.id === sceneId);
  if (!editable(current)) return project;
  const { project: next, scene } = applyForm(project, current, form);
  return prune({ ...next, scenes: next.scenes.map((item) => (item.id === sceneId ? scene : item)) });
}

export function removeScene(project, sceneId) {
  const current = project.scenes.find((scene) => scene.id === sceneId);
  if (!editable(current)) return project;
  return prune({ ...project, scenes: project.scenes.filter((scene) => scene.id !== sceneId) });
}

// Valores del formulario a partir de la escena guardada.
export function sceneForm(project, scene) {
  const sequence = project.sequences.find((item) => item.id === scene.sequenceId);
  return {
    number: sequence?.number ?? "",
    letter: scene.letter,
    intExt: scene.intExt,
    timeOfDay: scene.timeOfDay,
    location: project.locations.find((item) => item.id === scene.locationId)?.name ?? "",
    characters: scene.characterIds.map((id) => project.characters.find((item) => item.id === id)?.name).filter(Boolean).join(", "),
    summary: scene.summary,
  };
}

// Mete o saca un personaje de una escena (casilla de la tira).
export function toggleCharacter(project, sceneId, characterId) {
  const current = project.scenes.find((scene) => scene.id === sceneId);
  if (!editable(current)) return project;
  const characterIds = current.characterIds.includes(characterId)
    ? current.characterIds.filter((id) => id !== characterId)
    : [...current.characterIds, characterId];
  return prune({ ...project, scenes: project.scenes.map((scene) => (scene.id === sceneId ? { ...scene, characterIds } : scene)) });
}

// Lo que escribe una persona en la casilla del número de la tira, tal como lo ve (sceneLabel), pasado
// a secuencia y letra internas. En «sequences»: «3B» es la secuencia 3, letra B. En «scenes» (y
// «none», que en producción se ve igual): «3» es la secuencia 3, letra A, y «3A» es la letra B,
// porque las escenas insertadas con la numeración bloqueada se ven 3A, 3B… Devuelve null si no vale.
export function parseSceneLabel(project, value) {
  const match = String(value ?? "").trim().match(/^(\d+)\s*([a-z]?)$/i);
  if (!match) return null;
  const letter = match[2].toUpperCase();
  if (sceneNumbering(project) === "sequences") return { number: match[1], letter: letter || "A" };
  return { number: match[1], letter: letter ? String.fromCharCode(letter.charCodeAt(0) + 1) : "A" };
}
