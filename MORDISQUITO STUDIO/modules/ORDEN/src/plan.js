// Plan de rodaje de ORDEN: jornadas con escenas en orden de rodaje.
//
// Vive en `project.modules.ORDEN` y solo guarda ids de escena: el resto (encabezado,
// localización, personajes) se lee siempre del proyecto común, que es de TRAMA.

import { createId, sceneCode, scenesByLocation } from "../../../core/shared-data/studioProject.js";

export const MODULE = "ORDEN";
export const PLAN_VERSION = 2;

// `scenes` guarda lo que ORDEN añade a cada escena mientras no esté en el contrato común
// (p. ej. la duración en octavos de página: 10 = «1 2/8»).
export function emptyPlan() {
  return { version: PLAN_VERSION, days: [], scenes: {}, production: emptyProduction() };
}

// Datos fijos del rodaje para la orden del día. `cast` (actor de cada personaje) y `addresses`
// (de cada localización) viven aquí hasta que BIBLIA / el contrato común los tengan.
export function emptyProduction() {
  return { credits: [], contacts: [], hospital: "", cast: {}, addresses: {} };
}

// Lo que solo pide la orden del día de una jornada.
export function emptyCall() {
  return {
    generalCall: "", ready: "", lunch: "", snack: "", dinner: "", wrap: "",
    meetingPoint: "", sunrise: "", sunset: "", weather: "",
    reserveSceneId: "", times: {}, castCalls: {}, extras: "", crew: [], teamNotes: "",
  };
}

export function createDay(fields = {}) {
  return { id: createId("day"), date: "", notes: "", sceneIds: [], ...fields };
}

// Completa lo que falte y quita escenas repetidas (una escena solo se rueda en una jornada).
export function normalizePlan(input) {
  const seen = new Set();
  const days = (input?.days ?? []).map((day) => ({
    ...createDay(),
    ...day,
    sceneIds: (day.sceneIds ?? []).filter((id) => !seen.has(id) && seen.add(id)),
    call: { ...emptyCall(), ...(day.call ?? {}) },
  }));
  return {
    version: PLAN_VERSION,
    days,
    scenes: { ...(input?.scenes ?? {}) },
    production: { ...emptyProduction(), ...(input?.production ?? {}) },
  };
}

// Octavos de página: «1 2/8» ⇄ 10. Acepta también «3/8», «2» y «1,5».
export function parseEighths(value) {
  const raw = String(value ?? "").trim().replace(",", ".");
  if (!raw) return 0;
  const match = raw.match(/^(?:(\d+)\s+)?(\d+)\/8$/);
  if (match) return Number(match[1] ?? 0) * 8 + Number(match[2]);
  const number = Number.parseFloat(raw);
  return Number.isFinite(number) && number > 0 ? Math.round(number * 8) : 0;
}

export function formatEighths(eighths) {
  if (!eighths) return "";
  const whole = Math.floor(eighths / 8);
  const rest = eighths % 8;
  return [whole || "", rest ? `${rest}/8` : ""].filter(Boolean).join(" ");
}

export const scenePages = (plan, sceneId) => plan.scenes[sceneId]?.pages ?? 0;

export function setScenePages(plan, sceneId, pages) {
  return { ...plan, scenes: { ...plan.scenes, [sceneId]: { ...plan.scenes[sceneId], pages } } };
}

export const dayPages = (plan, day) => day.sceneIds.reduce((sum, id) => sum + scenePages(plan, id), 0);

// Personajes numerados como en el plan clásico (1, 2, 3…), en el orden del proyecto.
export function numberedCast(project) {
  return project.characters.filter((character) => character.status !== "missing").map((character, index) => ({ character, number: index + 1 }));
}

// Escenas sin jornada en una sola fila, por localización y en orden de guion.
export const unscheduledIds = (project, plan) => unscheduledByLocation(project, plan).flatMap((group) => group.scenes.map((scene) => scene.id));

export const activeScenes = (project) => project.scenes.filter((scene) => scene.status !== "missing");

// Escenas sin jornada, agrupadas por localización y en orden de guion.
export function unscheduledByLocation(project, plan) {
  const planned = new Set(plan.days.flatMap((day) => day.sceneIds));
  const groups = scenesByLocation(project)
    .map((group) => ({ ...group, scenes: group.scenes.filter((scene) => !planned.has(scene.id)) }))
    .filter((group) => group.scenes.length);
  const loose = activeScenes(project).filter((scene) => !scene.locationId && !planned.has(scene.id));
  if (loose.length) groups.push({ location: null, scenes: loose });
  return groups;
}

// Mueve una escena a una jornada (o fuera del plan con dayId null) en la posición indicada.
export function moveScene(plan, sceneId, dayId, index = Infinity) {
  const days = plan.days.map((day) => ({ ...day, sceneIds: day.sceneIds.filter((id) => id !== sceneId) }));
  const target = days.find((day) => day.id === dayId);
  if (target) target.sceneIds.splice(Math.min(index, target.sceneIds.length), 0, sceneId);
  return { ...plan, days };
}

export function moveDay(plan, dayId, delta) {
  const days = [...plan.days];
  const from = days.findIndex((day) => day.id === dayId);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= days.length) return plan;
  [days[from], days[to]] = [days[to], days[from]];
  return { ...plan, days };
}

export function updateDay(plan, dayId, fields) {
  return { ...plan, days: plan.days.map((day) => (day.id === dayId ? { ...day, ...fields } : day)) };
}

export function removeDay(plan, dayId) {
  return { ...plan, days: plan.days.filter((day) => day.id !== dayId) };
}

// Propuesta inicial: una jornada por localización, sin tocar las jornadas ya hechas.
export function proposeByLocation(project, plan) {
  const added = unscheduledByLocation(project, plan).map((group) => createDay({ sceneIds: group.scenes.map((scene) => scene.id) }));
  return { ...plan, days: [...plan.days, ...added] };
}

// Lo que hay que saber de una escena para pintarla en una tira.
export function sceneInfo(project, sceneId) {
  const scene = project.scenes.find((item) => item.id === sceneId);
  if (!scene) return { id: sceneId, missing: true, code: "?", heading: "Escena borrada del proyecto", characters: [] };
  const location = project.locations.find((item) => item.id === scene.locationId);
  return {
    id: scene.id,
    scene,
    missing: scene.status === "missing",
    code: sceneCode(project, scene) || "—",
    heading: scene.heading,
    location: location?.name ?? "",
    intExt: scene.intExt,
    timeOfDay: scene.timeOfDay,
    summary: scene.summary,
    characters: scene.characterIds.map((id) => project.characters.find((item) => item.id === id)).filter(Boolean),
  };
}

const isNight = (timeOfDay) => /noche|night|anochecer|atardecer/i.test(timeOfDay ?? "");
const isExterior = (intExt) => /ext/i.test(intExt ?? "") && !/^int\.?$/i.test(intExt ?? "");

// Tono de tira clásico: interior/exterior por día/noche.
export function stripTone(info) {
  if (info.missing) return "missing";
  return `${isExterior(info.intExt) ? "ext" : "int"}-${isNight(info.timeOfDay) ? "night" : "day"}`;
}

// Personajes citados en una jornada.
export function dayCast(project, day) {
  const ids = new Set(day.sceneIds.flatMap((id) => sceneInfo(project, id).characters.map((character) => character.id)));
  return project.characters.filter((character) => ids.has(character.id));
}

export function dayLocations(project, day) {
  return [...new Set(day.sceneIds.map((id) => sceneInfo(project, id).location).filter(Boolean))];
}

// Para cada personaje, en qué jornadas (número desde 1) trabaja.
export function castCalendar(project, plan) {
  return project.characters
    .map((character) => ({
      character,
      days: plan.days.flatMap((day, index) => (dayCast(project, day).some((item) => item.id === character.id) ? [index + 1] : [])),
    }))
    .filter((row) => row.days.length);
}

export function updateCall(plan, dayId, fields) {
  return { ...plan, days: plan.days.map((day) => (day.id === dayId ? { ...day, call: { ...emptyCall(), ...day.call, ...fields } } : day)) };
}

export function updateProduction(plan, fields) {
  return { ...plan, production: { ...emptyProduction(), ...plan.production, ...fields } };
}

// E/C/D/T de un personaje en una jornada (número desde 1), según el plan completo:
// Empieza (primer día), Continúa (trabaja), Descansa (no trabaja entre su primer y último día),
// Termina (último día). Un solo día de trabajo es «E/T». Fuera de su tramo, vacío.
export function workStatus(project, plan, characterId, dayNumber) {
  const days = castCalendar(project, plan).find((row) => row.character.id === characterId)?.days ?? [];
  if (!days.length || dayNumber < days[0] || dayNumber > days.at(-1)) return "";
  if (days.length === 1) return "E/T";
  if (dayNumber === days[0]) return "E";
  if (dayNumber === days.at(-1)) return "T";
  return days.includes(dayNumber) ? "C" : "D";
}

// Citación de actores de una jornada: los que trabajan, con sus escenas del día.
export function castCallRows(project, plan, day) {
  const number = plan.days.findIndex((item) => item.id === day.id) + 1;
  return numberedCast(project)
    .map(({ character, number: castNumber }) => ({
      character,
      castNumber,
      actor: plan.production.cast[character.id] ?? "",
      scenes: day.sceneIds.map((id) => sceneInfo(project, id)).filter((info) => info.characters.some((item) => item.id === character.id)).map((info) => info.code),
      status: workStatus(project, plan, character.id, number),
      call: day.call.castCalls[character.id] ?? {},
    }))
    .filter((row) => row.scenes.length);
}

// Hoja de desglose de cada escena: un texto libre por departamento (un elemento por línea).
// El reparto principal se lee del guion; aquí solo se añade lo que el guion no dice.
export const BREAKDOWN_CATEGORIES = [
  { key: "secondary", label: "Secundarios y pequeñas partes" },
  { key: "extras", label: "Figuración" },
  { key: "stunts", label: "Especialistas / dobles" },
  { key: "wardrobe", label: "Vestuario" },
  { key: "props", label: "Atrezo" },
  { key: "set", label: "Escenografía / decorado" },
  { key: "makeup", label: "Maquillaje y peluquería" },
  { key: "vehicles", label: "Vehículos y animales" },
  { key: "sfx", label: "Efectos especiales" },
  { key: "sound", label: "Sonido / música" },
  { key: "crew", label: "Personal y material técnico" },
  { key: "production", label: "Varios producción" },
];

export const sceneBreakdown = (plan, sceneId) => plan.scenes[sceneId]?.breakdown ?? {};

export function updateBreakdown(plan, sceneId, fields) {
  const current = plan.scenes[sceneId] ?? {};
  return { ...plan, scenes: { ...plan.scenes, [sceneId]: { ...current, breakdown: { ...current.breakdown, ...fields } } } };
}

// Escenas en el orden del plan (jornada a jornada) y después las que no tienen jornada.
export function scenesInPlanOrder(project, plan) {
  return [
    ...plan.days.flatMap((day, index) => day.sceneIds.map((id) => ({ id, dayNumber: index + 1 }))),
    ...unscheduledIds(project, plan).map((id) => ({ id, dayNumber: 0 })),
  ];
}

// Abreviatura para la tira: INT, EXT, I/E (empieza dentro) o E/I (empieza fuera).
export const shortIntExt = (value = "") => (/int/i.test(value) && /ext/i.test(value) ? (/^\s*ext/i.test(value) ? "E/I" : "I/E") : value.replace(/\.$/, "").slice(0, 3));
