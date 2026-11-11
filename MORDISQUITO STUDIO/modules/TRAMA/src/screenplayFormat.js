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
  character: 27,
  dialogue: 33,
  parenthetical: 22,
  transition: 12,
};

// Parte el texto en las líneas que ocupará, como lo haría el navegador: por palabras, sin
// cortar palabras salvo que una sola no quepa, y respetando los saltos de línea del texto.
export function wrapLines(text, width) {
  const lines = [];
  String(text ?? "").split("\n").forEach((paragraph) => {
    let line = "";
    const push = (value) => {
      lines.push(value);
    };
    paragraph.split(" ").forEach((word) => {
      if (line && line.length + 1 + word.length <= width) {
        line += ` ${word}`;
        return;
      }
      if (line) push(line);
      let rest = word;
      while (rest.length > width) {
        push(rest.slice(0, width));
        rest = rest.slice(width);
      }
      line = rest;
    });
    push(line);
  });
  return lines.length ? lines : [""];
}

export function blockWidth(block) {
  return COLUMNS[block.type] ?? COLUMNS.action;
}

export function blockTextLines(block) {
  return wrapLines(block.text, blockWidth(block));
}

export function blockLines(block) {
  return blockTextLines(block).length;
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

// Reparte los bloques en páginas. Devuelve [{ entries: [{ block, before, lines }], usedLines }]:
// `before` son las líneas en blanco previas (0 al principio de página) y `lines` las que ocupa.
// Un bloque no se parte entre dos páginas: pasa entero a la siguiente.
export function layoutScreenplay(blocks) {
  const pages = [{ entries: [], usedLines: 0 }];
  let previous = null;

  buildPaginationUnits(blocks).forEach((unit) => {
    let page = pages.at(-1);
    const measure = (startOfPage) => {
      let before = startOfPage ? 0 : spaceBefore(unit.blocks[0], previous);
      const entries = [];
      let last = startOfPage ? null : previous;
      unit.blocks.forEach((block, position) => {
        const gap = position === 0 ? before : spaceBefore(block, last);
        entries.push({ block, before: gap, lines: blockLines(block) });
        last = block;
      });
      return entries;
    };

    let entries = measure(page.entries.length === 0);
    let needed = entries.reduce((total, entry) => total + entry.before + entry.lines, 0);
    if (page.entries.length > 0 && page.usedLines + needed > SCREENPLAY_PAGE.maxLines) {
      page = { entries: [], usedLines: 0 };
      pages.push(page);
      entries = measure(true);
      needed = entries.reduce((total, entry) => total + entry.before + entry.lines, 0);
    }
    page.entries.push(...entries);
    page.usedLines += needed;
    previous = unit.blocks.at(-1);
  });

  return pages;
}

// Solo los bloques de cada página (para quien no necesita los huecos).
export function paginateBlocks(blocks) {
  return layoutScreenplay(blocks).map((page) => page.entries.map((entry) => entry.block));
}
