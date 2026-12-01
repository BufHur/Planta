import {
  SCENE_NUMBERING,
  createStudioProject,
  importModuleData,
  nameKey,
  sceneLabel,
} from "../../../core/shared-data/studioProject.js";
import { SCREENPLAY_PAGE, layoutScreenplay } from "./screenplayFormat.js";
import { sanitizeNotes } from "./notes.js";
import { isEmptyStory, sanitizeStory } from "./storyDocs.js";
import { cardSummary, sanitizeCards, sanitizeThreads } from "./cards.js";
import { sanitizeDrafts } from "./drafts.js";
import { isEmptyRevision, sanitizeRevision } from "./revision.js";
import { isEmptyStructure, sanitizeStructure } from "./structure.js";
import { isEmptyTimeline, sanitizeTimeline } from "./timeline.js";
import { isEmptyRelations, relationsFromProject, relationsToProject } from "./relations.js";
import { buildBreakdown, tagsFromProject, tagsToProject } from "./tags.js";
import {
  createBlock,
  deriveCharacters,
  deriveScenes,
  parseSceneHeading,
} from "./screenplayRules.js";

// Datos del guion para el contrato común v2. TRAMA es dueña de secuencias, escenas,
// personajes y localizaciones; las refs son las suyas (id de bloque para las escenas y el
// nombre normalizado para personajes y localizaciones) y el contrato les da ids estables.
//
// Cada encabezado de escena puede llevar su secuencia y letra (`sequence`, `letter`: ESC. 3B),
// su día de ficción (`storyDay`) y el id de la escena del proyecto (`sceneId`) cuando el guion
// se escribe sobre un proyecto que empezó en otra app. Sin secuencia, cada escena abre la
// siguiente con la letra A.
// Campos de la ficha de personaje (modules.BIBLIA). El nombre sale del propio personaje.
// El arco: metas, creencias, qué le lleva a cambiar, conflicto, momento decisivo y actriz o actor soñado.
export const ARC_FIELDS = ["shortGoal", "longGoal", "beliefStart", "beliefEnd", "change", "conflict", "turningPoint", "dreamActor"];
// Color (de las etiquetas) y rol (protagonista, principal, secundario, pequeña parte): lo que enseña Propiedades en Historia.
export const SHEET_FIELDS = ["age", "physical", "personality", "goal", "relations", "notes", "image", "role", "color", ...ARC_FIELDS];

export function emptySheet() {
  return Object.fromEntries(SHEET_FIELDS.map((field) => [field, ""]));
}

export function isEmptySheet(sheet) {
  return !sheet || SHEET_FIELDS.every((field) => !String(sheet[field] ?? "").trim());
}

// Ids de personaje del proyecto por nombre (sin tildes ni mayúsculas): para que un personaje que
// ya existe en el proyecto conserve su id, también si se renombra.
export function characterIdsOf(project) {
  const ids = {};
  (project?.characters ?? []).filter((character) => character.status !== "missing")
    .forEach((character) => { ids[nameKey(character.name)] = character.id; });
  return ids;
}

// Fichas del proyecto (modules.BIBLIA.sheets, por id) → por nombre de personaje, para editarlas.
export function bibleFromProject(project) {
  const sheets = project?.modules?.BIBLIA?.sheets ?? {};
  const bible = {};
  (project?.characters ?? []).filter((character) => character.status !== "missing").forEach((character) => {
    if (sheets[character.id]) bible[nameKey(character.name)] = { ...emptySheet(), ...sheets[character.id] };
  });
  return bible;
}

export function tramaStudioData(blocks, title, author = "", { characterIds = {}, characterAliases = {}, aliasesById = {}, knownCharacters = [], ignoredNames = [], sceneNumbering: numberingMode = "", numberLock = null, notes = [], story = null, cards = {}, threads = [], drafts = [], revision = null, structure = null, timeline = null } = {}) {
  const scenes = deriveScenes(blocks, { knownCharacters });
  const numbering = sceneNumbering(blocks, { lock: numberLock });
  const measures = sceneMeasures(blocks);
  const locations = new Map();
  const sequences = new Map();
  const studioScenes = scenes.map((scene, index) => {
    const parsed = parseSceneHeading(scene.title);
    const locationName = parsed.valid ? parsed.location : "";
    if (locationName) {
      const key = nameKey(locationName);
      if (!locations.has(key)) locations.set(key, { ref: key, name: locationName, settingTypes: new Set() });
      if (parsed.setting) locations.get(key).settingTypes.add(parsed.setting);
    }
    const { sequence, letter, explicit, sequenceTitle } = numbering.get(scene.id);
    if (!sequences.has(sequence)) {
      sequences.set(sequence, { ref: `sequence-${sequence}`, number: sequence, title: sequenceTitle, order: sequences.size, provisional: !explicit });
    } else if (explicit) {
      sequences.get(sequence).provisional = false;
    }
    const heading = blocks.find((block) => block.id === scene.id);
    const measure = measures.get(scene.id);
    return {
      ref: scene.id,
      ...(heading?.sceneId ? { id: heading.sceneId } : {}),
      sequenceRef: `sequence-${sequence}`,
      letter,
      order: index,
      heading: scene.title,
      // Título corto y legible de la escena («Lucía espera»): dueño TRAMA; vacío = se enseña el encabezado.
      title: String(heading?.shortTitle ?? "").trim(),
      locationRef: locationName ? nameKey(locationName) : null,
      intExt: parsed.setting || "",
      timeOfDay: parsed.time || "",
      characterRefs: scene.characters.map((name) => nameKey(name)),
      // Quién solo suena fuera de plano en esta escena (V.O., O.S.): ORDEN no lo cita por defecto.
      voiceOnlyRefs: (scene.voiceOnly ?? []).map((name) => nameKey(name)),
      // El resumen escrito en la tarjeta o, si no hay, la primera acción.
      summary: cardSummary(cards, scene.id, firstActionAfterScene(blocks, scene.id)),
      storyDay: String(heading?.storyDay ?? "").trim(),
      pageEighths: measure.pageEighths,
      pageRange: measure.pageRange,
    };
  });
  return {
    // writer: el guionista de la portada (work.writer). Vacío no borra el que ya tenga el proyecto.
    work: { title, writer: String(author ?? "").trim(), ...(SCENE_NUMBERING.includes(numberingMode) ? { sceneNumbering: numberingMode } : {}) },
    sequences: [...sequences.values()],
    characters: deriveCharacters(blocks, { knownCharacters }).map((character) => {
      const ref = nameKey(character.name);
      const id = characterIds[ref];
      // Los nombres anteriores del personaje (renombrado en TRAMA) van como alias, para que SET y ORDEN lo reconozcan.
      const aliases = [...new Set([...(aliasesById[id] ?? []), ...(characterAliases[ref] ?? [])])].filter((alias) => nameKey(alias) !== ref);
      return { ref, name: character.name, ...(id ? { id } : {}), aliases };
    }),
    locations: [...locations.values()].map((location) => ({ ...location, settingTypes: [...location.settingTypes] })),
    // Las escenas que ya tienen id (las de un proyecto empezado en SET u ORDEN) van primero: así
    // reclaman la suya antes de que una escena nueva, sin id, se quede por número con la de al lado
    // al insertar una en medio. El orden del guion no cambia: va en el campo `order` de cada escena.
    scenes: [...studioScenes.filter((scene) => scene.id), ...studioScenes.filter((scene) => !scene.id)],
    data: {
      screenplay: {
        blocks: blocks.map(({ id, type, text, sequence, letter, storyDay, joinPrevious, sequenceTitle, shortTitle, dual }) => ({
          id, type, text,
          ...(type === "character" && dual ? { dual: true } : {}),
          ...(type === "scene-heading"
            ? {
                sequence: sequence ?? "",
                letter: letter ?? "",
                storyDay: storyDay ?? "",
                ...(joinPrevious ? { joinPrevious: true } : {}),
                ...(String(shortTitle ?? "").trim() ? { shortTitle: String(shortTitle).trim() } : {}),
                ...(String(sequenceTitle ?? "").trim() ? { sequenceTitle: String(sequenceTitle).trim() } : {}),
              }
            : {}),
        })),
        // Nombres que la persona ha confirmado como personajes aunque nunca hablen, y los que ha descartado.
        ...(knownCharacters.length ? { knownCharacters } : {}),
        ...(ignoredNames.length ? { ignoredNames } : {}),
        // Numeración bloqueada: el número (secuencia y letra) de cada escena en el momento de bloquearla.
        ...(numberLock?.numbers && Object.keys(numberLock.numbers).length ? { numberLock: { numbers: numberLock.numbers } } : {}),
        // Notas del guion (color, texto, a qué van pegadas y si están resueltas). No son parte del guion.
        ...(notes.length ? { notes: sanitizeNotes(notes) } : {}),
      },
      // Fase 2: documentos previos, tarjetas (por id de escena) y tramas. Solo los escribe TRAMA.
      ...(story && !isEmptyStory(story) ? { story: sanitizeStory(story) } : {}),
      ...(Object.keys(cards ?? {}).length ? { cards: sanitizeCards(cards) } : {}),
      ...(threads?.length ? { threads: sanitizeThreads(threads) } : {}),
      // Fase 3: versiones del guion y modo revisión (marcas por bloque).
      ...(drafts?.length ? { drafts: sanitizeDrafts(drafts) } : {}),
      ...(revision && !isEmptyRevision(revision) ? { revision: sanitizeRevision(revision) } : {}),
      // Fase 4: estructura (plantilla y momentos puestos en escenas) y orden de la historia en la línea de tiempo.
      ...(structure && !isEmptyStructure(structure) ? { structure: sanitizeStructure(structure) } : {}),
      ...(timeline && !isEmptyTimeline(timeline) ? { timeline: sanitizeTimeline(timeline) } : {}),
    },
  };
}

// Personajes confirmados a mano y nombres descartados, tal como los guardó TRAMA en el proyecto.
export function screenplayExtrasFromProject(project) {
  const saved = project?.modules?.TRAMA?.screenplay ?? {};
  const list = (value) => (Array.isArray(value) ? value.map((item) => String(item)).filter(Boolean) : []);
  const chosen = project?.work?.sceneNumbering;
  const numbers = saved.numberLock?.numbers;
  return {
    knownCharacters: list(saved.knownCharacters),
    ignoredNames: list(saved.ignoredNames),
    // Cómo se numera (work.sceneNumbering; vacío = sin elegir) y los números bloqueados, si los hay.
    sceneNumbering: SCENE_NUMBERING.includes(chosen) ? chosen : "",
    numberLock: numbers && typeof numbers === "object" && Object.keys(numbers).length ? { numbers } : null,
    notes: sanitizeNotes(saved.notes),
    story: sanitizeStory(project?.modules?.TRAMA?.story),
    cards: sanitizeCards(project?.modules?.TRAMA?.cards),
    threads: sanitizeThreads(project?.modules?.TRAMA?.threads),
    drafts: sanitizeDrafts(project?.modules?.TRAMA?.drafts),
    revision: sanitizeRevision(project?.modules?.TRAMA?.revision),
    structure: sanitizeStructure(project?.modules?.TRAMA?.structure),
    timeline: sanitizeTimeline(project?.modules?.TRAMA?.timeline),
    relations: relationsFromProject(project, nameKey),
    tags: tagsFromProject(
      project?.modules?.TRAMA?.tags,
      (() => {
        const keyOf = new Map((project?.characters ?? []).map((character) => [character.id, nameKey(character.name)]));
        return (id) => keyOf.get(id) ?? null;
      })(),
    ),
  };
}

// Proyecto común con el guion. Si se pasa un proyecto existente, el guion se reimporta en
// él sin perder lo de otros módulos (plantas de SET, días de ORDEN).
// extras: { characterIds, bible } — los ids de personaje ya conocidos y las fichas (por nombre).
// Las fichas se guardan en modules.BIBLIA.sheets por id de personaje: renombrar un personaje no las
// rompe, y las de personajes que ya no salen en el guion se conservan.
export function buildStudioProjectFromTrama(blocks, title, project = createStudioProject({ title, createdBy: "TRAMA" }), author = "", extras = {}) {
  const aliasesById = Object.fromEntries((project.characters ?? []).map((character) => [character.id, character.aliases ?? []]));
  const result = importModuleData(project, "TRAMA", tramaStudioData(blocks, title, author, { ...extras, aliasesById }));
  let next = result.project;
  if (extras.bible) {
    const sheets = { ...(next.modules.BIBLIA?.sheets ?? {}) };
    Object.entries(extras.bible).forEach(([key, sheet]) => {
      const id = result.refs.characters?.[key];
      if (!id) return;
      if (isEmptySheet(sheet)) delete sheets[id];
      else sheets[id] = sheet;
    });
    if (Object.keys(sheets).length || next.modules.BIBLIA) {
      next = { ...next, modules: { ...next.modules, BIBLIA: { ...(next.modules.BIBLIA ?? {}), sheets } } };
    }
  }
  // Relaciones entre personajes (mapa de la biblia): del nombre al id, como las fichas.
  if (extras.relations) {
    const refs = result.refs.characters ?? {};
    const idOf = (key) => refs[key] ?? extras.characterIds?.[key] ?? null;
    const relations = relationsToProject(extras.relations, idOf, next.modules.BIBLIA?.relations);
    if (!isEmptyRelations(relations) || next.modules.BIBLIA) {
      next = { ...next, modules: { ...next.modules, BIBLIA: { ...(next.modules.BIBLIA ?? {}), relations } } };
    }
  }
  // Etiquetas del desglose: las pegadas al texto y, por escena y sin repetidos, lo que ORDEN lee (modules.TRAMA.breakdown).
  if (extras.tags) {
    const characterRefs = result.refs.characters ?? {};
    const idOf = (key) => characterRefs[key] ?? extras.characterIds?.[key] ?? null;
    const stored = tagsToProject(extras.tags, idOf, next.modules.TRAMA?.tags);
    const trama = { ...(next.modules.TRAMA ?? {}) };
    if (stored.length) {
      trama.tags = stored;
      trama.breakdown = buildBreakdown(stored, blocks, (headingId) => result.refs.scenes?.[headingId] ?? null);
    } else {
      delete trama.tags;
      delete trama.breakdown;
    }
    next = { ...next, modules: { ...next.modules, TRAMA: trama } };
  }
  return next;
}

// A → B → … → Z → AA → AB…
export function nextLetter(letter) {
  const chars = String(letter || "A").toUpperCase().split("");
  let index = chars.length - 1;
  while (index >= 0) {
    if (chars[index] !== "Z") {
      chars[index] = String.fromCharCode(chars[index].charCodeAt(0) + 1);
      return chars.join("");
    }
    chars[index] = "A";
    index -= 1;
  }
  return `A${chars.join("")}`;
}

// Secuencia y letra de cada escena, en este orden de preferencia:
// 1. Las que escribe el encabezado a mano (`sequence`, `letter`).
// 2. Si marca «sigue la secuencia anterior» (`joinPrevious`): la secuencia de la escena anterior
//    y la letra siguiente (3A → 3B).
// 3. Si no, abre la secuencia siguiente a la mayor vista hasta ahí, con la letra A. Es lo de antes:
//    un guion sin marcar sigue numerado 1A, 2A, 3A…
// Devuelve por escena { sequence, letter, explicit, code, startsSequence, sequenceTitle, sequenceSize, firstSceneId }.
//
// opciones: { mode, lock }. `lock` = { numbers: { idDelEncabezado: [secuencia, letra] } } (numeración bloqueada):
// las escenas que ya estaban conservan su número; una escena insertada después toma la secuencia de la anterior
// con la primera letra libre (en «Escenas» se enseña 2A; en «Escenas y secuencias», 2B). Cada entrada lleva además
// `label`: el número tal como se enseña en el guion según `mode` (sceneLabel del contrato; vacío si va sin números).
export function sceneNumbering(blocks, { mode = "sequences", lock = null } = {}) {
  const result = new Map();
  const locked = lock?.numbers ?? null;
  const taken = new Set();
  if (locked) {
    blocks.forEach((block) => {
      const pair = block.type === "scene-heading" ? locked[block.id] : null;
      if (pair) taken.add(`${pair[0]}|${String(pair[1]).toUpperCase()}`);
    });
  }
  const headings = blocks.filter((block) => block.type === "scene-heading");
  let highest = 0;
  let previous = null;
  headings.forEach((block) => {
    const pair = locked?.[block.id];
    const inserted = Boolean(locked) && !pair && !String(block.sequence ?? "").trim();
    const typedSequence = pair ? String(pair[0]) : String(block.sequence ?? "").trim();
    const typedLetter = pair ? String(pair[1]).toUpperCase() : String(block.letter ?? "").trim().toUpperCase();
    const joins = !typedSequence && (Boolean(block.joinPrevious) || inserted) && previous;
    const sequence = typedSequence || (joins ? previous.sequence : String(highest + 1));
    const numeric = Number.parseInt(sequence, 10);
    if (Number.isFinite(numeric)) highest = Math.max(highest, numeric);
    const sameAsPrevious = previous?.sequence === sequence;
    let letter = typedLetter || (sameAsPrevious ? nextLetter(previous.letter) : "A");
    if (inserted && sameAsPrevious) {
      // Con la numeración bloqueada, la letra libre siguiente: no pisa a una escena que ya tenía la suya.
      while (taken.has(`${sequence}|${letter}`)) letter = nextLetter(letter);
      taken.add(`${sequence}|${letter}`);
    }
    const entry = {
      sequence,
      letter,
      explicit: Boolean(typedSequence) || Boolean(joins),
      code: `${sequence}${letter}`,
      startsSequence: !sameAsPrevious,
      inserted,
    };
    result.set(block.id, entry);
    previous = entry;
  });

  // Tamaño y título de cada secuencia (el título lo lleva su primera escena).
  const sizes = new Map();
  const titles = new Map();
  const firstOf = new Map();
  headings.forEach((block) => {
    const { sequence } = result.get(block.id);
    sizes.set(sequence, (sizes.get(sequence) ?? 0) + 1);
    if (!firstOf.has(sequence)) {
      firstOf.set(sequence, block.id);
      titles.set(sequence, String(block.sequenceTitle ?? "").trim());
    }
  });
  result.forEach((entry) => {
    entry.label = numberLabel(mode, entry);
    entry.sequenceSize = sizes.get(entry.sequence);
    entry.sequenceTitle = titles.get(entry.sequence) ?? "";
    entry.firstSceneId = firstOf.get(entry.sequence);
  });
  return result;
}

// El número de una escena tal como se enseña (sceneLabel del contrato), a partir de su secuencia y letra.
// `where`: "script" (puede ir vacío si el guion va sin números) o "production" (siempre con número).
export function numberLabel(mode, entry, where = "script") {
  const project = {
    work: { sceneNumbering: SCENE_NUMBERING.includes(mode) ? mode : "sequences" },
    sequences: [{ id: "s", number: entry.sequence }],
  };
  return sceneLabel(project, { sequenceId: "s", letter: entry.letter }, where);
}

// ¿Hace falta guardar el número interno (secuencia y letra) junto al encabezado al exportar? Solo si el que se
// enseña no lo devuelve al importar (p. ej. «1A» para la escena 1B interna, o sin números y con letra).
export function needsInternalCode(entry) {
  const shown = String(entry.label ?? "").match(/^(\d+)([A-Z]*)$/);
  if (!shown) return entry.letter !== "A";
  return shown[1] !== entry.sequence || (shown[2] || "A") !== entry.letter;
}

// El modo de numeración que vale para un documento: el elegido o, si no hay, el que infiere el contrato.
export function effectiveNumbering(chosen, blocks) {
  if (SCENE_NUMBERING.includes(chosen)) return chosen;
  const info = sceneNumbering(blocks);
  const grouped = [...info.values()].some((entry) => entry.letter !== "A" || entry.sequenceTitle);
  return grouped ? "sequences" : "scenes";
}

// Extensión de cada escena en octavos de página (10 = 1 2/8) y páginas que ocupa («3-4»).
export function sceneMeasures(blocks) {
  // Dónde cae cada bloque: primera y última página (un bloque partido ocupa dos) y líneas que ocupa.
  const slot = new Map();
  layoutScreenplay(blocks).forEach((page, index) =>
    page.entries.forEach((entry) => {
      const known = slot.get(entry.block.id);
      if (known) {
        known.last = index + 1;
        known.rows += entry.rows;
      } else slot.set(entry.block.id, { first: index + 1, last: index + 1, rows: entry.rows });
    }));
  const result = new Map();
  let current = null;
  const close = () => {
    if (!current) return;
    const eighths = Math.max(1, Math.round(current.lines / (SCREENPLAY_PAGE.maxLines / 8)));
    const range = current.first === current.last ? String(current.first) : `${current.first}-${current.last}`;
    result.set(current.id, { pageEighths: eighths, pageRange: range });
  };
  blocks.forEach((block) => {
    const place = slot.get(block.id);
    if (block.type === "scene-heading") {
      close();
      current = { id: block.id, lines: 0, first: place?.first ?? 1, last: place?.last ?? 1 };
    }
    if (!current) return;
    current.lines += place?.rows ?? 0;
    current.last = Math.max(current.last, place?.last ?? current.last);
  });
  close();
  return result;
}

// «1 2/8» a partir de octavos.
export function formatEighths(eighths) {
  const value = Number(eighths) || 0;
  const whole = Math.floor(value / 8);
  const rest = value % 8;
  if (!whole) return `${rest}/8`;
  return rest ? `${whole} ${rest}/8` : String(whole);
}

// Un guion importado (.fdx, .fountain) entra en un proyecto que ya tiene escenas: cada encabezado
// recupera el id de la escena del proyecto que tiene el mismo encabezado (en orden, si se repite),
// así su planta (SET) y su plan (ORDEN) siguen colgando de ella. Devuelve { blocks, matched, unmatched }:
// los bloques con `sceneId`, las escenas que se reconocieron y las del proyecto que se quedaron sin pareja.
export function adoptProjectScenes(blocks, project) {
  const locations = new Map((project?.locations ?? []).map((location) => [location.id, location]));
  const existing = (project?.scenes ?? []).filter((scene) => scene.status !== "missing").sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const pool = new Map();
  existing.forEach((scene) => {
    const text = scene.heading || `${scene.intExt || "INT."} ${locations.get(scene.locationId)?.name || ""} - ${scene.timeOfDay || "DÍA"}`;
    const key = nameKey(text);
    pool.set(key, [...(pool.get(key) ?? []), scene.id]);
  });
  const used = new Set(blocks.filter((block) => block.sceneId).map((block) => block.sceneId));
  let matched = 0;
  const adopted = blocks.map((block) => {
    if (block.type !== "scene-heading" || block.sceneId) return block;
    const id = pool.get(nameKey(block.text))?.find((candidate) => !used.has(candidate));
    if (!id) return block;
    used.add(id);
    matched += 1;
    return { ...block, sceneId: id };
  });
  return { blocks: adopted, matched, unmatched: existing.length - [...used].filter((id) => existing.some((scene) => scene.id === id)).length };
}

// Guion de partida para un proyecto: el guion de TRAMA si lo tiene; si no (proyecto empezado
// en SET u ORDEN), un encabezado por escena, en orden, con su resumen como acción.
export function blocksFromProject(project) {
  const saved = project?.modules?.TRAMA?.screenplay?.blocks;
  if (Array.isArray(saved) && saved.length) {
    return saved.map((block) => ({ ...block, text: String(block.text ?? "") }));
  }
  const sequences = new Map(project.sequences.map((sequence) => [sequence.id, sequence]));
  const locations = new Map(project.locations.map((location) => [location.id, location]));
  const scenes = project.scenes
    .filter((scene) => scene.status !== "missing")
    .map((scene) => ({ scene, sequence: sequences.get(scene.sequenceId) }))
    .sort((a, b) => (a.sequence?.order ?? 0) - (b.sequence?.order ?? 0)
      || compareNumbers(a.sequence?.number, b.sequence?.number)
      || String(a.scene.letter).localeCompare(String(b.scene.letter))
      || (a.scene.order ?? 0) - (b.scene.order ?? 0));
  const blocks = [];
  const titled = new Set();
  scenes.forEach(({ scene, sequence }) => {
    // El título de la secuencia lo lleva su primera escena.
    const sequenceTitle = sequence && !titled.has(sequence.id) ? String(sequence.title ?? "").trim() : "";
    if (sequence) titled.add(sequence.id);
    const location = locations.get(scene.locationId)?.name || "SIN LOCALIZACIÓN";
    const text = scene.heading || `${scene.intExt || "INT."} ${location} - ${scene.timeOfDay || "DÍA"}`;
    blocks.push({
      ...createBlock("scene-heading", text.toUpperCase()),
      sceneId: scene.id,
      sequence: String(sequence?.number ?? ""),
      letter: String(scene.letter ?? ""),
      storyDay: String(scene.storyDay ?? ""),
      ...(String(scene.title ?? "").trim() ? { shortTitle: String(scene.title).trim() } : {}),
      ...(sequenceTitle ? { sequenceTitle } : {}),
    });
    blocks.push(createBlock("action", scene.summary || ""));
  });
  return blocks;
}

function compareNumbers(a, b) {
  const left = Number.parseFloat(a);
  const right = Number.parseFloat(b);
  if (Number.isFinite(left) && Number.isFinite(right)) return left - right;
  return String(a ?? "").localeCompare(String(b ?? ""));
}

function firstActionAfterScene(blocks, sceneBlockId) {
  const sceneIndex = blocks.findIndex((block) => block.id === sceneBlockId);
  if (sceneIndex === -1) return "";
  const nextSceneIndex = blocks.findIndex(
    (block, index) => index > sceneIndex && block.type === "scene-heading",
  );
  const endIndex = nextSceneIndex === -1 ? blocks.length : nextSceneIndex;
  const action = blocks
    .slice(sceneIndex + 1, endIndex)
    .find((block) => block.type === "action" && block.text.trim());
  return action?.text.trim() || "";
}
