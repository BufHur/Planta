// Plan de rodaje de ORDEN: jornadas con escenas en orden de rodaje.
//
// Vive en `project.modules.ORDEN` y solo guarda ids de escena: el resto (encabezado,
// localización, personajes) se lee siempre del proyecto común, que es de TRAMA.
//
// Cada jornada es una lista de elementos (`items`) en orden de rodaje:
// - { type: "scene", sceneId, eighths?, minutes? }: una escena o una parte de ella. Una escena
//   que aparece en varios elementos está repartida en partes (1/2, 2/2…): sigue siendo la misma
//   escena (p. ej. una INT/EXT rodada en dos sitios), nunca escenas nuevas. Las páginas y el
//   tiempo se reparten a partes iguales salvo que la parte diga los suyos.
// - { type: "meal" | "move" | "note", label, minutes }: comida, traslado o nota dentro de la jornada.
// `day.sceneIds` se calcula siempre a partir de `items` (las escenas de la jornada, sin repetir).

import { createId, sceneCode, sceneLabel, scenesByLocation } from "../../../core/shared-data/studioProject.js";
import { actorOf, scenePages } from "./contract.js";
import { emptyBudget, normalizeBudget } from "./budget.js";

export { scenePages } from "./contract.js";

export const MODULE = "ORDEN";
export const PLAN_VERSION = 3;

// `scenes` guarda lo que solo ORDEN añade a cada escena (tiempo estimado, desglose). Las
// páginas y el día de ficción viven en la escena del contrato (ver contract.js).
export function emptyPlan() {
  return { version: PLAN_VERSION, days: [], scenes: {}, production: emptyProduction(), schedule: emptySchedule(), budget: emptyBudget() };
}

// Ajustes del calendario: saltar sábados y domingos al poner fechas y horas de una jornada.
export function emptySchedule() {
  return { skipWeekends: false, dayHours: 10 };
}

// Datos fijos del rodaje para la orden del día. El reparto (people) y las direcciones de las
// localizaciones están en el contrato (ver contract.js).
export function emptyProduction() {
  return { credits: [], contacts: [], hospital: "" };
}

// Lo que solo pide la orden del día de una jornada.
export function emptyCall() {
  return {
    generalCall: "", ready: "", lunch: "", snack: "", dinner: "", wrap: "",
    meetingPoint: "", sunrise: "", sunset: "", weather: "",
    reserveSceneId: "", times: {}, castCalls: {}, extras: "", crew: [], teamNotes: "",
  };
}

export const ITEM_KINDS = { meal: "Comida", move: "Traslado", note: "Nota" };

export const sceneItem = (sceneId, fields = {}) => ({ id: createId("itm"), type: "scene", sceneId, ...fields });
export const bannerItem = (type, fields = {}) => ({ id: createId("itm"), type, label: ITEM_KINDS[type] ?? "", minutes: type === "note" ? 0 : 60, ...fields });

// Recalcula las escenas de la jornada a partir de sus elementos.
const withSceneIds = (day) => ({ ...day, sceneIds: [...new Set(day.items.filter((item) => item.type === "scene").map((item) => item.sceneId))] });

// `sceneIds` se acepta como atajo para crear la jornada con esas escenas.
export function createDay(fields = {}) {
  const { sceneIds, ...rest } = fields;
  return withSceneIds({ id: createId("day"), date: "", start: "", notes: "", items: (sceneIds ?? []).map((id) => sceneItem(id)), breaksAfter: [], ...rest });
}

// Completa lo que falte. Los planes de la versión 2 (solo `sceneIds`) pasan a elementos; en
// ellos una escena repetida era un error (aún no había partes) y se queda solo la primera.
export function normalizePlan(input) {
  const seen = new Set();
  const days = (input?.days ?? []).map((day) => {
    const { sceneIds, ...rest } = day;
    return withSceneIds({
      ...createDay(),
      ...rest,
      items: day.items ?? (sceneIds ?? []).filter((id) => !seen.has(id) && seen.add(id)).map((id) => sceneItem(id)),
      call: { ...emptyCall(), ...(day.call ?? {}) },
    });
  });
  return {
    version: PLAN_VERSION,
    days,
    scenes: { ...(input?.scenes ?? {}) },
    production: { ...emptyProduction(), ...(input?.production ?? {}) },
    schedule: { ...emptySchedule(), ...(input?.schedule ?? {}) },
    budget: normalizeBudget(input?.budget),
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

export const dayPages = (project, plan, day) => day.items.filter((item) => item.type === "scene").reduce((sum, item) => sum + itemPages(project, plan, item), 0);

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

// Pone una escena entera en una jornada (o la saca del plan con dayId null) en la posición
// indicada de sus elementos. Si estaba repartida en partes, vuelve a ser una sola.
export function moveScene(plan, sceneId, dayId, index = Infinity) {
  const days = plan.days.map((day) => ({ ...day, items: day.items.filter((item) => !(item.type === "scene" && item.sceneId === sceneId)) }));
  const target = days.find((day) => day.id === dayId);
  if (target) target.items.splice(Math.min(index, target.items.length), 0, sceneItem(sceneId));
  return { ...plan, days: days.map(withSceneIds) };
}

// Mueve un elemento (una parte de escena o una barra) a otra posición o jornada; con dayId
// null lo quita del plan.
export function moveItem(plan, itemId, dayId, index = Infinity) {
  const item = plan.days.flatMap((day) => day.items).find((entry) => entry.id === itemId);
  if (!item) return plan;
  let removedAt = -1;
  const days = plan.days.map((day) => {
    const at = day.items.findIndex((entry) => entry.id === itemId);
    if (at >= 0 && day.id === dayId) removedAt = at;
    return at < 0 ? day : { ...day, items: day.items.filter((entry) => entry.id !== itemId) };
  });
  const target = days.find((day) => day.id === dayId);
  if (target) {
    // Dentro de la misma jornada, la posición de destino ya no cuenta el hueco que deja.
    const position = removedAt >= 0 && index > removedAt ? index - 1 : index;
    target.items.splice(Math.min(position, target.items.length), 0, item);
  }
  return { ...plan, days: days.map(withSceneIds) };
}

export function updateItem(plan, itemId, fields) {
  return { ...plan, days: plan.days.map((day) => withSceneIds({ ...day, items: day.items.map((item) => (item.id === itemId ? { ...item, ...fields } : item)) })) };
}

// Añade una barra (comida, traslado, nota) al final de la jornada o en la posición dada.
export function addBanner(plan, dayId, type, index = Infinity) {
  const banner = bannerItem(type);
  const days = plan.days.map((day) => {
    if (day.id !== dayId) return day;
    const items = [...day.items];
    items.splice(Math.min(index, items.length), 0, banner);
    return { ...day, items };
  });
  return { plan: { ...plan, days }, itemId: banner.id };
}

// Parte una escena: añade otra parte justo después de la elegida, en la misma jornada.
// Las partes se arrastran luego a otras jornadas.
export function splitItem(plan, itemId) {
  const days = plan.days.map((day) => {
    const at = day.items.findIndex((item) => item.id === itemId);
    if (at < 0 || day.items[at].type !== "scene") return day;
    const items = [...day.items];
    items.splice(at + 1, 0, sceneItem(day.items[at].sceneId));
    return withSceneIds({ ...day, items });
  });
  return { ...plan, days };
}

// Partes de una escena en orden de plan: [{ day, dayIndex, item }].
export function sceneParts(plan, sceneId) {
  return plan.days.flatMap((day, dayIndex) => day.items.filter((item) => item.type === "scene" && item.sceneId === sceneId).map((item) => ({ day, dayIndex, item })));
}

// Número de parte de un elemento de escena: { n, of }, o null si la escena va entera.
export function itemPart(plan, item) {
  const parts = sceneParts(plan, item.sceneId);
  if (parts.length < 2) return null;
  return { n: parts.findIndex((part) => part.item.id === item.id) + 1, of: parts.length };
}

// Reparte un total entre las partes: las que dicen su valor se respetan y el resto se divide
// a partes iguales (lo que sobra va a las primeras).
function share(parts, key, total, item) {
  const own = (entry) => entry[key] !== undefined && entry[key] !== null;
  if (parts.length < 2) return total;
  if (own(item)) return item[key];
  const free = parts.filter((part) => !own(part.item));
  const rest = Math.max(0, total - parts.filter((part) => own(part.item)).reduce((sum, part) => sum + part.item[key], 0));
  const at = free.findIndex((part) => part.item.id === item.id);
  return Math.floor(rest / free.length) + (at < rest % free.length ? 1 : 0);
}

export const itemPages = (project, plan, item) => share(sceneParts(plan, item.sceneId), "eighths", scenePages(project, item.sceneId), item);
export const itemMinutes = (plan, item) => (item.type === "scene" ? share(sceneParts(plan, item.sceneId), "minutes", sceneMinutes(plan, item.sceneId), item) : item.minutes ?? 0);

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
    // El número tal como se enseña en producción (work.sceneNumbering): 1, 2, 3… o 1A, 1B… Nunca
    // vacío. Solo para mostrar: no se ordena ni se compara por él (el orden es el del guion).
    code: sceneLabel(project, scene, "production") || "—",
    internalCode: sceneCode(project, scene),
    heading: scene.heading,
    location: location?.name ?? "",
    intExt: scene.intExt,
    timeOfDay: scene.timeOfDay,
    summary: scene.summary,
    characters: scene.characterIds.map((id) => project.characters.find((item) => item.id === id)).filter(Boolean),
  };
}

const isNight = (timeOfDay) => /noche|night/i.test(timeOfDay ?? "");
const isDawn = (timeOfDay) => /amanecer|alba/i.test(timeOfDay ?? "");
const isDusk = (timeOfDay) => /atardecer|anochecer|ocaso/i.test(timeOfDay ?? "");
const isExterior = (intExt) => /ext/i.test(intExt ?? "") && !/^int\.?$/i.test(intExt ?? "");

// Colores de tira del código clásico (blanco, amarillo, azul, verde) más rosa para el amanecer
// y naranja para el atardecer. Van de claro a oscuro con saltos de gris parecidos (gris =
// 0,299 R + 0,587 G + 0,114 B: 255, 219, 189, 161, 135, 107) para que se distingan también
// impresos en blanco y negro; el más oscuro aún se lee con texto negro.
export const TONES = [
  { key: "int-day", label: "INT · DÍA", rgb: [255, 255, 255] },
  { key: "ext-day", label: "EXT · DÍA", rgb: [247, 226, 110] },
  { key: "dawn", label: "AMANECER", rgb: [232, 168, 188] },
  { key: "dusk", label: "ATARDECER", rgb: [232, 142, 72] },
  { key: "int-night", label: "INT · NOCHE", rgb: [110, 136, 192] },
  { key: "ext-night", label: "EXT · NOCHE", rgb: [84, 122, 90] },
];

// Tono de tira: interior/exterior por día/noche; amanecer y atardecer aparte.
export function stripTone(info) {
  if (info.missing) return "missing";
  if (isDawn(info.timeOfDay)) return "dawn";
  if (isDusk(info.timeOfDay)) return "dusk";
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
// Cada actor se cita a su hora: `items` son sus escenas (o partes) del día en orden de rodaje y
// `firstTime` la hora a la que empieza la primera, según el horario de la jornada (vacía si la
// jornada no tiene hora de inicio). Sirve para decidir su recogida y su paso por maquillaje.
//
// Quién se cita por defecto (M22): un personaje que solo es una voz en off (V.O.) en todas sus
// escenas del día no se cita; hace falta que la escena lo diga en `scene.voiceOnlyIds` (ids de
// los personajes que en esa escena solo suenan fuera de plano). La persona puede cambiarlo a mano
// para cada actor y día con `call.castCalls[id].cite` (true: citarlo; false: no citarlo).
// `castCallRows` devuelve todos los que salen ese día, con `cited` dicho; `citedCastRows` solo los citados.
export function castCallRows(project, plan, day) {
  const number = plan.days.findIndex((item) => item.id === day.id) + 1;
  const { times } = daySchedule(plan, day);
  return numberedCast(project)
    .map(({ character, number: castNumber }) => {
      const items = day.items.filter((item) => item.type === "scene" && sceneInfo(project, item.sceneId).characters.some((person) => person.id === character.id));
      const call = day.call.castCalls[character.id] ?? {};
      const voiceOnly = items.length > 0 && items.every((item) => (sceneInfo(project, item.sceneId).scene?.voiceOnlyIds ?? []).includes(character.id));
      return {
        character,
        castNumber,
        actor: actorOf(project, character.id),
        scenes: [...new Set(items.map((item) => sceneInfo(project, item.sceneId).code))],
        items,
        firstTime: items.length ? times[items[0].id] ?? "" : "",
        status: workStatus(project, plan, character.id, number),
        call,
        voiceOnly,
        cited: typeof call.cite === "boolean" ? call.cite : !voiceOnly,
      };
    })
    .filter((row) => row.scenes.length);
}

export const citedCastRows = (project, plan, day) => castCallRows(project, plan, day).filter((row) => row.cited);

// Citación general de la jornada: la que se escribió o, si está vacía, la hora de inicio de la jornada (M22).
export const generalCallOf = (day) => day.call?.generalCall || day.start || "";
// Fin de jornada: el escrito o el calculado (inicio + duración).
export const wrapOf = (plan, day) => day.call?.wrap || dayEnd(plan, day);

// La hoja de desglose de cada escena está en desglose.js.

// Escenas en el orden del plan (jornada a jornada) y después las que no tienen jornada. Una
// escena repartida en partes sale una vez, en la jornada de su primera parte.
export function scenesInPlanOrder(project, plan) {
  const seen = new Set();
  return [
    ...plan.days.flatMap((day, index) => day.sceneIds.filter((id) => !seen.has(id) && seen.add(id)).map((id) => ({ id, dayNumber: index + 1 }))),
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

export const dayMinutes = (plan, day) => day.items.reduce((sum, item) => sum + itemMinutes(plan, item), 0);

const toMinutes = (time) => { const match = String(time ?? "").match(/^(\d{1,2}):(\d{2})/); return match ? Number(match[1]) * 60 + Number(match[2]) : null; };
const toTime = (minutes) => `${String(Math.floor(minutes / 60) % 24).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

// Horario de la jornada: desde la hora de inicio, cada elemento empieza cuando acaba el
// anterior. Devuelve { times: { [itemId]: "HH:MM" }, end: "HH:MM" }; sin hora de inicio, vacío.
export function daySchedule(plan, day) {
  let current = toMinutes(day.start);
  if (current === null) return { times: {}, end: "" };
  const times = {};
  day.items.forEach((item) => {
    times[item.id] = toTime(current);
    current += itemMinutes(plan, item);
  });
  return { times, end: toTime(current) };
}

export function updateSchedule(plan, fields) {
  return { ...plan, schedule: { ...emptySchedule(), ...plan.schedule, ...fields } };
}

// Días sin rodaje tras una jornada: descanso, viaje o ensayo. No cuentan como jornada ni cambian la numeración.
export const BREAK_KINDS = { rest: "Descanso", travel: "Viaje", rehearsal: "Ensayo" };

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
    !scenePages(project, sceneId) && "sin páginas",
    !info.location && "sin localización",
    !info.characters.length && "sin personajes",
  ].filter(Boolean);
}

// Duración de la jornada en horas (8, 10, 12…): la suya o, si no tiene, la del rodaje. La
// comida, los traslados y las notas con duración cuentan dentro de la jornada.
export const dayHoursOf = (plan, day) => day.hours ?? plan.schedule?.dayHours ?? 10;

// Bolsa de tiempo de la jornada: total, ocupado y lo que queda (negativo si se pasa).
export function dayBudget(plan, day) {
  const total = Math.round(dayHoursOf(plan, day) * 60);
  const used = dayMinutes(plan, day);
  return { total, used, left: total - used };
}

// Hora prevista de fin de jornada: inicio + duración. Sin hora de inicio, vacía.
export function dayEnd(plan, day) {
  const start = toMinutes(day.start);
  return start === null ? "" : toTime(start + Math.round(dayHoursOf(plan, day) * 60));
}

export function dayWarnings(plan, day) {
  const { left } = dayBudget(plan, day);
  return [
    !day.date && "sin fecha",
    !day.sceneIds.length && "sin escenas",
    left < 0 && `${formatDuration(-left)} de más en una jornada de ${dayHoursOf(plan, day)} h`,
  ].filter(Boolean);
}

// «Quedan 2h30 de 10 h», «Llena (10 h)» o «45m de más (10 h)».
export function budgetText(plan, day) {
  const { left } = dayBudget(plan, day);
  const hours = `${dayHoursOf(plan, day)} h`;
  if (left > 0) return `quedan ${formatDuration(left)} de ${hours}`;
  return left === 0 ? `llena (${hours})` : `${formatDuration(-left)} de más (${hours})`;
}


// Escenas vigentes en orden de guion: por secuencia, escena y letra internas (como scenesByLocation
// del contrato); nunca por el número que se enseña, que puede ser 1, 2, 3 o 2A.
export function scriptOrder(project) {
  const sequence = (scene) => project.sequences.find((item) => item.id === scene.sequenceId);
  const key = (scene) => [sequence(scene)?.order ?? 0, Number.parseFloat(sequence(scene)?.number) || 0, scene.order ?? 0, String(scene.letter ?? "")];
  return activeScenes(project).slice().sort((a, b) => {
    const [x, y] = [key(a), key(b)];
    return x[0] - y[0] || x[1] - y[1] || x[2] - y[2] || x[3].localeCompare(y[3]);
  });
}

// Nº de hoja de desglose: el orden de la escena en el guion (Hoja #01, #02…).
export function sheetNumber(project, sceneId) {
  const index = scriptOrder(project).findIndex((scene) => scene.id === sceneId);
  return index < 0 ? "" : String(index + 1).padStart(2, "0");
}

// «Loc.» (localización natural) o «Est.» (estudio, plató), según la localización de la escena.
export function locationKind(project, sceneId) {
  const scene = project.scenes.find((item) => item.id === sceneId);
  const kind = project.locations.find((item) => item.id === scene?.locationId)?.kind;
  return kind === "natural" ? "Loc." : kind === "estudio" ? "Est." : "";
}


// Primera y última jornada en que trabaja un personaje (con su fecha si la jornada la tiene):
// son la E y la T del ECDT, las fechas de contratación del actor.
export function castWindow(project, plan, characterId) {
  const days = castCalendar(project, plan).find((row) => row.character.id === characterId)?.days ?? [];
  if (!days.length) return null;
  const at = (number) => ({ number, date: plan.days[number - 1]?.date ?? "" });
  return { first: at(days[0]), last: at(days.at(-1)), count: days.length };
}

// Calendario de actores («day out of days»): por personaje con jornadas, su estado en cada
// jornada (E, C, D, T o E/T; vacío fuera de su tramo) y los totales: jornadas de trabajo,
// días de descanso dentro del tramo y días contratados (de la primera a la última).
export function castDayOutOfDays(project, plan) {
  return numberedCast(project).map(({ character, number }) => {
    const statuses = plan.days.map((_, index) => workStatus(project, plan, character.id, index + 1));
    const worked = statuses.filter((status) => status && status !== "D").length;
    const rest = statuses.filter((status) => status === "D").length;
    return { character, number, actor: actorOf(project, character.id), statuses, worked, rest, total: worked + rest, window: castWindow(project, plan, character.id) };
  }).filter((row) => row.worked);
}

// Aviso de luz: con amanecer y anochecer en la orden del día y la jornada con hora de inicio,
// un exterior de día que acaba después del anochecer (o empieza antes del amanecer) y un
// exterior de noche que empieza antes del anochecer. Solo avisa: decide la persona.
export function lightWarnings(project, plan, day) {
  const sunrise = toMinutes(day.call?.sunrise);
  const sunset = toMinutes(day.call?.sunset);
  if (sunrise === null || sunset === null || !day.start) return [];
  const { times } = daySchedule(plan, day);
  return day.items.filter((item) => item.type === "scene").flatMap((item) => {
    const info = sceneInfo(project, item.sceneId);
    if (!isExterior(info.intExt)) return [];
    const start = toMinutes(times[item.id]);
    const end = start + itemMinutes(plan, item);
    const span = `${toTime(start)}–${toTime(end)}`;
    if (isNight(info.timeOfDay)) {
      return start < sunset && end > sunrise ? [`${info.code} (EXT noche) ${span}: aún es de día (anochece a las ${day.call.sunset})`] : [];
    }
    if (isDawn(info.timeOfDay) || isDusk(info.timeOfDay)) return [];
    if (end > sunset) return [`${info.code} (EXT día) ${span}: anochece a las ${day.call.sunset}`];
    if (start < sunrise) return [`${info.code} (EXT día) ${span}: amanece a las ${day.call.sunrise}`];
    return [];
  });
}

// Todos los avisos de una jornada: los suyos y los de luz.
export const allDayWarnings = (project, plan, day) => [...dayWarnings(plan, day), ...lightWarnings(project, plan, day)];

// Ordena las escenas de una jornada de un clic; las barras (comida, traslado, nota) se quedan en
// su posición y las escenas se reparten en los huecos que quedan.
// - "location": agrupa por localización (en el orden en que aparece cada una) para no ir y volver.
// - "light": amanecer, día, atardecer y noche; dentro de cada una, por localización.
const LIGHT_ORDER = (timeOfDay) => (isDawn(timeOfDay) ? 0 : isDusk(timeOfDay) ? 2 : isNight(timeOfDay) ? 3 : 1);

export function sortDayScenes(project, plan, dayId, mode) {
  return {
    ...plan,
    days: plan.days.map((day) => {
      if (day.id !== dayId) return day;
      const scenes = day.items.filter((item) => item.type === "scene");
      const locationOf = (item) => sceneInfo(project, item.sceneId).location || "";
      const firstSeen = [...new Set(scenes.map(locationOf))];
      const key = (item) => [mode === "light" ? LIGHT_ORDER(sceneInfo(project, item.sceneId).timeOfDay) : 0, firstSeen.indexOf(locationOf(item))];
      const sorted = scenes.map((item, index) => ({ item, index })).sort((a, b) => {
        const [x, y] = [key(a.item), key(b.item)];
        return x[0] - y[0] || x[1] - y[1] || a.index - b.index;
      }).map((entry) => entry.item);
      let next = 0;
      return { ...day, items: day.items.map((item) => (item.type === "scene" ? sorted[next++] : item)) };
    }),
  };
}
