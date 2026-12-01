// Estructura de la historia (actos y puntos de giro) con plantillas. Puro: no toca la pantalla.
// modules.TRAMA.structure = { template, beats: [{ id, template, key, name, sceneId }] }
// Cada momento (beat) se pone en una escena (el id de su encabezado). Cambiar de plantilla no borra nada: los momentos de
// las otras plantillas quedan guardados («sin usar») por si se vuelve.

// Las plantillas son textos fijos, en español. `act: 2` marca la escena donde empieza el acto II, etc.
export const STRUCTURE_TEMPLATES = {
  "tres-actos": {
    label: "Tres actos",
    beats: [
      { key: "planteamiento", name: "Planteamiento" },
      { key: "giro1", name: "Primer punto de giro", act: 2 },
      { key: "nudo", name: "Nudo" },
      { key: "medio", name: "Punto medio" },
      { key: "giro2", name: "Segundo punto de giro", act: 3 },
      { key: "climax", name: "Clímax" },
      { key: "desenlace", name: "Desenlace" },
    ],
  },
  "save-the-cat": {
    label: "Save the Cat",
    beats: [
      { key: "apertura", name: "Imagen de apertura" },
      { key: "tema", name: "Tema expuesto" },
      { key: "planteamiento", name: "Planteamiento" },
      { key: "catalizador", name: "Catalizador" },
      { key: "debate", name: "Debate" },
      { key: "paso2", name: "Paso al segundo acto" },
      { key: "tramab", name: "Trama B" },
      { key: "juegos", name: "Juegos y diversión" },
      { key: "medio", name: "Punto medio" },
      { key: "cerco", name: "Los malos estrechan el cerco" },
      { key: "perdido", name: "Todo está perdido" },
      { key: "noche", name: "Noche oscura del alma" },
      { key: "paso3", name: "Paso al tercer acto" },
      { key: "final", name: "Final" },
      { key: "imagenfinal", name: "Imagen final" },
    ],
  },
  "viaje-heroe": {
    label: "Viaje del héroe",
    beats: [
      { key: "mundo", name: "Mundo ordinario" },
      { key: "llamada", name: "Llamada a la aventura" },
      { key: "rechazo", name: "Rechazo de la llamada" },
      { key: "mentor", name: "Encuentro con el mentor" },
      { key: "umbral", name: "Cruce del primer umbral" },
      { key: "pruebas", name: "Pruebas, aliados y enemigos" },
      { key: "caverna", name: "Acercamiento a la caverna" },
      { key: "suprema", name: "La prueba suprema" },
      { key: "recompensa", name: "Recompensa" },
      { key: "vuelta", name: "El camino de vuelta" },
      { key: "resurreccion", name: "Resurrección" },
      { key: "elixir", name: "Regreso con el elixir" },
    ],
  },
  personalizada: { label: "Personalizada", beats: [] },
};

export const STRUCTURE_OPTIONS = [
  { key: "", label: "Ninguna" },
  ...Object.entries(STRUCTURE_TEMPLATES).map(([key, template]) => ({ key, label: template.label })),
];

// Dónde suele caer cada momento, en tanto por ciento del guion: [desde, hasta]. Tabla aparte, fácil de cambiar.
// Solo para Tres actos y Save the Cat; el Viaje del héroe va sin porcentajes. Es una guía, nunca un aviso.
export const STRUCTURE_GUIDE = {
  "tres-actos": { giro1: [20, 25], medio: [50, 50], giro2: [75, 75], climax: [90, 90] },
  "save-the-cat": { catalizador: [10, 10], paso2: [20, 25], medio: [50, 50], perdido: [75, 75], paso3: [80, 80], final: [90, 90] },
};

let counter = 0;
export function newBeatId() {
  counter += 1;
  return `mom_${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 5)}`;
}

export function emptyStructure() {
  return { template: null, beats: [] };
}

export function isEmptyStructure(structure) {
  return !structure || (!structure.template && !(structure.beats ?? []).some((beat) => beat.sceneId || beat.template === "personalizada"));
}

export function sanitizeStructure(raw) {
  const base = emptyStructure();
  if (!raw || typeof raw !== "object") return base;
  const template = Object.prototype.hasOwnProperty.call(STRUCTURE_TEMPLATES, raw.template) ? raw.template : null;
  const seen = new Set();
  const beats = (Array.isArray(raw.beats) ? raw.beats : [])
    .filter((beat) => beat && typeof beat.id === "string" && beat.id && !seen.has(beat.id) && seen.add(beat.id) && Object.prototype.hasOwnProperty.call(STRUCTURE_TEMPLATES, beat.template))
    .map((beat) => ({
      id: beat.id,
      template: beat.template,
      key: String(beat.key ?? ""),
      name: String(beat.name ?? ""),
      sceneId: typeof beat.sceneId === "string" && beat.sceneId ? beat.sceneId : null,
    }));
  return { template, beats };
}

// Los momentos de la plantilla elegida, en su orden, con la escena que tengan puesta: [{ id, key, name, sceneId, act }].
// Los de plantillas fijas se identifican por su `key`; los de la Personalizada, por su id.
export function beatsOf(structure, template = structure?.template) {
  if (!template || !STRUCTURE_TEMPLATES[template]) return [];
  const stored = (structure?.beats ?? []).filter((beat) => beat.template === template);
  if (template === "personalizada") return stored.map((beat) => ({ id: beat.id, key: beat.key, name: beat.name, sceneId: beat.sceneId, act: null }));
  return STRUCTURE_TEMPLATES[template].beats.map((fixed) => {
    const own = stored.find((beat) => beat.key === fixed.key);
    return { id: own?.id ?? `${template}:${fixed.key}`, key: fixed.key, name: fixed.name, sceneId: own?.sceneId ?? null, act: fixed.act ?? null };
  });
}

export function setTemplate(structure, template) {
  return { ...(structure ?? emptyStructure()), template: template && STRUCTURE_TEMPLATES[template] ? template : null };
}

// Pone un momento de la plantilla actual en una escena (o lo deja sin escena con sceneId null).
export function setBeatScene(structure, key, sceneId, template = structure?.template) {
  const current = structure ?? emptyStructure();
  const exists = current.beats.some((beat) => beat.template === template && beat.key === key);
  if (exists) return { ...current, beats: current.beats.map((beat) => (beat.template === template && beat.key === key ? { ...beat, sceneId: sceneId || null } : beat)) };
  const fixed = STRUCTURE_TEMPLATES[template]?.beats.find((item) => item.key === key);
  return { ...current, beats: [...current.beats, { id: newBeatId(), template, key, name: fixed?.name ?? key, sceneId: sceneId || null }] };
}

// Momentos de la Personalizada: añadir, renombrar y borrar.
export function addCustomBeat(structure, name = "Momento nuevo") {
  const current = structure ?? emptyStructure();
  const id = newBeatId();
  return { ...current, beats: [...current.beats, { id, template: "personalizada", key: id, name, sceneId: null }] };
}
export function renameCustomBeat(structure, id, name) {
  return { ...structure, beats: structure.beats.map((beat) => (beat.id === id ? { ...beat, name } : beat)) };
}
export function removeCustomBeat(structure, id) {
  return { ...structure, beats: structure.beats.filter((beat) => beat.id !== id) };
}

// Los momentos guardados de las plantillas que ya no están en uso («sin usar»): [{ template, label, count }].
export function unusedBeats(structure) {
  const current = structure?.template;
  const groups = new Map();
  (structure?.beats ?? []).forEach((beat) => {
    if (beat.template === current || !beat.sceneId) return;
    groups.set(beat.template, (groups.get(beat.template) ?? 0) + 1);
  });
  return [...groups].map(([template, count]) => ({ template, label: STRUCTURE_TEMPLATES[template].label, count }));
}

// Los momentos de cada escena de la plantilla actual: Map(idEscena → [nombre…]) en el orden de la plantilla.
export function beatNamesByScene(structure) {
  const map = new Map();
  beatsOf(structure).forEach((beat) => {
    if (beat.sceneId) map.set(beat.sceneId, [...(map.get(beat.sceneId) ?? []), beat.name]);
  });
  return map;
}

// Tres actos: «ACTO I» delante de la primera escena y «ACTO II» / «ACTO III» delante de la escena donde cae el primer /
// segundo punto de giro (la que abre ese acto). Devuelve Map(idEscena → «ACTO II»); vacío con otras plantillas.
export function actBreaks(structure, sceneIds) {
  const map = new Map();
  if (structure?.template !== "tres-actos" || !sceneIds.length) return map;
  const roman = { 2: "ACTO II", 3: "ACTO III" };
  map.set(sceneIds[0], "ACTO I");
  beatsOf(structure).forEach((beat) => {
    if (beat.act && beat.sceneId && sceneIds.includes(beat.sceneId)) {
      const label = roman[beat.act];
      map.set(beat.sceneId, map.has(beat.sceneId) ? `${map.get(beat.sceneId)} · ${label}` : label);
    }
  });
  return map;
}

// El mapa de estructura: cada momento colocado, en tanto por ciento del guion y en página, con su guía.
// scenes: [{ id, eighths, page }] en el orden del guion (la página donde empieza). Devuelve
// { total, items: [{ key, name, sceneId, percent, page, guide, text }], placed, scenes: [{ id, start, size }] } con tantos por ciento 0-100.
export function structureMap(structure, scenes) {
  const total = scenes.reduce((sum, scene) => sum + scene.eighths, 0) || 1;
  const starts = new Map();
  let run = 0;
  const layout = scenes.map((scene) => {
    starts.set(scene.id, { percent: (run / total) * 100, page: scene.page });
    const item = { id: scene.id, start: (run / total) * 100, size: (scene.eighths / total) * 100 };
    run += scene.eighths;
    return item;
  });
  const template = structure?.template;
  const guides = STRUCTURE_GUIDE[template] ?? {};
  const items = beatsOf(structure)
    .filter((beat) => beat.sceneId && starts.has(beat.sceneId))
    .map((beat) => {
      const at = starts.get(beat.sceneId);
      const percent = Math.round(at.percent);
      const guide = guides[beat.key] ?? null;
      const guideText = guide ? (guide[0] === guide[1] ? `${guide[0]} %` : `${guide[0]}-${guide[1]} %`) : "";
      return {
        key: beat.key,
        name: beat.name,
        sceneId: beat.sceneId,
        percent,
        position: at.percent,
        page: at.page,
        guide,
        text: `En tu guion, ${beat.name.toLowerCase()} cae en la pág. ${at.page} (${percent} %).${guide ? ` Suele estar hacia el ${guideText}.` : ""}`,
      };
    });
  return { total, items, scenes: layout };
}
