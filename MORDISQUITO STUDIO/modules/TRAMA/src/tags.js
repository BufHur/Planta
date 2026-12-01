// Etiquetas del desglose: TRAMA subraya en el guion lo que ORDEN desglosa (atrezo, vestuario, figuración…) y se lo pasa por
// escena, sin repetidos (docs/ETIQUETAS-DESGLOSE.md). Puro: no toca la pantalla.
//   modules.TRAMA.tags      = [{ id, blockId, start, quote, category, name, characterId, qty }]   (pegadas al bloque, como las notas)
//   modules.TRAMA.breakdown = { [idDeEscena]: [{ key, category, name, characterId, qty, tagIds }] }   (lo que ORDEN lee)
// En el documento, el personaje va por nombre normalizado (`character`); al guardar se pasa a id del contrato (`characterId`).
import { BREAKDOWN_CATEGORIES, breakdownCategory, breakdownNameKey, breakdownSuggestedName, isBreakdownCategory } from "../../../core/shared-data/breakdownCategories.js";
import { locateNote } from "./notes.js";

export { BREAKDOWN_CATEGORIES, breakdownCategory };

let counter = 0;
export function newTagId() {
  counter += 1;
  return `tag_${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 5)}`;
}

// El nombre que se propone al etiquetar (el del core): «una pistola vieja» → «Pistola vieja».
export const defaultTagName = (quote) => breakdownSuggestedName(quote);

// El texto de la casilla de las otras apariciones: «la otra aparición» con 1 y «las otras N apariciones» con 2 o más.
export function othersLabel(count, editing = false) {
  const what = count === 1 ? "la otra aparición" : `las otras ${count} apariciones`;
  return editing ? `Aplicar también a ${what}` : `Etiquetar también ${what}`;
}

const quantity = (value) => {
  const number = Number.parseInt(value, 10);
  return Number.isFinite(number) && number > 0 ? number : null;
};

export function createTag({ blockId, start, quote, category, name, character = null, qty = null }) {
  const forCharacter = breakdownCategory(category).forCharacter;
  return {
    id: newTagId(),
    blockId,
    start: Number.isInteger(start) && start >= 0 ? start : 0,
    quote: String(quote ?? ""),
    category: isBreakdownCategory(category) ? category : "props",
    name: String(name ?? "").trim() || defaultTagName(quote),
    character: forCharacter && character ? character : null,
    qty: quantity(qty),
  };
}

// Del documento (personaje por nombre) a lo guardado (personaje por id). `idOf(key)` da el id o null.
export function tagsToProject(tags, idOf, stored = []) {
  const previous = new Map(sanitizeStoredTags(stored).map((tag) => [tag.id, tag]));
  return (tags ?? []).map((tag) => {
    const { character, ...rest } = tag;
    if (!character) return { ...rest, characterId: null };
    const id = idOf(character);
    // El personaje ya no sale en el guion: se queda el id que tenía guardado.
    return { ...rest, characterId: id ?? previous.get(tag.id)?.characterId ?? null };
  });
}

function sanitizeStoredTags(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  return raw
    .filter((tag) => tag && typeof tag.id === "string" && tag.id && !seen.has(tag.id) && typeof tag.blockId === "string" && tag.blockId && seen.add(tag.id))
    .map((tag) => ({
      id: tag.id,
      blockId: tag.blockId,
      start: Number.isInteger(tag.start) && tag.start >= 0 ? tag.start : 0,
      quote: String(tag.quote ?? ""),
      category: isBreakdownCategory(tag.category) ? tag.category : "props",
      name: String(tag.name ?? "").trim() || String(tag.quote ?? ""),
      characterId: typeof tag.characterId === "string" && tag.characterId ? tag.characterId : null,
      qty: quantity(tag.qty),
    }));
}

// De lo guardado al documento: el id del personaje pasa a su nombre normalizado. `keyOf(id)` da la clave o null.
export function tagsFromProject(raw, keyOf) {
  return sanitizeStoredTags(raw).map(({ characterId, ...rest }) => ({ ...rest, character: characterId ? keyOf(characterId) ?? null : null }));
}

// Lo que se lee del documento: etiquetas bien formadas (con el personaje por nombre).
export function sanitizeTags(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  return raw
    .filter((tag) => tag && typeof tag.id === "string" && tag.id && !seen.has(tag.id) && typeof tag.blockId === "string" && tag.blockId && seen.add(tag.id))
    .map((tag) => ({
      id: tag.id,
      blockId: tag.blockId,
      start: Number.isInteger(tag.start) && tag.start >= 0 ? tag.start : 0,
      quote: String(tag.quote ?? ""),
      category: isBreakdownCategory(tag.category) ? tag.category : "props",
      name: String(tag.name ?? "").trim() || String(tag.quote ?? ""),
      character: typeof tag.character === "string" && tag.character ? tag.character : null,
      qty: quantity(tag.qty),
    }));
}

export function renameInTags(tags, fromKey, toKey) {
  if (!tags?.length || fromKey === toKey) return tags;
  return tags.map((tag) => (tag.character === fromKey ? { ...tag, character: toKey } : tag));
}

// --- Dónde está cada etiqueta ahora ---

// El bloque y el sitio del fragmento (igual que las notas): si el texto cambió, se busca la cita; si el bloque desapareció,
// se busca en el resto del guion; si no aparece, la etiqueta ya no está (null).
export function locateTag(tag, blocks) {
  const place = locateNote({ blockId: tag.blockId, quote: tag.quote, start: tag.start }, blocks);
  if (!place || place.start === null) return null;
  return place;
}

// Las etiquetas con su sitio y su escena (id del encabezado): [{ ...tag, place, sceneId, sceneTitle }]; las que ya no están, sin place.
export function tagsWithPlaces(tags, blocks) {
  const sceneOf = new Map();
  let heading = null;
  blocks.forEach((block) => {
    if (block.type === "scene-heading") heading = block;
    sceneOf.set(block.id, heading);
  });
  return tags.map((tag) => {
    const place = locateTag(tag, blocks);
    const scene = place ? sceneOf.get(place.blockId) : null;
    return { ...tag, place, sceneId: scene?.id ?? null, sceneTitle: scene?.text ?? "" };
  });
}

// El desglose por escena, sin repetidos: la clave es categoría + nombre normalizado + personaje; el mismo elemento en la misma
// escena cuenta una vez y, si varias etiquetas traen cantidad, se suman. `sceneIdOf(idEncabezado)` da el id de la escena del
// contrato (o null si no hay). Devuelve { [idDeEscena]: [{ key, category, name, characterId, qty, tagIds }] }.
export function buildBreakdown(storedTags, blocks, sceneIdOf = (id) => id) {
  const placed = tagsWithPlaces(storedTags.map((tag) => ({ ...tag, character: tag.characterId })), blocks);
  const result = {};
  placed.forEach((tag) => {
    if (!tag.place || !tag.sceneId) return;
    const sceneId = sceneIdOf(tag.sceneId);
    if (!sceneId) return;
    const key = `${tag.category}|${breakdownNameKey(tag.name)}|${tag.characterId ?? ""}`;
    const list = (result[sceneId] ??= []);
    const found = list.find((item) => item.key === key);
    if (found) {
      found.tagIds.push(tag.id);
      if (tag.qty) found.qty = (found.qty ?? 0) + tag.qty;
    } else {
      list.push({ key, category: tag.category, name: tag.name, characterId: tag.characterId ?? null, qty: tag.qty ?? null, tagIds: [tag.id] });
    }
  });
  return result;
}

// --- Las otras apariciones ---

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Las demás veces que aparece el mismo texto en el guion (palabras enteras, sin distinguir mayúsculas), salvo donde ya hay una
// etiqueta igual. Devuelve [{ blockId, start, quote }] con el texto tal como está escrito en cada sitio.
export function otherOccurrences(blocks, tag, tags = []) {
  const quote = String(tag.quote ?? "").trim();
  if (!quote) return [];
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(quote)}(?![\\p{L}\\p{N}])`, "giu");
  const taken = new Set(tags.filter((item) => item.category === tag.category && breakdownNameKey(item.name) === breakdownNameKey(tag.name)).map((item) => `${item.blockId}:${item.start}`));
  const found = [];
  blocks.forEach((block) => {
    const text = String(block.text ?? "");
    for (const match of text.matchAll(pattern)) {
      if (block.id === tag.blockId && match.index === tag.start) continue;
      if (taken.has(`${block.id}:${match.index}`)) continue;
      found.push({ blockId: block.id, start: match.index, quote: match[0] });
    }
  });
  return found;
}

// Etiquetas nuevas, iguales a `tag`, en las otras apariciones.
export function tagOthers(blocks, tag, tags = []) {
  return otherOccurrences(blocks, tag, tags).map((spot) => createTag({ blockId: spot.blockId, start: spot.start, quote: spot.quote, category: tag.category, name: tag.name, character: tag.character, qty: tag.qty }));
}

// La etiqueta que cubre un sitio (bloque y desplazamiento del cursor), si hay alguna: para «clic encima».
export function tagAt(placedTags, blockId, offset) {
  return placedTags.find((tag) => tag.place && tag.place.blockId === blockId && offset >= tag.place.start && offset < tag.place.start + tag.quote.length) ?? null;
}

// Para el panel «Desglose»: por escena, las etiquetas agrupadas por categoría (en el orden de las categorías).
export function tagsByScene(placedTags, blocks) {
  const order = new Map(blocks.map((block, index) => [block.id, index]));
  const scenes = new Map();
  placedTags.forEach((tag) => {
    const key = tag.sceneId ?? "__sin";
    const entry = scenes.get(key) ?? { sceneId: tag.sceneId, sceneTitle: tag.sceneTitle, byCategory: new Map() };
    entry.byCategory.set(tag.category, [...(entry.byCategory.get(tag.category) ?? []), tag]);
    scenes.set(key, entry);
  });
  return [...scenes.values()]
    .sort((a, b) => (order.get(a.sceneId) ?? Infinity) - (order.get(b.sceneId) ?? Infinity))
    .map((scene) => ({
      sceneId: scene.sceneId,
      sceneTitle: scene.sceneTitle,
      categories: BREAKDOWN_CATEGORIES.filter((category) => scene.byCategory.has(category.key)).map((category) => ({ category, tags: scene.byCategory.get(category.key) })),
    }));
}
