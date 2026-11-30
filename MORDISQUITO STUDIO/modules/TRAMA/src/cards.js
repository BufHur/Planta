// Tarjetas (corcho) y tramas con color. Puro: no toca la pantalla.
// modules.TRAMA.cards = { [idDelEncabezado]: { summary, status, threadId } }; modules.TRAMA.threads = [{ id, name, color }].
// Una tarjeta pertenece a la escena (el id de su encabezado): si la escena desaparece, la tarjeta se queda guardada.
import { createBlock } from "./screenplayRules.js";

export const CARD_STATUSES = [
  { key: "idea", label: "Idea" },
  { key: "por-escribir", label: "Por escribir" },
  { key: "escrita", label: "Escrita" },
  { key: "revisada", label: "Revisada" },
];

// Ocho colores para las tramas: los de etiqueta del design-system (--etiqueta-…). En pantalla se usa la variable CSS;
// el hexadecimal (el mismo valor) es para los PDF, que no leen CSS.
const label = (key, name, hex) => ({ key, label: name, css: `var(--etiqueta-${key})`, hex });
export const THREAD_COLORS = [
  label("rojo", "Rojo", "#8b2e23"),
  label("ocre", "Ocre", "#c58d42"),
  label("verde", "Verde", "#5b7f5a"),
  label("azul", "Azul", "#4a6f8f"),
  label("violeta", "Violeta", "#7a5a8a"),
  label("rosa", "Rosa", "#c2788a"),
  label("turquesa", "Turquesa", "#4f8f8a"),
  label("gris", "Gris", "#6f6f6f"),
];
const COLOR_KEYS = THREAD_COLORS.map((color) => color.key);
const STATUS_KEYS = CARD_STATUSES.map((status) => status.key);

export const threadCss = (key) => THREAD_COLORS.find((color) => color.key === key)?.css ?? THREAD_COLORS[7].css;
export const threadHex = (key) => THREAD_COLORS.find((color) => color.key === key)?.hex ?? THREAD_COLORS[7].hex;

let counter = 0;
export function newThreadId() {
  counter += 1;
  return `trm_${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 5)}`;
}

export function sanitizeCards(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out = {};
  Object.entries(raw).forEach(([id, card]) => {
    if (!id || !card || typeof card !== "object") return;
    out[id] = {
      summary: typeof card.summary === "string" ? card.summary : "",
      status: STATUS_KEYS.includes(card.status) ? card.status : "",
      threadId: typeof card.threadId === "string" && card.threadId ? card.threadId : null,
    };
  });
  return out;
}

export function sanitizeThreads(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  return raw
    .filter((thread) => thread && typeof thread.id === "string" && thread.id && !seen.has(thread.id) && seen.add(thread.id))
    .map((thread) => ({ id: thread.id, name: String(thread.name ?? ""), color: COLOR_KEYS.includes(thread.color) ? thread.color : "gris" }));
}

// La tarjeta de una escena con sus valores por omisión. El estado, si nadie lo eligió, sale de lo escrito:
// una escena con acción o diálogo es «Escrita» y una sin nada, «Idea».
export function cardOf(cards, scene, blocks) {
  const own = cards?.[scene.id] ?? {};
  const written = blocks ? hasContent(blocks, scene.id) : false;
  return {
    summary: own.summary ?? "",
    status: own.status || (written ? "escrita" : "idea"),
    threadId: own.threadId ?? null,
  };
}

function hasContent(blocks, sceneId) {
  const start = blocks.findIndex((block) => block.id === sceneId);
  if (start < 0) return false;
  for (let index = start + 1; index < blocks.length && blocks[index].type !== "scene-heading"; index += 1) {
    if (String(blocks[index].text ?? "").trim()) return true;
  }
  return false;
}

// Resumen que va al contrato (scene.summary): el escrito en la tarjeta o, si no hay, la primera acción.
export function cardSummary(cards, sceneId, firstAction) {
  const own = String(cards?.[sceneId]?.summary ?? "").trim();
  return own || firstAction || "";
}

// El rango de una escena: [desde, hasta) (su encabezado y todos sus bloques hasta el siguiente encabezado).
function sceneRange(blocks, sceneId) {
  const start = blocks.findIndex((block) => block.id === sceneId && block.type === "scene-heading");
  if (start < 0) return null;
  let end = start + 1;
  while (end < blocks.length && blocks[end].type !== "scene-heading") end += 1;
  return [start, end];
}

// Mueve una escena entera (encabezado y bloques) delante de otra, o al final si `beforeSceneId` es null. Los ids no
// cambian. Lo que hubiera antes del primer encabezado se queda donde está. Devuelve los bloques nuevos o null si no hay cambio.
export function moveScene(blocks, sceneId, beforeSceneId = null) {
  const range = sceneRange(blocks, sceneId);
  if (!range || sceneId === beforeSceneId) return null;
  const [start, end] = range;
  const moved = blocks.slice(start, end);
  const rest = [...blocks.slice(0, start), ...blocks.slice(end)];
  let at = rest.length;
  if (beforeSceneId) {
    at = rest.findIndex((block) => block.id === beforeSceneId && block.type === "scene-heading");
    if (at < 0) return null;
  }
  const next = [...rest.slice(0, at), ...moved, ...rest.slice(at)];
  return next.every((block, index) => block === blocks[index]) ? null : next;
}

// Una escena nueva con su encabezado y nada más, detrás de otra (o al principio si `afterSceneId` es null).
// Devuelve { blocks, sceneId }.
export function newSceneAfter(blocks, afterSceneId = null, text = "") {
  const heading = createBlock("scene-heading", text);
  let at = blocks.findIndex((block) => block.type === "scene-heading");
  if (afterSceneId) {
    const range = sceneRange(blocks, afterSceneId);
    at = range ? range[1] : blocks.length;
  } else if (at < 0) at = blocks.length;
  return { blocks: [...blocks.slice(0, at), heading, ...blocks.slice(at)], sceneId: heading.id };
}
