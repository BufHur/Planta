// Modo revisión (el de Final Draft): mientras está encendido, cada bloque que se escribe o cambia queda marcado con la
// tanda de color actual. En pantalla, un asterisco en el margen y el texto en el color de la tanda; en el PDF, un
// asterisco en cada línea cambiada y «Revisión azul · fecha» en la cabecera de esas páginas (sin colorear el papel).
// modules.TRAMA.revision = { on, current, marks: { [idDelBloque]: tanda }, history: [{ color, date }] }

// Las tandas con los colores de la norma de la industria, en este orden. `css` es el color con que se ve el texto en
// pantalla (más oscuro que el papel de color, para que se lea).
export const REVISION_COLORS = [
  { key: "azul", label: "Azul", css: "#1f5fbf" },
  { key: "rosa", label: "Rosa", css: "#c2417a" },
  { key: "amarillo", label: "Amarillo", css: "#a88400" },
  { key: "verde", label: "Verde", css: "#2f8a3d" },
  { key: "dorado", label: "Dorado", css: "#9a6a12" },
  { key: "blanco", label: "Blanco 2.ª", css: "#6f6f6f" },
];
const KEYS = REVISION_COLORS.map((color) => color.key);

export const revisionLabel = (key) => REVISION_COLORS.find((color) => color.key === key)?.label ?? "Azul";
export const revisionCss = (key) => REVISION_COLORS.find((color) => color.key === key)?.css ?? REVISION_COLORS[0].css;

export function emptyRevision() {
  return { on: false, current: "azul", marks: {}, history: [] };
}

export function sanitizeRevision(raw) {
  const base = emptyRevision();
  if (!raw || typeof raw !== "object") return base;
  const marks = {};
  if (raw.marks && typeof raw.marks === "object" && !Array.isArray(raw.marks)) {
    Object.entries(raw.marks).forEach(([id, color]) => {
      if (id && KEYS.includes(color)) marks[id] = color;
    });
  }
  const history = Array.isArray(raw.history)
    ? raw.history.filter((entry) => entry && KEYS.includes(entry.color)).map((entry) => ({ color: entry.color, date: typeof entry.date === "string" ? entry.date : "" }))
    : [];
  return { on: Boolean(raw.on), current: KEYS.includes(raw.current) ? raw.current : "azul", marks, history };
}

export const isEmptyRevision = (revision) => !revision || (!revision.on && !Object.keys(revision.marks ?? {}).length && !(revision.history ?? []).length);

const squash = (text) => String(text ?? "").replace(/\s+/g, " ").trim();

// Fecha corta: «3 dic 2026».
export function formatRevisionDate(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" }).replace(/\./g, "");
}

// Añade la tanda a la lista de revisiones (con su fecha) si aún no está.
export function withRevisionEntry(revision, color, now = new Date()) {
  if ((revision.history ?? []).some((entry) => entry.color === color)) return revision;
  return { ...revision, history: [...(revision.history ?? []), { color, date: now.toISOString() }] };
}

// Marca los bloques que cambiaron (o son nuevos) entre dos listas de bloques con la tanda actual. Devuelve la misma
// revisión si no hay nada que marcar. Un bloque que solo cambió de sitio no se marca.
export function markChanges(before, after, revision, now = new Date()) {
  if (!revision?.on) return revision;
  const old = new Map(before.map((block) => [block.id, block]));
  const marks = { ...revision.marks };
  let changed = false;
  after.forEach((block) => {
    const previous = old.get(block.id);
    if (previous && squash(previous.text) === squash(block.text) && previous.type === block.type) return;
    if (!squash(block.text) && !previous) return; // un bloque nuevo y vacío aún no cuenta
    if (marks[block.id] !== revision.current) {
      marks[block.id] = revision.current;
      changed = true;
    }
  });
  if (!changed) return revision;
  return withRevisionEntry({ ...revision, marks }, revision.current, now);
}

// Quita todas las marcas (para empezar una versión limpia). La lista de revisiones también se vacía.
export function clearMarks(revision) {
  return { ...revision, marks: {}, history: [] };
}

// La tanda más reciente (en el orden de la lista de revisiones) de entre las marcas de unos bloques; null si no hay.
export function latestColor(revision, blockIds) {
  const colors = new Set(blockIds.map((id) => revision.marks?.[id]).filter(Boolean));
  if (!colors.size) return null;
  const order = (revision.history ?? []).map((entry) => entry.color);
  return [...colors].sort((a, b) => order.indexOf(b) - order.indexOf(a) || KEYS.indexOf(b) - KEYS.indexOf(a))[0];
}

export const dateOfRevision = (revision, color) => formatRevisionDate((revision.history ?? []).find((entry) => entry.color === color)?.date ?? "");

// «Revisión azul · 3 dic 2026» (cabecera de las páginas con cambios).
export function revisionHeader(revision, color) {
  const date = dateOfRevision(revision, color);
  return `Revisión ${revisionLabel(color).toLowerCase()}${date ? ` · ${date}` : ""}`;
}

// La lista de revisiones para la portada: «Azul (3 dic 2026) · Rosa (5 dic 2026)».
export function revisionList(revision) {
  return (revision.history ?? []).map((entry) => `${revisionLabel(entry.color)}${entry.date ? ` (${formatRevisionDate(entry.date)})` : ""}`);
}
