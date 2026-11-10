// Lo que ORDEN lee y escribe en los datos compartidos del contrato.
//
// - Páginas, página del guion y día de ficción son campos de la escena (dueño TRAMA, pero
//   FILLABLE: ORDEN puede rellenarlos mientras estén vacíos; en sus escenas provisionales, siempre).
// - Dirección, tipo (natural/estudio), contacto y permisos de una localización son de ORDEN.
// - Reparto y equipo técnico viven en `people`, cuyo dueño es ORDEN.
// Todo pasa por aquí para que el resto de la app no sepa dónde vive cada dato.

import { createEntity, nameKey } from "../../../core/shared-data/studioProject.js";
import { canWriteField as canWriteFieldOf, mergeOwnModule, writeFields as writeFieldsOf } from "../../../core/shared-data/mergeModule.js";
import { MODULE } from "./plan.js";

// Reglas comunes de escritura (core/shared-data/mergeModule.js), en nombre de ORDEN: un campo
// FILLABLE se escribe si está vacío o si lo rellenó ORDEN (filledBy), hasta que lo mande el dueño.
export const canWriteField = (kind, entity, key) => canWriteFieldOf(kind, entity, key, MODULE);
export const writeFields = (project, kind, id, fields) => writeFieldsOf(project, kind, id, fields, MODULE);

const empty = (value) => value === null || value === undefined || String(value).trim() === "";

const scene = (project, sceneId) => project.scenes.find((item) => item.id === sceneId);

// Octavos de página de la escena (10 = 1 2/8).
export const scenePages = (project, sceneId) => scene(project, sceneId)?.pageEighths ?? 0;
export const canEditPages = (project, sceneId) => canWriteField("scenes", scene(project, sceneId), "pageEighths");
export const setScenePages = (project, sceneId, eighths) => writeFields(project, "scenes", sceneId, { pageEighths: eighths || null });

export const locationById = (project, id) => project.locations.find((item) => item.id === id);
export const setLocationFields = (project, locationId, fields) => writeFields(project, "locations", locationId, fields);

// Reparto: la persona de `people` (kind «reparto») que interpreta al personaje.
export const castPerson = (project, characterId) =>
  (project.people ?? []).find((person) => person.kind === "reparto" && person.status !== "missing" && person.characterIds.includes(characterId));

export const actorOf = (project, characterId) => castPerson(project, characterId)?.name ?? "";

export function setActor(project, characterId, name) {
  const people = project.people ?? [];
  const current = castPerson(project, characterId);
  if (current && current.characterIds.length === 1) {
    // Solo hace este personaje: se cambia su nombre, o sale del reparto si se borra.
    if (!name.trim()) return { ...project, people: people.filter((person) => person.id !== current.id) };
    return { ...project, people: people.map((person) => (person.id === current.id ? { ...person, name } : person)) };
  }
  if (current) {
    // Dobla varios personajes: cambiar el actor de uno lo separa de los demás.
    if (current.name === name) return project;
    project = { ...project, people: people.map((person) => (person.id === current.id ? { ...person, characterIds: person.characterIds.filter((id) => id !== characterId) } : person)) };
    return setActor(project, characterId, name);
  }
  if (!name.trim()) return project;
  // Un mismo actor puede doblar personajes: si ya está en el reparto, se le añade este.
  const same = people.find((person) => person.kind === "reparto" && nameKey(person.name) === nameKey(name));
  if (same) return { ...project, people: people.map((person) => (person.id === same.id ? { ...person, characterIds: [...person.characterIds, characterId] } : person)) };
  return { ...project, people: [...people, createEntity("people", { kind: "reparto", name, characterIds: [characterId] }, { module: MODULE })] };
}

// Pasa al contrato lo que versiones anteriores de ORDEN guardaban en su apartado: páginas
// (`scenes[id].pages`), direcciones (`production.addresses`) y actores (`production.cast`).
export function migrateToContract(project) {
  const plan = project.modules?.[MODULE];
  if (!plan) return { project, changed: false };
  let next = project;
  let changed = false;
  const scenes = { ...(plan.scenes ?? {}) };
  Object.entries(scenes).forEach(([id, data]) => {
    if (data?.pages === undefined) return;
    if (data.pages) next = setScenePages(next, id, data.pages);
    const { pages, ...rest } = data;
    scenes[id] = rest;
    changed = true;
  });
  const production = { ...(plan.production ?? {}) };
  Object.entries(production.addresses ?? {}).forEach(([id, address]) => {
    const location = locationById(next, id);
    if (address && location && empty(location.address)) next = setLocationFields(next, id, { address });
  });
  Object.entries(production.cast ?? {}).forEach(([id, name]) => {
    if (name && !actorOf(next, id)) next = setActor(next, id, name);
  });
  if ("addresses" in production || "cast" in production) {
    delete production.addresses;
    delete production.cast;
    changed = true;
  }
  if (!changed) return { project, changed };
  return { project: { ...next, modules: { ...next.modules, [MODULE]: { ...plan, scenes, production } } }, changed };
}

// Al guardar sobre el almacén o el archivo, solo se aplica lo que es de ORDEN según el contrato
// (core/shared-data/mergeModule.js): su apartado, sus provisionales, `people`, los campos sueltos
// que le permite el contrato y, de la obra, solo lo que cambió desde `baseWork` (la obra tal
// como se leyó al abrir o al guardar por última vez).
export const mergeOwn = (stored, project, baseWork = null) => mergeOwnModule(stored, project, MODULE, { baseWork });

// Equipo técnico y reparto en `people` (dueño ORDEN). Departamentos y puestos habituales, como
// la plantilla «Gestión de equipo y reparto».
export const DEPARTMENTS = [
  { name: "Producción", roles: ["Guionista", "Productor", "Productor ejecutivo", "Jefe de producción", "Ayudante de producción", "Jefe de localizaciones"] },
  { name: "Dirección", roles: ["Director", "1.er Ayudante de dirección", "2.º Ayudante de dirección", "Script", "Director de casting"] },
  { name: "Fotografía", roles: ["Director de fotografía", "Operador de cámara", "Foquista", "Auxiliar de cámara", "Jefe de eléctricos", "Jefe de maquinistas", "Best boy"] },
  { name: "Sonido", roles: ["Jefe de sonido directo", "Ayudante de sonido"] },
  { name: "Arte", roles: ["Director de arte", "Ayudante de decoración", "Diseñador de vestuario", "Ayudante de vestuario", "Maquillador", "Peluquero", "Jefe de FX"] },
  { name: "Postproducción", roles: ["Editor", "Artista VFX", "Diseñador de sonido", "Compositor", "Colorista"] },
];

export const crew = (project) => (project.people ?? []).filter((person) => person.kind === "equipo" && person.status !== "missing");

export function addPerson(project, fields) {
  const person = createEntity("people", fields, { module: MODULE });
  return { project: { ...project, people: [...(project.people ?? []), person] }, personId: person.id };
}

export const updatePerson = (project, personId, fields) => ({ ...project, people: (project.people ?? []).map((person) => (person.id === personId ? { ...person, ...fields } : person)) });
export const removePerson = (project, personId) => ({ ...project, people: (project.people ?? []).filter((person) => person.id !== personId) });

// Añade los puestos habituales de un departamento que aún no estén (sin nombre, para rellenar).
export function addUsualRoles(project, department) {
  const roles = DEPARTMENTS.find((item) => item.name === department)?.roles ?? [];
  const taken = new Set(crew(project).filter((person) => person.department === department).map((person) => nameKey(person.role)));
  let next = project;
  roles.filter((role) => !taken.has(nameKey(role))).forEach((role) => { next = addPerson(next, { kind: "equipo", department, role }).project; });
  return next;
}

// Cabecera de la orden del día a partir del equipo: un renglón por departamento con sus nombres.
export function creditsFromCrew(project) {
  return DEPARTMENTS.map(({ name }) => ({
    department: name,
    names: crew(project).filter((person) => person.department === name && person.name.trim()).map((person) => person.name.trim()).join(", "),
  })).filter((row) => row.names);
}

// Planos de SET de una escena (sin los borrados) y cuántos tienen tiempo. Un tiempo vacío (null)
// es que la persona aún no lo ha decidido en SET: no cuenta como 0.
export function sceneShots(project, sceneId) {
  const shots = (project.shots ?? []).filter((shot) => shot.sceneId === sceneId && shot.status !== "missing");
  const timed = shots.filter((shot) => shot.setupMinutes != null || shot.shootMinutes != null);
  return { shots, timed };
}

// Sugerencia de tiempo de una escena a partir de sus planos en SET (preparación + rodaje de los
// planos que tienen tiempo). Solo es una sugerencia: ORDEN no la usa hasta que la persona la
// acepta. Devuelve { minutes, shots, timed } o null si ningún plano tiene tiempos todavía;
// con `timed < shots` la suma está incompleta (faltan planos por cronometrar en SET).
export function suggestedMinutes(project, sceneId) {
  const { shots, timed } = sceneShots(project, sceneId);
  if (!timed.length) return null;
  return { minutes: timed.reduce((sum, shot) => sum + (Number(shot.setupMinutes) || 0) + (Number(shot.shootMinutes) || 0), 0), shots: shots.length, timed: timed.length };
}
