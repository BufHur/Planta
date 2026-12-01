// Mapa del guion en carriles (como el de Final Draft 13): páginas, actos, secuencias y escenas a la misma escala, con el color
// de la trama de cada escena y una raya donde está el cursor. Puro: no toca la pantalla.
import { STRUCTURE_GUIDE } from "./structure.js";

const MIN_WEIGHT = 0.5; // una escena casi vacía sigue teniendo un hueco donde hacer clic

// «ACTO I · ACTO II» → «Acto II» (el último); el número romano se queda en mayúsculas.
const romanAct = (label) => {
  const last = String(label ?? "").split("·").pop().trim();
  const [word = "", ...rest] = last.split(/\s+/);
  return word ? [word.charAt(0).toUpperCase() + word.slice(1).toLowerCase(), ...rest].join(" ") : "";
};

// Cada escena: { id, label, title, eighths, color, sequence, sequenceTitle }. `actStarts` = Map(idEscena → «ACTO II») (vacío si
// la estructura no tiene actos) y `sequences` activa el carril de secuencias. Devuelve tramos en tanto por ciento (0-100).
export function buildScriptMap(scenes, { actStarts = new Map(), sequences = false } = {}) {
  const weights = scenes.map((scene) => Math.max(Number(scene.eighths) || 0, MIN_WEIGHT));
  const total = weights.reduce((sum, weight) => sum + weight, 0) || 1;
  const eighths = scenes.reduce((sum, scene) => sum + (Number(scene.eighths) || 0), 0);
  const pct = (value) => (value / total) * 100;

  let run = 0;
  const placed = scenes.map((scene, index) => {
    const item = { ...scene, start: pct(run), size: pct(weights[index]), from: run, to: run + weights[index] };
    run += weights[index];
    return item;
  });

  const group = (startOf) => {
    const list = [];
    placed.forEach((scene, index) => {
      const starts = startOf(scene, index, list.at(-1));
      if (starts || !list.length) list.push({ first: scene, last: scene, name: "", start: scene.start, from: scene.from });
      else list.at(-1).last = scene;
    });
    return list.map((entry) => ({ ...entry, size: entry.last.start + entry.last.size - entry.start, to: entry.last.to }));
  };

  const acts = actStarts.size
    ? group((scene, index) => actStarts.has(scene.id) && index > 0).map((entry) => ({ id: entry.first.id, name: romanAct(actStarts.get(entry.first.id) ?? "ACTO I"), start: entry.start, size: entry.size, from: entry.from, to: entry.to }))
    : [];
  const seqs = sequences
    ? group((scene, index, current) => index > 0 && current && String(scene.sequence ?? "") !== String(current.first.sequence ?? "")).map((entry) => ({
        id: entry.first.id,
        name: entry.first.sequenceTitle || `Secuencia ${entry.first.sequence ?? ""}`.trim(),
        start: entry.start,
        size: entry.size,
        from: entry.from,
        to: entry.to,
        scenes: placed.filter((scene) => scene.from >= entry.from && scene.to <= entry.to).length,
      }))
    : [];

  // Páginas: una marca cada tantas páginas para que no se amontonen (una página son 8 octavos).
  const pages = Math.max(1, Math.ceil(eighths / 8));
  const step = [1, 2, 5, 10, 20, 25, 50, 100].find((candidate) => pages / candidate <= 16) ?? 100;
  const ticks = [];
  for (let page = 1; page <= pages; page += page === 1 && step > 1 ? step - 1 : step) {
    const percent = eighths ? ((page - 1) * 8 / eighths) * 100 : 0;
    if (percent < 100) ticks.push({ label: String(page), percent });
  }
  return { total, eighths, pages, ticks, acts, sequences: seqs, scenes: placed };
}

// Dónde cae el cursor (0-100): dentro de su escena, según lo escrito antes de él. null si no está en ninguna escena del mapa.
export function cursorPercent(map, blocks, activeId) {
  const ids = new Set(map.scenes.map((scene) => scene.id));
  const scenes = [];
  blocks.forEach((block) => {
    if (block.type === "scene-heading" && ids.has(block.id)) scenes.push({ id: block.id, blocks: [block] });
    else scenes.at(-1)?.blocks.push(block);
  });
  const length = (list) => list.reduce((sum, block) => sum + String(block.text ?? "").length + 1, 0);
  for (const scene of scenes) {
    const index = scene.blocks.findIndex((block) => block.id === activeId);
    if (index === -1) continue;
    const placed = map.scenes.find((item) => item.id === scene.id);
    const whole = length(scene.blocks);
    return placed.start + placed.size * (whole ? length(scene.blocks.slice(0, index)) / whole : 0);
  }
  return null;
}

// Objetivo de páginas de cada acto, desde la guía de la estructura: Tres actos termina el acto I hacia el 20-25 % y el II hacia el 75 %.
// Devuelve null si la plantilla no tiene actos. Es una guía, nunca un aviso.
export function actTargets(template, totalPages) {
  const guide = STRUCTURE_GUIDE[template];
  if (template !== "tres-actos" || !guide) return null;
  const pages = Math.max(1, Math.round(totalPages));
  const mid = ([a, b]) => (a + b) / 2 / 100;
  const first = Math.max(1, Math.round(pages * mid(guide.giro1)));
  const second = Math.max(first, Math.round(pages * mid(guide.giro2)));
  const span = (from, to) => ({ from: Math.min(from, pages), to: Math.max(Math.min(from, pages), to) });
  return [span(1, first), span(first + 1, second), span(second + 1, pages)];
}

// «págs. 1-7» (o «pág. 3» si es una sola).
export const pagesText = (from, to) => (from === to ? `pág. ${from}` : `págs. ${from}-${to}`);

// Las páginas que ocupa de verdad un tramo del mapa (por octavos acumulados).
export function realPages(entry) {
  const from = Math.floor(entry.from / 8) + 1;
  const to = Math.max(from, Math.ceil(entry.to / 8));
  return { from, to };
}
