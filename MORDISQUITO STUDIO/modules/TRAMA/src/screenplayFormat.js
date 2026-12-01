import { printableBlocks } from "./printable.js";

// Una sola cuenta de páginas para la pantalla, el PDF y los octavos que lee ORDEN.
//
// La página es la de un guion estándar: letra Courier de 12 pt (10 caracteres por pulgada) y
// 6 líneas por pulgada. Todo se mide en LÍNEAS y las columnas, en CARACTERES, así que una
// línea en pantalla (16 px) es una línea en el PDF (4,23 mm) y lo que se ve es lo que se
// imprime. Con 55 líneas por página, una página de guion es aproximadamente un minuto.
export const SCREENPLAY_PAGE = {
  maxLines: 55,
  lineHeightPx: 16,
  lineMm: 25.4 / 6,
};

// Ancho de cada tipo de bloque, en caracteres (la pantalla usa estos mismos números en `ch`).
export const COLUMNS = {
  "scene-heading": 57,
  action: 57,
  shot: 57,
  cast: 57,
  lyrics: 33,
  character: 27,
  dialogue: 33,
  parenthetical: 22,
  transition: 12,
};

// Al partir un diálogo o una acción entre dos páginas, al menos estas líneas quedan a cada lado.
export const MIN_SPLIT_LINES = 2;
export const MORE_TEXT = "(MÁS)";
export const CONT_TEXT = "(CONT.)";

// Parte el texto en las líneas que ocupará, como lo haría el navegador: por palabras, sin
// cortar palabras salvo que una sola no quepa, y respetando los saltos de línea del texto.
// Cada línea lleva su `start` y `end` dentro del texto original; el tramo de una línea va de su
// `start` al `start` de la siguiente (incluye el espacio o salto que la separa), así que unir los
// tramos devuelve el texto exacto.
export function wrapLinesDetailed(text, width) {
  const source = String(text ?? "");
  const lines = [];
  let paragraphStart = 0;
  const paragraphs = source.split("\n");
  paragraphs.forEach((paragraph, paragraphIndex) => {
    const firstLine = lines.length;
    let line = "";
    let lineStart = paragraphStart;
    let cursor = paragraphStart; // dónde empieza la palabra que se va a colocar
    paragraph.split(" ").forEach((word) => {
      if (line && line.length + 1 + word.length <= width) {
        line += ` ${word}`;
        cursor += word.length + 1;
        return;
      }
      if (line) {
        lines.push({ text: line, start: lineStart, end: cursor });
        lineStart = cursor;
      }
      let rest = word;
      let restStart = cursor;
      while (rest.length > width) {
        lines.push({ text: rest.slice(0, width), start: restStart, end: restStart + width });
        rest = rest.slice(width);
        restStart += width;
        lineStart = restStart;
      }
      line = rest;
      cursor = restStart + rest.length + 1;
    });
    const last = paragraphIndex === paragraphs.length - 1;
    lines.push({ text: line, start: lineStart, end: last ? source.length : paragraphStart + paragraph.length + 1 });
    lines[firstLine].start = paragraphStart; // el primer tramo empieza donde empieza el párrafo
    paragraphStart += paragraph.length + 1;
  });
  return lines;
}

export function wrapLines(text, width) {
  return wrapLinesDetailed(text, width).map((line) => line.text);
}

export function blockWidth(block) {
  return COLUMNS[block.type] ?? COLUMNS.action;
}

export function blockLineRanges(block) {
  return wrapLinesDetailed(block.text, blockWidth(block));
}

export function blockTextLines(block) {
  return wrapLines(block.text, blockWidth(block));
}

export function blockLines(block) {
  return blockLineRanges(block).length;
}

// El texto de un tramo de un bloque (de la línea `from` a la `to`, sin incluirla). Los tramos de un
// mismo bloque, puestos uno tras otro, forman su texto completo.
export function fragmentText(block, from = 0, to = Infinity) {
  const ranges = blockLineRanges(block);
  const end = Math.min(to, ranges.length);
  if (from <= 0 && end >= ranges.length) return String(block.text ?? "");
  const startOffset = ranges[from]?.start ?? String(block.text ?? "").length;
  const endOffset = end >= ranges.length ? String(block.text ?? "").length : ranges[end].start;
  return String(block.text ?? "").slice(startOffset, endOffset);
}

// Líneas en blanco antes de un bloque (nunca al principio de una página).
export function spaceBefore(block, previous) {
  if (!previous) return 0;
  const inDialogue = ["character", "dialogue", "parenthetical"].includes(previous.type);
  switch (block.type) {
    case "scene-heading":
      return 2;
    case "dialogue":
    case "parenthetical":
      return inDialogue ? 0 : 1;
    default:
      return 1;
  }
}

// Bloques que no se separan: el encabezado con su primera acción, y el personaje con su
// acotación y su diálogo.
export function buildPaginationUnits(blocks) {
  const units = [];
  let index = 0;

  while (index < blocks.length) {
    const block = blocks[index];
    const grouped = [block];
    index += 1;

    if (block.type === "scene-heading") {
      const next = blocks[index];
      if (next?.type === "action" && next.text.trim()) {
        grouped.push(next);
        index += 1;
      }
    } else if (block.type === "character") {
      if (blocks[index]?.type === "parenthetical") {
        grouped.push(blocks[index]);
        index += 1;
      }
      if (blocks[index]?.type === "dialogue") {
        grouped.push(blocks[index]);
        index += 1;
      }
    }
    units.push({ blocks: grouped });
  }
  return units;
}

// Una entrada de página: un bloque entero o un tramo suyo.
//   before   líneas en blanco antes (0 al principio de página)
//   from,to  líneas del bloque que van en este tramo (to sin incluir)
//   lines    to - from
//   more     debajo del tramo va «(MÁS)» (diálogo partido; ocupa una línea)
//   contCue  encima del tramo va el personaje repetido con «(CONT.)» (ocupa una línea)
//   rows     todas las líneas que ocupa en la página: before + lines + (more) + (contCue)
function makeEntry(block, before, from, to, { more = false, contCue = null } = {}) {
  const lines = to - from;
  return { block, before, from, to, lines, more, contCue, rows: before + lines + (more ? 1 : 0) + (contCue ? 1 : 0) };
}

function wholeEntries(unit, previous, atPageStart) {
  const entries = [];
  let last = atPageStart ? null : previous;
  unit.blocks.forEach((block) => {
    entries.push(makeEntry(block, spaceBefore(block, last), 0, blockLines(block)));
    last = block;
  });
  return entries;
}

const sumRows = (entries) => entries.reduce((total, entry) => total + entry.rows, 0);

// Intenta partir la última pieza (diálogo o acción) para que lo que cabe se quede en esta página.
// Devuelve { first: entradas para esta página, rest: lo que queda para la siguiente } o null.
function trySplit(entries, used, cue) {
  const target = entries.at(-1);
  const type = target.block.type;
  if (type !== "dialogue" && type !== "action") return null;
  if (target.lines < MIN_SPLIT_LINES * 2) return null;
  const rowsBefore = sumRows(entries.slice(0, -1)) + target.before + (target.contCue ? 1 : 0);
  const available = SCREENPLAY_PAGE.maxLines - used - rowsBefore - (type === "dialogue" ? 1 : 0);
  const fit = Math.min(available, target.lines - MIN_SPLIT_LINES);
  if (fit < MIN_SPLIT_LINES) return null;
  const isDialogue = type === "dialogue";
  const first = [
    ...entries.slice(0, -1),
    makeEntry(target.block, target.before, target.from, target.from + fit, { more: isDialogue, contCue: target.contCue }),
  ];
  return { first, rest: { block: target.block, from: target.from + fit, to: target.to, contCue: isDialogue ? cue : null } };
}

// Reparte los bloques en páginas. Devuelve [{ entries, usedLines }].
// Reglas: el encabezado va con su acción y el personaje con su acotación y su diálogo. Si no
// cabe todo, un diálogo o una acción se parten entre dos páginas con al menos 2 líneas a cada lado
// (el diálogo lleva «(MÁS)» abajo y el personaje repetido con «(CONT.)» arriba de la siguiente);
// si no se puede partir, el bloque pasa entero a la página siguiente.
export function layoutScreenplay(allBlocks) {
  const blocks = printableBlocks(allBlocks);
  const pages = [{ entries: [], usedLines: 0 }];
  let previous = null;

  buildPaginationUnits(blocks).forEach((unit) => {
    const characterBlock = unit.blocks[0]?.type === "character" ? unit.blocks[0] : null;
    let cue = characterBlock ? `${String(characterBlock.text).trim().toUpperCase()} ${CONT_TEXT}` : null;
    let pending = null; // un tramo que sigue en la página siguiente
    for (;;) {
      const page = pages.at(-1);
      const atStart = page.entries.length === 0;
      const entries = pending
        ? [makeEntry(pending.block, 0, pending.from, pending.to, { contCue: pending.contCue })]
        : wholeEntries(unit, previous, atStart);
      const rows = sumRows(entries);
      if (page.usedLines + rows <= SCREENPLAY_PAGE.maxLines) {
        page.entries.push(...entries);
        page.usedLines += rows;
        previous = entries.at(-1).block;
        return;
      }
      const split = trySplit(entries, page.usedLines, pending ? pending.contCue : cue);
      if (split) {
        page.entries.push(...split.first);
        page.usedLines += sumRows(split.first);
        previous = split.first.at(-1).block;
        pages.push({ entries: [], usedLines: 0 });
        pending = split.rest;
        continue;
      }
      if (!atStart) {
        pages.push({ entries: [], usedLines: 0 });
        continue;
      }
      // Ni partiéndolo cabe (un bloque enorme sin dónde cortar): se deja entero.
      page.entries.push(...entries);
      page.usedLines += rows;
      previous = entries.at(-1).block;
      return;
    }
  });

  return pages;
}

// Solo los bloques de cada página (para quien no necesita los huecos). Un bloque partido sale
// en las dos páginas.
export function paginateBlocks(blocks) {
  return layoutScreenplay(blocks).map((page) => page.entries.map((entry) => entry.block));
}
