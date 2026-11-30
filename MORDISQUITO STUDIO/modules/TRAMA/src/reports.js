// Informes del guion (puro): personajes, localizaciones, día/noche, interior/exterior y duración estimada.
// Todo sale de los mismos bloques que se ven en pantalla y se imprimen: las páginas son las del layout y los
// octavos los de sceneMeasures, así que los informes cuadran con el guion.
import { deriveScenes, characterNameOf } from "./screenplayRules.js";
import { layoutScreenplay } from "./screenplayFormat.js";
import { sceneMeasures, sceneNumbering } from "./studioExport.js";

const plain = (value) => String(value ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// Una página de guion ≈ un minuto de película: los octavos de página son octavos de minuto.
export const MINUTES_PER_PAGE = 1;

export function minutesOf(eighths) {
  return (Number(eighths) || 0) / 8 * MINUTES_PER_PAGE;
}

// «12 min», «1 h 05 min», «45 s» para menos de un minuto.
export function formatDuration(minutes) {
  const total = Math.max(0, Number(minutes) || 0);
  if (total < 1) return `${Math.round(total * 60)} s`;
  const whole = Math.round(total);
  if (whole < 60) return `${whole} min`;
  return `${Math.floor(whole / 60)} h ${String(whole % 60).padStart(2, "0")} min`;
}

// Día o noche a partir del momento del encabezado (DÍA, NOCHE, AMANECER, ATARDECER…).
export function dayOrNight(time) {
  const value = plain(time);
  if (!value) return "Sin indicar";
  if (/(noche|medianoche|madrugada|anochecer)/.test(value)) return "Noche";
  if (/(dia|amanecer|manana|mediodia|tarde|atardecer|alba)/.test(value)) return "Día";
  return "Otro";
}

// INT., EXT. o INT./EXT. (también EXT./INT.).
export function interiorOrExterior(setting) {
  const value = String(setting ?? "").toUpperCase();
  if (!value) return "Sin indicar";
  if (value.includes("INT") && value.includes("EXT")) return "INT./EXT.";
  if (value.includes("INT")) return "INT.";
  if (value.includes("EXT")) return "EXT.";
  return "Sin indicar";
}

// Palabras de un texto.
const wordCount = (text) => (String(text ?? "").match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? []).length;

// Escenas, personajes, localizaciones y duración. Opciones: { knownCharacters, numbering, mode } (opcionales).
export function buildReports(blocks, { knownCharacters = [], numbering = null, mode = "sequences", lock = null } = {}) {
  const info = numbering ?? sceneNumbering(blocks, { mode, lock });
  const measures = sceneMeasures(blocks);
  const scenes = deriveScenes(blocks, { knownCharacters });
  const pages = layoutScreenplay(blocks);
  const pageOf = new Map();
  pages.forEach((page, index) => page.entries.forEach((entry) => { if (!pageOf.has(entry.block.id)) pageOf.set(entry.block.id, index + 1); }));

  const sceneRows = scenes.map((scene) => {
    const measure = measures.get(scene.id) ?? { pageEighths: 0, pageRange: "1" };
    return {
      id: scene.id,
      label: info.get(scene.id)?.label ?? String(scene.number),
      number: scene.number,
      title: scene.title,
      location: scene.location,
      setting: interiorOrExterior(scene.setting),
      time: scene.time,
      dayNight: timeAsWritten(scene.time),
      characters: scene.characters,
      eighths: measure.pageEighths,
      pages: measure.pageRange,
      page: pageOf.get(scene.id) ?? 1,
      minutes: minutesOf(measure.pageEighths),
    };
  });

  // Réplicas y palabras por personaje: cada bloque de personaje abre una réplica; cuentan los diálogos que le siguen.
  const stats = new Map();
  const sceneIndexOf = new Map();
  let sceneIndex = -1;
  let speaker = null;
  blocks.forEach((block) => {
    if (block.type === "scene-heading") {
      sceneIndex += 1;
      sceneIndexOf.set(block.id, sceneIndex);
      speaker = null;
      return;
    }
    if (block.type === "character") {
      const name = characterNameOf(block.text);
      speaker = name || null;
      if (!name) return;
      const entry = stats.get(name) ?? { cues: 0, words: 0 };
      entry.cues += 1;
      stats.set(name, entry);
      return;
    }
    if (block.type === "dialogue" && speaker) {
      const entry = stats.get(speaker);
      entry.words += wordCount(block.text);
      return;
    }
    if (block.type !== "parenthetical") speaker = null;
  });

  const names = new Set([...stats.keys(), ...sceneRows.flatMap((scene) => scene.characters)]);
  const characters = [...names]
    .map((name) => {
      const presence = sceneRows.map((scene) => scene.characters.includes(name));
      const first = sceneRows.find((scene) => scene.characters.includes(name));
      const own = stats.get(name) ?? { cues: 0, words: 0 };
      return {
        name,
        scenes: presence.filter(Boolean).length,
        cues: own.cues,
        words: own.words,
        first: first ? { sceneId: first.id, label: first.label, page: first.page } : null,
        presence,
      };
    })
    .sort((a, b) => b.words - a.words || b.cues - a.cues || a.name.localeCompare(b.name));

  const group = (key) => {
    const map = new Map();
    sceneRows.forEach((scene) => {
      const name = key(scene);
      const entry = map.get(name) ?? { name, scenes: 0, eighths: 0, minutes: 0 };
      entry.scenes += 1;
      entry.eighths += scene.eighths;
      entry.minutes = minutesOf(entry.eighths);
      map.set(name, entry);
    });
    return [...map.values()];
  };

  const eighths = sceneRows.reduce((total, scene) => total + scene.eighths, 0);
  return {
    scenes: sceneRows,
    characters,
    locations: group((scene) => scene.location || "Sin localización").sort((a, b) => b.eighths - a.eighths || a.name.localeCompare(b.name)),
    settings: group((scene) => scene.setting),
    dayNight: group((scene) => scene.dayNight).sort((a, b) => timeRank(a.name) - timeRank(b.name) || a.name.localeCompare(b.name, "es")),
    totals: { scenes: sceneRows.length, pages: eighths / 8, sheets: pages.length, eighths, minutes: minutesOf(eighths) },
  };
}

// Todas las réplicas de un personaje, en el orden del guion: cada una con su escena, su extensión (V.O., O.S.) y sus
// partes (acotaciones y diálogo) con el id de su bloque, para leerlas juntas y corregirlas en el guion.
// Devuelve [{ id, sceneId, sceneLabel, sceneTitle, extension, parts: [{ id, type, text }] }].
export function characterCues(blocks, name, { numbering = null } = {}) {
  const info = numbering ?? sceneNumbering(blocks);
  const target = characterNameOf(name);
  const cues = [];
  let scene = null;
  let current = null;
  blocks.forEach((block) => {
    if (block.type === "scene-heading") {
      scene = block;
      current = null;
      return;
    }
    if (block.type === "character") {
      current = null;
      if (characterNameOf(block.text) !== target) return;
      current = {
        id: block.id,
        sceneId: scene?.id ?? null,
        sceneLabel: scene ? info.get(scene.id)?.label ?? "" : "",
        sceneTitle: scene?.text ?? "",
        extension: String(block.text).match(/\(([^)]*)\)\s*$/)?.[1] ?? "",
        parts: [],
      };
      cues.push(current);
      return;
    }
    if (current && (block.type === "dialogue" || block.type === "parenthetical")) {
      current.parts.push({ id: block.id, type: block.type, text: block.text });
      return;
    }
    current = null;
  });
  return cues;
}

// El momento tal como está escrito en el encabezado (Noche, Amanecer, Día…), el mismo campo `timeOfDay` que leen SET y ORDEN.
export function timeAsWritten(time) {
  const value = String(time ?? "").replace(/\s+/g, " ").trim().toLocaleLowerCase("es");
  return value ? value.charAt(0).toLocaleUpperCase("es") + value.slice(1) : "Sin indicar";
}

const TIME_ORDER = ["amanecer", "dia", "mediodia", "tarde", "atardecer", "noche", "madrugada"];
function timeRank(name) {
  const index = TIME_ORDER.indexOf(plain(name));
  return index < 0 ? TIME_ORDER.length : index;
}

// «1,1 páginas (2 hojas)»: las páginas son las de los octavos (de donde sale la duración); las hojas, las impresas.
export function formatPages(totals) {
  const pages = totals.pages.toLocaleString("es-ES", { maximumFractionDigits: 1 });
  return `${pages} ${totals.pages === 1 ? "página" : "páginas"} (${totals.sheets} ${totals.sheets === 1 ? "hoja" : "hojas"})`;
}
