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

// Quién escribe la nota: para clase es clave que el alumno vea qué le dice el profesor. Las del profesor van en rojo.
export const NOTE_KINDS = [
  { key: "propia", label: "Propia" },
  { key: "profesor", label: "Profesor" },
  { key: "direccion", label: "Dirección" },
  { key: "produccion", label: "Producción" },
];
const KIND_KEYS = NOTE_KINDS.map((kind) => kind.key);
export const noteKindLabel = (key) => NOTE_KINDS.find((kind) => kind.key === key)?.label ?? "Propia";
// El color de la nota en pantalla: las del profesor, en rojo (el color de marca); las demás, el que se eligió.
export const noteCss = (note) => (note.kind === "profesor" ? "var(--red)" : NOTE_COLORS.find((color) => color.key === note.color)?.css);

export function noteColorLabel(key) {
  return NOTE_COLORS.find((color) => color.key === key)?.label ?? "Amarillo";
}

let counter = 0;
export function newNoteId() {
  counter += 1;
  return `nt_${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function createNote({ blockId, quote = "", start = null, color = "amarillo", body = "", author = "", kind = "propia" }) {
  return {
    id: newNoteId(),
    blockId,
    ...(Number.isInteger(start) && start >= 0 ? { start } : {}),
    quote: String(quote ?? "").replace(/\s+/g, " ").trim().slice(0, 300),
    color: COLOR_KEYS.includes(color) ? color : "amarillo",
    body: String(body ?? ""),
    author: String(author ?? "").trim().slice(0, 60),
    kind: KIND_KEYS.includes(kind) ? kind : "propia",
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
      ...(Number.isInteger(note.start) && note.start >= 0 ? { start: note.start } : {}),
      quote: String(note.quote ?? ""),
      color: COLOR_KEYS.includes(note.color) ? note.color : "amarillo",
      body: String(note.body ?? ""),
      author: String(note.author ?? "").trim().slice(0, 60),
      kind: KIND_KEYS.includes(note.kind) ? note.kind : "propia",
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
    const text = String(own.text ?? "");
    // El sitio donde se creó, si el fragmento sigue ahí; si no, su primera aparición en el bloque.
    if (Number.isInteger(note.start) && text.slice(note.start, note.start + quote.length) === quote) return { blockId: own.id, start: note.start };
    const at = text.indexOf(quote);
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

// Qué notas se ven en las páginas: «all» (todas), «pending» (solo las pendientes) o «none» (ninguna, para leer limpio).
// Solo las que tienen sitio en el guion.
export function visibleNotes(placed, mode = "all") {
  if (mode === "none") return [];
  return placed.filter((note) => note.place && (mode !== "pending" || !note.resolved));
}

// La nota anterior o siguiente, en el orden del guion (con vuelta al otro extremo). `list`: las notas visibles ya
// ordenadas. Si no hay una nota abierta, se parte del bloque donde está el cursor (`blockId`): la siguiente es la primera
// desde ahí y la anterior, la última antes de ahí. Devuelve la nota o null si no hay ninguna.
export function stepNote(list, currentId, direction, blocks = [], blockId = null) {
  if (!list.length) return null;
  const at = list.findIndex((note) => note.id === currentId);
  if (at >= 0) return list[(at + (direction < 0 ? -1 : 1) + list.length) % list.length];
  const order = new Map(blocks.map((block, index) => [block.id, index]));
  const here = order.get(blockId) ?? -1;
  const position = (note) => order.get(note.place.blockId) ?? Infinity;
  if (direction < 0) return [...list].reverse().find((note) => position(note) < here) ?? list.at(-1);
  return list.find((note) => position(note) >= here) ?? list[0];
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
