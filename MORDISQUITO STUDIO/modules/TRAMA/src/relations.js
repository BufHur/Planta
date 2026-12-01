// Relaciones entre personajes (el mapa de la biblia). Puro: no toca la pantalla.
// En el documento de TRAMA van por NOMBRE normalizado (como las fichas); al guardar se pasan a id de personaje:
//   modules.BIBLIA.relations = { links: [{ id, from, to, type, label, mutual }], layout: { [idPersonaje]: { x, y } } }
// Renombrar un personaje no las rompe (siguen por id). Si un personaje desaparece, sus relaciones se guardan y vuelven con él.

export const RELATION_TYPES = [
  { key: "familia", label: "Familia", css: "var(--etiqueta-ocre)", hex: "#c58d42" },
  { key: "pareja", label: "Pareja o amor", css: "var(--etiqueta-rosa)", hex: "#c2788a" },
  { key: "amistad", label: "Amistad", css: "var(--etiqueta-verde)", hex: "#5b7f5a" },
  { key: "conflicto", label: "Conflicto", css: "var(--etiqueta-rojo)", hex: "#8b2e23" },
  { key: "trabajo", label: "Trabajo", css: "var(--etiqueta-azul)", hex: "#4a6f8f" },
  { key: "otra", label: "Otra", css: "var(--etiqueta-gris)", hex: "#6f6f6f" },
];
const TYPE_KEYS = RELATION_TYPES.map((type) => type.key);

export const relationType = (key) => RELATION_TYPES.find((type) => type.key === key) ?? RELATION_TYPES[5];

let counter = 0;
export function newRelationId() {
  counter += 1;
  return `rel_${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 5)}`;
}

export function emptyRelations() {
  return { links: [], layout: {} };
}

export function isEmptyRelations(relations) {
  return !relations || (!(relations.links ?? []).length && !Object.keys(relations.layout ?? {}).length);
}

export function sanitizeRelations(raw) {
  const base = emptyRelations();
  if (!raw || typeof raw !== "object") return base;
  const seen = new Set();
  const links = (Array.isArray(raw.links) ? raw.links : [])
    .filter((link) => link && typeof link.id === "string" && link.id && !seen.has(link.id) && seen.add(link.id) && typeof link.from === "string" && typeof link.to === "string" && link.from && link.to && link.from !== link.to)
    .map((link) => ({ id: link.id, from: link.from, to: link.to, type: TYPE_KEYS.includes(link.type) ? link.type : "otra", label: String(link.label ?? ""), mutual: link.mutual !== false }));
  const layout = {};
  if (raw.layout && typeof raw.layout === "object" && !Array.isArray(raw.layout)) {
    Object.entries(raw.layout).forEach(([id, point]) => {
      if (id && point && Number.isFinite(point.x) && Number.isFinite(point.y)) layout[id] = { x: Math.round(point.x * 10) / 10, y: Math.round(point.y * 10) / 10 };
    });
  }
  return { links, layout };
}

// Del proyecto al documento: los ids pasan a nombre normalizado (solo personajes que están en el guion).
// project.characters: [{ id, name, status }]; nameKey: la función del contrato.
export function relationsFromProject(project, nameKey) {
  const saved = sanitizeRelations(project?.modules?.BIBLIA?.relations);
  const keyOf = new Map((project?.characters ?? []).filter((character) => character.status !== "missing").map((character) => [character.id, nameKey(character.name)]));
  const links = saved.links.filter((link) => keyOf.has(link.from) && keyOf.has(link.to)).map((link) => ({ ...link, from: keyOf.get(link.from), to: keyOf.get(link.to) }));
  const layout = {};
  Object.entries(saved.layout).forEach(([id, point]) => {
    if (keyOf.has(id)) layout[keyOf.get(id)] = point;
  });
  return { links, layout };
}

// Del documento al proyecto: nombre normalizado → id. `idOf(key)` da el id (o null si el personaje no tiene). `stored` son las
// relaciones que ya había en el proyecto (por id): las de personajes que no están ahora en el guion se conservan.
export function relationsToProject(relations, idOf, stored, presentIds) {
  const previous = sanitizeRelations(stored);
  const links = [];
  (relations?.links ?? []).forEach((link) => {
    const from = idOf(link.from);
    const to = idOf(link.to);
    if (from && to) links.push({ ...link, from, to });
  });
  const layout = {};
  Object.entries(relations?.layout ?? {}).forEach(([key, point]) => {
    const id = idOf(key);
    if (id) layout[id] = point;
  });
  const present = new Set(presentIds);
  // Lo guardado de personajes que ya no salen (o relaciones con ellos) se queda, por si vuelven.
  previous.links.filter((link) => !present.has(link.from) || !present.has(link.to)).forEach((link) => {
    if (!links.some((own) => own.id === link.id)) links.push(link);
  });
  Object.entries(previous.layout).forEach(([id, point]) => {
    if (!present.has(id) && !layout[id]) layout[id] = point;
  });
  return { links, layout };
}

// Renombrar un personaje: sus relaciones y su sitio en el mapa pasan al nombre nuevo.
export function renameInRelations(relations, fromKey, toKey) {
  if (fromKey === toKey || !relations) return relations;
  const rename = (key) => (key === fromKey ? toKey : key);
  const layout = {};
  Object.entries(relations.layout ?? {}).forEach(([key, point]) => { layout[rename(key)] = point; });
  return { ...relations, links: (relations.links ?? []).map((link) => ({ ...link, from: rename(link.from), to: rename(link.to) })), layout };
}

// Sitios por omisión: los personajes en círculo (coordenadas 0-1000 × 0-600). Los que ya tienen sitio lo conservan.
export const MAP_SIZE = { width: 1000, height: 600 };
export function layoutFor(keys, saved = {}) {
  const count = Math.max(1, keys.length);
  const result = {};
  keys.forEach((key, index) => {
    if (saved[key]) {
      result[key] = saved[key];
      return;
    }
    const angle = (index / count) * Math.PI * 2 - Math.PI / 2;
    result[key] = { x: Math.round(MAP_SIZE.width / 2 + Math.cos(angle) * 330), y: Math.round(MAP_SIZE.height / 2 + Math.sin(angle) * 220) };
  });
  return result;
}

export function movePoint(point, dx, dy) {
  return { x: Math.min(MAP_SIZE.width - 30, Math.max(30, Math.round((point.x + dx) * 10) / 10)), y: Math.min(MAP_SIZE.height - 30, Math.max(30, Math.round((point.y + dy) * 10) / 10)) };
}

// Escenas que comparten dos personajes (del guion; no se guarda). scenes: [{ characters: [nombre…] }].
export function sharedScenes(scenes, nameA, nameB) {
  return scenes.filter((scene) => scene.characters.includes(nameA) && scene.characters.includes(nameB)).length;
}

// Una línea con las relaciones de un personaje para su ficha: «Toni: pareja · ← Madre: madre de».
// nameOf(key) → nombre a mostrar.
export function relationsLine(links, key, nameOf) {
  return links
    .filter((link) => link.from === key || link.to === key)
    .map((link) => {
      const text = link.label || relationType(link.type).label.toLowerCase();
      if (link.from === key) return `${nameOf(link.to)}: ${text}`;
      return link.mutual ? `${nameOf(link.from)}: ${text}` : `← ${nameOf(link.from)}: ${text}`;
    })
    .join(" · ");
}
