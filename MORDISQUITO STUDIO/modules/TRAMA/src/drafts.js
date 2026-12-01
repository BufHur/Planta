// Versiones del guion: una copia con nombre de los bloques (con sus ids), el título y la autoría, para volver a ella
// o ver qué cambió. Puro: no toca la pantalla. Solo es del guion de TRAMA (no de plantas, plan ni presupuesto).
// modules.TRAMA.drafts = [{ id, name, createdAt, auto, blocks, title, author, pages, scenes }]
import { layoutScreenplay } from "./screenplayFormat.js";

export const DRAFTS_WARN_BYTES = 5 * 1024 * 1024; // más de 5 MB solo en versiones: se avisa

let counter = 0;
export function newDraftId() {
  counter += 1;
  return `ver_${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 5)}`;
}

// Los campos de un bloque que forman parte del guion (sin nada de la pantalla).
const BLOCK_FIELDS = ["id", "type", "text", "sequence", "letter", "storyDay", "joinPrevious", "sequenceTitle", "shortTitle", "sceneId", "dual"];
const copyBlock = (block) => Object.fromEntries(BLOCK_FIELDS.filter((key) => block[key] !== undefined).map((key) => [key, block[key]]));

export function formatDraftDate(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("es-ES", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).replace(/\./g, "");
}

// Una versión nueva. El nombre, si no se da, es la fecha.
export function createDraft({ name = "", blocks, title = "", author = "", auto = false, now = new Date() }) {
  const copy = blocks.map(copyBlock);
  return {
    id: newDraftId(),
    name: String(name).trim() || formatDraftDate(now.toISOString()),
    createdAt: now.toISOString(),
    auto: Boolean(auto),
    blocks: copy,
    title: String(title ?? ""),
    author: String(author ?? ""),
    pages: layoutScreenplay(copy).length,
    scenes: copy.filter((block) => block.type === "scene-heading").length,
  };
}

// Lo que se lee de un archivo: solo versiones bien formadas.
export function sanitizeDrafts(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  return raw
    .filter((draft) => draft && typeof draft.id === "string" && draft.id && !seen.has(draft.id) && Array.isArray(draft.blocks) && seen.add(draft.id))
    .map((draft) => {
      const blocks = draft.blocks
        .filter((block) => block && typeof block.id === "string" && typeof block.type === "string")
        .map((block) => copyBlock({ ...block, text: String(block.text ?? "") }));
      return {
        id: draft.id,
        name: String(draft.name ?? "").trim() || "Versión",
        createdAt: typeof draft.createdAt === "string" ? draft.createdAt : "",
        auto: Boolean(draft.auto),
        blocks,
        title: String(draft.title ?? ""),
        author: String(draft.author ?? ""),
        pages: Number.isFinite(draft.pages) ? draft.pages : layoutScreenplay(blocks).length,
        scenes: Number.isFinite(draft.scenes) ? draft.scenes : blocks.filter((block) => block.type === "scene-heading").length,
      };
    });
}

// Lo que ocupan las versiones guardadas (bytes aproximados) y si hay que avisar.
export function draftsSize(drafts) {
  return new TextEncoder().encode(JSON.stringify(drafts ?? [])).length;
}
export function formatBytes(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toLocaleString("es-ES", { maximumFractionDigits: 1 })} MB`;
}
export const draftsTooBig = (drafts) => draftsSize(drafts) > DRAFTS_WARN_BYTES;

// Los bloques de una versión para volver a ella (con sus ids: las escenas recuperan los suyos y SET y ORDEN siguen enlazados).
export function blocksOfDraft(draft) {
  return draft.blocks.map((block) => ({ ...block }));
}

// --- Comparar ---

// Las palabras de un texto, cada una con los espacios que le siguen: [{ word, text }].
const tokens = (text) => [...String(text ?? "").matchAll(/(\S+)(\s*)/g)].map((match) => ({ word: match[1], text: match[0] }));

// Diferencia palabra a palabra: [{ text, kind: "same" | "add" | "del" }], con lo contiguo del mismo tipo junto.
export function wordDiff(before, after) {
  const a = tokens(before);
  const b = tokens(after);
  const merged = [];
  const push = (kind, text) => {
    if (merged.length && merged.at(-1).kind === kind) merged.at(-1).text += text;
    else merged.push({ text, kind });
  };
  if (a.length * b.length > 400000) {
    // Bloque enorme: se enseña todo lo viejo como quitado y lo nuevo como añadido.
    if (before) push("del", before);
    if (after) push("add", after);
    return merged;
  }
  // Subsecuencia común más larga
  const table = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      table[i][j] = a[i].word === b[j].word ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i].word === b[j].word) {
      push("same", b[j].text);
      i += 1;
      j += 1;
    } else if (i < a.length && (j >= b.length || table[i + 1][j] >= table[i][j + 1])) {
      push("del", a[i].text);
      i += 1;
    } else {
      push("add", b[j].text);
      j += 1;
    }
  }
  return merged;
}

const squash = (text) => String(text ?? "").replace(/\s+/g, " ").trim();

// Compara dos listas de bloques emparejándolos por su id. Devuelve { rows, summary, text }:
// rows: en el orden de la versión nueva (lo quitado, detrás de su vecino anterior) con
//   { id, type, status: "same" | "added" | "removed" | "changed", parts: [{ text, kind }], sceneId }.
export function diffBlocks(before, after) {
  const oldById = new Map(before.map((block) => [block.id, block]));
  const newIds = new Set(after.map((block) => block.id));
  const removedAfter = new Map();
  let anchor = "__start";
  before.forEach((block) => {
    if (newIds.has(block.id)) anchor = block.id;
    else removedAfter.set(anchor, [...(removedAfter.get(anchor) ?? []), block]);
  });
  const rows = [];
  const removedRows = (key) => (removedAfter.get(key) ?? []).forEach((block) => rows.push({ id: block.id, type: block.type, status: "removed", parts: [{ text: block.text, kind: "del" }] }));
  removedRows("__start");
  after.forEach((block) => {
    const old = oldById.get(block.id);
    if (!old) rows.push({ id: block.id, type: block.type, status: "added", parts: [{ text: block.text, kind: "add" }] });
    else if (squash(old.text) === squash(block.text) && old.type === block.type) rows.push({ id: block.id, type: block.type, status: "same", parts: [{ text: block.text, kind: "same" }] });
    else rows.push({ id: block.id, type: block.type, status: "changed", parts: wordDiff(old.text, block.text) });
    removedRows(block.id);
  });

  // La escena de cada fila: su último encabezado.
  let scene = null;
  rows.forEach((row) => {
    if (row.type === "scene-heading") scene = row.id;
    row.sceneId = scene;
  });
  const byScene = new Map();
  rows.forEach((row) => {
    const entry = byScene.get(row.sceneId) ?? { heading: null, changed: false };
    if (row.type === "scene-heading") entry.heading = row.status;
    if (row.status !== "same") entry.changed = true;
    byScene.set(row.sceneId, entry);
  });
  const summary = { changedScenes: 0, newScenes: 0, removedScenes: 0, changedCues: 0, changes: rows.filter((row) => row.status !== "same").length };
  byScene.forEach((entry, id) => {
    if (id === null) return;
    if (entry.heading === "added") summary.newScenes += 1;
    else if (entry.heading === "removed") summary.removedScenes += 1;
    else if (entry.changed) summary.changedScenes += 1;
  });
  summary.changedCues = rows.filter((row) => row.type === "dialogue" && row.status !== "same").length;
  return { rows, summary, text: summaryText(summary) };
}

export function summaryText(summary) {
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const parts = [];
  if (summary.changedScenes) parts.push(plural(summary.changedScenes, "escena cambiada", "escenas cambiadas"));
  if (summary.newScenes) parts.push(plural(summary.newScenes, "nueva", "nuevas"));
  if (summary.removedScenes) parts.push(plural(summary.removedScenes, "eliminada", "eliminadas"));
  if (summary.changedCues) parts.push(plural(summary.changedCues, "réplica cambiada", "réplicas cambiadas"));
  return parts.length ? parts.join(", ") : summary.changes ? `${plural(summary.changes, "cambio", "cambios")}` : "Sin cambios";
}
