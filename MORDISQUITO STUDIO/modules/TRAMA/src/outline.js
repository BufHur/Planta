// Esquema dentro de la página (no se imprime): el acto, la secuencia y el resumen se dibujan antes y después del encabezado de
// cada escena, y la «nota entre líneas» es un bloque que se ve en pantalla pero no en el PDF. Puro: no toca la pantalla.
import { isPrintable } from "./printable.js";

// Mete las notas entre líneas (bloques que la paginación no cuenta) en las páginas, justo detrás del bloque impreso que las
// precede en el guion (o al principio si no hay ninguno). Devuelve páginas nuevas; las originales no se tocan.
export function insertNoteLines(pages, blocks) {
  const notes = [];
  let anchor = null;
  blocks.forEach((block) => {
    if (isPrintable(block)) anchor = block.id;
    else notes.push({ block, anchor });
  });
  if (!notes.length) return pages;
  const next = pages.map((page) => ({ ...page, entries: [...page.entries] }));
  const placed = new Map(); // ancla → cuántas notas ya van detrás (para conservar su orden)
  notes.forEach(({ block, anchor: id }) => {
    const entry = { block, before: 1, from: 0, to: String(block.text ?? "").length, more: false, contCue: null };
    if (id === null) {
      const count = placed.get(null) ?? 0;
      next[0].entries.splice(count, 0, entry);
      placed.set(null, count + 1);
      return;
    }
    for (let pageIndex = next.length - 1; pageIndex >= 0; pageIndex -= 1) {
      const entries = next[pageIndex].entries;
      const last = entries.map((item) => item.block.id).lastIndexOf(id);
      if (last === -1) continue;
      const count = placed.get(id) ?? 0;
      // Después de las notas que ya se pusieron tras ese mismo bloque.
      entries.splice(last + 1 + count, 0, entry);
      placed.set(id, count + 1);
      return;
    }
    next.at(-1).entries.push(entry);
  });
  return next;
}

// Para cada bloque: su escena, su acto y su secuencia (para las líneas del margen). `actStarts` = Map(idEscena → «ACTO II») y
// `sequenceOf(idEscena)` da la clave de su secuencia (o null).
export function blockLevels(blocks, { actStarts = new Map(), sequenceOf = () => null } = {}) {
  const levels = new Map();
  let sceneId = null;
  let act = 0;
  blocks.forEach((block) => {
    if (block.type === "scene-heading") {
      sceneId = block.id;
      if (actStarts.has(block.id) || (act === 0 && actStarts.size)) act += 1;
    }
    levels.set(block.id, { scene: sceneId, act: actStarts.size && sceneId ? act : null, sequence: sceneId ? sequenceOf(sceneId) : null });
  });
  return levels;
}

// El texto del acto que abre una escena: «ACTO II» y, si hay un momento de la estructura en ella, su nombre.
export function actRowText(label, beatNames = []) {
  const act = String(label ?? "").split("·").pop().trim();
  return beatNames.length ? `${act} · ${beatNames.join(", ")}` : act;
}
