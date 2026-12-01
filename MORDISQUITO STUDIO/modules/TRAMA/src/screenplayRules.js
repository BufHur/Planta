export { NON_PRINTING_TYPES, isPrintable, printableBlocks } from "./printable.js";

export const BLOCK_TYPES = [
  "scene-heading",
  "action",
  "character",
  "dialogue",
  "parenthetical",
  "transition",
  "shot",
  "cast",
  "lyrics",
];

export const TYPE_LABELS = {
  es: {
    "scene-heading": "Encabezado",
    action: "Acción",
    character: "Personaje",
    dialogue: "Diálogo",
    parenthetical: "Acotación",
    transition: "Transición",
    shot: "Plano",
    cast: "Personajes en escena",
    lyrics: "Letra",
    "note-line": "Nota entre líneas",
  },
  en: {
    "scene-heading": "Scene",
    action: "Action",
    character: "Character",
    dialogue: "Dialogue",
    parenthetical: "Parenthetical",
    transition: "Transition",
    shot: "Shot",
    cast: "Cast in scene",
    lyrics: "Lyrics",
    "note-line": "Inline note",
  },
};

export const STARTER_BLOCKS = [
  {
    id: "b-1",
    type: "scene-heading",
    text: "INT. CASA VACÍA - NOCHE",
  },
  {
    id: "b-2",
    type: "action",
    text: "Una habitación en silencio. La lluvia golpea la ventana con una cadencia irregular.",
  },
  {
    id: "b-3",
    type: "character",
    text: "LUCIA",
  },
  {
    id: "b-4",
    type: "dialogue",
    text: "No deberíamos haber vuelto.",
  },
  {
    id: "b-5",
    type: "parenthetical",
    text: "(sin mirar a Marcos)",
  },
  {
    id: "b-6",
    type: "character",
    text: "MARCOS",
  },
  {
    id: "b-7",
    type: "dialogue",
    text: "Solo necesitamos encontrar la cinta.",
  },
];

export function createBlock(type = "action", text = "") {
  return {
    id: `b-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    type,
    text,
  };
}

export function nextLogicalType(type) {
  if (type === "scene-heading") return "action";
  if (type === "character") return "dialogue";
  if (type === "parenthetical") return "dialogue";
  if (type === "transition") return "scene-heading";
  if (type === "shot") return "action";
  return "action";
}

export function cycleType(type) {
  const index = BLOCK_TYPES.indexOf(type);
  return BLOCK_TYPES[(index + 1) % BLOCK_TYPES.length];
}

// Tab y Mayús+Tab: un ciclo corto con lo que más se usa al escribir. Diálogo y acotación
// se alternan entre sí, porque casi siempre llegan solos con Enter.
const TAB_NEXT = {
  action: "character",
  character: "scene-heading",
  "scene-heading": "transition",
  transition: "shot",
  shot: "action",
  dialogue: "parenthetical",
  parenthetical: "dialogue",
};
const TAB_PREVIOUS = Object.fromEntries(Object.entries(TAB_NEXT).map(([from, to]) => [to, from]));
TAB_PREVIOUS.dialogue = "parenthetical";
TAB_PREVIOUS.parenthetical = "dialogue";

export function tabType(type, backwards = false) {
  return (backwards ? TAB_PREVIOUS : TAB_NEXT)[type] || "action";
}

// Lo que escribes puede ser otra cosa que el tipo del bloque: «int. cocina - día» en una acción
// es un encabezado. Solo se reconoce lo inequívoco (INT./EXT. con punto o barra).
export function detectBlockType(type, text) {
  if (type === "action" && /^\s*(?:(?:INT|EXT)\.?\s*\/\s*(?:INT|EXT)|[IE]\s*\/\s*[IE]|INT|EXT)\.\s*\S/i.test(text)) {
    return "scene-heading";
  }
  return type;
}

const SETTINGS = ["INT.", "EXT.", "INT./EXT."];
const TIMES_OF_DAY = ["DÍA", "NOCHE", "AMANECER", "ATARDECER", "TARDE", "MEDIODÍA", "MADRUGADA", "MÁS TARDE"];
const MAX_SUGGESTIONS = 6;

// Sugerencias mientras se escribe. `text` es lo escrito en el bloque; `known` trae los
// personajes ({ name, count }) y localizaciones ({ name }) que ya tiene el guion.
// Cada sugerencia: { label, text } con `text` = el contenido completo del bloque al aceptarla.
export function suggestionsFor(type, text, known = {}) {
  const typed = String(text ?? "").replace(/^\s+/, "").toUpperCase();
  const startsWith = (candidate, prefix) => candidate.startsWith(prefix) && candidate !== prefix;

  if (type === "character") {
    if (typed.includes("(")) return [];
    return [...(known.characters ?? [])]
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .filter((item) => startsWith(item.name, typed.trimEnd()))
      .slice(0, MAX_SUGGESTIONS)
      .map((item) => ({ label: item.name, text: item.name }));
  }

  if (type === "scene-heading") {
    const match = typed.match(/^((?:INT|EXT)\.?\s*\/\s*(?:INT|EXT)\.?|[IE]\/[IE]\.?|INT\.?|EXT\.?)\s+(.*)$/);
    if (!match) {
      if (typed.includes(" ")) return [];
      return SETTINGS.filter((setting) => startsWith(setting, typed))
        .map((setting) => ({ label: setting, text: `${setting} ` }));
    }
    const [, setting, rest] = match;
    const dash = rest.search(/\s-\s/);
    if (dash !== -1) {
      const timePart = rest.slice(dash).replace(/^\s-\s/, "");
      return TIMES_OF_DAY.filter((time) => startsWith(time, timePart))
        .map((time) => ({ label: time, text: `${typed.slice(0, typed.length - timePart.length)}${time}` }));
    }
    return [...(known.locations ?? [])]
      .filter((item) => startsWith(item.name, rest.trimEnd()))
      .slice(0, MAX_SUGGESTIONS)
      .map((item) => ({ label: item.name, text: `${setting} ${item.name} - ` }));
  }

  return [];
}

// Enter en un bloque vacío no añade otro: cambia el tipo (acción → encabezado, el resto → acción).
export function typeForEmptyEnter(type) {
  return type === "action" ? "scene-heading" : "action";
}

export function normalizeTextForType(type, text) {
  const value = text.replace(/\s+/g, " ").trim();
  if (["scene-heading", "character", "transition", "shot", "cast"].includes(type)) {
    return value.toUpperCase();
  }
  if (type === "parenthetical" && value && !value.startsWith("(")) {
    return `(${value.replace(/[()]/g, "")})`;
  }
  return value;
}

// INT., EXT., INT./EXT., EXT./INT., INT/EXT, I/E, E/I… con o sin puntos, seguidos de un espacio.
const SCENE_HEADING_PATTERN = /^((?:INT|EXT)\.?\s*\/\s*(?:INT|EXT)\.?|[IE]\s*\/\s*[IE]\.?|INT\.?|EXT\.?)\s+(.+?)(?:\s+-\s+(.+))?$/;

// Forma única para guardar el interior/exterior: «INT.», «EXT.», «INT./EXT.» o «EXT./INT.».
function normalizeSetting(raw) {
  const letters = String(raw).replace(/[.\s]/g, "").toUpperCase();
  if (letters === "I/E") return "INT./EXT.";
  if (letters === "E/I") return "EXT./INT.";
  return letters.split("/").map((part) => `${part}.`).join("/");
}

export function parseSceneHeading(text) {
  const value = text.trim().toUpperCase();
  const match = value.match(SCENE_HEADING_PATTERN);
  if (!match) {
    return {
      location: value || "Sin localización",
      setting: "",
      time: "",
      valid: false,
    };
  }
  return {
    setting: normalizeSetting(match[1]),
    location: cleanScenePart(match[2] || ""),
    time: cleanScenePart(match[3] || ""),
    valid: true,
  };
}

const VOICE_OFF = /\((?:V\.O\.|O\.S\.|OFF)\)/i;

// `extras.knownCharacters`: nombres que la persona ha confirmado como personajes aunque nunca hablen.
export function deriveScenes(blocks, extras = {}) {
  let currentScene = null;
  const scenes = [];

  blocks.forEach((block) => {
    if (block.type === "scene-heading") {
      const parsed = parseSceneHeading(block.text);
      currentScene = {
        id: block.id,
        number: scenes.length + 1,
        title: block.text || "ESCENA SIN TÍTULO",
        location: parsed.location,
        setting: parsed.setting,
        time: parsed.time,
        valid: parsed.valid,
        characters: new Set(),
        cues: new Map(),
        actionText: "",
        blockCount: 1,
      };
      scenes.push(currentScene);
      return;
    }

    if (!currentScene) return;
    currentScene.blockCount += 1;
    if (block.type === "character" && normalizeCharacterName(block.text)) {
      const name = normalizeCharacterName(block.text);
      currentScene.characters.add(name);
      // Cada réplica es «en off» (V.O., O.S.) o normal: quien solo habla en off no está en la escena (voiceOnly).
      const cue = currentScene.cues.get(name) ?? { off: 0, normal: 0 };
      cue[VOICE_OFF.test(String(block.text)) ? "off" : "normal"] += 1;
      currentScene.cues.set(name, cue);
    }
    if (block.type === "action") currentScene.actionText += `\n${block.text}`;
  });

  // Un personaje que sale en la acción sin hablar también está en la escena (M11, X14): se reconoce por
  // su nombre o su nombre de pila entre los personajes del guion, sin importar las tildes.
  const matchers = characterMatchers(blocks, extras);
  return scenes.map(({ actionText, cues, ...scene }) => {
    const present = new Set(scene.characters);
    const named = charactersInText(actionText, matchers);
    named.forEach((name) => present.add(name));
    // Los que en ESTA escena solo hablan en off (V.O., O.S.): ni una réplica normal ni nombrados en la acción.
    const voiceOnly = [...cues].filter(([name, cue]) => cue.off > 0 && cue.normal === 0 && !named.has(name)).map(([name]) => name);
    return { ...scene, characters: Array.from(present), voiceOnly };
  });
}

const stripAccents = (value) => String(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Igual que stripAccents, pero conserva la posición de cada letra (para volver al texto original).
const foldKeepingLength = (value) =>
  Array.from({ length: value.length }, (_, index) => {
    const folded = value[index].normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    return folded.length === 1 ? folded : value[index];
  }).join("");

// Nombres de persona que además son palabras corrientes («se apaga la luz», «una rosa»): en minúsculas no
// cuentan como el personaje, ni al principio de una frase (no se sabe si es la persona o la palabra).
const COMMON_WORD_NAMES = new Set([
  "luz", "rosa", "flor", "paz", "sol", "mar", "luna", "estrella", "angel", "pilar", "dolores", "esperanza",
  "victoria", "gloria", "cielo", "perla", "violeta", "margarita", "clara", "blanca", "amparo", "consuelo",
  "soledad", "fe", "iris", "reina", "rey", "cruz", "salvador", "nieves", "mercedes", "camino", "alba", "aurora",
  "olivia", "oliva", "jazmin", "azucena", "lirio", "marina", "carmen", "caridad", "trinidad", "natividad",
]);

// Para cada personaje, cómo buscarlo en un texto: su nombre entero y, si ningún otro personaje empieza igual, su
// primer nombre (LUCÍA MARTÍN → «Lucía»). Palabras enteras.
function characterMatchers(blocks, extras = {}) {
  const names = deriveCharacters(blocks, extras).map((character) => character.name);
  const firstWords = names.map((name) => stripAccents(name).split(/\s+/)[0]);
  return names.map((name, index) => {
    const full = stripAccents(name);
    const first = firstWords[index];
    const unique = first.length >= 3 && firstWords.filter((word) => word === first).length === 1;
    const alternatives = [escapeRegExp(full), ...(unique && first !== full ? [escapeRegExp(first)] : [])];
    return { name, words: full.split(/\s+/).length, pattern: new RegExp(`(?<![\\p{L}\\p{N}])(?:${alternatives.join("|")})(?![\\p{L}\\p{N}])`, "gu") };
  });
}

// Los personajes citados en un texto de acción (X14, H4). Una coincidencia cuenta si va en MAYÚSCULAS o con
// mayúscula inicial en mitad de frase; escrita en minúsculas o al empezar una frase, solo si el nombre no es una
// palabra corriente (luz, rosa…). Un nombre compuesto no se cuenta dentro de otro más largo (JUAN dentro de JUAN PABLO).
function charactersInText(text, matchers) {
  const folded = foldKeepingLength(text);
  const hits = [];
  matchers.forEach(({ name, pattern }) => {
    pattern.lastIndex = 0;
    for (const match of folded.matchAll(pattern)) {
      const start = match.index;
      const end = start + match[0].length;
      const word = text.slice(start, end);
      const common = !/\s/.test(match[0]) && COMMON_WORD_NAMES.has(match[0]);
      const upper = word === word.toUpperCase() && word !== word.toLowerCase();
      const capitalised = word[0] !== word[0].toLowerCase();
      const sentenceStart = /(?:^|[.!?…:][»”"')\]]*\s+|\n\s*|[«“"¿¡]\s*)$/.test(text.slice(0, start));
      const counts = upper || (capitalised ? !sentenceStart || !common : !common);
      if (counts) hits.push({ name, start, end });
    }
  });
  return new Set(hits.filter((hit) => !hits.some((other) => other.name !== hit.name && other.start <= hit.start && other.end >= hit.end && other.end - other.start > hit.end - hit.start)).map((hit) => hit.name));
}

// Los personajes del guion y cuántas veces hablan. Los confirmados a mano (`knownCharacters`) que nunca
// hablan salen con 0: el conteo de apariciones con diálogo no cambia.
export function deriveCharacters(blocks, { knownCharacters = [] } = {}) {
  const counts = new Map();
  blocks.forEach((block) => {
    if (block.type !== "character") return;
    const name = normalizeCharacterName(block.text);
    if (!name) return;
    counts.set(name, (counts.get(name) || 0) + 1);
  });
  const present = new Set([...counts.keys()].map((name) => stripAccents(name)));
  knownCharacters.forEach((raw) => {
    const name = normalizeCharacterName(raw);
    if (name && !present.has(stripAccents(name))) {
      counts.set(name, 0);
      present.add(stripAccents(name));
    }
  });
  return Array.from(counts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function deriveLocations(blocks) {
  const locations = new Map();
  deriveScenes(blocks).forEach((scene) => {
    const name = cleanScenePart(scene.location);
    if (!name) return;
    if (!locations.has(name)) {
      locations.set(name, {
        name,
        scenes: [],
        settings: new Set(),
        times: new Set(),
      });
    }
    const location = locations.get(name);
    location.scenes.push(scene.number);
    if (scene.setting) location.settings.add(scene.setting);
    if (scene.time) location.times.add(scene.time);
  });

  return Array.from(locations.values())
    .map((location) => ({
      ...location,
      settings: Array.from(location.settings),
      times: Array.from(location.times),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function estimatePages(blocks) {
  const weightedLines = blocks.reduce((total, block) => {
    const chars = Math.max(block.text.length, 1);
    if (block.type === "dialogue") return total + Math.ceil(chars / 34);
    if (block.type === "action") return total + Math.ceil(chars / 58);
    return total + 1;
  }, 0);
  return Math.max(1, Math.ceil(weightedLines / 52));
}

export function reviewFormat(blocks) {
  const issues = [];
  let sceneNumber = 0;
  blocks.forEach((block) => {
    if (block.type === "scene-heading") sceneNumber += 1;
    if (!block.text.trim()) return;
    if (block.type === "scene-heading" && !parseSceneHeading(block.text).valid) {
      issues.push({
        id: `scene-${block.id}`,
        level: "warning",
        text: `Escena ${sceneNumber}: revisa INT./EXT. y momento del día.`,
      });
    }
    if (block.type === "scene-heading" && parseSceneHeading(block.text).valid) {
      const parsed = parseSceneHeading(block.text);
      if (!isRecognizedTimeOfDay(parsed.time)) {
        issues.push({
          id: `scene-time-${block.id}`,
          level: "info",
          text: `Escena ${sceneNumber}: revisa el momento del día.`,
        });
      }
    }
    if (block.type === "action" && countSentences(block.text) > 6) {
      issues.push({
        id: `action-long-${block.id}`,
        level: "info",
        text: "Acción: conviene dividir los párrafos largos.",
      });
    }
    if (block.type === "action" && containsCameraInstruction(block.text)) {
      issues.push({
        id: `camera-${block.id}`,
        level: "warning",
        text: "Acción: evita instrucciones de cámara en guion literario.",
      });
    }
    if (block.type === "character" && block.text !== block.text.toUpperCase()) {
      issues.push({
        id: `char-${block.id}`,
        level: "info",
        text: "Un personaje deberia ir en mayusculas.",
      });
    }
    if (block.type === "parenthetical" && block.text.length > 55) {
      issues.push({
        id: `parenthetical-${block.id}`,
        level: "info",
        text: "Acotación: mejor que sea breve y necesaria.",
      });
    }
    if (block.type === "transition" && !block.text.trim().endsWith(":")) {
      issues.push({
        id: `transition-${block.id}`,
        level: "info",
        text: "Las transiciones suelen cerrar con dos puntos.",
      });
    }
  });
  return issues;
}

// Nombre de un bloque de personaje sin extensiones: «LUCÍA (V.O.)» → «LUCÍA».
export function characterNameOf(text) {
  return normalizeCharacterName(text);
}

// Cambia el nombre de un personaje en todos sus bloques de personaje, conservando extensiones como
// (V.O.). No toca las menciones dentro de acciones o diálogos. Devuelve { blocks, changed }.
export function renameCharacterInBlocks(blocks, from, to) {
  const target = normalizeCharacterName(from);
  const replacement = String(to ?? "").replace(/\s+/g, " ").trim().toUpperCase();
  let changed = 0;
  const next = blocks.map((block) => {
    if (block.type !== "character" || normalizeCharacterName(block.text) !== target) return block;
    changed += 1;
    const extension = String(block.text).match(/\s*\([^)]*\)\s*$/)?.[0] ?? "";
    return { ...block, text: `${replacement}${extension ? ` ${extension.trim()}` : ""}` };
  });
  return { blocks: next, changed };
}

function normalizeCharacterName(text) {
  return String(text || "")
    .replace(/\s*\((?:V\.O\.|O\.S\.|OFF|CONT'D|CONTINUED|CONT\.)\)\s*/gi, "")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
}

function cleanScenePart(text) {
  return String(text || "").replace(/\s+/g, " ").trim().toUpperCase();
}

function isRecognizedTimeOfDay(time) {
  if (!time) return false;
  return /^(D[IÍ]A|NOCHE|AMANECER|ATARDECER|MEDIOD[IÍ]A|MEDIANOCHE|TARDE|MADRUGADA|\(M[AÁ]S TARDE\)|M[AÁ]S TARDE)/i.test(time);
}

function countSentences(text) {
  return (String(text || "").match(/[.!?]+/g) || []).length;
}

function containsCameraInstruction(text) {
  return /\b(TRAVELLING|ZOOM|PANEO|PANOR[AÁ]MICA|C[AÁ]MARA|PRIMER PLANO|PLANO GENERAL|PLANO MEDIO|INSERTO)\b/i.test(text);
}

// --- Escribir, pegar o cortar sobre una selección (también de varios bloques) ---

const HEADING_START = /^(?:(?:INT|EXT)\.?\s*\/\s*(?:INT|EXT)|[IE]\s*\/\s*[IE]|INT|EXT)\.\s*\S/i;
// «INT CASA - DÍA» (sin punto): vale si trae lugar y momento separados por un guion.
const HEADING_NO_DOT = /^(?:(?:INT|EXT)\.?\s*\/\s*(?:INT|EXT)|INT|EXT)\s+\S.*\s[-–—]\s+\S/i;
// «1. INT. CASA», «12A) EXT. CALLE»: el número de escena que trae un guion pegado.
const SCENE_NUMBER_PREFIX = /^\d+[A-Za-z]*[.)]?\s+(?=(?:INT|EXT|I\s*\/\s*E)\b)/i;
const NOT_A_NAME = /^(silencio|oscuridad|fin|negro|fundido|corte|flashback|intermedio|continuar|pausa|noche|dia|amanecer|atardecer)\b/;
const isHeadingText = (text) => HEADING_START.test(text) || HEADING_NO_DOT.test(text);

// Lo que se pega como encabezado: sin el número de escena y con un punto tras INT/EXT si faltaba.
function tidyPasted(type, text) {
  if (type !== "scene-heading") return text;
  return String(text).trim().replace(SCENE_NUMBER_PREFIX, "").replace(/^(INT|EXT)(?=\s)/i, "$1.");
}

// Texto de un portapapeles que solo trae HTML (sin versión de texto): saltos por párrafo, sin etiquetas.
export function htmlToPlainText(html) {
  const entities = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
  return String(html ?? "")
    .replace(/<(style|script|head)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (all, code) => {
      if (code[0] === "#") {
        const number = code[1].toLowerCase() === "x" ? Number.parseInt(code.slice(2), 16) : Number.parseInt(code.slice(1), 10);
        return Number.isFinite(number) ? String.fromCodePoint(number) : all;
      }
      return entities[code.toLowerCase()] ?? all;
    })
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// Adivina el tipo de cada párrafo de un texto pegado (por ejemplo desde Word): encabezados por su
// INT./EXT., transiciones («CORTE A:»), un nombre en mayúsculas seguido de texto es un personaje, y
// lo que sigue a un personaje es su diálogo (o su acotación entre paréntesis). Lo demás, acción.
// `previousType` es el tipo del bloque que queda encima del pegado.
// `known`: nombres de personaje que el guion ya tiene (en mayúsculas): una línea así es siempre un personaje.
export function classifyPastedParagraphs(paragraphs, previousType = null, { known = new Set() } = {}) {
  const types = [];
  let previous = previousType;
  const normal = (value) => String(value).trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const knownKeys = new Set([...known].map(normal));
  const counts = new Map();
  paragraphs.forEach((raw) => counts.set(normal(raw), (counts.get(normal(raw)) ?? 0) + 1));
  paragraphs.forEach((raw, index) => {
    const text = String(raw).trim().replace(SCENE_NUMBER_PREFIX, "");
    const key = normal(text);
    const upper = text === text.toUpperCase() && /[A-ZÁÉÍÓÚÑÜ]/.test(text);
    // Una línea corta en mayúsculas es un personaje si ya existe, si se repite o si lo sigue una acotación;
    // no si es una palabra de acción como SILENCIO o FIN (a no ser que ya sea un personaje).
    const nextText = String(paragraphs[index + 1] ?? "").trim();
    const looksLikeName = !NOT_A_NAME.test(key) || knownKeys.has(key) || counts.get(normal(raw)) > 1 || /^\(.*\)$/.test(nextText);
    let type = "action";
    if (isHeadingText(text)) type = "scene-heading";
    else if (previous === "character") type = /^\(.*\)$/.test(text) ? "parenthetical" : "dialogue";
    else if (previous === "parenthetical") type = "dialogue";
    else if (upper && /:$/.test(text) && text.length <= 40) type = "transition";
    else if (upper && text.length <= 32 && !/[.!?¿¡]$/.test(text) && nextText && looksLikeName) type = "character";
    types.push(type);
    previous = type;
  });
  return types;
}

function softText(type, text) {
  const value = String(text).replace(/\t/g, " ");
  return ["scene-heading", "character", "transition", "shot", "cast"].includes(type) ? value.toUpperCase() : value;
}

// Sustituye un rango del guion por un texto. `range` = { firstId, lastId, startOffset, endOffset }:
// desde el carácter startOffset del bloque firstId hasta el endOffset del bloque lastId (si no hay
// selección, los dos offsets coinciden). `insertedText` vacío = borrar (o cortar); con un solo
// párrafo = escribir; con varios = pegar (cada párrafo, un bloque con su tipo adivinado). Con
// `enter`, el texto es un salto de línea: parte el bloque como la tecla Enter.
// Devuelve { blocks, caret: { id, offset } } o null si el rango no existe. No cambia `blocks`.
export function replaceBlockRange(blocks, range, insertedText = "", { enter = false, known = new Set() } = {}) {
  let from = blocks.findIndex((block) => block.id === range.firstId);
  let to = blocks.findIndex((block) => block.id === range.lastId);
  if (from < 0 || to < 0) return null;
  let startOffset = range.startOffset;
  let endOffset = range.endOffset;
  if (to < from || (to === from && endOffset < startOffset)) {
    [from, to] = [to, from];
    [startOffset, endOffset] = [endOffset, startOffset];
  }
  const first = blocks[from];
  const last = blocks[to];
  const before = String(first.text).slice(0, startOffset);
  const after = String(last.text).slice(endOffset);

  let paragraphs = String(insertedText).replace(/\r\n?/g, "\n").replace(/ /g, " ").split("\n");
  // Una línea copiada de Word llega con su salto de línea al final: es un párrafo entero, no texto suelto (H3).
  const pastedWholeLine = !enter && paragraphs.length > 1;
  if (!enter && paragraphs.length > 1) {
    paragraphs = paragraphs.map((paragraph) => paragraph.replace(/\s+$/, "")).filter((paragraph) => paragraph.trim());
    if (!paragraphs.length) paragraphs = [""];
  }

  const head = blocks.slice(0, from);
  const tail = blocks.slice(to + 1);

  // Con el cursor al principio de un bloque que tiene texto (X1, X2), lo que entra va ENCIMA y el bloque
  // conserva su identidad (id, número de escena, día de ficción, y con ellos su planta y su tira):
  // pegar abre los párrafos nuevos arriba (también una sola línea que llega con su salto de línea, H3; una
  // palabra suelta, sin salto, se une al texto como al teclear), y Enter abre una línea vacía arriba
  // (acción si era un encabezado).
  if (from === to && startOffset === endOffset && !before.trim() && String(first.text).trim()
    && (enter || paragraphs.length > 1 || (pastedWholeLine && paragraphs[0].trim()))) {
    if (enter) {
      const gap = createBlock(first.type === "scene-heading" ? "action" : first.type, "");
      return { blocks: [...head, gap, first, ...tail], caret: { id: first.id, offset: 0 } };
    }
    const kinds = classifyPastedParagraphs(paragraphs, blocks[from - 1]?.type ?? null, { known });
    const above = paragraphs.map((paragraph, index) => createBlock(kinds[index], softText(kinds[index], tidyPasted(kinds[index], paragraph))));
    return { blocks: [...head, ...above, first, ...tail], caret: { id: above.at(-1).id, offset: paragraphs.at(-1).length } };
  }

  if (paragraphs.length === 1) {
    const text = softText(first.type, `${before}${paragraphs[0]}${after}`);
    return {
      blocks: [...head, { ...first, text }, ...tail],
      caret: { id: first.id, offset: before.length + paragraphs[0].length },
    };
  }

  let types;
  if (enter) {
    types = [first.type, after.trim() ? first.type : nextLogicalType(first.type)];
  } else {
    const startsEmpty = !before.trim();
    const context = startsEmpty ? blocks[from - 1]?.type ?? null : first.type;
    types = startsEmpty
      ? classifyPastedParagraphs(paragraphs, context, { known })
      : [first.type, ...classifyPastedParagraphs(paragraphs.slice(1), first.type, { known })];
  }
  const created = [{ ...first, type: types[0], text: softText(types[0], `${before}${before ? paragraphs[0] : tidyPasted(types[0], paragraphs[0])}`) }];
  paragraphs.slice(1).forEach((paragraph, index) => {
    const isLast = index === paragraphs.length - 2;
    created.push(createBlock(types[index + 1], softText(types[index + 1], `${tidyPasted(types[index + 1], paragraph)}${isLast ? after : ""}`)));
  });
  return {
    blocks: [...head, ...created, ...tail],
    caret: { id: created.at(-1).id, offset: paragraphs.at(-1).length },
  };
}

// --- Posibles personajes: nombres que se presentan en MAYÚSCULAS en la acción pero nunca hablan ---

// Palabras de acción, indicaciones de montaje, sonidos, letreros y siglas que no son nombres de persona.
const NOT_NAMES = new Set([
  "silencio", "oscuridad", "fin", "negro", "fundido", "corte", "flashback", "intermedio", "continuara", "pausa",
  "noche", "dia", "tarde", "manana", "amanecer", "atardecer", "golpe", "disparo", "explosion", "grito", "ruido",
  "pum", "bang", "crash", "bum", "toc", "ring", "plof", "zas", "clic", "click", "beep", "ok", "stop", "sos",
  "se alquila", "se vende", "prohibido", "peligro", "salida", "entrada", "abierto", "cerrado", "cuidado",
  "empujar", "tirar", "cartel", "tv", "dni", "usa", "fbi", "cia", "sms", "gps", "dvd", "cd", "ufo", "ovni", "vhs",
  "pc", "wifi", "ong", "onu", "ue", "eeuu", "rip", "vo", "off", "int", "ext", "cont", "a", "y", "el", "la", "de",
]);
const NOT_NAME_FIRST = new Set(["corte", "fin", "fundido", "flashback", "silencio", "oscuridad", "se", "no", "int", "ext", "cartel"]);
// Términos técnicos de guion y de montaje: aparecen en mayúsculas en la acción, pero no son personas (H6).
const SCRIPT_TERMS = new Set([
  "inserto", "pov", "montaje", "continua", "continuacion", "plano", "detalle", "zoom", "in", "out", "travelling", "super",
  "titulo", "titulos", "musica", "panoramica", "primer", "gran", "primerisimo", "close", "up", "pan", "tilt", "dolly",
  "voz", "fade", "cut", "dissolve", "flash", "back", "intercalado", "secuencia", "escena", "subtitulo", "subtitulos",
  "rotulo", "cartela", "creditos", "generico", "lapso", "tiempo", "despues", "antes", "mientras", "ralenti",
  "camara", "sonido", "efecto", "sfx", "fx", "vfx", "contrapicado", "picado", "cenital",
]);
const SIGN_CONTEXT = /(cartel|letrero|rotulo|pantalla|mensaje|nota|escrito|dice|reza|lee|pone)\b/;
const UPPER_WORD = "\\p{Lu}[\\p{Lu}'’-]+";
const CANDIDATE = new RegExp(`(?<![\\p{L}\\p{N}])(${UPPER_WORD}(?:[ \\t]+${UPPER_WORD}){0,2})(?![\\p{L}\\p{N}])`, "gu");

// Las palabras en mayúsculas de la acción que parecen el nombre de un personaje que aún no existe.
// Devuelve [{ name, count, sceneCount, age, score, sample }], las más probables primero. Puntúa más si va
// seguida de la edad («LUCÍA, 30,») o de una coma, si empieza una frase, o si se repite. No propone lo que ya es un
// personaje (habla o está confirmado), lo descartado, ni sonidos, letreros, siglas o palabras de acción.
export function detectCandidateNames(blocks, { knownCharacters = [], ignoredNames = [] } = {}) {
  const skip = new Set([
    ...deriveCharacters(blocks, { knownCharacters }).map((character) => stripAccents(character.name)),
    ...ignoredNames.map((name) => stripAccents(normalizeCharacterName(name))),
  ]);
  // Lugares que el guion ya usa como localización: no son personas (H6).
  const places = new Set(deriveLocations(blocks).map((location) => stripAccents(location.name)));
  const found = new Map();
  let scene = 0;
  blocks.forEach((block) => {
    if (block.type === "scene-heading") scene += 1;
    if (block.type !== "action") return;
    const text = String(block.text ?? "");
    const letters = text.replace(/[^\p{L}]/gu, "");
    // Un párrafo entero en mayúsculas (un grito, un rótulo) no presenta a nadie.
    if (letters.length >= 6 && letters === letters.toUpperCase()) return;
    for (const match of text.matchAll(CANDIDATE)) {
      const name = match[1].replace(/\s+/g, " ").trim();
      const key = stripAccents(name);
      const tokens = key.split(" ");
      if (skip.has(key) || NOT_NAMES.has(key) || NOT_NAME_FIRST.has(tokens[0]) || tokens.some((token) => NOT_NAMES.has(token) && token.length > 2 && tokens.length === 1)) continue;
      if (places.has(key) || tokens.some((token) => SCRIPT_TERMS.has(token))) continue;
      if (/(.)\1\1/.test(key) || tokens.some((token) => token.length < 2)) continue; // RIIING, BRRR…
      const start = match.index;
      const end = start + match[0].length;
      const before = text.slice(0, start);
      const after = text.slice(end);
      // Entre comillas o tras «el cartel dice»: un letrero, no un nombre.
      if (/["«“'‘]\s*$/.test(before) && /^\s*["»”'’]/.test(after)) continue;
      if (SIGN_CONTEXT.test(stripAccents(before.slice(-32)))) continue;
      // «MADRID, 1985»: un lugar con su año, no una persona con edad. La edad son 1 a 3 cifras sueltas y razonables.
      if (/^\s*,\s*\d{4}(?!\d)/.test(after)) continue;
      const ageMatch = /^\s*(?:,\s*(?:de\s+)?|\(\s*)(\d{1,3})(?!\d)\s*(?:años)?\s*[,)]?/i.exec(after);
      const age = ageMatch && Number(ageMatch[1]) >= 1 && Number(ageMatch[1]) <= 120 ? ageMatch : null;
      const comma = /^\s*,/.test(after);
      const startsSentence = start === 0 || /(?:^|[.!?:…]\s+|\n\s*)$/.test(before) || /["«“]\s*$/.test(before);
      const entry = found.get(key) ?? { name, count: 0, scenes: new Set(), age: null, score: 0, sample: "" };
      entry.count += 1;
      entry.scenes.add(scene);
      if (age && !entry.age) entry.age = Number(age[1]);
      entry.score += age ? 3 : 0;
      entry.score += comma && !age ? 1 : 0;
      entry.score += startsSentence ? 1 : 0;
      if (!entry.sample) entry.sample = text.slice(Math.max(0, start - 20), Math.min(text.length, end + 40)).trim();
      found.set(key, entry);
    }
  });
  return [...found.values()]
    .map((entry) => ({ ...entry, score: entry.score + 1 + Math.min(entry.count - 1, 2) + (entry.scenes.size > 1 ? 1 : 0), sceneCount: entry.scenes.size }))
    .filter((entry) => entry.score >= 2)
    .sort((a, b) => Number(Boolean(b.age)) - Number(Boolean(a.age)) || b.score - a.score || a.name.localeCompare(b.name))
    .map(({ scenes, ...entry }) => entry);
}
