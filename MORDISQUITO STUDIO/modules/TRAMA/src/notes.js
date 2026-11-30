// Notas en el guion: una nota pegada a un fragmento de texto, a una línea o a una escena (el profesor devuelve el
// archivo con notas al alumno). Se guardan en modules.TRAMA.screenplay.notes y no forman parte del guion.
//
// nota = { id, blockId, quote, color, body, resolved, createdAt }
//   blockId: bloque al que va pegada (el encabezado, si es de la escena); quote: el fragmento (vacío si es de la línea o la escena)

export const NOTE_COLORS = [
  { key: "amarillo", label: "Amarillo", css: "#f4d98a" },
  { key: "rosa", label: "Rosa", css: "#f2b8c0" },
  { key: "azul", label: "Azul", css: "#a9c9ee" },
  { key: "verde", label: "Verde", css: "#b7dfb0" },
];

const COLOR_KEYS = NOTE_COLORS.map((color) => color.key);

export function noteColorLabel(key) {
  return NOTE_COLORS.find((color) => color.key === key)?.label ?? "Amarillo";
}

let counter = 0;
export function newNoteId() {
  counter += 1;
  return `nt_${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function createNote({ blockId, quote = "", color = "amarillo", body = "" }) {
  return {
    id: newNoteId(),
    blockId,
    quote: String(quote ?? "").replace(/\s+/g, " ").trim().slice(0, 300),
    color: COLOR_KEYS.includes(color) ? color : "amarillo",
    body: String(body ?? ""),
    resolved: false,
    createdAt: new Date().toISOString(),
  };
}

// Lo que se lee de un archivo: solo notas bien formadas, con valores válidos.
export function sanitizeNotes(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  return raw
    .filter((note) => note && typeof note === "object" && typeof note.id === "string" && note.id && !seen.has(note.id) && seen.add(note.id))
    .map((note) => ({
      id: note.id,
      blockId: String(note.blockId ?? ""),
      quote: String(note.quote ?? ""),
      color: COLOR_KEYS.includes(note.color) ? note.color : "amarillo",
      body: String(note.body ?? ""),
      resolved: Boolean(note.resolved),
      createdAt: typeof note.createdAt === "string" ? note.createdAt : "",
    }));
}

// Dónde está ahora una nota: el bloque al que iba pegada y, si es de un fragmento, dónde empieza. Si el bloque ya no
// existe o se cambió el texto, se busca el fragmento en el resto del guion; si no aparece, la nota queda sin sitio (null).
export function locateNote(note, blocks) {
  const quote = String(note.quote ?? "");
  const own = blocks.find((block) => block.id === note.blockId);
  if (own) {
    if (!quote) return { blockId: own.id, start: null };
    const at = String(own.text ?? "").indexOf(quote);
    return { blockId: own.id, start: at >= 0 ? at : null };
  }
  if (quote) {
    for (const block of blocks) {
      const at = String(block.text ?? "").indexOf(quote);
      if (at >= 0) return { blockId: block.id, start: at };
    }
  }
  return null;
}

// Las notas con su sitio: página (del layout), escena (su encabezado) y número de escena tal como se enseña.
// layoutPages: lo que devuelve layoutScreenplay(blocks). numbering: sceneNumbering(blocks, …).
export function notesWithPlaces(notes, blocks, layoutPages, numbering) {
  const pageOf = new Map();
  layoutPages.forEach((page, index) => page.entries.forEach((entry) => { if (!pageOf.has(entry.block.id)) pageOf.set(entry.block.id, index + 1); }));
  const sceneOf = new Map();
  let heading = null;
  blocks.forEach((block) => {
    if (block.type === "scene-heading") heading = block;
    sceneOf.set(block.id, heading);
  });
  return notes.map((note) => {
    const place = locateNote(note, blocks);
    const scene = place ? sceneOf.get(place.blockId) : null;
    return {
      ...note,
      place,
      page: place ? pageOf.get(place.blockId) ?? null : null,
      sceneId: scene?.id ?? null,
      sceneTitle: scene?.text ?? "",
      sceneLabel: scene ? numbering.get(scene.id)?.label ?? "" : "",
    };
  });
}

// Orden del guion: las que tienen sitio por posición del bloque y del fragmento; al final, las que lo perdieron.
export function sortNotes(placed, blocks) {
  const order = new Map(blocks.map((block, index) => [block.id, index]));
  return [...placed].sort((a, b) => {
    const left = a.place ? order.get(a.place.blockId) : Infinity;
    const right = b.place ? order.get(b.place.blockId) : Infinity;
    return left - right || (a.place?.start ?? -1) - (b.place?.start ?? -1) || String(a.createdAt).localeCompare(String(b.createdAt));
  });
}

// Líneas para el PDF: solo lo que hace falta imprimir.
export function notesForPdf(placed, blocks) {
  return sortNotes(placed, blocks).map((note) => ({
    page: note.page,
    scene: [note.sceneLabel, note.sceneTitle].filter(Boolean).join(" · "),
    quote: note.quote,
    body: note.body,
    color: noteColorLabel(note.color),
    resolved: note.resolved,
  }));
}
