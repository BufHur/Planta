// Líneas del presupuesto que se rellenan solas a partir de lo que ORDEN ya sabe (parte 2 de
// docs/FONDO-EN-ORDEN.md). Nada de esto se guarda hasta que la persona lo toca:
//
// - `autoCandidates` calcula, con el plan y el proyecto de ahora, qué líneas salen solas.
// - `budgetLines` las junta con las guardadas: una línea automática solo guarda lo que escribió la
//   persona (precio, cedido, valor estimado), y su concepto y cantidad se recalculan si cambia el plan.
//   Si la persona cambia concepto, cantidad, unidad o partida, pasa a manual y ya no se toca; se
//   puede volver a automática (`restoreAuto`).
// - Una línea automática que ya no tiene origen (se quitó a la persona o la jornada) desaparece;
//   una manual se queda.

import { castPerson, crew } from "./contract.js";
import { sourcingSummary } from "./desglose.js";
import { castCallRows, sceneParts, scenesInPlanOrder } from "./plan.js";
import { budgetOf, createLine } from "./budget.js";

const unique = (list) => [...new Set(list)];
const same = (a, b) => a.kind === b.kind && a.id === b.id;

// Etiqueta con la que el equipo aparece en las citaciones de la orden del día (callsheet.jsx).
export const crewLabel = (person) => [person.role, person.name.trim()].filter(Boolean).join(" — ");

function crewChapter(person) {
  if (/guionista/i.test(person.role)) return 1;
  return person.department === "Postproducción" ? 8 : 2;
}

// Partida del presupuesto a la que va un elemento del desglose.
const BREAKDOWN_CHAPTER = { vehicles: 7, equipment: 6, lighting: 6, sound: 8, production: 9 };
const breakdownChapter = (category) => BREAKDOWN_CHAPTER[category] ?? 5;

const SOURCE_WORD = { ALQUILADO: "alquilado", COMPRADO: "comprado" };

// Jornadas (número desde 1) en que el equipo está citado: las de la orden del día donde figura.
// Si aún no se ha citado a nadie en ninguna orden, se sugiere todas las jornadas del plan.
function crewDays(plan, person) {
  const anyCited = plan.days.some((day) => day.call.crew.length > 0);
  if (!anyCited) return plan.days.length;
  const label = crewLabel(person);
  return plan.days.filter((day) => day.call.crew.some((row) => row.role === label)).length;
}

export function autoCandidates(project, plan) {
  const candidates = [];
  const add = (kind, id, fields) => candidates.push({ chapter: 1, quantity: 1, unit: "unidad", price: 0, ...fields, source: { kind, id } });

  // Equipo: una línea por persona, a su tarifa por jornada.
  crew(project).filter((person) => person.name.trim() || person.role.trim()).forEach((person) => {
    add("person", person.id, { chapter: crewChapter(person), concept: crewLabel(person) || "Equipo", quantity: crewDays(plan, person), unit: "jornada" });
  });

  // Reparto: una línea por actor, con las jornadas en que se cita alguno de sus personajes.
  const castByDay = plan.days.map((day) => castCallRows(project, plan, day).filter((row) => row.cited));
  (project.people ?? []).filter((person) => person.kind === "reparto" && person.status !== "missing" && person.name.trim()).forEach((person) => {
    const days = castByDay.filter((rows) => rows.some((row) => person.characterIds.includes(row.character.id))).length;
    const characters = person.characterIds.map((id) => project.characters.find((item) => item.id === id)?.name).filter(Boolean);
    add("person", person.id, { chapter: 3, concept: `${person.name.trim()}${characters.length ? ` (${characters.join(", ")})` : ""}`, quantity: days, unit: "jornada" });
  });

  // Dietas: personas citadas en cada jornada, sumadas; el precio es por persona y día.
  const personDays = plan.days.reduce((total, day, index) => {
    const actors = unique(castByDay[index].map((row) => castPerson(project, row.character.id)?.id ?? row.character.id)).length;
    return total + actors + day.call.crew.length;
  }, 0);
  if (personDays > 0) add("per-diem", "all", { chapter: 7, concept: "Dietas (personas citadas × jornadas)", quantity: personDays, unit: "jornada" });

  // Localizaciones: una línea por localización con las jornadas en que se rueda en ella.
  project.locations.filter((location) => location.status !== "missing").forEach((location) => {
    const days = plan.days.filter((day) => day.sceneIds.some((id) => project.scenes.find((scene) => scene.id === id)?.locationId === location.id)).length;
    if (days > 0) add("location", location.id, { chapter: 4, concept: `Localización: ${location.name}`, quantity: days, unit: "jornada" });
  });

  // Arte y más: lo que el desglose dice que hay que alquilar o comprar.
  const scenes = scenesInPlanOrder(project, plan).flatMap(({ id }) => {
    const parts = sceneParts(plan, id);
    return parts.length ? parts.map((part) => ({ id, dayNumber: part.dayIndex + 1 })) : [{ id, dayNumber: 0 }];
  });
  sourcingSummary(plan, scenes).filter((entry) => SOURCE_WORD[entry.source]).forEach((entry) => {
    add("breakdown", `${entry.source}|${entry.category}|${entry.name.toLowerCase()}`, {
      chapter: breakdownChapter(entry.category), concept: `${entry.name} (${SOURCE_WORD[entry.source]})`, quantity: entry.qty || 1,
    });
  });

  // Material técnico: sugerencias a partir del equipo que dicen los planos de SET (solo lectura).
  const seen = new Set();
  (project.shots ?? []).filter((shot) => shot.status !== "missing").forEach((shot) => {
    String(shot.equipment ?? "").split(/[,;\n]/).map((item) => item.trim()).filter(Boolean).forEach((name) => {
      const key = name.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      add("equipment", key, { chapter: 6, concept: name, unit: "global" });
    });
  });

  return candidates;
}

// Líneas del presupuesto tal como se ven: las automáticas al día más las guardadas.
// Cada línea trae `auto` (true si se recalcula sola) y `dismissed`ones no aparecen.
export function budgetLines(project, plan) {
  const stored = budgetOf(plan).lines;
  const candidates = autoCandidates(project, plan);
  const lines = candidates.flatMap((candidate) => {
    const saved = stored.find((line) => line.source && same(line.source, candidate.source));
    if (saved?.dismissed) return [];
    if (saved?.manual) return [{ ...saved, auto: false }];
    return [{
      ...createLine(), ...candidate, id: saved?.id ?? `auto:${candidate.source.kind}:${candidate.source.id}`, manual: false, auto: true,
      price: saved?.price ?? 0, free: saved?.free ?? false, estimate: saved?.estimate ?? null, icaa: saved?.icaa ?? null,
    }];
  });
  // Guardadas sin origen (a mano) o manuales cuyo origen ya no existe; las automáticas sin origen se van.
  stored.forEach((line) => {
    if (line.dismissed) return;
    const covered = line.source && candidates.some((candidate) => same(candidate.source, line.source));
    if (covered) return;
    if (line.source && !line.manual) return;
    lines.push({ ...line, auto: false });
  });
  return lines;
}

// Las quitadas a mano (se pueden recuperar).
export const dismissedLines = (plan) => budgetOf(plan).lines.filter((line) => line.dismissed);

const saveLine = (plan, line, fields) => {
  const budget = budgetOf(plan);
  const { auto, ...clean } = line;
  const next = { ...clean, ...fields };
  const exists = budget.lines.some((item) => item.id === line.id);
  return { ...plan, budget: { ...budget, lines: exists ? budget.lines.map((item) => (item.id === line.id ? next : item)) : [...budget.lines, next] } };
};

// Cambia una línea (automática o no) y devuelve el plan. Tocar concepto, cantidad, unidad o
// partida de una automática la pasa a manual; el precio, lo cedido y su valor no.
export function editLine(plan, line, fields) {
  const touchesAuto = line.auto && ["concept", "quantity", "unit", "chapter"].some((key) => key in fields);
  return saveLine(plan, line, touchesAuto ? { ...fields, manual: true } : fields);
}

// Quita una línea: una a mano se borra; una automática se oculta (se puede recuperar).
export function dismissLine(plan, line) {
  if (line.source && !line.manual) return saveLine(plan, line, { dismissed: true });
  const budget = budgetOf(plan);
  return { ...plan, budget: { ...budget, lines: budget.lines.filter((item) => item.id !== line.id) } };
}

// Vuelve a automática una línea que la persona había cambiado: se recalcula, conservando su precio.
export function restoreAuto(plan, line) {
  return saveLine(plan, line, { manual: false, dismissed: false });
}

export function restoreDismissed(plan) {
  const budget = budgetOf(plan);
  return { ...plan, budget: { ...budget, lines: budget.lines.map((line) => (line.dismissed ? { ...line, dismissed: false } : line)) } };
}

