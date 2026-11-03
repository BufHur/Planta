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
  return { version: PLAN_VERSION, days: [], scenes: {}, production: emptyProduction(), schedule: emptySchedule() };
}

// Ajustes del calendario: saltar sábados y domingos al poner fechas y horas de una jornada.
export function emptySchedule() {
  return { skipWeekends: false, dayHours: 10 };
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
  return { id: createId("day"), date: "", notes: "", sceneIds: [], breaksAfter: [], ...fields };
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
    schedule: { ...emptySchedule(), ...(input?.schedule ?? {}) },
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

const isNight = (timeOfDay) => /noche|night/i.test(timeOfDay ?? "");
const isTwilight = (timeOfDay) => /atardecer|anochecer|amanecer|ocaso|alba/i.test(timeOfDay ?? "");
const isExterior = (intExt) => /ext/i.test(intExt ?? "") && !/^int\.?$/i.test(intExt ?? "");

// Colores de tira del código clásico (blanco, amarillo, azul, verde) más uno para amanecer y
// atardecer. Van de claro a oscuro con saltos de gris parecidos (gris = 0,299 R + 0,587 G + 0,114 B:
// 255, 209, 175, 142, 111) para que se distingan también impresos en blanco y negro.
export const TONES = [
  { key: "int-day", label: "INT · DÍA", rgb: [255, 255, 255] },
  { key: "ext-day", label: "EXT · DÍA", rgb: [242, 215, 92] },
  { key: "twilight", label: "AMANECER / ATARDECER", rgb: [235, 161, 94] },
  { key: "int-night", label: "INT · NOCHE", rgb: [118, 144, 196] },
  { key: "ext-night", label: "EXT · NOCHE", rgb: [84, 128, 92] },
];

// Tono de tira: interior/exterior por día/noche; amanecer y atardecer aparte.
export function stripTone(info) {
  if (info.missing) return "missing";
  if (isTwilight(info.timeOfDay)) return "twilight";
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

// Tiempo estimado de rodaje de una escena, en minutos. Acepta «90», «1:30», «1h30», «1h», «45m».
export function parseDuration(value) {
  const raw = String(value ?? "").trim().toLowerCase();
  if (!raw) return 0;
  const match = raw.match(/^(?:(\d+)\s*[h:])?\s*(\d+)?\s*(?:m|min)?$/);
  if (!match || (!match[1] && !match[2])) return 0;
  return match[1] !== undefined ? Number(match[1]) * 60 + Number(match[2] ?? 0) : Number(match[2]);
}

export function formatDuration(minutes) {
  if (!minutes) return "";
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return hours ? `${hours}h${rest ? String(rest).padStart(2, "0") : ""}` : `${rest}m`;
}

export const sceneMinutes = (plan, sceneId) => plan.scenes[sceneId]?.minutes ?? 0;

export function setSceneMinutes(plan, sceneId, minutes) {
  return { ...plan, scenes: { ...plan.scenes, [sceneId]: { ...plan.scenes[sceneId], minutes } } };
}

export const dayMinutes = (plan, day) => day.sceneIds.reduce((sum, id) => sum + sceneMinutes(plan, id), 0);

export function updateSchedule(plan, fields) {
  return { ...plan, schedule: { ...emptySchedule(), ...plan.schedule, ...fields } };
}

// Días sin rodaje tras una jornada: descanso o viaje. No cuentan como jornada ni cambian la numeración.
export const BREAK_KINDS = { rest: "Descanso", travel: "Viaje" };

export function addBreak(plan, dayId, kind) {
  return { ...plan, days: plan.days.map((day) => (day.id === dayId ? { ...day, breaksAfter: [...(day.breaksAfter ?? []), { kind, note: "" }] } : day)) };
}

export function removeBreak(plan, dayId, index) {
  return { ...plan, days: plan.days.map((day) => (day.id === dayId ? { ...day, breaksAfter: day.breaksAfter.filter((_, at) => at !== index) } : day)) };
}

const toDate = (value) => new Date(`${value}T12:00:00`);
const toValue = (date) => date.toISOString().slice(0, 10);

// Fecha siguiente, saltando fines de semana si se pide.
function nextDate(date, skipWeekends) {
  const next = new Date(date);
  do next.setDate(next.getDate() + 1); while (skipWeekends && [0, 6].includes(next.getDay()));
  return next;
}

// Rellena las fechas desde la primera jornada con fecha: cada jornada siguiente es el día
// siguiente, contando sus descansos y viajes y, si se pide, saltando sábados y domingos.
// Devuelve también la fecha de cada descanso/viaje, en `breakDates[dayId]`.
export function autoDates(plan) {
  const start = plan.days.findIndex((day) => day.date);
  if (start < 0) return plan;
  const skip = plan.schedule?.skipWeekends;
  let current = toDate(plan.days[start].date);
  const days = plan.days.map((day, index) => {
    if (index < start) return day;
    if (index > start) current = nextDate(current, skip);
    const dated = { ...day, date: toValue(current) };
    (day.breaksAfter ?? []).forEach(() => { current = nextDate(current, skip); });
    return dated;
  });
  return { ...plan, days };
}

// Fechas de los descansos/viajes de una jornada, según la fecha de la jornada.
export function breakDates(plan, day) {
  if (!day.date) return (day.breaksAfter ?? []).map(() => "");
  let current = toDate(day.date);
  return (day.breaksAfter ?? []).map(() => { current = nextDate(current, plan.schedule?.skipWeekends); return toValue(current); });
}

// Lo que falta en una escena para planificarla bien.
export function sceneWarnings(project, plan, sceneId) {
  const info = sceneInfo(project, sceneId);
  if (info.missing) return ["ya no está en el guion"];
  return [
    !scenePages(plan, sceneId) && "sin páginas",
    !info.location && "sin localización",
    !info.characters.length && "sin personajes",
  ].filter(Boolean);
}

export function dayWarnings(plan, day) {
  const hours = plan.schedule?.dayHours ?? 10;
  const minutes = dayMinutes(plan, day);
  return [
    !day.date && "sin fecha",
    !day.sceneIds.length && "sin escenas",
    minutes > hours * 60 && `${formatDuration(minutes)}: pasa de ${hours} h`,
  ].filter(Boolean);
}
