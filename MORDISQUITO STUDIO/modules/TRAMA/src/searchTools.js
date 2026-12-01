// Buscar y reemplazar en todo el guion (puro: no toca la pantalla).

const UPPERCASE_TYPES = new Set(["scene-heading", "character", "transition", "shot", "cast"]);

// Todas las coincidencias, en orden del guion: [{ blockId, start, end, index }].
// Opciones: { matchCase } (por defecto no distingue mayúsculas de minúsculas).
export function findMatches(blocks, query, { matchCase = false } = {}) {
  const needle = String(query ?? "");
  if (!needle) return [];
  const probe = matchCase ? needle : needle.toLocaleLowerCase("es");
  const matches = [];
  blocks.forEach((block) => {
    const text = String(block.text ?? "");
    const hay = matchCase ? text : text.toLocaleLowerCase("es");
    // toLocaleLowerCase puede cambiar la longitud (İ…); si pasa, se busca sin cambiar mayúsculas para no desplazar.
    const source = hay.length === text.length ? hay : text;
    let from = 0;
    for (;;) {
      const at = source.indexOf(probe, from);
      if (at < 0) break;
      matches.push({ blockId: block.id, start: at, end: at + probe.length, index: matches.length });
      from = at + Math.max(1, probe.length);
    }
  });
  return matches;
}

// Texto que se escribe en un bloque: en los bloques que van en mayúsculas, en mayúsculas.
function fitText(type, text) {
  return UPPERCASE_TYPES.has(type) ? text.toLocaleUpperCase("es") : text;
}

// Reemplaza una coincidencia. Devuelve { blocks, caret: { id, offset } } o null si ya no existe.
export function replaceMatch(blocks, match, replacement) {
  const block = blocks.find((item) => item.id === match.blockId);
  if (!block) return null;
  const text = String(block.text ?? "");
  const insert = fitText(block.type, String(replacement ?? ""));
  const next = `${text.slice(0, match.start)}${insert}${text.slice(match.end)}`;
  return {
    blocks: blocks.map((item) => (item.id === block.id ? { ...item, text: next } : item)),
    caret: { id: block.id, offset: match.start + insert.length },
  };
}

// Reemplaza todas las coincidencias de golpe. Devuelve { blocks, count }.
export function replaceAllMatches(blocks, query, replacement, options = {}) {
  const matches = findMatches(blocks, query, options);
  if (!matches.length) return { blocks, count: 0 };
  const byBlock = new Map();
  matches.forEach((match) => byBlock.set(match.blockId, [...(byBlock.get(match.blockId) ?? []), match]));
  const next = blocks.map((block) => {
    const list = byBlock.get(block.id);
    if (!list) return block;
    const text = String(block.text ?? "");
    const insert = fitText(block.type, String(replacement ?? ""));
    let out = "";
    let cursor = 0;
    list.forEach((match) => {
      out += text.slice(cursor, match.start) + insert;
      cursor = match.end;
    });
    return { ...block, text: out + text.slice(cursor) };
  });
  return { blocks: next, count: matches.length };
}

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Cambia el nombre de un personaje donde se le NOMBRA (acción, diálogos y acotaciones), no en su bloque de
// personaje. Palabras enteras, sin importar mayúsculas: «Lucía»→«Marta», «LUCÍA»→«MARTA», «lucía»→«marta».
// Devuelve { blocks, count }.
export function renameMentions(blocks, from, to) {
  const source = String(from ?? "").trim();
  const target = String(to ?? "").trim();
  if (!source || !target) return { blocks, count: 0 };
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(source)}(?![\\p{L}\\p{N}])`, "giu");
  let count = 0;
  const next = blocks.map((block) => {
    if (!["action", "dialogue", "parenthetical"].includes(block.type)) return block;
    const text = String(block.text ?? "");
    const replaced = text.replace(pattern, (found) => {
      count += 1;
      const letters = found.replace(/[^\p{L}]/gu, "");
      if (letters.length > 1 && letters === letters.toLocaleUpperCase("es")) return target.toLocaleUpperCase("es");
      if (found[0] === found[0].toLocaleUpperCase("es")) return target.charAt(0).toLocaleUpperCase("es") + target.slice(1).toLocaleLowerCase("es");
      return target.toLocaleLowerCase("es");
    });
    return replaced === text ? block : { ...block, text: replaced };
  });
  return { blocks: next, count };
}

// Cuántas menciones tiene un nombre en la acción y los diálogos (para avisar antes de cambiarlas).
export function countMentions(blocks, name) {
  return renameMentions(blocks, name, "\u0000x").count;
}
