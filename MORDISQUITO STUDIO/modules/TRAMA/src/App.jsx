import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Database,
  FileDown,
  FileText,
  FolderOpen,
  BookOpen,
  Eye,
  EyeOff,
  Languages,
  Plus,
  Save,
  SaveAll,
  Maximize2,
  Pencil,
  Redo2,
  Undo2,
  Moon,
  Search,
  StickyNote,
  Sun,
  Tag,
  X,
} from "lucide-react";
import {
  BLOCK_TYPES,
  STARTER_BLOCKS,
  TYPE_LABELS,
  createBlock,
  deriveCharacters,
  detectBlockType,
  suggestionsFor,
  tabType,
  typeForEmptyEnter,
  deriveLocations,
  deriveScenes,
  nextLogicalType,
  normalizeTextForType,
  reviewFormat,
} from "./screenplayRules.js";
import { downloadTxt } from "./exporters/txtExporter.js";
import { downloadPdf } from "./exporters/pdfExporter.js";
import { downloadFountain } from "./exporters/fountainExporter.js";
import { downloadFdx } from "./exporters/fdxExporter.js";
import {
  blocksFromProject,
  buildStudioProjectFromTrama,
  formatEighths,
  sceneMeasures,
  sceneNumbering,
} from "./studioExport.js";
import { importScreenplay } from "./importers.js";
import { createExampleScreenplay } from "./exampleScreenplay.js";
import {
  PROJECT_FILE_TYPES,
  inspectTarget,
  projectFileName,
  readProjectFile,
  writeProjectFile,
} from "../../../core/shared-data/projectFile.js";
import { mergeOwnModule } from "../../../core/shared-data/mergeModule.js";
import { createProjectStore, projectIdFromUrl } from "../../../core/shared-data/projectStore.js";
import { EMBEDDED, saveScreenplayToStore } from "./embedded.js";
import { nameKey } from "../../../core/shared-data/studioProject.js";
import { detectCandidateNames, htmlToPlainText, renameCharacterInBlocks, replaceBlockRange } from "./screenplayRules.js";
import { adoptProjectScenes, bibleFromProject, characterIdsOf, effectiveNumbering, emptySheet, screenplayExtrasFromProject } from "./studioExport.js";
import Ribbon from "./Ribbon.jsx";
import ScriptMap from "./ScriptMap.jsx";
import { OutlineAct, OutlineSequence, OutlineSummary } from "./OutlineRows.jsx";
import { actRowText, blockLevels, insertNoteLines } from "./outline.js";
import { actTargets, buildScriptMap, cursorPercent, pagesText, realPages } from "./scriptMap.js";
import { NUMBERED_TYPES, formatClock, keyHelp, sceneDurations, shortcutModifier, sceneSeconds, timePosition, typeForDigit } from "./timing.js";
import { SUB_VIEWS, VIEWS, defaultViewOf, groupOfView } from "./views.js";
import CharacterSheets from "./CharacterSheets.jsx";
import FindBar from "./FindBar.jsx";
import NotesPanel from "./NotesPanel.jsx";
import ReportsPanel from "./ReportsPanel.jsx";
import StoryPanel from "./StoryPanel.jsx";
import CardsBoard from "./CardsBoard.jsx";
import { STORY_DOCS, countWords, emptyStory, treatmentFromScenes } from "./storyDocs.js";
import { REVISION_COLORS, clearMarks, emptyRevision, markChanges, revisionCss } from "./revision.js";
import VersionsPanel, { VersionViewer } from "./VersionsPanel.jsx";
import { STRUCTURE_OPTIONS, actBreaks, addCustomBeat, beatNamesByScene, beatsOf, emptyStructure, removeCustomBeat, renameCustomBeat, setBeatScene, setTemplate, structureMap } from "./structure.js";
import StructurePanel from "./StructurePanel.jsx";
import { buildTimeline, canMoveInStory, emptyTimeline, moveInStory, setFlashback } from "./timeline.js";
import TimelineView from "./TimelineView.jsx";
import { emptyRelations, renameInRelations } from "./relations.js";
import { createTag, defaultTagName, otherOccurrences, renameInTags, tagAt, tagOthers, tagsByScene, tagsWithPlaces } from "./tags.js";
import { BREAKDOWN_CATEGORIES } from "../../../core/shared-data/breakdownCategories.js";
import TagMenu from "./TagMenu.jsx";
import TagsPanel from "./TagsPanel.jsx";
import { DRAFTS_WARN_BYTES, blocksOfDraft, createDraft, diffBlocks, draftsSize, formatBytes, formatDraftDate } from "./drafts.js";
import { CARD_STATUSES, THREAD_COLORS, cardOf, moveScene, newSceneAfter, newThreadId, threadCss } from "./cards.js";
import { downloadStoryPdf } from "./exporters/storyPdf.js";
import { downloadRelationsPdf } from "./exporters/relationsPdf.js";
import { downloadCardsPdf } from "./exporters/cardsPdf.js";
import { buildReports, characterCues } from "./reports.js";
import { downloadReportsPdf } from "./exporters/reportsPdf.js";
import MarginNotes, { NOTE_HEIGHT } from "./MarginNotes.jsx";
import { NOTE_COLORS, createNote, locateNote, notesForPdf, notesWithPlaces, sortNotes, stepNote, visibleNotes } from "./notes.js";
import { countMentions, findMatches, renameMentions, replaceAllMatches, replaceMatch } from "./searchTools.js";
import { canWrite, forgetHandle, rememberHandle, rememberedHandle } from "./fileHandles.js";
import { MORE_TEXT, SCREENPLAY_PAGE, fragmentText, layoutScreenplay } from "./screenplayFormat.js";
import mordisquitoSlashes from "./assets/mordisquito-slashes-cutout.png";

const STORAGE_KEY = "trama.screenplay.v1";
const LAYOUT_STORAGE_KEY = "trama.layout.v1";
// Proyecto común (.mordi) al que pertenece el guion abierto, como copia de trabajo.
const PROJECT_STORAGE_KEY = "trama.project.v1";
const APP_VERSION = "0.2.0";
const SCREENPLAY_FILE_TYPE = { description: "Guion de otra herramienta (Final Draft, Celtx, Fountain)", accept: { "text/plain": [".fdx", ".fountain"] } };
const HISTORY_LIMIT = 80;
const DEFAULT_PANEL_WIDTHS = { left: 248, right: 286 };

const COPY = {
  es: {
    subtitle: "EDITOR DE GUIÓN · EL MORDISQUITO FILMS",
    appRole: "EDITOR DE GUIÓN",
    byline: "por El Mordisquito Films",
    scenePanel: "ESCENAS",
    characterPanel: "PERSONAJES",
    locationPanel: "LOCALIZACIONES",
    search: "Buscar escena",
    review: "REVISIÓN",
    format: "FORMATO",
    metadata: "ESCENA ACTIVA",
    exportMenu: "Exportar",
    exportStudio: "Guardar",
    exportPdf: "Exportar PDF",
    newBlock: "Nuevo bloque",
    saved: "Guardado local",
    noIssues: "Formato limpio",
    mode: "Modo guion",
    language: "ES",
    titleLabel: "Título",
    authorLabel: "Autor",
  },
  en: {
    subtitle: "SCREENPLAY EDITOR · EL MORDISQUITO FILMS",
    appRole: "SCREENPLAY EDITOR",
    byline: "by El Mordisquito Films",
    scenePanel: "SCENES",
    characterPanel: "CHARACTERS",
    locationPanel: "LOCATIONS",
    search: "Search scene",
    review: "REVIEW",
    format: "FORMAT",
    metadata: "ACTIVE SCENE",
    exportMenu: "Export",
    exportStudio: "Save",
    exportPdf: "Export PDF",
    newBlock: "New block",
    saved: "Local save",
    noIssues: "Clean format",
    mode: "Screenplay mode",
    language: "EN",
    titleLabel: "Title",
    authorLabel: "Author",
  },
};

// Modo incrustado (docs/APLICACION-UNICA.md): el proyecto viene del almacén común de la carcasa.
const store = EMBEDDED ? createProjectStore() : null;
const clock = () => new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });

function loadInitialDocument() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved?.blocks?.length) return saved;
  } catch {
    // Local storage may be unavailable in private contexts.
  }
  return {
    title: "LA CASA VACÍA",
    author: "",
    bible: {},
    knownCharacters: [],
    ignoredNames: [],
    sceneNumbering: "none",
    numberLock: null,
    notes: [],
    story: emptyStory(),
    cards: {},
    threads: [],
    drafts: [],
    revision: emptyRevision(),
    structure: emptyStructure(),
    timeline: emptyTimeline(),
    relations: emptyRelations(),
    tags: [],
    language: "es",
    activeId: "b-1",
    blocks: STARTER_BLOCKS,
    savedAt: null,
  };
}

// «Firma» de lo que se guarda en el archivo (bloques con sus marcas de escena, título, autor y fichas),
// para saber si hay cambios sin guardar. Los espacios sobrantes no cuentan.
const hasName = (list, name) => (list ?? []).some((item) => nameKey(item) === nameKey(name));
const withName = (list, name) => (hasName(list, name) ? list ?? [] : [...(list ?? []), String(name).trim().toUpperCase()]);
const withoutName = (list, name) => (list ?? []).filter((item) => nameKey(item) !== nameKey(name));

// El autor con el que se firman las notas nuevas (comodidad de esta persona, no se guarda en el proyecto).
function rememberedNoteAuthor() {
  try {
    return localStorage.getItem("trama.noteAuthor") || "";
  } catch {
    return "";
  }
}
function rememberNoteAuthor(value) {
  try {
    localStorage.setItem("trama.noteAuthor", String(value ?? "").trim());
  } catch {
    // sin almacenamiento: no pasa nada
  }
}

function signatureOf(blocks, title, author, bible, lists = {}) {
  const squash = (value) => String(value ?? "").replace(/\s+/g, " ").trim();
  return JSON.stringify([
    blocks.map((block) => [block.id, block.type, squash(block.text), block.sequence ?? "", block.letter ?? "", block.storyDay ?? "", Boolean(block.joinPrevious), block.sequenceTitle ?? "", block.sceneId ?? "", block.shortTitle ?? ""]),
    squash(title),
    squash(author),
    bible ?? {},
    lists.knownCharacters ?? [],
    lists.ignoredNames ?? [],
    lists.sceneNumbering ?? "",
    lists.numberLock?.numbers ?? null,
    lists.notes ?? [],
    lists.story ?? null,
    lists.cards ?? {},
    lists.threads ?? [],
    (lists.drafts ?? []).map((draft) => `${draft.id}:${draft.name}`),
    lists.revision ?? null,
    lists.structure ?? null,
    lists.timeline ?? null,
    lists.relations ?? null,
    lists.tags ?? [],
  ]);
}

// Personajes renombrados que aún no se han guardado: { nombreNuevo: { id, from: [nombres anteriores] } }.
// Se recuerdan aunque se recargue la pestaña antes de guardar: si no, el personaje recibiría un id nuevo
// y su ficha y el reparto de ORDEN quedarían colgando del viejo (N6).
const RENAMES_KEY = "trama.renames.v1";

function loadRenames(projectId) {
  try {
    const saved = JSON.parse(localStorage.getItem(RENAMES_KEY));
    if (saved?.projectId && saved.projectId === projectId) return saved.map ?? {};
  } catch {
    // Sin almacenamiento: los renombrados solo valen hasta guardar.
  }
  return {};
}

function storeRenames(projectId, map) {
  if (EMBEDDED) return;
  try {
    if (projectId && Object.keys(map).length) localStorage.setItem(RENAMES_KEY, JSON.stringify({ projectId, map }));
    else localStorage.removeItem(RENAMES_KEY);
  } catch {
    // Igual.
  }
}

// Ids de personaje del proyecto más los de los renombrados pendientes, y sus nombres anteriores.
function renameExtras(project, renames) {
  return {
    characterIds: { ...characterIdsOf(project), ...Object.fromEntries(Object.entries(renames).map(([key, item]) => [key, item.id])) },
    characterAliases: Object.fromEntries(Object.entries(renames).map(([key, item]) => [key, item.from])),
  };
}

function loadInitialLayout() {
  try {
    const saved = JSON.parse(localStorage.getItem(LAYOUT_STORAGE_KEY));
    return {
      left: clampNumber(saved?.left, 180, 420, DEFAULT_PANEL_WIDTHS.left),
      right: clampNumber(saved?.right, 220, 460, DEFAULT_PANEL_WIDTHS.right),
    };
  } catch {
    return DEFAULT_PANEL_WIDTHS;
  }
}

function loadInitialLink() {
  try {
    const saved = JSON.parse(localStorage.getItem(PROJECT_STORAGE_KEY));
    if (saved?.project) return { ...saved, project: readProjectFile(JSON.stringify(saved.project)).project };
  } catch {
    // Sin copia de trabajo: el guion aún no pertenece a ningún proyecto.
  }
  return null;
}

function App() {
  const [doc, setDoc] = useState(loadInitialDocument);
  // link: { project, fileName, readOnly, baseWork, savedAt } del archivo .mordi abierto.
  const [link, setLink] = useState(loadInitialLink);
  const [fileMessage, setFileMessage] = useState("");
  // Incrustada: { status: "loading" | "ready" | "error", id, message }. Suelta: siempre "ready".
  const [embedded, setEmbedded] = useState({ status: EMBEDDED ? "loading" : "ready", id: null, message: "" });
  const linkRef = useRef(null);
  const savePending = useRef(false);
  const saving = useRef(Promise.resolve());
  const saveNowRef = useRef(null);
  const ignoreChange = useRef(false);
  const [view, setView] = useState("guion");
  // Buscar y reemplazar (Ctrl+F / Ctrl+H).
  const [find, setFind] = useState({ open: false, query: "", replacement: "", matchCase: false, index: 0, token: 0 });
  // Notas: qué lista se ve, cuál se acaba de crear (para ir a su texto) y si el PDF las lleva al final.
  const [noteFilter, setNoteFilter] = useState("all");
  const [noteFocusId, setNoteFocusId] = useState(null);
  // Notas en el margen de la página: cuál está abierta, qué notas se ven («all», «pending», «none») y dónde cae cada una.
  const [activeNoteId, setActiveNoteId] = useState(null);
  const [noteView, setNoteView] = useState("all");
  const [marginLayout, setMarginLayout] = useState(() => new Map());
  const [includeNotesInPdf, setIncludeNotesInPdf] = useState(false);
  // Escaleta: lista o tarjetas, y qué trama se ve.
  const [outlineMode, setOutlineMode] = useState("lista");
  const [threadFilter, setThreadFilter] = useState("all");
  // Versiones (qué se está viendo o comparando), modo revisión y opciones del PDF (marca de agua: no se guarda).
  const [versionView, setVersionView] = useState(null);
  const skipRevision = useRef(false);
  const skipRevisionTimer = useRef(0);
  const prevBlocksRef = useRef(null);
  const [pdfOptionsOpen, setPdfOptionsOpen] = useState(false);
  const [watermark, setWatermark] = useState("");
  // Modo concentración: sin paneles, la línea actual a media altura (máquina de escribir) y, si se quiere, oscuro.
  const [focusMode, setFocusMode] = useState(false);
  const [focusDark, setFocusDark] = useState(() => {
    try {
      return localStorage.getItem("trama.focusDark") === "1";
    } catch {
      return false;
    }
  });
  const fileHandleRef = useRef(null);
  // Firma de lo último que se abrió o guardó en el archivo (M17): lo distinto de esto son cambios sin guardar.
  const savedSignature = useRef(null);
  const liveSignature = useRef(() => "");
  const fileInputRef = useRef(null);
  const [query, setQuery] = useState("");
  // Sugerencias de autocompletar: { blockId, items, index, chosen } o null.
  const [suggest, setSuggest] = useState(null);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const exportMenuRef = useRef(null);
  const stageRef = useRef(null);
  // Ids de personaje de los que se acaba de cambiar el nombre y aún no se han guardado (nombre nuevo → id).
  const idOverridesRef = useRef(EMBEDDED ? {} : loadRenames(link?.project?.id));
  const [showBlockGuides, setShowBlockGuides] = useState(true);
  const [collapsedSections, setCollapsedSections] = useState({
    scenes: false,
    characters: false,
    locations: false,
  });
  // Panel izquierdo (pestañas Escenas · Personajes · Lugares · Notas) y Propiedades: se pliegan.
  const [leftTab, setLeftTab] = useState("escenas");
  const [showLeft, setShowLeft] = useState(true);
  const [showRight, setShowRight] = useState(true);
  const [showShortcuts, setShowShortcuts] = useState(true);
  const [showMap, setShowMap] = useState(true);
  // Historia: el documento abierto (idea, logline, sinopsis, tratamiento), si Personajes enseña fichas o relaciones y qué personaje está abierto.
  const [storyDoc, setStoryDoc] = useState("idea");
  const [sheetMode, setSheetMode] = useState("fichas");
  const [sheetSelected, setSheetSelected] = useState(null);
  // Esquema en la página: null = automático (encendido si hay actos o secuencias con título), true/false = lo que se eligió.
  const [outlineChoice, setOutlineChoice] = useState(null);
  const [panelWidths, setPanelWidths] = useState(loadInitialLayout);
  const [resizePanel, setResizePanel] = useState(null);
  const blockRefs = useRef(new Map());
  const pendingCaretPlacement = useRef("end");
  const skipProgrammaticFocus = useRef(false);
  const historyRef = useRef({ undo: [], redo: [] });
  const docRef = useRef(doc);
  docRef.current = doc;
  linkRef.current = link;
  const persistTimer = useRef(null);
  const caretRequest = useRef(null);

  // Copia de seguridad del texto tal como está en pantalla, sin pasar por el estado de React
  // (así el cursor no salta mientras se escribe). Se llama al teclear y al cerrar la pestaña.
  function persistLiveText() {
    window.clearTimeout(persistTimer.current);
    if (EMBEDDED) return;
    const values = liveTexts();
    if (!values.size) return;
    const current = docRef.current;
    const blocks = current.blocks.map((block) => (values.has(block.id) ? { ...block, text: values.get(block.id) } : block));
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ ...current, blocks, savedAt: new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }) }),
      );
    } catch {
      // Sin almacenamiento local: el archivo sigue siendo lo que vale.
    }
  }

  function schedulePersist() {
    window.clearTimeout(persistTimer.current);
    if (EMBEDDED) {
      // Dentro de la carcasa se guarda en el almacén casi al momento: puede cambiar de sección en cualquier instante.
      persistTimer.current = window.setTimeout(() => {
        savePending.current = true;
        saveNowRef.current?.();
      }, 100);
      return;
    }
    persistTimer.current = window.setTimeout(persistLiveText, 500);
  }

  // Guarda en el almacén del proyecto lo de TRAMA (releyendo antes el almacén). Los guardados van en fila.
  saveNowRef.current = () => {
    if (!EMBEDDED || embedded.status !== "ready" || !savePending.current) return saving.current;
    savePending.current = false;
    const base = linkRef.current ? { project: linkRef.current.project, baseWork: linkRef.current.baseWork } : null;
    const blocks = getLiveBlocks();
    const { author, bible, knownCharacters, ignoredNames, sceneNumbering: numberingMode, numberLock, notes, story, cards, threads, drafts, revision, structure, timeline, relations, tags } = docRef.current;
    const { characterIds, characterAliases } = renameExtras(base?.project, idOverridesRef.current);
    // El título de la obra es de la carcasa: TRAMA envía el que leyó, sin tocarlo.
    const title = base?.project?.work?.title || docRef.current.title;
    saving.current = saving.current
      .then(() => saveScreenplayToStore(store, embedded.id, { blocks, title, author, base, characterIds, characterAliases, bible: bible ?? {}, knownCharacters: knownCharacters ?? [], ignoredNames: ignoredNames ?? [], sceneNumbering: numberingMode ?? "", numberLock: numberLock ?? null, notes: notes ?? [], story: story ?? null, cards: cards ?? {}, threads: threads ?? [], drafts: drafts ?? [], revision: revision ?? null, structure: structure ?? null, timeline: timeline ?? null, relations: relations ?? null, tags: tags ?? [] }))
      .then((saved) => {
        idOverridesRef.current = {};
        const next = { ...(linkRef.current ?? {}), project: saved, baseWork: saved.work, fileName: "", readOnly: false, savedAt: clock() };
        linkRef.current = next;
        setLink(next);
      })
      .catch((error) => {
        savePending.current = true;
        setFileMessage(`No se pudo guardar en el proyecto: ${error.message}`);
      });
    return saving.current;
  };

  // Carga del proyecto del almacén al entrar (?proyecto=<id>&incrustada=1).
  useEffect(() => {
    if (!EMBEDDED) return;
    const id = projectIdFromUrl();
    if (!id) {
      setEmbedded({ status: "error", id: null, message: "Falta el proyecto en la dirección." });
      return;
    }
    store
      .getProject(id)
      .then((project) => {
        if (!project) throw new Error("No se encuentra el proyecto. Vuelve a Proyectos y ábrelo otra vez.");
        const loaded = blocksFromProject(project);
        const blocks = loaded.length ? loaded : [createBlock("scene-heading", "INT. NUEVA ESCENA - DÍA"), createBlock("action", "")];
        const next = { project, baseWork: project.work, fileName: "", readOnly: false, savedAt: null };
        linkRef.current = next;
        ignoreChange.current = true;
        suppressRevisionMarks();
        historyRef.current = { undo: [], redo: [] };
        setLink(next);
        setDoc({ title: project.work.title || "", author: project.work.writer || "", bible: bibleFromProject(project), ...screenplayExtrasFromProject(project), language: "es", activeId: blocks[0].id, blocks, savedAt: null });
        setEmbedded({ status: "ready", id, message: "" });
      })
      .catch((error) => setEmbedded({ status: "error", id, message: error.message }));
  }, []);

  // Cada cambio del guion se guarda en el almacén a la décima de segundo.
  useEffect(() => {
    if (!EMBEDDED || embedded.status !== "ready") return undefined;
    if (ignoreChange.current) {
      ignoreChange.current = false;
      return undefined;
    }
    savePending.current = true;
    const timer = window.setTimeout(() => saveNowRef.current?.(), 100);
    return () => window.clearTimeout(timer);
  }, [doc.blocks, doc.title, doc.author, doc.bible, doc.knownCharacters, doc.ignoredNames, doc.sceneNumbering, doc.numberLock, doc.notes, doc.story, doc.cards, doc.threads, doc.drafts, doc.revision, doc.structure, doc.timeline, doc.relations, doc.tags, embedded.status]);

  useEffect(() => {
    const flush = () => {
      if (!EMBEDDED) return persistLiveText();
      savePending.current = true;
      return saveNowRef.current?.();
    };
    // La carcasa pide «guarda ahora» antes de cambiar de sección o de guardar el archivo y espera
    // la respuesta: { type: "mordisquito:guardar" } → { type: "mordisquito:guardado" }.
    const onMessage = (event) => {
      if (!EMBEDDED || event.source !== window.parent || event.origin !== window.location.origin || event.data?.type !== "mordisquito:guardar") return;
      savePending.current = true;
      Promise.resolve(saveNowRef.current?.()).then(() =>
        window.parent.postMessage(
          { type: "mordisquito:guardado", app: "TRAMA", id: event.data.id ?? null },
          window.location.origin === "null" ? "*" : window.location.origin,
        ),
      );
    };
    window.addEventListener("message", onMessage);
    if (EMBEDDED) window.addEventListener("blur", flush);
    window.addEventListener("pagehide", flush);
    window.addEventListener("beforeunload", flush);
    document.addEventListener("visibilitychange", flush);
    return () => {
      window.removeEventListener("message", onMessage);
      window.removeEventListener("blur", flush);
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("beforeunload", flush);
      document.removeEventListener("visibilitychange", flush);
    };
  }, []);

  const copy = COPY[doc.language];
  const labels = TYPE_LABELS[doc.language];
  const scenes = useMemo(() => deriveScenes(doc.blocks, { knownCharacters: doc.knownCharacters ?? [] }), [doc.blocks, doc.knownCharacters]);
  const characters = useMemo(() => deriveCharacters(doc.blocks, { knownCharacters: doc.knownCharacters ?? [] }), [doc.blocks, doc.knownCharacters]);
  // Posibles personajes: nombres en MAYÚSCULAS de la acción que nunca hablan. Solo se sugieren (nada cambia hasta que la persona confirma).
  const candidates = useMemo(
    () => detectCandidateNames(doc.blocks, { knownCharacters: doc.knownCharacters ?? [], ignoredNames: doc.ignoredNames ?? [] }),
    [doc.blocks, doc.knownCharacters, doc.ignoredNames],
  );
  const locations = useMemo(() => deriveLocations(doc.blocks), [doc.blocks]);
  const issues = useMemo(() => reviewFormat(doc.blocks), [doc.blocks]);
  const paginatedBlocks = useMemo(() => layoutScreenplay(doc.blocks), [doc.blocks]);
  const pageCount = paginatedBlocks.length;
  // Cómo se enseña la numeración (work.sceneNumbering; si no está elegido, el que infiere el contrato) y, con la numeración
  // bloqueada, el número que cada escena tenía al bloquearla.
  const numberingMode = useMemo(() => effectiveNumbering(doc.sceneNumbering, doc.blocks), [doc.sceneNumbering, doc.blocks]);
  const numbering = useMemo(() => sceneNumbering(doc.blocks, { mode: numberingMode, lock: doc.numberLock }), [doc.blocks, numberingMode, doc.numberLock]);
  const measures = useMemo(() => sceneMeasures(doc.blocks), [doc.blocks]);
  // Tarjetas: una por escena, con el resumen escrito (o la primera acción), el estado, la trama y el sitio en el guion.
  const threads = doc.threads ?? [];
  const sceneThreads = useMemo(() => {
    const map = new Map();
    scenes.forEach((scene) => {
      const thread = threads.find((item) => item.id === (doc.cards ?? {})[scene.id]?.threadId);
      if (thread) map.set(scene.id, { css: threadCss(thread.color), name: thread.name });
    });
    return map;
  }, [scenes, threads, doc.cards]);
  // Notas sin resolver por escena (para el número pequeño de cada tarjeta).
  const openNotesByScene = useMemo(() => {
    const sceneOf = new Map();
    let heading = null;
    doc.blocks.forEach((block) => {
      if (block.type === "scene-heading") heading = block.id;
      sceneOf.set(block.id, heading);
    });
    const counts = new Map();
    (doc.notes ?? []).forEach((note) => {
      if (note.resolved) return;
      const place = locateNote(note, doc.blocks);
      const sceneId = place ? sceneOf.get(place.blockId) : null;
      if (sceneId) counts.set(sceneId, (counts.get(sceneId) ?? 0) + 1);
    });
    return counts;
  }, [doc.notes, doc.blocks]);
  // Estructura: plantilla, momentos puestos en escenas y mapa del guion en páginas.
  const structure = doc.structure ?? emptyStructure();
  const beatList = useMemo(() => beatsOf(structure), [structure]);
  const beatNamesMap = useMemo(() => beatNamesByScene(structure), [structure]);
  const actMap = useMemo(() => actBreaks(structure, scenes.map((scene) => scene.id)), [structure, scenes]);
  const structMap = useMemo(
    () =>
      structure.template
        ? structureMap(structure, scenes.map((scene) => ({ id: scene.id, eighths: measures.get(scene.id)?.pageEighths ?? 0, page: Number.parseInt(measures.get(scene.id)?.pageRange, 10) || 1 })))
        : null,
    [structure, scenes, measures],
  );
  const structureScenes = useMemo(
    () => scenes.map((scene) => ({ id: scene.id, label: numbering.get(scene.id)?.label ?? "", title: doc.blocks.find((block) => block.id === scene.id)?.text ?? scene.title })),
    [scenes, numbering, doc.blocks],
  );
  const patchStructure = (change) => patchDocument((current) => ({ ...current, structure: change(current.structure ?? emptyStructure()) }));

  const cardItems = useMemo(
    () =>
      scenes.map((scene) => {
        const card = cardOf(doc.cards, scene, doc.blocks);
        const thread = threads.find((item) => item.id === card.threadId);
        const info = numbering.get(scene.id);
        return {
          id: scene.id,
          label: info?.label ?? "",
          title: doc.blocks.find((block) => block.id === scene.id)?.text ?? scene.title,
          shortTitle: doc.blocks.find((block) => block.id === scene.id)?.shortTitle ?? "",
          duration: formatClock(sceneSeconds(measures.get(scene.id)?.pageEighths)),
          ownSummary: card.summary,
          firstAction: firstAction(doc.blocks, scene.id),
          status: card.status,
          threadId: thread?.id ?? null,
          threadName: thread?.name ?? "",
          threadColor: thread?.color ?? null,
          pages: measures.get(scene.id)?.pageRange ?? "",
          characters: scene.characters,
          openNotes: openNotesByScene.get(scene.id) ?? 0,
          beatNames: beatNamesMap.get(scene.id) ?? [],
          act: actMap.get(scene.id) ?? "",
          sequenceHeader: numberingMode === "sequences" && info?.startsSequence ? (info.sequenceTitle ? `SEC. ${info.sequence} · ${info.sequenceTitle}` : `SEC. ${info.sequence}`) : "",
        };
      }),
    [scenes, doc.cards, doc.blocks, threads, numbering, numberingMode, measures, openNotesByScene, beatNamesMap, actMap],
  );

  // Línea de tiempo: orden del guion frente al orden de la historia (día de ficción y momento del día).
  const timeline = doc.timeline ?? emptyTimeline();
  const timelineScenes = useMemo(
    () =>
      view === "escaleta" && outlineMode === "tiempo"
        ? scenes.map((scene) => ({
            id: scene.id,
            label: numbering.get(scene.id)?.label ?? "",
            title: doc.blocks.find((block) => block.id === scene.id)?.text ?? scene.title,
            storyDay: doc.blocks.find((block) => block.id === scene.id)?.storyDay ?? "",
            time: scene.time,
          }))
        : [],
    [view, outlineMode, scenes, numbering, doc.blocks],
  );
  const timelineBuilt = useMemo(() => buildTimeline(timelineScenes, timeline), [timelineScenes, timeline]);
  const timelineWould = useMemo(() => new Set(buildTimeline(timelineScenes, { ...timeline, notFlashback: [] }).flashbacks), [timelineScenes, timeline]);
  const patchTimeline = (change) => patchDocument((current) => ({ ...current, timeline: change(current.timeline ?? emptyTimeline()) }));

  function updateCard(id, patch) {
    patchDocument((current) => ({ ...current, cards: { ...(current.cards ?? {}), [id]: { summary: "", status: "", threadId: null, ...(current.cards ?? {})[id], ...patch } } }));
  }
  function updateCardTitle(id, text) {
    updateBlock(id, { text: text.toUpperCase() });
  }
  // Arrastrar una tarjeta mueve la escena entera (encabezado y bloques): los ids no cambian, así que su planta y su plan
  // siguen enlazados. Con la numeración bloqueada los números no cambian; sin bloquear, se renumera. En «Escenas y
  // secuencias» la escena queda dentro de la secuencia donde cae (o abre una nueva si cae entre dos secuencias).
  function moveCard(id, beforeId) {
    const target = beforeId ? numbering.get(beforeId) : null;
    patchDocument((current) => {
      const moved = moveScene(current.blocks, id, beforeId);
      if (!moved) return current;
      const blocks =
        numberingMode === "sequences" && !current.numberLock
          ? moved.map((block) => (block.id === id ? { ...block, joinPrevious: Boolean(target) && !target.startsSequence && id !== beforeId, sequence: "", letter: "" } : block))
          : moved;
      return { ...current, blocks };
    });
  }
  // Fuera del guion (en las tarjetas, por ejemplo) Ctrl+Z / Ctrl+Y también deshacen y rehacen, salvo dentro de un campo de texto.
  const historyKeysRef = useRef(() => {});
  historyKeysRef.current = (event) => {
    if (view === "guion" || !(event.ctrlKey || event.metaKey) || event.altKey) return;
    if (event.target?.closest?.("input, textarea, select, [contenteditable='true']")) return;
    const key = event.key.toLowerCase();
    if (key === "z" && !event.shiftKey) {
      if (undoDocumentChange()) event.preventDefault();
    } else if ((key === "z" && event.shiftKey) || key === "y") {
      if (redoDocumentChange()) event.preventDefault();
    }
  };
  useEffect(() => {
    const onKey = (event) => historyKeysRef.current(event);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function newCard(afterId) {
    patchDocument((current) => {
      const { blocks, sceneId } = newSceneAfter(current.blocks, afterId, "");
      return { ...current, blocks, activeId: sceneId, cards: { ...(current.cards ?? {}), [sceneId]: { summary: "", status: "idea", threadId: null } } };
    });
  }
  function openCard(id) {
    setView("guion");
    focusScene(id);
  }
  function printCards() {
    const work = link?.project?.work ?? {};
    const live = getLiveBlocks();
    const items = cardItems.map((item) => ({
      label: item.label,
      title: live.find((block) => block.id === item.id)?.text ?? item.title,
      summary: item.ownSummary.trim() || item.firstAction || "",
      status: item.status,
      threadName: item.threadName,
      threadColor: item.threadColor,
      pages: item.pages,
      characters: item.characters,
    }));
    const kept = threadFilter === "all" ? items : items.filter((_, index) => (threadFilter === "none" ? !cardItems[index].threadId : cardItems[index].threadId === threadFilter));
    downloadCardsPdf(kept, { title: work.title || doc.title, production: work.production, direction: work.direction, logo: work.logo }, `${doc.title || "guion"} - tarjetas`);
  }

  // Historia: idea, logline, sinopsis y tratamiento.
  function updateStory(key, text) {
    patchDocument((current) => ({ ...current, story: { ...emptyStory(), ...(current.story ?? {}), [key]: text } }));
  }
  function setStoryInclude(keys) {
    patchDocument((current) => ({ ...current, story: { ...emptyStory(), ...(current.story ?? {}), pdfInclude: keys } }));
  }
  function startTreatment() {
    const items = scenes.map((scene) => ({
      label: numbering.get(scene.id)?.label ?? "",
      title: doc.blocks.find((block) => block.id === scene.id)?.text ?? scene.title,
      summary: cardSummaryOf(scene.id),
    }));
    updateStory("treatment", treatmentFromScenes(items));
  }
  function cardSummaryOf(sceneId) {
    return String((doc.cards ?? {})[sceneId]?.summary ?? "").trim() || firstAction(doc.blocks, sceneId) || "";
  }
  function exportStoryPdf() {
    downloadStoryPdf({ ...emptyStory(), ...(doc.story ?? {}) }, { title: doc.title, author: doc.author, language: doc.language, watermark });
  }

  // --- Etiquetas del desglose: se subraya en el guion lo que ORDEN desglosa (atrezo, vestuario, figuración…) ---
  const [showTags, setShowTags] = useState(false);
  const [tagMenu, setTagMenu] = useState(null);
  const lastCategory = useRef("props");
  const tags = doc.tags ?? [];
  const placedTags = useMemo(() => tagsWithPlaces(tags, doc.blocks), [tags, doc.blocks]);
  const hasTagMarks = showTags && !focusMode && view === "guion" && placedTags.some((tag) => tag.place);

  const sceneOfBlock = (blockId) => {
    let heading = null;
    for (const block of doc.blocks) {
      if (block.type === "scene-heading") heading = block.id;
      if (block.id === blockId) return heading;
    }
    return null;
  };
  const charactersOfScene = (sceneId) => (scenes.find((scene) => scene.id === sceneId)?.characters ?? []).map((name) => ({ key: nameKey(name), name }));

  // El menú de etiquetar, junto a la selección (o donde se pulsó el botón derecho).
  function openTagMenu(point = null) {
    const editor = document.querySelector(".page-editor");
    const selection = editor ? getEditorSelection(editor) : null;
    if (!selection) {
      setFileMessage("Selecciona primero el texto del guion que quieres etiquetar.");
      return;
    }
    const blockId = selection.startBlockNode.dataset.blockId;
    const text = liveBlockText(blockId);
    const end = selection.endBlockNode.dataset.blockId === blockId ? selection.endOffset : text.length;
    const raw = text.slice(selection.startOffset, end);
    const quote = raw.trim();
    if (!quote) return;
    const start = selection.startOffset + (raw.length - raw.trimStart().length);
    const rect = window.getSelection().getRangeAt(0).getBoundingClientRect();
    setTagMenu({
      mode: "new",
      blockId,
      start,
      quote,
      sceneId: sceneOfBlock(blockId),
      position: point ?? { left: rect.left, top: rect.bottom + 8, anchorTop: rect.top },
      draft: { category: lastCategory.current, name: defaultTagName(quote), character: null, qty: null },
    });
  }
  function openTagEdit(tag) {
    const range = rangeForTextSpan(tag.place.blockId, tag.place.start, tag.place.start + tag.quote.length);
    const rect = range?.getBoundingClientRect();
    setTagMenu({
      mode: "edit",
      tag,
      blockId: tag.place.blockId,
      start: tag.place.start,
      quote: tag.quote,
      sceneId: tag.sceneId,
      position: rect ? { left: rect.left, top: rect.bottom + 8, anchorTop: rect.top } : { left: 200, top: 200, anchorTop: 200 },
      draft: { category: tag.category, name: tag.name, character: tag.character, qty: tag.qty },
    });
  }
  // «Clic encima»: con las etiquetas a la vista, un clic dentro de un texto etiquetado abre su menú para cambiarla o quitarla.
  function openTagFromClick(event) {
    if (!showTags || focusMode) return;
    const selection = window.getSelection();
    if (!selection || !selection.isCollapsed) return;
    const node = getSelectedBlockNode(event.currentTarget);
    if (!node) return;
    const tag = tagAt(placedTags, node.dataset.blockId, blockCaretOffset(node));
    if (tag) openTagEdit(tag);
  }
  function submitTag({ category, name, character, qty, others }) {
    lastCategory.current = category;
    const menu = tagMenu;
    setTagMenu(null);
    setShowTags(true);
    if (menu.mode === "new") {
      const tag = createTag({ blockId: menu.blockId, start: menu.start, quote: menu.quote, category, name, character, qty });
      const extra = others ? tagOthers(doc.blocks, tag, tags) : [];
      patchDocument((current) => ({ ...current, tags: [...(current.tags ?? []), tag, ...extra] }));
      if (extra.length) setFileMessage(`Etiquetado «${tag.name}» en ${extra.length + 1} ${extra.length === 0 ? "sitio" : "sitios"}.`);
      return;
    }
    const updated = { ...createTag({ blockId: menu.tag.blockId, start: menu.tag.start, quote: menu.tag.quote, category, name, character, qty }), id: menu.tag.id };
    const extra = others ? tagOthers(doc.blocks, updated, tags) : [];
    patchDocument((current) => ({ ...current, tags: [...(current.tags ?? []).map((item) => (item.id === updated.id ? updated : item)), ...extra] }));
  }
  function removeTag(id) {
    setTagMenu(null);
    patchDocument((current) => ({ ...current, tags: (current.tags ?? []).filter((item) => item.id !== id) }));
  }
  function goToTag(tag) {
    if (!tag.place) return;
    setShowTags(true);
    setView("guion");
    focusBlock(tag.place.blockId, tag.place.start);
  }

  const tagMenuOthers = useMemo(
    () => (tagMenu ? otherOccurrences(doc.blocks, { blockId: tagMenu.blockId, start: tagMenu.start, quote: tagMenu.quote, category: tagMenu.draft.category, name: tagMenu.draft.name }, tags).length : 0),
    [tagMenu, doc.blocks, tags],
  );
  const openTagMenuRef = useRef(() => {});
  openTagMenuRef.current = openTagMenu;
  useEffect(() => {
    const onKey = (event) => {
      if (!(event.ctrlKey || event.metaKey) || !event.altKey || event.shiftKey || event.key.toLowerCase() !== "e") return;
      event.preventDefault();
      openTagMenuRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  // Los colores de las categorías, para resaltar el texto etiquetado (fondo suave, como un rotulador).
  useEffect(() => {
    const style = document.createElement("style");
    style.textContent = BREAKDOWN_CATEGORIES.map((category) => `::highlight(trama-tag-${category.key}) { background-color: rgba(${category.rgb.join(", ")}, 0.28); }`).join("\n");
    document.head.appendChild(style);
    return () => style.remove();
  }, []);
  useEffect(() => {
    if (!globalThis.CSS?.highlights || typeof Highlight === "undefined") return undefined;
    const names = BREAKDOWN_CATEGORIES.map((category) => `trama-tag-${category.key}`);
    const clear = () => names.forEach((name) => CSS.highlights.delete(name));
    clear();
    if (!hasTagMarks) return undefined;
    const frame = window.requestAnimationFrame(() => {
      const groups = {};
      placedTags.forEach((tag) => {
        if (!tag.place) return;
        const range = rangeForTextSpan(tag.place.blockId, tag.place.start, tag.place.start + tag.quote.length);
        if (range) (groups[tag.category] ||= []).push(range);
      });
      Object.entries(groups).forEach(([key, list]) => CSS.highlights.set(`trama-tag-${key}`, new Highlight(...list)));
    });
    return () => {
      window.cancelAnimationFrame(frame);
      clear();
    };
  }, [hasTagMarks, placedTags, doc.blocks]);
  // El panel «Desglose»: por escena y por categoría; y las que ya no están en el texto.
  const tagGroups = useMemo(() => {
    const named = placedTags.map((tag) => ({ ...tag, characterName: tag.character ? characters.find((character) => nameKey(character.name) === tag.character)?.name ?? tag.character : "" }));
    return { groups: tagsByScene(named.filter((tag) => tag.place), doc.blocks), orphans: named.filter((tag) => !tag.place) };
  }, [placedTags, doc.blocks, characters]);
  const sceneLabels = useMemo(() => new Map(scenes.map((scene) => [scene.id, numbering.get(scene.id)?.label ?? ""])), [scenes, numbering]);

  // --- Modo revisión: mientras está encendido, cada bloque que se escribe o cambia queda marcado con la tanda actual ---
  // Los cambios que no son del usuario (abrir un archivo, deshacer, recuperar una versión) no se marcan.
  function suppressRevisionMarks() {
    skipRevision.current = true;
    window.clearTimeout(skipRevisionTimer.current);
    skipRevisionTimer.current = window.setTimeout(() => {
      skipRevision.current = false;
    }, 500);
  }
  useEffect(() => {
    const previous = prevBlocksRef.current ?? doc.blocks;
    prevBlocksRef.current = doc.blocks;
    if (skipRevision.current || !doc.revision?.on || previous === doc.blocks) return;
    patchDocument((current) => ({ ...current, revision: markChanges(previous, current.blocks, current.revision) }), { history: false });
  }, [doc.blocks]);
  function toggleRevision(on) {
    patchDocument((current) => ({ ...current, revision: { ...(current.revision ?? emptyRevision()), on } }));
  }
  function setRevisionColor(color) {
    patchDocument((current) => ({ ...current, revision: { ...(current.revision ?? emptyRevision()), current: color } }));
  }
  function clearRevisionMarks() {
    const count = Object.keys(doc.revision?.marks ?? {}).length;
    if (!count) return;
    if (!window.confirm(`Se quitará${count === 1 ? " la marca" : `n las ${count} marcas`} de revisión y la lista de revisiones. Ctrl+Z lo deshace. ¿Seguir?`)) return;
    patchDocument((current) => ({ ...current, revision: clearMarks(current.revision ?? emptyRevision()) }));
  }

  // --- Versiones del guion ---
  const drafts = doc.drafts ?? [];
  function saveDraft() {
    const name = window.prompt("Nombre de la versión (por defecto, la fecha)", formatDraftDate(new Date().toISOString()));
    if (name === null) return;
    const draft = createDraft({ name, blocks: getLiveBlocks(), title: doc.title, author: doc.author });
    patchDocument((current) => ({ ...current, drafts: [...(current.drafts ?? []), draft] }), { history: false });
    const total = draftsSize([...drafts, draft]);
    setFileMessage(total > DRAFTS_WARN_BYTES ? `Versión «${draft.name}» guardada. Las versiones ya ocupan ${formatBytes(total)} en el proyecto: conviene borrar las que no necesites.` : `Versión «${draft.name}» guardada.`);
  }
  function recoverDraft(id) {
    const draft = drafts.find((item) => item.id === id);
    if (!draft || !draft.blocks.length) return;
    if (!window.confirm(`El guion volverá a «${draft.name}». Antes se guarda el actual como versión automática y puedes deshacerlo con Ctrl+Z. ¿Seguir?`)) return;
    const automatic = createDraft({ name: `Antes de recuperar «${draft.name}»`, blocks: getLiveBlocks(), title: doc.title, author: doc.author, auto: true });
    const restored = blocksOfDraft(draft);
    suppressRevisionMarks();
    pendingCaretPlacement.current = "start";
    patchDocument((current) => ({
      ...current,
      blocks: restored,
      author: draft.author || current.author,
      title: EMBEDDED ? current.title : draft.title || current.title,
      activeId: restored[0].id,
      drafts: [...(current.drafts ?? []), automatic],
    }));
    setVersionView(null);
    setView("guion");
    setFileMessage(`El guion volvió a «${draft.name}». El anterior quedó guardado como «${automatic.name}». Ctrl+Z lo deshace.`);
  }
  function renameDraft(id) {
    const draft = drafts.find((item) => item.id === id);
    if (!draft) return;
    const name = window.prompt("Nuevo nombre de la versión", draft.name);
    if (name === null || !name.trim()) return;
    patchDocument((current) => ({ ...current, drafts: (current.drafts ?? []).map((item) => (item.id === id ? { ...item, name: name.trim() } : item)) }), { history: false });
  }
  function deleteDraft(id) {
    const draft = drafts.find((item) => item.id === id);
    if (!draft || !window.confirm(`¿Borrar la versión «${draft.name}»? No se puede deshacer.`)) return;
    patchDocument((current) => ({ ...current, drafts: (current.drafts ?? []).filter((item) => item.id !== id) }), { history: false });
    setVersionView((now) => (now?.draftId === id || now?.otherId === id ? null : now));
  }
  // La versión que se ve (solo lectura) o la comparación con el guion actual o con otra versión.
  const versionData = useMemo(() => {
    if (!versionView) return null;
    const draft = drafts.find((item) => item.id === versionView.draftId);
    if (!draft) return null;
    if (versionView.mode === "view") {
      return { mode: "view", title: draft.name, rows: draft.blocks.map((block) => ({ id: block.id, type: block.type, status: "same", parts: [{ text: block.text, kind: "same" }] })) };
    }
    const other = versionView.otherId === "current" ? null : drafts.find((item) => item.id === versionView.otherId);
    if (versionView.otherId !== "current" && !other) return null;
    const diff = diffBlocks(draft.blocks, other ? other.blocks : doc.blocks);
    return { mode: "compare", title: draft.name, otherTitle: other ? `«${other.name}»` : "el guion actual", rows: diff.rows, summaryText: diff.text };
  }, [versionView, drafts, doc.blocks]);

  function exportRelationsPdf({ weighted = false } = {}) {
    const work = link?.project?.work ?? {};
    downloadRelationsPdf(
      characters.map((character) => ({ key: nameKey(character.name), name: character.name })),
      doc.relations ?? emptyRelations(),
      { title: work.title || doc.title, production: work.production, direction: work.direction, logo: work.logo },
      { weighted, scenes },
      `${doc.title || "guion"} - relaciones`,
    );
  }

  // Informes: solo se calculan al abrir la pestaña.
  const report = useMemo(
    () => (view === "informes" ? buildReports(doc.blocks, { knownCharacters: doc.knownCharacters ?? [], numbering }) : null),
    [view, doc.blocks, doc.knownCharacters, numbering],
  );
  function exportReportsPdf() {
    const work = link?.project?.work ?? {};
    const built = buildReports(getLiveBlocks(), { knownCharacters: doc.knownCharacters ?? [], numbering });
    downloadReportsPdf(built, { title: work.title || doc.title, production: work.production, direction: work.direction, logo: work.logo }, `${doc.title || "guion"} - informes`);
  }
  // Las notas con su sitio de ahora (página, escena) en el orden del guion, y los colores que marcan cada bloque.
  const placedNotes = useMemo(
    () => sortNotes(notesWithPlaces(doc.notes ?? [], doc.blocks, paginatedBlocks, numbering), doc.blocks),
    [doc.notes, doc.blocks, paginatedBlocks, numbering],
  );
  const visibleNoteList = useMemo(() => visibleNotes(placedNotes, noteView), [placedNotes, noteView]);
  const hasMarginNotes = !focusMode && view === "guion" && visibleNoteList.length > 0;
  const activeNoteIndex = visibleNoteList.findIndex((note) => note.id === activeNoteId);
  const noteMarks = useMemo(() => {
    const marks = new Map();
    placedNotes.forEach((note) => {
      if (note.resolved || !note.place) return;
      marks.set(note.place.blockId, [...(marks.get(note.place.blockId) ?? []), note]);
    });
    return marks;
  }, [placedNotes]);
  const activeBlock = doc.blocks.find((block) => block.id === doc.activeId) || doc.blocks[0];
  const activeScene = [...scenes].reverse().find((scene) => {
    const activeIndex = doc.blocks.findIndex((block) => block.id === activeBlock?.id);
    const sceneIndex = doc.blocks.findIndex((block) => block.id === scene.id);
    return sceneIndex <= activeIndex;
  }) || scenes[0];
  const activeHeading = doc.blocks.find((block) => block.id === activeScene?.id);
  const activeNumber = activeHeading ? numbering.get(activeHeading.id) : null;
  const activeCard = activeHeading ? cardOf(doc.cards, activeScene, doc.blocks) : null;
  const activeSceneIndex = scenes.findIndex((scene) => scene.id === activeScene?.id);

  useEffect(() => {
    if (EMBEDDED) return;
    const savedAt = new Date().toLocaleTimeString("es-ES", {
      hour: "2-digit",
      minute: "2-digit",
    });
    const payload = { ...doc, savedAt };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Con muchas versiones guardadas el navegador puede quedarse sin sitio: se guarda el guion sin ellas (siguen en el archivo del proyecto).
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...payload, drafts: [] }));
      } catch {
        // sin almacenamiento
      }
    }
  }, [doc.blocks, doc.title, doc.author, doc.bible, doc.knownCharacters, doc.ignoredNames, doc.sceneNumbering, doc.numberLock, doc.notes, doc.story, doc.cards, doc.threads, doc.drafts, doc.revision, doc.structure, doc.timeline, doc.relations, doc.tags, doc.language, doc.activeId]);

  // La hoja se encoge para caber cuando la ventana es estrecha (nunca por debajo del 55 %).
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage || typeof ResizeObserver === "undefined") return undefined;
    const fit = () => {
      // Con notas en el margen, la hoja deja sitio a la derecha (250 px).
      const zoom = Math.min(1, Math.max(0.55, (stage.clientWidth - 32) / (stage.dataset.margin === "1" ? 794 + 250 : 794)));
      stage.style.setProperty("--page-zoom", String(Math.round(zoom * 1000) / 1000));
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [embedded.status, hasMarginNotes]);

  // Modo concentración: Esc sale; Ctrl+Mayús+F entra o sale. Con el modo puesto, el cursor se mantiene a media altura.
  function toggleFocusMode(force) {
    setFocusMode((current) => {
      const next = typeof force === "boolean" ? force : !current;
      if (next) {
        setView("guion");
        setFind((state) => ({ ...state, open: false }));
      }
      return next;
    });
  }
  function toggleFocusDark() {
    setFocusDark((current) => {
      try {
        localStorage.setItem("trama.focusDark", current ? "0" : "1");
      } catch {
        // sin almacenamiento: solo dura esta sesión
      }
      return !current;
    });
  }
  useEffect(() => {
    const onKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && !event.altKey && event.key.toLowerCase() === "f") {
        event.preventDefault();
        toggleFocusMode();
        return;
      }
      if (event.key === "Escape" && focusModeRef.current && !event.defaultPrevented) toggleFocusMode(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const focusModeRef = useRef(false);
  focusModeRef.current = focusMode;
  useEffect(() => {
    if (!focusMode) return undefined;
    let frame = 0;
    const center = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        const stage = stageRef.current;
        const selection = window.getSelection();
        if (!stage || !selection?.rangeCount || !selection.isCollapsed) return;
        const anchor = selection.anchorNode;
        const element = anchor?.nodeType === Node.ELEMENT_NODE ? anchor : anchor?.parentElement;
        if (!element?.closest?.(".page-editor")) return;
        let rect = selection.getRangeAt(0).getBoundingClientRect();
        if (!rect.height) rect = element.getBoundingClientRect();
        const box = stage.getBoundingClientRect();
        const delta = rect.top + rect.height / 2 - (box.top + box.height / 2);
        if (Math.abs(delta) > 2) stage.scrollTop += delta;
      });
    };
    document.addEventListener("selectionchange", center);
    window.addEventListener("resize", center);
    center();
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("selectionchange", center);
      window.removeEventListener("resize", center);
    };
  }, [focusMode, doc.blocks]);

  // El menú Exportar se cierra al pulsar fuera o con Esc.
  useEffect(() => {
    if (!exportMenuOpen) return undefined;
    const close = (event) => {
      if (event.type === "keydown" ? event.key === "Escape" : !exportMenuRef.current?.contains(event.target)) setExportMenuOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [exportMenuOpen]);

  // Los avisos se van solos a los 9 s (un clic también los cierra).
  useEffect(() => {
    if (!fileMessage) return undefined;
    const timer = window.setTimeout(() => setFileMessage(""), 9000);
    return () => window.clearTimeout(timer);
  }, [fileMessage]);

  useEffect(() => {
    localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(panelWidths));
  }, [panelWidths]);

  useEffect(() => {
    if (EMBEDDED) return;
    try {
      if (link) localStorage.setItem(PROJECT_STORAGE_KEY, JSON.stringify(link));
      else localStorage.removeItem(PROJECT_STORAGE_KEY);
    } catch {
      // Un proyecto con muchas imágenes puede no caber: el archivo sigue siendo lo que vale.
    }
  }, [link]);

  useEffect(() => {
    if (!resizePanel) return undefined;

    function handlePointerMove(event) {
      setPanelWidths((current) => {
        if (resizePanel.side === "left") {
          return { ...current, left: clampNumber(event.clientX, 180, 420, current.left) };
        }
        const rightWidth = window.innerWidth - event.clientX;
        return { ...current, right: clampNumber(rightWidth, 220, 460, current.right) };
      });
    }

    function handlePointerUp() {
      setResizePanel(null);
    }

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp, { once: true });
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };
  }, [resizePanel]);

  useEffect(() => {
    if (!doc.activeId) return;
    if (skipProgrammaticFocus.current) {
      skipProgrammaticFocus.current = false;
      return;
    }
    if (!fragmentNodes(doc.activeId).length) return;
    focusBlockAt(doc.activeId, pendingCaretPlacement.current);
    pendingCaretPlacement.current = "end";
  }, [doc.activeId]);

  function pushHistorySnapshot(current) {
    historyRef.current.undo = [
      ...historyRef.current.undo.slice(-(HISTORY_LIMIT - 1)),
      createDocSnapshot(current),
    ];
    historyRef.current.redo = [];
  }

  function patchDocument(mutator, options = {}) {
    setDoc((current) => {
      const next = mutator(current);
      if (options.history !== false && hasMeaningfulDocumentChange(current, next)) {
        pushHistorySnapshot(current);
      }
      return { ...next, savedAt: new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }) };
    });
  }

  function undoDocumentChange() {
    const previous = historyRef.current.undo.at(-1);
    if (!previous) return false;
    suppressRevisionMarks();
    setDoc((current) => {
      historyRef.current.undo = historyRef.current.undo.slice(0, -1);
      historyRef.current.redo = [
        ...historyRef.current.redo.slice(-(HISTORY_LIMIT - 1)),
        createDocSnapshot(current),
      ];
      pendingCaretPlacement.current = "end";
      return { ...previous, drafts: current.drafts ?? previous.drafts, savedAt: new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }) };
    });
    return true;
  }

  function redoDocumentChange() {
    const next = historyRef.current.redo.at(-1);
    if (!next) return false;
    suppressRevisionMarks();
    setDoc((current) => {
      historyRef.current.redo = historyRef.current.redo.slice(0, -1);
      historyRef.current.undo = [
        ...historyRef.current.undo.slice(-(HISTORY_LIMIT - 1)),
        createDocSnapshot(current),
      ];
      pendingCaretPlacement.current = "end";
      return { ...next, drafts: current.drafts ?? next.drafts, savedAt: new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }) };
    });
    return true;
  }

  function updateBlock(id, updates) {
    patchDocument((current) => ({
      ...current,
      blocks: current.blocks.map((block) =>
        block.id === id ? { ...block, ...updates } : block,
      ),
    }));
  }

  function commitBlockText(block, rawText) {
    const text = normalizeTextForType(block.type, rawText);
    updateBlock(block.id, { text });
  }

  function syncBlockText(block, rawText) {
    updateBlock(block.id, { text: rawText.replace(/\n$/, "") });
  }

  function syncEditorBlocks(editorNode, normalize = false) {
    const values = liveTexts();
    patchDocument((current) => ({
      ...current,
      blocks: current.blocks.map((item) => {
        if (!values.has(item.id)) return item;
        const text = values.get(item.id);
        return {
          ...item,
          text: normalize ? normalizeTextForType(item.type, text) : text,
        };
      }),
    }));
  }

  function getLiveBlocks() {
    const values = liveTexts();
    return doc.blocks.map((item) =>
      values.has(item.id)
        ? { ...item, text: normalizeTextForType(item.type, values.get(item.id)) }
        : item,
    );
  }

  function addBlockAfter(id, type) {
    patchDocument((current) => {
      const index = current.blocks.findIndex((block) => block.id === id);
      const newBlock = createBlock(type);
      const blocks = [...current.blocks];
      blocks.splice(index + 1, 0, newBlock);
      pendingCaretPlacement.current = "end";
      return { ...current, blocks, activeId: newBlock.id };
    });
  }

  function splitBlockAfter(id, type, currentText, newText, placement = "start", currentType) {
    patchDocument((current) => {
      const index = current.blocks.findIndex((block) => block.id === id);
      if (index === -1) return current;
      const newBlock = createBlock(type, normalizeTextForType(type, newText));
      const blocks = current.blocks.map((block) => {
        if (block.id !== id) return block;
        const keptType = currentType ?? block.type;
        return { ...block, type: keptType, text: normalizeTextForType(keptType, currentText) };
      });
      blocks.splice(index + 1, 0, newBlock);
      pendingCaretPlacement.current = placement;
      return { ...current, blocks, activeId: newBlock.id };
    });
  }

  function focusBlock(id, placement = "end") {
    pendingCaretPlacement.current = placement;
    patchDocument((current) => ({ ...current, activeId: id }), { history: false });
  }

  function deleteBlockAndFocus(blockId, focusId, placement = "end") {
    patchDocument((current) => {
      if (current.blocks.length <= 1) return current;
      pendingCaretPlacement.current = placement;
      return {
        ...current,
        blocks: current.blocks.filter((item) => item.id !== blockId),
        activeId: focusId,
      };
    });
  }

  function mergeBlocks(targetBlock, sourceBlock, placement) {
    patchDocument((current) => {
      const savedTarget = current.blocks.find((block) => block.id === targetBlock.id);
      const savedSource = current.blocks.find((block) => block.id === sourceBlock.id);
      if (!savedTarget || !savedSource) return current;
      const target = { ...savedTarget, text: targetBlock.text ?? savedTarget.text };
      const source = { ...savedSource, text: sourceBlock.text ?? savedSource.text };
      if (!canMergeBlocks(target, source)) return current;
      const joinedText = joinBlockText(target.text, source.text);
      pendingCaretPlacement.current = placement;
      return {
        ...current,
        blocks: current.blocks
          .map((block) =>
            block.id === target.id
              ? { ...block, text: normalizeTextForType(block.type, joinedText) }
              : block,
          )
          .filter((block) => block.id !== source.id),
        activeId: target.id,
      };
    });
  }

  // Autocompletar: al escribir un personaje o un encabezado, ofrece lo que el guion ya tiene.
  function refreshSuggestions(editorNode) {
    const node = getSelectedBlockNode(editorNode);
    const block = node && docRef.current.blocks.find((item) => item.id === node.dataset.blockId);
    if (!block || !["character", "scene-heading"].includes(block.type) || blockCaretOffset(node) < liveBlockText(block.id).length) {
      setSuggest(null);
      return;
    }
    const known = { characters: deriveCharacters(docRef.current.blocks, { knownCharacters: docRef.current.knownCharacters ?? [] }), locations: deriveLocations(docRef.current.blocks) };
    const items = suggestionsFor(block.type, liveBlockText(block.id), known);
    setSuggest(items.length ? { blockId: block.id, items, index: 0, chosen: false } : null);
  }

  function acceptSuggestion(blockId, item) {
    if (!item) return;
    setSuggest(null);
    // El cursor se coloca en cuanto React pinta el texto nuevo (useLayoutEffect de abajo),
    // para que lo que se teclee a continuación no caiga al principio del bloque.
    caretRequest.current = { id: blockId };
    updateBlock(blockId, { text: item.text });
  }

  useLayoutEffect(() => {
    const request = caretRequest.current;
    if (!request) return;
    const nodes = fragmentNodes(request.id);
    if (!nodes.length) return;
    caretRequest.current = null;
    focusBlockAt(request.id, request.placement ?? "end");
    refreshSuggestions(document.activeElement?.closest?.(".page-editor") ?? nodes[0].closest(".page-editor"));
  }, [doc.blocks]);

  function handleKeyDown(event) {
    const isUndo = (event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === "z";
    const isRedo =
      ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === "z") ||
      ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "y");

    if (isUndo) {
      // Si hay texto tecleado que aún no está en el historial, se recoge primero y se deshace después.
      const editorNode = event.currentTarget;
      const typed = Array.from(liveTexts()).some(([id, text]) => {
        const saved = doc.blocks.find((item) => item.id === id);
        return saved && saved.text !== text;
      });
      if (typed) {
        event.preventDefault();
        syncEditorBlocks(editorNode);
        window.setTimeout(() => undoDocumentChange(), 0);
        return;
      }
      if (undoDocumentChange()) {
        event.preventDefault();
        return;
      }
    }

    if (isRedo && redoDocumentChange()) {
      event.preventDefault();
      return;
    }

    const node = getSelectedBlockNode(event.currentTarget);
    if (!node) return;
    const block = doc.blocks.find((item) => item.id === node.dataset.blockId);
    if (!block) return;
    const index = doc.blocks.findIndex((item) => item.id === block.id);
    const rawText = liveBlockText(block.id);
    const caretOffset = blockCaretOffset(node);

    if (suggest && suggest.blockId === block.id) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const step = event.key === "ArrowDown" ? 1 : -1;
        setSuggest({ ...suggest, index: (suggest.index + step + suggest.items.length) % suggest.items.length, chosen: true });
        return;
      }
      if ((event.key === "Tab" && !event.shiftKey) || (event.key === "Enter" && suggest.chosen)) {
        event.preventDefault();
        acceptSuggestion(block.id, suggest.items[suggest.index]);
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        setSuggest(null);
        return;
      }
      if (["Enter", "Tab"].includes(event.key)) setSuggest(null);
    }

    if (event.shiftKey && ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) {
      return;
    }

    if (hasTextSelectionInside(event.currentTarget)) {
      const selection = getEditorSelection(event.currentTarget);
      const spansNodes = selection && selection.startBlockNode !== selection.endBlockNode;
      const printable = event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey && !event.nativeEvent?.isComposing;
      if (["Backspace", "Delete"].includes(event.key)) {
        event.preventDefault();
        replaceRange(currentRange(event.currentTarget), "");
        return;
      }
      if (event.key === "Enter" && selection) {
        event.preventDefault();
        replaceRange(currentRange(event.currentTarget), "\n", { enter: true });
        return;
      }
      if (printable && spansNodes) {
        event.preventDefault();
        replaceRange(currentRange(event.currentTarget), event.key);
        return;
      }
    }

    if (event.key === "Enter") {
      event.preventDefault();
      if (!rawText.trim()) {
        const type = typeForEmptyEnter(block.type);
        updateBlock(block.id, { type, text: "" });
        return;
      }
      const [beforeText, afterText] = splitTextAt(rawText, caretOffset);
      if (!beforeText.trim() && afterText.trim()) {
        // Enter al principio de un bloque con texto (sobre todo un encabezado): se abre una línea vacía
        // ARRIBA y el bloque conserva su identidad, su planta y su tira (X2).
        replaceRange(currentRange(event.currentTarget), "\n", { enter: true });
        return;
      }
      const currentType = afterText.trim() ? block.type : detectBlockType(block.type, beforeText);
      const nextType = afterText.trim() ? currentType : nextLogicalType(currentType);
      splitBlockAfter(block.id, nextType, beforeText, afterText, afterText.trim() ? "start" : "end", currentType);
      return;
    }

    // Ctrl+0…6 o Alt+0…6: el tipo de bloque por su número (el de la columna de Propiedades).
    const digitKey = /^Digit([0-9])$/.exec(event.code)?.[1] ?? (/^[0-9]$/.test(event.key) ? event.key : null);
    if (digitKey !== null && !event.shiftKey && (event.altKey ? !event.ctrlKey && !event.metaKey : event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      if (digitKey === "8") return focusSummary();
      if (digitKey === "9") return addInlineNote();
      const type = typeForDigit(digitKey);
      if (!type) return;
      updateBlock(block.id, { type, text: normalizeTextForType(type, rawText) });
      return;
    }

    if (event.key === "Tab") {
      event.preventDefault();
      const type = tabType(block.type, event.shiftKey);
      updateBlock(block.id, {
        type,
        text: normalizeTextForType(type, rawText),
      });
      return;
    }

    // Retroceso al principio del tramo que sigue en otra hoja: el bloque continúa, así que borra el
    // carácter anterior (el navegador no cruza de una hoja a otra).
    if (event.key === "Backspace" && caretOffset > 0 && getCaretOffset(node) === 0) {
      event.preventDefault();
      caretRequest.current = { id: block.id, placement: caretOffset - 1 };
      updateBlock(block.id, { text: rawText.slice(0, caretOffset - 1) + rawText.slice(caretOffset) });
      return;
    }

    // Suprimir al final de un tramo que continúa en la hoja siguiente.
    if (event.key === "Delete" && caretOffset < rawText.length && getCaretOffset(node) >= nodeText(node).length) {
      event.preventDefault();
      caretRequest.current = { id: block.id, placement: caretOffset };
      updateBlock(block.id, { text: rawText.slice(0, caretOffset) + rawText.slice(caretOffset + 1) });
      return;
    }

    if (event.key === "Backspace" && caretOffset === 0) {
      if (index <= 0) return;
      event.preventDefault();
      const previousBlock = doc.blocks[index - 1];
      if (rawText.trim() === "") {
        deleteBlockAndFocus(block.id, previousBlock.id, "end");
        return;
      }
      if (canMergeBlocks(previousBlock, block)) {
        const previousLength = previousBlock.text.length;
        mergeBlocks(previousBlock, { ...block, text: rawText }, previousLength);
        return;
      }
      commitBlockText(block, rawText);
      focusBlock(previousBlock.id, "end");
      return;
    }

    if (event.key === "Delete" && caretOffset >= rawText.length) {
      if (index >= doc.blocks.length - 1) return;
      event.preventDefault();
      const nextBlock = doc.blocks[index + 1];
      if (nextBlock.text.trim() === "") {
        deleteBlockAndFocus(nextBlock.id, block.id, caretOffset);
        return;
      }
      if (canMergeBlocks(block, nextBlock)) {
        mergeBlocks({ ...block, text: rawText }, nextBlock, caretOffset);
        return;
      }
      commitBlockText(block, rawText);
      focusBlock(nextBlock.id, "start");
      return;
    }

    // Flecha arriba al principio de un bloque con una línea vacía encima (la que abre Enter al principio de un
    // encabezado, X2): el navegador no entra en un bloque vacío, así que se sube a mano (H10).
    if (event.key === "ArrowUp" && !event.ctrlKey && !event.metaKey && !event.altKey && caretOffset === 0 && index > 0 && !doc.blocks[index - 1].text.trim()) {
      event.preventDefault();
      commitBlockText(block, rawText);
      focusBlock(doc.blocks[index - 1].id, "end");
      return;
    }

    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) {
      window.setTimeout(() => updateActiveBlockFromSelection(event.currentTarget), 0);
    }
  }

  // Sustituye por un texto lo que haya seleccionado (o el cursor): teclear sobre una selección de
  // varios bloques, pegar, cortar y borrar pasan todos por aquí, así que el guion y la pantalla
  // nunca se desincronizan (el navegador no borra nada por su cuenta).
  function replaceRange(range, insertedText = "", options = {}) {
    if (!range) return;
    const live = liveTexts();
    const base = docRef.current.blocks.map((block) => (live.has(block.id) ? { ...block, text: live.get(block.id) } : block));
    const known = new Set(deriveCharacters(base, { knownCharacters: docRef.current.knownCharacters ?? [] }).map((character) => character.name));
    const result = replaceBlockRange(base, range, insertedText, { known, ...options });
    if (!result) return;
    pendingCaretPlacement.current = result.caret.offset;
    caretRequest.current = { id: result.caret.id, placement: result.caret.offset };
    patchDocument((current) => ({ ...current, blocks: result.blocks, activeId: result.caret.id }));
  }

  // Rango de la selección (de un bloque a otro) o, sin selección, del cursor.
  function currentRange(editorNode) {
    const selection = getEditorSelection(editorNode);
    if (selection) {
      return {
        firstId: selection.startBlockNode.dataset.blockId,
        lastId: selection.endBlockNode.dataset.blockId,
        startOffset: selection.startOffset,
        endOffset: selection.endOffset,
      };
    }
    const node = getSelectedBlockNode(editorNode);
    if (!node) return null;
    const offset = blockCaretOffset(node);
    return { firstId: node.dataset.blockId, lastId: node.dataset.blockId, startOffset: offset, endOffset: offset };
  }

  // El texto seleccionado, un bloque por línea (sin etiquetas ni números de escena).
  function selectedPlainText(selection) {
    const live = liveTexts();
    const blocks = docRef.current.blocks;
    const firstId = selection.startBlockNode.dataset.blockId;
    const lastId = selection.endBlockNode.dataset.blockId;
    const from = blocks.findIndex((block) => block.id === firstId);
    const to = blocks.findIndex((block) => block.id === lastId);
    if (from < 0 || to < 0) return "";
    const textOf = (block) => live.get(block.id) ?? block.text;
    if (from === to) return textOf(blocks[from]).slice(selection.startOffset, selection.endOffset);
    return blocks
      .slice(from, to + 1)
      .map((block, index, list) => {
        const text = textOf(block);
        if (index === 0) return text.slice(selection.startOffset);
        if (index === list.length - 1) return text.slice(0, selection.endOffset);
        return text;
      })
      .join("\n");
  }

  function handlePaste(event) {
    event.preventDefault(); // nunca se pega el formato del origen: solo el texto
    let text = event.clipboardData?.getData("text/plain") ?? "";
    // Si el portapapeles solo trae HTML (algunos programas), se pega su texto; si no hay texto, se avisa.
    if (!text.trim()) text = htmlToPlainText(event.clipboardData?.getData("text/html") ?? "");
    if (!text.trim()) {
      setFileMessage("No hay texto que pegar: lo copiado es una imagen u otro formato.");
      return;
    }
    replaceRange(currentRange(event.currentTarget), text);
  }

  function handleCopyOrCut(event, cut) {
    const selection = getEditorSelection(event.currentTarget);
    if (!selection) return;
    event.preventDefault();
    event.clipboardData?.setData("text/plain", selectedPlainText(selection));
    if (cut) replaceRange(currentRange(event.currentTarget), "");
  }

  function updateActiveBlockFromSelection(editorNode) {
    const selection = window.getSelection();
    if (selection && !selection.isCollapsed) return;
    const node = getSelectedBlockNode(editorNode);
    if (!node) return;
    const id = node.dataset.blockId;
    if (!id || id === doc.activeId) return;
    syncEditorBlocks(editorNode);
    skipProgrammaticFocus.current = true;
    patchDocument((current) => ({ ...current, activeId: id }), { history: false });
  }

  function updateActiveBlockFromEventTarget(event) {
    const node = event.target.closest?.(".screenplay-block[data-block-id]");
    const id = node?.dataset.blockId;
    if (!id || id === doc.activeId) return;
    syncEditorBlocks(event.currentTarget);
    skipProgrammaticFocus.current = true;
    patchDocument((current) => ({ ...current, activeId: id }), { history: false });
  }

  function handleEditorClick(event) {
    placeCaretFromPoint(event);
    updateActiveBlockFromEventTarget(event);
  }

  function setBlockType(type) {
    if (!activeBlock) return;
    updateBlock(activeBlock.id, {
      type,
      text: normalizeTextForType(type, activeBlock.text),
    });
  }

  function focusScene(sceneId) {
    patchDocument((current) => ({ ...current, activeId: sceneId }), { history: false });
  }

  function toggleSidebarSection(section) {
    setCollapsedSections((current) => ({
      ...current,
      [section]: !current[section],
    }));
  }

  function confirmReplace() {
    return doc.blocks.length <= 2 || window.confirm("Se cerrará el guion abierto. Si no lo has guardado, guárdalo antes. ¿Seguir?");
  }

  function replaceDocument(title, blocks, author = "", bible = {}, { markSaved = true, knownCharacters = [], ignoredNames = [], sceneNumbering: numberingMode = "", numberLock = null, notes = [], story = emptyStory(), cards = {}, threads = [], drafts = [], revision = emptyRevision(), structure = emptyStructure(), timeline = emptyTimeline(), relations = emptyRelations(), tags = [] } = {}) {
    suppressRevisionMarks();
    idOverridesRef.current = {};
    storeRenames(null, {});
    const safeBlocks = blocks.length ? blocks : [createBlock("scene-heading", "INT. NUEVA ESCENA - DÍA"), createBlock("action", "")];
    historyRef.current = { undo: [], redo: [] };
    if (markSaved) savedSignature.current = signatureOf(safeBlocks, title, author, bible, { knownCharacters, ignoredNames, sceneNumbering: numberingMode, numberLock, notes, story, cards, threads, drafts, revision, structure, timeline, relations, tags });
    setDoc({ title, author, bible, knownCharacters, ignoredNames, sceneNumbering: numberingMode, numberLock, notes, story, cards, threads, drafts, revision, structure, timeline, relations, tags, language: doc.language, activeId: safeBlocks[0].id, blocks: safeBlocks, savedAt: null });
  }

  // Editar un campo de una ficha (por nombre de personaje). No llena el historial de deshacer.
  function updateSheet(key, field, value) {
    patchDocument(
      (current) => ({
        ...current,
        bible: { ...(current.bible ?? {}), [key]: { ...emptySheet(), ...(current.bible?.[key] ?? {}), [field]: value } },
      }),
      { history: false },
    );
  }

  // Cambia el nombre de un personaje en todo el guion. Conserva su id del proyecto (y con él su ficha).
  function renameCharacter(from, to, { mentions = false } = {}) {
    const name = String(to ?? "").replace(/\s+/g, " ").trim().toUpperCase();
    if (!name) return { ok: false, message: "El nombre no puede quedar vacío." };
    const fromKey = nameKey(from);
    const toKey = nameKey(name);
    if (name === from) return { ok: true };
    if (toKey !== fromKey && characters.some((character) => nameKey(character.name) === toKey)) {
      return { ok: false, message: "Ya hay un personaje con ese nombre." };
    }
    const knownId = renameExtras(link?.project, idOverridesRef.current).characterIds[fromKey];
    if (knownId) {
      const previous = idOverridesRef.current[fromKey];
      const names = [...new Set([...(previous?.from ?? []), from])].filter((alias) => nameKey(alias) !== toKey);
      if (fromKey !== toKey) delete idOverridesRef.current[fromKey];
      idOverridesRef.current[toKey] = { id: knownId, from: names };
      storeRenames(link?.project?.id, idOverridesRef.current);
    }
    patchDocument((current) => {
      let { blocks } = renameCharacterInBlocks(current.blocks, from, name);
      if (mentions) blocks = renameMentions(blocks, from, name).blocks;
      const bible = { ...(current.bible ?? {}) };
      if (toKey !== fromKey && bible[fromKey]) {
        bible[toKey] = bible[fromKey];
        delete bible[fromKey];
      }
      const knownCharacters = (current.knownCharacters ?? []).map((item) => (nameKey(item) === fromKey ? name : item));
      return { ...current, blocks, bible, knownCharacters, relations: renameInRelations(current.relations, fromKey, toKey), tags: renameInTags(current.tags ?? [], fromKey, toKey) };
    });
    return { ok: true };
  }

  // Posibles personajes (solo se sugieren; la persona decide).
  function confirmCandidate(name) {
    patchDocument((current) => ({ ...current, knownCharacters: withName(current.knownCharacters, name), ignoredNames: withoutName(current.ignoredNames, name) }));
  }
  function ignoreCandidate(name) {
    patchDocument((current) => ({ ...current, ignoredNames: withName(current.ignoredNames, name), knownCharacters: withoutName(current.knownCharacters, name) }));
  }
  function restoreCandidate(name) {
    patchDocument((current) => ({ ...current, ignoredNames: withoutName(current.ignoredNames, name) }));
  }

  function exportAs(format) {
    setExportMenuOpen(false);
    const blocks = getLiveBlocks();
    const numberingOptions = { mode: numberingMode, lock: doc.numberLock };
    if (format === "fountain") downloadFountain(blocks, doc.title, doc.author, numberingOptions);
    else if (format === "fdx") downloadFdx(blocks, doc.title, doc.author, numberingOptions);
    else downloadTxt(blocks, doc.title, doc.author);
  }

  // El ejemplo se abre como un guion más, sin proyecto: se guarda donde y como quieras.
  function openExample() {
    if (!confirmReplace()) return;
    const example = createExampleScreenplay();
    replaceDocument(example.title, example.blocks, example.author, {}, { sceneNumbering: "sequences", threads: example.threads, cards: example.cards, structure: example.structure });
    fileHandleRef.current = null;
    setLink(null);
    setFileMessage("Ejemplo abierto: «La cena». Escribe encima o pulsa + para empezar el tuyo.");
  }

  async function openFile() {
    if (!confirmReplace()) return;
    if (!window.showOpenFilePicker) {
      fileInputRef.current?.click();
      return;
    }
    try {
      const [handle] = await window.showOpenFilePicker({ types: [...PROJECT_FILE_TYPES, SCREENPLAY_FILE_TYPE], multiple: false });
      await loadFile(await handle.getFile(), handle);
    } catch (error) {
      if (error?.name !== "AbortError") setFileMessage(error.message);
    }
  }

  async function loadFile(file, handle = null) {
    try {
      const text = await file.text();
      if (/.(fdx|fountain)$/i.test(file.name)) {
        const { title, author, blocks } = importScreenplay(file.name, text);
        const open = link?.project;
        if (open) {
          // Con un proyecto abierto, el guion entra en él (sigue enlazado al archivo): las escenas con el
          // mismo encabezado conservan su id, y con él su planta y su plan.
          const adopted = adoptProjectScenes(blocks, open);
          replaceDocument(doc.title, adopted.blocks, doc.author || author, doc.bible ?? {}, { markSaved: false, knownCharacters: doc.knownCharacters ?? [], ignoredNames: doc.ignoredNames ?? [], sceneNumbering: doc.sceneNumbering ?? "", numberLock: doc.numberLock ?? null, notes: doc.notes ?? [], story: doc.story ?? emptyStory(), cards: doc.cards ?? {}, threads: doc.threads ?? [], drafts: doc.drafts ?? [], revision: doc.revision ?? emptyRevision(), structure: doc.structure ?? emptyStructure(), timeline: doc.timeline ?? emptyTimeline(), relations: doc.relations ?? emptyRelations(), tags: doc.tags ?? [] });
          setFileMessage(
            `Guion importado dentro del proyecto «${doc.title}»: ${adopted.matched} escena${adopted.matched === 1 ? "" : "s"} conserva${adopted.matched === 1 ? "" : "n"} su planta y su plan` +
              (adopted.unmatched ? `; ${adopted.unmatched} del proyecto no tiene${adopted.unmatched === 1 ? "" : "n"} ya un encabezado igual.` : "."),
          );
          return;
        }
        replaceDocument(title.toUpperCase(), blocks, author);
        fileHandleRef.current = null;
        setLink(null);
        setFileMessage(`Guion importado de «${file.name}». Guárdalo para crear su proyecto.`);
        return;
      }
      const { project, readOnly } = readProjectFile(text);
      replaceDocument(project.work.title || file.name.replace(/.[^.]+$/, ""), blocksFromProject(project), project.work.writer || "", bibleFromProject(project), screenplayExtrasFromProject(project));
      fileHandleRef.current = /.mordi$/i.test(file.name) ? handle : null;
      if (fileHandleRef.current) rememberHandle(project.id, fileHandleRef.current);
      setLink({ project, fileName: file.name, readOnly, baseWork: project.work, savedAt: null });
      setFileMessage(readOnly ? "Este proyecto es de una versión más nueva: se abre solo para leer." : "");
    } catch (error) {
      setFileMessage(error.message);
    }
  }

  async function saveFile({ asCopy = false } = {}) {
    if (link?.readOnly) {
      setFileMessage("Este proyecto es de una versión más nueva de MORDISQUITO STUDIO: no se puede guardar encima.");
      return;
    }
    try {
      const liveBlocks = getLiveBlocks();
      const signatureAtSave = signatureOf(liveBlocks, doc.title, doc.author, doc.bible, doc);
      let project = buildStudioProjectFromTrama(liveBlocks, doc.title, link?.project ?? undefined, doc.author, {
        ...renameExtras(link?.project, idOverridesRef.current),
        bible: doc.bible ?? {},
        knownCharacters: doc.knownCharacters ?? [],
        ignoredNames: doc.ignoredNames ?? [],
        sceneNumbering: doc.sceneNumbering ?? "",
        numberLock: doc.numberLock ?? null,
        notes: doc.notes ?? [],
        story: doc.story ?? null,
        cards: doc.cards ?? {},
        threads: doc.threads ?? [],
        drafts: doc.drafts ?? [],
        revision: doc.revision ?? null,
        structure: doc.structure ?? null,
        timeline: doc.timeline ?? null,
        relations: doc.relations ?? null,
        tags: doc.tags ?? [],
      });
      let handle = asCopy ? null : fileHandleRef.current;
      if (!handle && window.showSaveFilePicker) {
        handle = await window.showSaveFilePicker({ suggestedName: projectFileName(project), types: PROJECT_FILE_TYPES });
      }
      if (handle) {
        // Regla al escribir en un archivo (docs/ARCHIVO-DE-PROYECTO.md): siempre leer antes de escribir.
        // Mismo proyecto → solo cambia lo de TRAMA (la copia del navegador puede ser vieja);
        // otro proyecto → preguntar; archivo nuevo o vacío → la copia tal cual.
        if (!(await canWrite(handle))) throw new Error("Sin permiso para guardar en el archivo.");
        let diskText;
        try {
          diskText = await (await handle.getFile()).text();
        } catch (error) {
          if (error?.name === "NotFoundError") {
            // El archivo recordado ya no existe (movido o borrado): se olvida y se pide uno nuevo.
            forgetHandle(project.id);
            fileHandleRef.current = null;
            throw new Error("El archivo ya no está donde estaba. Usa «Guardar como…» para elegir dónde guardarlo.");
          }
          throw error;
        }
        const target = inspectTarget(diskText, project.id);
        if (target.readOnly) throw new Error("El archivo se guardó con una versión más nueva de MORDISQUITO STUDIO: guarda una copia con otro nombre.");
        if (target.otherProject) {
          const question = target.notAProject
            ? "Este archivo no es un proyecto de MORDISQUITO STUDIO. ¿Sustituirlo?"
            : `Este archivo es otro proyecto («${target.project?.work?.title || "sin título"}»). ¿Sustituirlo?`;
          if (!window.confirm(question)) return;
        } else if (target.exists) {
          project = mergeOwnModule(target.project, project, "TRAMA", { baseWork: link?.baseWork });
        }
      }
      const text = writeProjectFile(project, { app: "TRAMA", appVersion: APP_VERSION });
      let fileName = projectFileName(project);
      if (handle) {
        const writable = await handle.createWritable();
        await writable.write(text);
        await writable.close();
        fileHandleRef.current = handle;
        rememberHandle(project.id, handle);
        fileName = handle.name;
      } else {
        const url = URL.createObjectURL(new Blob([text], { type: "application/json;charset=utf-8" }));
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = fileName;
        anchor.click();
        URL.revokeObjectURL(url);
      }
      const savedAt = new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
      idOverridesRef.current = {};
      storeRenames(null, {});
      savedSignature.current = signatureAtSave;
      setLink({ project, fileName, readOnly: false, baseWork: project.work, savedAt });
      setFileMessage("");
    } catch (error) {
      if (error?.name !== "AbortError") setFileMessage(error.message);
    }
  }

  // Cómo se numeran las escenas del proyecto. Solo cambia lo que se enseña: ids, secuencias y letras no se tocan.
  function setSceneNumbering(mode) {
    patchDocument((current) => ({ ...current, sceneNumbering: mode }));
  }

  // Bloqueada, cada escena conserva su número y una escena insertada toma la secuencia de la anterior con la letra
  // siguiente. Al desbloquear, todo se renumera como al principio.
  function toggleNumberLock() {
    if (docRef.current.numberLock) {
      if (!window.confirm("Al desbloquear la numeración, las escenas se renumerarán según su orden en el guion (y las que se insertaron con la numeración bloqueada pasarán a tener un número propio). ¿Desbloquear?")) return;
      patchDocument((current) => ({ ...current, numberLock: null }));
      return;
    }
    const numbers = {};
    numbering.forEach((entry, id) => { numbers[id] = [entry.sequence, entry.letter]; });
    patchDocument((current) => ({ ...current, numberLock: { numbers } }));
  }

  // --- Notas ---
  // Una nota nueva. «selection»: el fragmento seleccionado (o la línea del cursor); «line»: la línea activa;
  // «scene»: el encabezado de la escena activa.
  function addNote(kind = "selection") {
    const editor = document.querySelector(".page-editor");
    let blockId = null;
    let quote = "";
    let start = null;
    if (kind === "selection" && editor) {
      const selection = getEditorSelection(editor);
      if (selection) {
        blockId = selection.startBlockNode.dataset.blockId;
        const text = liveBlockText(blockId);
        const sameBlock = selection.startBlockNode === selection.endBlockNode || selection.endBlockNode.dataset.blockId === blockId;
        quote = text.slice(selection.startOffset, sameBlock ? selection.endOffset : text.length);
        start = selection.startOffset;
      } else {
        const node = getSelectedBlockNode(editor);
        blockId = node?.dataset.blockId ?? null;
      }
    }
    if (kind === "scene") blockId = activeScene?.id ?? null;
    if (!blockId) blockId = kind === "line" || kind === "selection" ? doc.activeId : null;
    if (!blockId) return;
    const note = createNote({ blockId, quote, start, author: rememberedNoteAuthor() || doc.author || "" });
    patchDocument((current) => ({ ...current, notes: [...(current.notes ?? []), note] }));
    // La nota se escribe en el margen de la página, a la altura de su fragmento: no se salta a la pestaña Notas.
    setNoteView((mode) => (mode === "none" ? "all" : mode));
    setView("guion");
    setActiveNoteId(note.id);
    setNoteFocusId(note.id);
  }
  function updateNote(id, patch, options = {}) {
    if (typeof patch.author === "string") rememberNoteAuthor(patch.author);
    patchDocument((current) => ({ ...current, notes: (current.notes ?? []).map((note) => (note.id === id ? { ...note, ...patch } : note)) }), options);
  }
  function deleteNote(id) {
    setActiveNoteId((current) => (current === id ? null : current));
    patchDocument((current) => ({ ...current, notes: (current.notes ?? []).filter((note) => note.id !== id) }));
  }
  // Cierra la nota abierta; una nota que se queda vacía se quita.
  function closeNote(id) {
    setActiveNoteId((current) => (current === id ? null : current));
    setNoteFocusId(null);
    const note = (docRef.current.notes ?? []).find((item) => item.id === id);
    if (note && !note.body.trim()) patchDocument((current) => ({ ...current, notes: (current.notes ?? []).filter((item) => item.id !== id) }), { history: false });
  }
  function openNote(id) {
    setActiveNoteId(id);
    setNoteFocusId(id);
  }
  // Lleva la página a una nota y la abre (sin poner el cursor en ella).
  function showNote(note) {
    setNoteView((mode) => (mode === "none" || (mode === "pending" && note.resolved) ? "all" : mode));
    setView("guion");
    setActiveNoteId(note.id);
    setNoteFocusId(null);
    window.setTimeout(() => document.querySelector(`[data-note-id="${note.id}"]`)?.scrollIntoView({ block: "center" }), 120);
  }
  function goToNote(note) {
    if (note.place) showNote(note);
  }
  // Nota anterior / siguiente, en el orden del guion.
  function stepToNote(direction) {
    const next = stepNote(visibleNoteList, activeNoteId, direction, doc.blocks, doc.activeId);
    if (next) showNote(next);
  }

  const addNoteRef = useRef(() => {});
  addNoteRef.current = addNote;
  const stepNoteRef = useRef(() => {});
  stepNoteRef.current = stepToNote;
  const closeNoteRef = useRef(() => {});
  closeNoteRef.current = closeNote;
  useEffect(() => {
    const onKey = (event) => {
      if (!(event.ctrlKey || event.metaKey) || !event.altKey || event.shiftKey) return;
      if (event.key.toLowerCase() === "n") {
        event.preventDefault();
        addNoteRef.current("selection");
      } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        stepNoteRef.current(event.key === "ArrowDown" ? 1 : -1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Un clic fuera de la nota abierta la guarda y la cierra.
  useEffect(() => {
    if (!activeNoteId) return undefined;
    const onDown = (event) => {
      if (event.target?.closest?.(`[data-note-id="${activeNoteId}"], .note-nav`)) return;
      closeNoteRef.current(activeNoteId);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [activeNoteId]);

  // Dónde cae cada nota: a la altura de su fragmento, en el margen de su página; las que caen cerca se apilan sin taparse.
  useLayoutEffect(() => {
    if (!hasMarginNotes) {
      setMarginLayout((current) => (current.size ? new Map() : current));
      return undefined;
    }
    let frame = 0;
    const measure = () => {
      const stage = stageRef.current;
      if (!stage) return;
      const zoom = Number.parseFloat(stage.style.getPropertyValue("--page-zoom")) || 1;
      const articles = [...stage.querySelectorAll(".screenplay-page")];
      const byPage = new Map();
      visibleNoteList.forEach((note) => {
        let rect = null;
        let article = null;
        const range = note.quote && note.place.start != null ? rangeForTextSpan(note.place.blockId, note.place.start, note.place.start + note.quote.length) : null;
        if (range) {
          rect = range.getBoundingClientRect();
          article = range.startContainer.parentElement?.closest(".screenplay-page");
        }
        if (!rect || !article) {
          const node = fragmentNodes(note.place.blockId)[0];
          if (!node) return;
          rect = node.getBoundingClientRect();
          article = node.closest(".screenplay-page");
        }
        const page = articles.indexOf(article);
        if (page < 0) return;
        const top = (rect.top - article.getBoundingClientRect().top) / zoom;
        byPage.set(page, [...(byPage.get(page) ?? []), { id: note.id, top }]);
      });
      const next = new Map();
      byPage.forEach((list, page) => {
        list.sort((a, b) => a.top - b.top);
        let floor = 0;
        next.set(page, list.map((item) => {
          const top = Math.max(item.top, floor);
          floor = top + (item.id === activeNoteId ? NOTE_HEIGHT.open : NOTE_HEIGHT.closed) + 6;
          return { id: item.id, top: Math.round(top) };
        }));
      });
      const same = (a, b) => a.size === b.size && [...a].every(([page, list]) => b.get(page)?.length === list.length && list.every((item, index) => b.get(page)[index].id === item.id && b.get(page)[index].top === item.top));
      setMarginLayout((current) => (same(current, next) ? current : next));
    };
    const schedule = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("resize", schedule);
    const observer = typeof ResizeObserver === "undefined" || !stageRef.current ? null : new ResizeObserver(schedule);
    observer?.observe(stageRef.current);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", schedule);
      observer?.disconnect();
    };
  }, [hasMarginNotes, visibleNoteList, activeNoteId, doc.blocks, paginatedBlocks]);

  // El fragmento de cada nota, subrayado con el color de la nota (más fuerte el de la nota abierta).
  useEffect(() => {
    if (!globalThis.CSS?.highlights || typeof Highlight === "undefined") return undefined;
    const names = [...NOTE_COLORS.map((color) => `trama-note-${color.key}`), "trama-note-active"];
    const clear = () => names.forEach((name) => CSS.highlights.delete(name));
    clear();
    if (!hasMarginNotes) return undefined;
    const frame = window.requestAnimationFrame(() => {
      const groups = {};
      visibleNoteList.forEach((note) => {
        const length = note.quote ? note.quote.length : liveBlockText(note.place.blockId).length;
        const from = note.quote ? note.place.start : 0;
        if (from == null || !length) return;
        const range = rangeForTextSpan(note.place.blockId, from, from + length);
        if (!range) return;
        const key = note.id === activeNoteId ? "active" : note.color;
        (groups[key] ||= []).push(range);
      });
      Object.entries(groups).forEach(([key, list]) => CSS.highlights.set(`trama-note-${key}`, new Highlight(...list)));
    });
    return () => {
      window.cancelAnimationFrame(frame);
      clear();
    };
  }, [hasMarginNotes, visibleNoteList, activeNoteId, doc.blocks, paginatedBlocks]);

  function updateSceneMeta(sceneId, updates) {
    updateBlock(sceneId, updates);
  }

  function createNewDocument() {
    if (!confirmReplace()) return;
    fileHandleRef.current = null;
    setLink(null);
    setFileMessage("");
    const first = createBlock("scene-heading", "INT. NUEVA ESCENA - DIA");
    suppressRevisionMarks();
    historyRef.current = { undo: [], redo: [] };
    setDoc({
      title: "GUION SIN TÍTULO",
      author: "",
      bible: {},
      knownCharacters: [],
      ignoredNames: [],
      sceneNumbering: "none",
      numberLock: null,
      notes: [],
      story: emptyStory(),
      cards: {},
      threads: [],
      drafts: [],
      revision: emptyRevision(),
      structure: emptyStructure(),
      timeline: emptyTimeline(),
      relations: emptyRelations(),
      tags: [],
      language: doc.language,
      activeId: first.id,
      blocks: [first, createBlock("action", "")],
      savedAt: null,
    });
  }

  // Lo que se escribe sin pasar por el teclado (teclado virtual, dictado, método de entrada…) llega
  // como «beforeinput». Sobre una selección que abarca varios bloques lo trata TRAMA, no el navegador.
  const selectionHandlers = useRef({});
  selectionHandlers.current = { replaceRange, currentRange };
  useEffect(() => {
    const onBeforeInput = (event) => {
      const editor = event.target?.closest?.(".page-editor");
      if (!editor || event.isComposing) return;
      const selection = getEditorSelection(editor);
      if (!selection || selection.startBlockNode === selection.endBlockNode) return;
      const { replaceRange: replace, currentRange: range } = selectionHandlers.current;
      const type = event.inputType;
      if (type === "insertText" || type === "insertReplacementText") {
        event.preventDefault();
        replace(range(editor), event.data ?? event.dataTransfer?.getData("text/plain") ?? "");
      } else if (type === "insertParagraph" || type === "insertLineBreak") {
        event.preventDefault();
        replace(range(editor), "\n", { enter: true });
      } else if (type.startsWith("delete")) {
        event.preventDefault();
        replace(range(editor), "");
      } else if (type === "insertFromPaste" || type === "insertFromDrop" || type === "insertFromYank") {
        event.preventDefault();
      }
    };
    document.addEventListener("beforeinput", onBeforeInput);
    return () => document.removeEventListener("beforeinput", onBeforeInput);
  }, []);

  // M17: con un archivo abierto, lo escrito después de guardar son cambios sin guardar en el archivo.
  if (savedSignature.current === null) savedSignature.current = signatureOf(doc.blocks, doc.title, doc.author, doc.bible, doc);
  liveSignature.current = () => signatureOf(getLiveBlocks(), doc.title, doc.author, doc.bible, doc);
  const unsavedInFile = Boolean(!EMBEDDED && link && !link.readOnly && signatureOf(doc.blocks, doc.title, doc.author, doc.bible, doc) !== savedSignature.current);
  const warnOnClose = Boolean(!EMBEDDED && link && !link.readOnly);
  useEffect(() => {
    if (!warnOnClose) return undefined;
    const warn = (event) => {
      if (liveSignature.current() === savedSignature.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [warnOnClose]);

  // Tras recargar la pestaña la app ya no tiene el archivo: se recupera el enlace recordado para ese
  // proyecto (Chrome y Edge). El permiso se pide al guardar, con un clic.
  useEffect(() => {
    const id = link?.project?.id;
    if (EMBEDDED || !id) return undefined;
    let cancelled = false;
    rememberedHandle(id).then((handle) => {
      if (!cancelled && handle && !fileHandleRef.current) {
        fileHandleRef.current = handle;
        setLink((current) => (current && current.project?.id === id ? { ...current, fileName: handle.name } : current));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [link?.project?.id]);

  // Ctrl+S guarda en el archivo; Ctrl+Mayús+S, «Guardar como…». Solo en la TRAMA suelta: dentro de la
  // carcasa guarda ella.
  const saveShortcut = useRef(null);
  saveShortcut.current = saveFile;
  useEffect(() => {
    if (EMBEDDED) return undefined;
    const onKey = (event) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.key.toLowerCase() !== "s") return;
      event.preventDefault();
      saveShortcut.current({ asCopy: event.shiftKey });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // --- Buscar y reemplazar ---
  const findMatchesList = useMemo(
    () => (find.open ? findMatches(doc.blocks, find.query, { matchCase: find.matchCase }) : []),
    [find.open, find.query, find.matchCase, doc.blocks],
  );
  const findIndex = findMatchesList.length ? Math.min(find.index, findMatchesList.length - 1) : 0;

  // Marca las coincidencias en la página (sin tocar el texto ni quitar el foco de la barra) y lleva la actual a la vista.
  useEffect(() => {
    if (!globalThis.CSS?.highlights || typeof Highlight === "undefined") return undefined;
    CSS.highlights.delete("trama-find");
    CSS.highlights.delete("trama-find-current");
    if (!find.open || view !== "guion" || !findMatchesList.length) return undefined;
    const frame = window.requestAnimationFrame(() => {
      const all = [];
      let current = null;
      findMatchesList.slice(0, 800).forEach((match, index) => {
        const range = rangeForTextSpan(match.blockId, match.start, match.end);
        if (!range) return;
        if (index === findIndex) current = range;
        else all.push(range);
      });
      CSS.highlights.set("trama-find", new Highlight(...all));
      if (current) {
        CSS.highlights.set("trama-find-current", new Highlight(current));
        current.startContainer.parentElement?.scrollIntoView({ block: "center", behavior: "auto" });
      }
    });
    return () => {
      window.cancelAnimationFrame(frame);
      CSS.highlights.delete("trama-find");
      CSS.highlights.delete("trama-find-current");
    };
  }, [find.open, view, findMatchesList, findIndex, doc.blocks]);

  function openFind() {
    setView("guion");
    const picked = String(window.getSelection?.()?.toString() ?? "");
    setFind((current) => ({
      ...current,
      open: true,
      query: picked && !picked.includes("\n") && picked.length < 80 ? picked : current.query,
      index: 0,
      token: current.token + 1,
    }));
  }
  function closeFind() {
    setFind((current) => ({ ...current, open: false }));
  }
  function stepFind(direction) {
    if (!findMatchesList.length) return;
    setFind((current) => ({ ...current, index: (findIndex + direction + findMatchesList.length) % findMatchesList.length }));
  }
  function replaceCurrentMatch() {
    const match = findMatchesList[findIndex];
    if (!match) return;
    patchDocument((current) => {
      const result = replaceMatch(current.blocks, match, find.replacement);
      return result ? { ...current, blocks: result.blocks } : current;
    });
  }
  function replaceEveryMatch() {
    const total = findMatchesList.length;
    if (!total) return;
    patchDocument((current) => ({ ...current, blocks: replaceAllMatches(current.blocks, find.query, find.replacement, { matchCase: find.matchCase }).blocks }));
    setFileMessage(`Se reemplazaron ${total} coincidencia${total === 1 ? "" : "s"}. Ctrl+Z lo deshace.`);
  }

  const openFindRef = useRef(() => {});
  openFindRef.current = openFind;
  useEffect(() => {
    const onKey = (event) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
      const key = event.key.toLowerCase();
      if (key !== "f" && key !== "h") return;
      event.preventDefault();
      openFindRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const filteredScenes = scenes.filter((scene) =>
    scene.title.toLowerCase().includes(query.toLowerCase()),
  );

  if (embedded.status !== "ready") {
    return (
      <main className="app-shell embedded-state">
        <p className="empty-note" role="status">
          {embedded.status === "loading" ? "Cargando el proyecto…" : embedded.message}
        </p>
      </main>
    );
  }

  const openNoteCount = placedNotes.filter((note) => !note.resolved).length;
  // Mapa del guion en carriles y lo mismo en las tarjetas.
  const scriptMap = buildScriptMap(
    scenes.map((scene) => ({
      id: scene.id,
      label: numbering.get(scene.id)?.label ?? "",
      title: doc.blocks.find((block) => block.id === scene.id)?.shortTitle?.trim() || scene.title,
      eighths: measures.get(scene.id)?.pageEighths ?? 0,
      color: sceneThreads.get(scene.id)?.css ?? null,
      sequence: numbering.get(scene.id)?.sequence,
      sequenceTitle: numbering.get(scene.id)?.sequenceTitle ?? "",
    })),
    { actStarts: actMap, sequences: numberingMode === "sequences" },
  );
  const mapTargets = actTargets(structure.template, scriptMap.pages);
  const cardLanes = {
    acts: scriptMap.acts.map((act, index) => {
      const real = realPages(act);
      const target = mapTargets?.[index];
      return { id: act.id, name: act.name, target: target ? pagesText(target.from, target.to) : "", real: pagesText(real.from, real.to), over: Boolean(target) && real.to > target.to };
    }),
    sequences: scriptMap.sequences.map((sequence) => {
      const real = realPages(sequence);
      return { id: sequence.id, name: sequence.name, scenes: sequence.scenes, real: pagesText(real.from, real.to) };
    }),
  };
  const showMapHere = ["guion", "revisar", "tarjetas"].includes(groupOfView(view));
  // Esquema en la página: ver o no ver, las notas entre líneas dentro de las páginas y los niveles del margen.
  const autoOutline = actMap.size > 0 || [...numbering.values()].some((info) => info.sequenceTitle);
  const outlineOn = outlineChoice ?? autoOutline;
  const renderPages = outlineOn ? insertNoteLines(paginatedBlocks, doc.blocks) : paginatedBlocks;
  const levelMap = outlineOn ? blockLevels(doc.blocks, { actStarts: actMap, sequenceOf: (id) => (numberingMode === "sequences" ? numbering.get(id)?.sequence ?? null : null) }) : null;
  const levelStyleOf = (blockId) => {
    const level = levelMap?.get(blockId);
    if (!level) return null;
    return { act: level.act ? "var(--ink)" : null, sequence: level.sequence ? "var(--etiqueta-ocre)" : null, scene: level.scene ? sceneThreads.get(level.scene)?.css ?? "var(--muted)" : null };
  };
  function toggleOutline() {
    setOutlineChoice(!outlineOn);
  }
  function focusSummary() {
    setOutlineChoice(true);
    if (view !== "guion") goView("guion");
    const id = activeScene?.id;
    setTimeout(() => document.querySelector(`[data-summary-for="${CSS.escape(id ?? "")}"]`)?.focus(), 80);
  }
  function addInlineNote() {
    setOutlineChoice(true);
    if (activeBlock) addBlockAfter(activeBlock.id, "note-line");
  }
  // Historia: los documentos del panel izquierdo y los datos del personaje abierto (Propiedades).
  const historyOpen = groupOfView(view) === "historia";
  const storyDocs = [
    ...STORY_DOCS.map((item) => ({ key: item.key, title: item.title, view: "historia", words: countWords((doc.story ?? {})[item.key] ?? ""), active: view === "historia" && storyDoc === item.key })),
    { key: "personajes", title: "Personajes", view: "personajes", mode: "fichas", words: characters.length, unit: "personajes", active: view === "personajes" && sheetMode === "fichas" },
    { key: "relaciones", title: "Relaciones", view: "personajes", mode: "relaciones", words: (doc.relations?.links ?? []).length, unit: "vínculos", active: view === "personajes" && sheetMode === "relaciones" },
  ];
  function openStoryDoc(entry) {
    if (entry.view === "historia") setStoryDoc(entry.key);
    else setSheetMode(entry.mode);
    goView(entry.view);
  }
  const sheetKey = sheetSelected ? nameKey(sheetSelected) : null;
  const sheetData = sheetKey ? { ...emptySheet(), ...(doc.bible?.[sheetKey] ?? {}) } : null;
  const sheetScenes = sheetSelected ? scenes.filter((scene) => scene.characters.includes(sheetSelected)) : [];
  const sheetCues = sheetSelected && view === "personajes" ? characterCues(doc.blocks, sheetSelected, { numbering }) : [];
  const sheetWords = sheetCues.reduce((total, cue) => total + cue.parts.filter((part) => part.type === "dialogue").reduce((sum, part) => sum + (part.text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? []).length, 0), 0);
  // Dónde estás: página, tiempo (aproximado) y total.
  const durations = sceneDurations(scenes.map((scene) => scene.id), measures);
  const timeInfo = { ...timePosition(doc.blocks, measures, activeBlock?.id), total: durations.total };
  const activePage = Math.max(1, paginatedBlocks.findIndex((page) => page.entries.some((entry) => entry.block.id === activeBlock?.id)) + 1);
  // Ir a una de las cinco vistas (o a una de las internas que agrupan).
  function goView(next) {
    if (next === "versiones") {
      syncEditorBlocks(null);
      setVersionView(null);
    }
    if (next === "escaleta" && outlineMode === "lista") setOutlineMode("tarjetas");
    setView(next);
  }
  function goMain(main) {
    if (main === "guion" || groupOfView(view) !== main) goView(defaultViewOf(main));
  }
  function exportPdfNow() {
    setPdfOptionsOpen(false);
    downloadPdf(getLiveBlocks(), doc.title, {
      watermark,
      revision: doc.revision,
      notes: includeNotesInPdf ? notesForPdf(placedNotes, doc.blocks) : [],
      author: doc.author,
      production: link?.project?.work?.production,
      language: doc.language,
      sceneNumbering: numberingMode,
      numberLock: doc.numberLock,
    });
  }
  const icon = (Icon) => <Icon size={18} />;
  const standalone = !EMBEDDED;
  const numberOptions = [["none", "Sin números"], ["scenes", "Escenas (1, 2, 3…)"], ["sequences", "Escenas y secuencias (1A, 1B…)"]];
  const ribbonTabs = [
    {
      key: "archivo", label: "Archivo", common: true,
      groups: [
        ...(standalone ? [{ name: "Documento", items: [
          { label: "Nuevo", icon: icon(Plus), onClick: createNewDocument, title: "Empezar un guion nuevo" },
          { label: "Abrir o importar", icon: icon(FolderOpen), onClick: openFile, title: "Abrir proyecto (.mordi) o importar guion (.fdx, .fountain)" },
          { label: "Ejemplo «La cena»", icon: icon(BookOpen), onClick: openExample, title: "Abrir un guion de ejemplo" },
        ] }] : []),
        ...(standalone ? [{ name: "Guardar", items: [
          { label: "Guardar", icon: icon(Database), onClick: () => saveFile(), title: "Guardar el proyecto (.mordi): lo abren SET y ORDEN (Ctrl+S)" },
          { label: "Guardar como…", icon: icon(SaveAll), onClick: () => saveFile({ asCopy: true }), title: "Guardar una copia con otro nombre (Ctrl+Mayús+S)" },
        ] }] : []),
        { name: "Exportar", items: [
          { label: "PDF", icon: icon(FileDown), onClick: exportPdfNow },
          { label: "Final Draft (.fdx)", icon: icon(Download), onClick: () => exportAs("fdx") },
          { label: "Fountain", icon: icon(Download), onClick: () => exportAs("fountain") },
          { label: "Texto (.txt)", icon: icon(Download), onClick: () => exportAs("txt") },
        ] },
        { name: "Versiones del guion", items: [
          { label: "Crear versión", icon: icon(Save), onClick: saveDraft, title: "Crear una versión del guion para volver a ella o compararla" },
          { label: "Ver versiones", icon: icon(FileText), onClick: () => goView("versiones") },
        ] },
      ],
    },
    {
      key: "inicio", label: "Inicio",
      groups: [
        { name: "Tipo de bloque", items: BLOCK_TYPES.map((type) => ({ label: labels[type], active: activeBlock?.type === type, onClick: () => setBlockType(type) })) },
        { name: "Nota y etiqueta", items: [
          { label: "Nota", icon: icon(StickyNote), onClick: () => addNote("selection"), title: "Añadir una nota al fragmento seleccionado (Ctrl+Alt+N)" },
          { label: "Etiquetar", icon: icon(Tag), onClick: () => openTagMenu(), title: "Etiquetar el texto seleccionado para el desglose (Ctrl+Alt+E)" },
        ] },
        { name: "Buscar", items: [{ label: "Buscar", icon: icon(Search), active: find.open, onClick: () => (find.open ? closeFind() : openFind()), title: "Buscar y reemplazar (Ctrl+F)" }] },
        { name: "Vistas", items: VIEWS.map((item) => ({ label: item.label, active: groupOfView(view) === item.key, onClick: () => goMain(item.key) })) },
      ],
    },
    {
      key: "edicion", label: "Edición", common: true,
      groups: [
        { name: "Deshacer", items: [
          { label: "Deshacer", icon: icon(Undo2), onClick: () => undoDocumentChange(), title: "Deshacer (Ctrl+Z)" },
          { label: "Rehacer", icon: icon(Redo2), onClick: () => redoDocumentChange(), title: "Rehacer (Ctrl+Y)" },
        ] },
        { name: "Buscar", items: [{ label: "Buscar y reemplazar", icon: icon(Search), onClick: openFind, title: "Buscar y reemplazar (Ctrl+F, Ctrl+H)" }] },
        { name: "Ir a", items: [
          { label: "Ir a una escena", icon: icon(FileText), onClick: () => { setShowLeft(true); setLeftTab("escenas"); goView("guion"); }, title: "Abre la lista de escenas" },
          { label: "Renombrar personaje", icon: icon(Pencil), onClick: () => goView("personajes"), title: "Se renombra en la ficha del personaje" },
        ] },
      ],
    },
    {
      key: "ver", label: "Ver", common: true,
      groups: [
        { name: "Mostrar", items: [
          { label: "Etiquetas", active: showTags, onClick: () => setShowTags((value) => !value), title: "Ver con su color lo etiquetado para el desglose" },
          { label: "Notas en la página", active: noteView !== "none", onClick: () => setNoteView((value) => (value === "none" ? "all" : "none")) },
          { label: "Guías de bloque", icon: showBlockGuides ? icon(Eye) : icon(EyeOff), active: showBlockGuides, onClick: () => setShowBlockGuides((value) => !value), title: "Mostrar u ocultar las etiquetas de bloque" },
          { label: "Esquema en la página", active: outlineOn, onClick: toggleOutline, title: "Acto, secuencia, resumen y notas entre líneas; no se imprimen" },
          { label: "Mapa del guion", active: showMap, onClick: () => setShowMap((value) => !value) },
          { label: "Panel de escenas", active: showLeft, onClick: () => setShowLeft((value) => !value) },
          { label: "Propiedades", active: showRight, onClick: () => setShowRight((value) => !value) },
        ] },
        { name: "Concentración", items: [{ label: "Concentración", icon: icon(Maximize2), onClick: () => toggleFocusMode(true), title: "Solo la página (Ctrl+Mayús+F; Esc para salir)" }] },
      ],
    },
    null,
    {
      key: "insertar", label: "Insertar",
      groups: [
        { name: "Notas", items: [
          { label: "Nota en el texto", icon: icon(StickyNote), onClick: () => addNote("selection"), title: "Ctrl+Alt+N" },
          { label: "Nota en la línea", onClick: () => addNote("line") },
          { label: "Nota en la escena", onClick: () => addNote("scene") },
        ] },
        { name: "Esquema", items: [
          { label: "Resumen de la escena", onClick: focusSummary, title: "Va al resumen de la escena (el de la tarjeta)" },
          { label: "Nota entre líneas", onClick: addInlineNote, title: "No se imprime" },
        ] },
        { name: "Desglose", items: [{ label: "Etiqueta", icon: icon(Tag), onClick: () => openTagMenu(), title: "Ctrl+Alt+E" }] },
      ],
    },
    {
      key: "formato", label: "Formato",
      groups: [
        { name: "Bloques", items: [
          { type: "note", label: "El guion se escribe por bloques: elige el tipo en Inicio o con Tab y Mayús+Tab." },
          { label: "Guías de bloque", icon: showBlockGuides ? icon(Eye) : icon(EyeOff), active: showBlockGuides, onClick: () => setShowBlockGuides((value) => !value) },
        ] },
      ],
    },
    {
      key: "documento", label: "Documento",
      groups: [
        { name: "Numeración", items: [
          { type: "select", label: "Numeración de las escenas", value: numberingMode, options: numberOptions, onChange: setSceneNumbering },
          { label: doc.numberLock ? "Numeración bloqueada" : "Bloquear numeración", active: Boolean(doc.numberLock), onClick: toggleNumberLock, title: "Fija los números actuales: al insertar una escena, las demás no cambian." },
        ] },
        { name: "PDF", items: [
          { label: "Marca de agua y notas", icon: icon(FileDown), onClick: () => setPdfOptionsOpen(true), title: "Opciones del PDF: marca de agua y notas al final" },
        ] },
        ...(EMBEDDED ? [{ name: "Portada", items: [{ type: "text", label: copy.authorLabel, value: doc.author ?? "", placeholder: "—", title: "Guionista: sale en la portada del PDF y se guarda en el proyecto", onChange: (value) => patchDocument((current) => ({ ...current, author: value })) }] }] : []),
        { name: "Idioma", items: [{ label: `Idioma: ${copy.language}`, icon: icon(Languages), onClick: () => patchDocument((current) => ({ ...current, language: current.language === "es" ? "en" : "es" })) }] },
      ],
    },
    {
      key: "herramientas", label: "Herramientas",
      groups: [
        { name: "Análisis", items: [
          { label: "Informes", icon: icon(FileText), onClick: () => goView("informes") },
          { label: "Comparar versiones", icon: icon(FileText), onClick: () => goView("versiones") },
          { label: "Personajes e historia", icon: icon(BookOpen), onClick: () => goView("historia") },
        ] },
      ],
    },
    {
      key: "produccion", label: "Producción",
      groups: [
        { name: "Números de escena", items: [
          { type: "select", label: "Numeración", value: numberingMode, options: numberOptions, onChange: setSceneNumbering },
          { label: doc.numberLock ? "Numeración bloqueada" : "Bloquear numeración", active: Boolean(doc.numberLock), onClick: toggleNumberLock },
        ] },
        { name: "Revisión", items: [
          { label: "Modo revisión", active: Boolean(doc.revision?.on), onClick: () => toggleRevision(!doc.revision?.on), title: "Cada bloque que escribas o cambies quedará marcado con la tanda de color" },
          ...(doc.revision?.on ? [{ type: "select", label: "Tanda", value: doc.revision.current, options: REVISION_COLORS.map((color) => [color.key, color.label]), onChange: setRevisionColor }] : []),
          ...(Object.keys(doc.revision?.marks ?? {}).length > 0 ? [{ label: `Limpiar marcas (${Object.keys(doc.revision.marks).length})`, onClick: clearRevisionMarks }] : []),
        ] },
        { name: "Desglose", items: [
          { label: "Ver el desglose", icon: icon(Tag), onClick: () => goView("desglose") },
          { label: "Etiquetar", onClick: () => openTagMenu() },
        ] },
      ],
    },
    null,
    {
      key: "ayuda", label: "Ayuda", common: true,
      groups: [
        { name: "Aprender", items: standalone ? [{ label: "Ejemplo «La cena»", icon: icon(BookOpen), onClick: openExample }] : [{ type: "note", label: "Las teclas útiles salen en la barra de abajo." }] },
      ],
    },
  ];

  return (
    <main className={`${EMBEDDED ? "app-shell embedded" : "app-shell"}${focusMode ? ` focus-mode${focusDark ? " focus-dark" : ""}` : ""}`}>
      <Ribbon tabs={ribbonTabs} />

      <header className="topbar">
        {EMBEDDED ? <div /> : <div className="brand-cluster">
          <div className="brand-lockup">
            <div className="brand-row">
              <div className="brand-word">TRAMA</div>
              <img
                className="brand-mark"
                src={mordisquitoSlashes}
                alt=""
                aria-hidden="true"
              />
            </div>
            <div className="brand-role">{copy.appRole}</div>
            <div className="brand-byline">{copy.byline}</div>
          </div>
        </div>}

        <div className="header-context">
          <nav className="ms-vistas" aria-label="Vistas del guion">
            {VIEWS.map((item) => (
              <button key={item.key} className={groupOfView(view) === item.key ? "activa" : ""} aria-current={groupOfView(view) === item.key ? "page" : undefined} onClick={() => goMain(item.key)}>
                {item.label}
              </button>
            ))}
          </nav>
          {!EMBEDDED && (
          <div className="document-status">
            <div className="title-row">
              {!EMBEDDED && (
                <label className="title-field">
                  <span>{copy.titleLabel}</span>
                  <input
                    value={doc.title}
                    onChange={(event) =>
                      patchDocument((current) => ({ ...current, title: event.target.value }))
                    }
                  />
                </label>
              )}
              <label className="title-field author-field" title="Guionista: sale en la portada del PDF y se guarda en el proyecto">
                <span>{copy.authorLabel}</span>
                <input
                  value={doc.author ?? ""}
                  placeholder="—"
                  onChange={(event) =>
                    patchDocument((current) => ({ ...current, author: event.target.value }))
                  }
                />
              </label>
              <div className={unsavedInFile ? "save-line unsaved" : "save-line"} title={EMBEDDED ? "Se guarda solo en el proyecto" : link ? "Archivo de proyecto" : "Solo en este navegador"}>
                <Save size={13} />
                {EMBEDDED
                  ? `Proyecto · ${link?.savedAt ? `guardado ${link.savedAt}` : "al día"}`
                  : link
                  ? `${link.fileName}${link.readOnly ? " · solo lectura" : unsavedInFile ? " · cambios sin guardar" : link.savedAt ? ` · guardado ${link.savedAt}` : " · sin cambios"}`
                  : `En este navegador · ${doc.savedAt || "--:--"}`}
              </div>
            </div>
            {fileMessage && (
              <div className="file-message" role="status" title="Clic para cerrar" onClick={() => setFileMessage("")}>
                {fileMessage}
              </div>
            )}
          </div>
          )}
        </div>

        <div className="top-actions">
          <input
            ref={fileInputRef}
            className="visually-hidden"
            type="file"
            accept=".mordi,.mordisquito,.json,.fdx,.fountain"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) loadFile(file);
            }}
          />
          {!EMBEDDED && (
            <button
              className="quiet-button"
              title="Guardar el proyecto (.mordi): lo abren SET y ORDEN (Ctrl+S)"
              onClick={() => saveFile()}
            >
              <Database size={16} />
              <span className="btn-label">Guardar</span>
            </button>
          )}
          <div className="pdf-options">
            <button
              className={pdfOptionsOpen ? "icon-button active" : "icon-button"}
              aria-haspopup="true"
              aria-expanded={pdfOptionsOpen}
              aria-label="Opciones del PDF"
              title="Opciones del PDF: notas y marca de agua"
              onClick={() => setPdfOptionsOpen((open) => !open)}
            >
              <ChevronDown size={16} />
            </button>
            {pdfOptionsOpen && (
              <div className="pdf-popover" role="dialog" aria-label="Opciones del PDF" onKeyDown={(event) => event.key === "Escape" && setPdfOptionsOpen(false)}>
                {(doc.notes ?? []).length > 0 && (
                  <label className="pdf-notes-toggle" title="Poner las notas al final del PDF, con su página y su escena">
                    <input type="checkbox" checked={includeNotesInPdf} onChange={(event) => setIncludeNotesInPdf(event.target.checked)} />
                    <span>Con notas</span>
                  </label>
                )}
                <label className="pdf-watermark">
                  <span>Marca de agua (opcional)</span>
                  <input value={watermark} maxLength={80} placeholder="Copia para Festival de Málaga · Ana Gil" onChange={(event) => setWatermark(event.target.value)} />
                  <small>En diagonal y en gris claro, en todas las páginas menos la portada. No se guarda.</small>
                </label>
              </div>
            )}
          </div>
          <button className="primary-button" onClick={exportPdfNow}>
            <FileDown size={16} />
            {copy.exportPdf}
          </button>
        </div>
      </header>

      <div className="map-slot">
        {showMapHere && !focusMode && (
          <ScriptMap
            map={scriptMap}
            totalText={formatClock(durations.total)}
            cursor={cursorPercent(scriptMap, doc.blocks, activeBlock?.id)}
            activeId={activeScene?.id}
            open={showMap}
            onToggle={() => setShowMap((value) => !value)}
            onGo={(sceneId) => {
              if (view !== "guion") goView("guion");
              focusScene(sceneId);
            }}
          />
        )}
      </div>

      <section
        className={`workspace${resizePanel ? " resizing" : ""}${showLeft ? "" : " no-left"}${showRight ? "" : " no-right"}`}
        style={{
          "--left-sidebar-width": `${panelWidths.left}px`,
          "--right-sidebar-width": `${panelWidths.right}px`,
        }}
      >
        {showLeft && historyOpen && (
        <aside className="sidebar left-sidebar">
          <div className="side-tabs"><span className="side-title">Historia</span></div>
          <div className="story-doc-list" role="list" aria-label="Documentos de la historia">
            {storyDocs.map((entry) => (
              <button key={entry.key} role="listitem" className={entry.active ? "story-doc active" : "story-doc"} aria-current={entry.active ? "page" : undefined} onClick={() => openStoryDoc(entry)}>
                <strong>{entry.title}</strong>
                <small>{entry.unit ? `${entry.words} ${entry.unit}` : entry.words ? `${entry.words} palabras` : "Vacío"}</small>
              </button>
            ))}
          </div>
        </aside>
        )}
        {showLeft && !historyOpen && (
        <aside className="sidebar left-sidebar">
          <div className="side-tabs" role="tablist" aria-label="Panel izquierdo">
            {[["escenas", "Escenas"], ["personajes", "Personajes"], ["lugares", "Lugares"], ["notas", `Notas${openNoteCount ? ` (${openNoteCount})` : ""}`]].map(([key, text]) => (
              <button key={key} role="tab" aria-selected={leftTab === key} className={leftTab === key ? "active" : ""} onClick={() => setLeftTab(key)}>
                {text}
              </button>
            ))}
          </div>

          {leftTab === "escenas" && (
            <>
              <label className="search-field">
                <Search size={15} />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={copy.search}
                />
              </label>

              <div className="scene-list">
                {filteredScenes.map((scene) => {
                  const shortTitle = doc.blocks.find((block) => block.id === scene.id)?.shortTitle?.trim() ?? "";
                  const first = firstAction(doc.blocks, scene.id);
                  const notesHere = openNotesByScene.get(scene.id) ?? 0;
                  return (
                  <Fragment key={scene.id}>
                    {actMap.get(scene.id) && <div className="act-header">{actMap.get(scene.id)}</div>}
                    {sequenceLabel(numbering.get(scene.id), numberingMode) && (
                      <div className="sequence-header">{sequenceLabel(numbering.get(scene.id), numberingMode)}</div>
                    )}
                    <button
                      className={`scene-row ${scene.id === activeScene?.id ? "active" : ""}`}
                      onClick={() => {
                        if (view !== "guion") goView("guion");
                        focusScene(scene.id);
                      }}
                    >
                      <span className="scene-number">{numbering.get(scene.id)?.label ?? scene.number}</span>
                      <span className="scene-body">
                        <span className="scene-top">
                          <strong className={shortTitle ? "scene-short" : "scene-heading-title"}>{sceneThreads.get(scene.id) && <i className="thread-dot first" style={{ background: sceneThreads.get(scene.id).css }} title={sceneThreads.get(scene.id).name || "Trama"} />}{shortTitle || scene.title}</strong>
                          <em className="scene-time" title="Duración aproximada">{formatClock(durations.per.get(scene.id) ?? 0)}</em>
                        </span>
                        {shortTitle && <small className="scene-heading-line">{scene.title}</small>}
                        {first && <small className="scene-first">{first}</small>}
                        <small>
                          Pág. {measures.get(scene.id)?.pageRange || 1} · {formatEighths(measures.get(scene.id)?.pageEighths)}{notesHere > 0 ? ` · ${notesHere} ${notesHere === 1 ? "nota" : "notas"}` : ""}
                        </small>
                      </span>
                    </button>
                  </Fragment>
                  );
                })}
              </div>
              <div className="scene-total">
                <span>Duración total</span>
                <b>{formatClock(timeInfo.total)}</b>
              </div>
            </>
          )}

          {leftTab === "personajes" && (
            <div className="character-list">
              {characters.length === 0 ? (
                <p className="empty-note">Los personajes aparecerán al escribirlos.</p>
              ) : (
                characters.map((character) => (
                  <div className="character-row" key={character.name}>
                    <span>{character.name}</span>
                    <small>{character.count}</small>
                  </div>
                ))
              )}
            </div>
          )}

          {leftTab === "lugares" && (
            <div className="location-list">
              {locations.length === 0 ? (
                <p className="empty-note">Las localizaciones saldrán de los encabezados.</p>
              ) : (
                locations.map((location) => (
                  <div className="location-row" key={location.name}>
                    <span>{location.name}</span>
                    <small>{location.scenes.length} esc.</small>
                  </div>
                ))
              )}
            </div>
          )}

          {leftTab === "notas" && (
            <div className="side-notes">
              {placedNotes.length === 0 ? (
                <p className="empty-note">Aún no hay notas. Selecciona un fragmento y pulsa Ctrl+Alt+N.</p>
              ) : (
                placedNotes.map((note) => (
                  <button key={note.id} className={note.resolved ? "side-note resolved" : "side-note"} disabled={!note.place} onClick={() => { goView("guion"); goToNote(note); }}>
                    <small>{note.page ? `Pág. ${note.page}` : "Sin sitio"}{note.resolved ? " · resuelta" : ""}</small>
                    <span>{note.body || "Nota vacía"}</span>
                  </button>
                ))
              )}
            </div>
          )}
        </aside>
        )}

        {showLeft && <div
          className="resize-handle left-resize-handle"
          role="separator"
          aria-label="Ajustar panel izquierdo"
          aria-orientation="vertical"
          onPointerDown={(event) => {
            event.preventDefault();
            setResizePanel({ side: "left" });
          }}
        />}

        <section className="editor-stage" aria-label="Editor de guion" ref={stageRef} data-margin={hasMarginNotes ? "1" : "0"} data-view={view}>
          {SUB_VIEWS[groupOfView(view)] && (
            <div className="floating-tools" role="tablist" aria-label="Partes de la vista">
              {SUB_VIEWS[groupOfView(view)].map(([key, text]) => (
                <button key={key} role="tab" aria-selected={view === key} className={view === key ? "tool-tab active" : "tool-tab"} onClick={() => goView(key)}>
                  {text}{key === "notas" && openNoteCount ? ` (${openNoteCount})` : ""}
                </button>
              ))}
            </div>
          )}
          {view === "guion" && !focusMode && (
            <div className="floating-tools" role="toolbar" aria-label="Herramientas sobre la página">
              <button className="tool-tab icon-tab" title="Deshacer (Ctrl+Z)" aria-label="Deshacer" onMouseDown={(event) => event.preventDefault()} onClick={() => undoDocumentChange()}>
                <Undo2 size={15} />
              </button>
              <select className="float-type" value={activeBlock?.type ?? "action"} onChange={(event) => setBlockType(event.target.value)} aria-label="Tipo de bloque" title={`Tipo de bloque (${shortcutModifier()}+0…9)`}>
                {NUMBERED_TYPES.map((type, index) => <option key={type} value={type}>{index} · {labels[type]}</option>)}
              </select>
              <button className={find.open ? "tool-tab active icon-tab" : "tool-tab icon-tab"} title="Buscar y reemplazar (Ctrl+F)" aria-label="Buscar y reemplazar" onClick={() => (find.open ? closeFind() : openFind())}>
                <Search size={15} />
              </button>
              <button className="tool-tab icon-tab" title="Añadir una nota al fragmento seleccionado (Ctrl+Alt+N)" aria-label="Añadir una nota" onMouseDown={(event) => event.preventDefault()} onClick={() => addNote("selection")}>
                <StickyNote size={15} />
              </button>
              <button className="tool-tab icon-tab" title="Etiquetar el texto seleccionado para el desglose (Ctrl+Alt+E)" aria-label="Etiquetar para el desglose" onMouseDown={(event) => event.preventDefault()} onClick={() => openTagMenu()}>
                <Tag size={15} />
              </button>
              <button className={outlineOn ? "tool-tab active" : "tool-tab"} title="Ver u ocultar el esquema dentro de la página (acto, secuencia, resumen y notas entre líneas; no se imprime)" aria-pressed={outlineOn} onClick={toggleOutline}>Esquema</button>
              <button className="tool-tab icon-tab" title="Modo concentración (Ctrl+Mayús+F; Esc para salir)" aria-label="Modo concentración" onClick={() => toggleFocusMode(true)}>
                <Maximize2 size={15} />
              </button>
            </div>
          )}

          {focusMode && (
            <div className="focus-controls" role="toolbar" aria-label="Modo concentración">
              <button className="icon-button" title={focusDark ? "Modo claro" : "Modo oscuro"} aria-label={focusDark ? "Modo claro" : "Modo oscuro"} aria-pressed={focusDark} onClick={toggleFocusDark}>
                {focusDark ? <Sun size={16} /> : <Moon size={16} />}
              </button>
              <button className="quiet-button" title="Salir del modo concentración (Esc)" onClick={() => toggleFocusMode(false)}>
                <X size={15} />
                Salir
              </button>
            </div>
          )}

          {find.open && view === "guion" && (
            <FindBar
              find={find}
              total={findMatchesList.length}
              focusToken={find.token}
              onChange={(patch) => setFind((current) => ({ ...current, ...patch }))}
              onStep={stepFind}
              onReplace={replaceCurrentMatch}
              onReplaceAll={replaceEveryMatch}
              onClose={closeFind}
            />
          )}

          {view === "versiones" && (
            versionData ? (
              <VersionViewer {...versionData} onBack={() => { setVersionView(null); setView("guion"); }} />
            ) : (
              <VersionsPanel
                drafts={drafts}
                current={{ pages: pageCount, scenes: scenes.length }}
                onSave={saveDraft}
                onView={(id) => setVersionView({ mode: "view", draftId: id })}
                onCompare={(id, otherId) => {
                  syncEditorBlocks(null);
                  setVersionView({ mode: "compare", draftId: id, otherId });
                }}
                onRecover={recoverDraft}
                onRename={renameDraft}
                onDelete={deleteDraft}
              />
            )
          )}

          {view === "desglose" && (
            <TagsPanel
              groups={tagGroups.groups}
              orphans={tagGroups.orphans}
              labels={sceneLabels}
              showTags={showTags}
              onShowTags={setShowTags}
              onGo={goToTag}
              onRemove={removeTag}
            />
          )}

          {tagMenu && (
            <TagMenu
              key={`${tagMenu.mode}-${tagMenu.blockId}-${tagMenu.start}`}
              menu={tagMenu}
              characters={(() => {
                const list = charactersOfScene(tagMenu.sceneId);
                const own = tagMenu.draft.character;
                return own && !list.some((item) => item.key === own) ? [...list, { key: own, name: characters.find((character) => nameKey(character.name) === own)?.name ?? own }] : list;
              })()}
              othersCount={tagMenuOthers}
              onSubmit={submitTag}
              onRemove={() => removeTag(tagMenu.tag.id)}
              onClose={() => setTagMenu(null)}
            />
          )}

          {view === "historia" && (
            <StoryPanel
              current={storyDoc}
              onCurrent={setStoryDoc}
              hideTabs
              story={{ ...emptyStory(), ...(doc.story ?? {}) }}
              scenesCount={scenes.length}
              onChange={updateStory}
              onInclude={setStoryInclude}
              onStartTreatment={startTreatment}
              onExportPdf={exportStoryPdf}
              watermark={watermark}
              onWatermark={setWatermark}
            />
          )}

          {view === "escaleta" && (
            <div className="outline-mode" role="group" aria-label="Cómo ver la escaleta">
              <button className={outlineMode === "lista" ? "tool-tab active" : "tool-tab"} onClick={() => setOutlineMode("lista")}>Lista</button>
              <button className={outlineMode === "tarjetas" ? "tool-tab active" : "tool-tab"} onClick={() => setOutlineMode("tarjetas")}>Tarjetas</button>
              <button className={outlineMode === "tiempo" ? "tool-tab active" : "tool-tab"} onClick={() => setOutlineMode("tiempo")}>Línea de tiempo</button>
            </div>
          )}

          {view === "escaleta" && (
            <details className="structure-details">
              <summary>Estructura{structure.template ? `: ${STRUCTURE_OPTIONS.find((option) => option.key === structure.template)?.label ?? ""}` : " (sin plantilla)"}</summary>
            <StructurePanel
              structure={structure}
              beats={beatList}
              scenes={structureScenes}
              map={structMap}
              onTemplate={(template) => patchStructure((current) => setTemplate(current, template))}
              onBeat={(key, sceneId) => patchStructure((current) => setBeatScene(current, key, sceneId))}
              onAddCustom={() => patchStructure((current) => addCustomBeat(current, "Momento nuevo"))}
              onRenameBeat={(id, name) => patchStructure((current) => renameCustomBeat(current, id, name))}
              onRemoveBeat={(id) => patchStructure((current) => removeCustomBeat(current, id))}
              onOpenScene={openCard}
            />
            </details>
          )}

          {view === "escaleta" && outlineMode === "tiempo" && (
            <TimelineView
              scenes={timelineScenes}
              built={timelineBuilt}
              wouldBeFlashback={timelineWould}
              canMove={(id) => canMoveInStory(timelineScenes, timeline, id)}
              onOpen={openCard}
              onMove={(id, direction) => patchTimeline((current) => moveInStory(timelineScenes, current, id, direction))}
              onFlashback={(id, isFlashback) => patchTimeline((current) => setFlashback(current, id, isFlashback))}
              onSetDay={(id, day) => updateBlock(id, { storyDay: day })}
            />
          )}

          {view === "escaleta" && outlineMode === "tarjetas" && (
            <CardsBoard
              items={cardItems}
              beats={beatList}
              onBeat={(key, sceneId) => patchStructure((current) => setBeatScene(current, key, sceneId))}
              threads={threads}
              filter={threadFilter}
              grouped={numberingMode === "sequences"}
              onFilter={setThreadFilter}
              onCardChange={updateCard}
              onTitleChange={updateCardTitle}
              onMove={moveCard}
              onNew={newCard}
              lanes={cardLanes}
              selectedId={activeScene?.id ?? null}
              onSelect={(id) => focusBlock(id, "start")}
              onOpen={openCard}
              onThreads={(next) => patchDocument((current) => ({ ...current, threads: next, cards: Object.fromEntries(Object.entries(current.cards ?? {}).map(([id, card]) => [id, next.some((thread) => thread.id === card.threadId) ? card : { ...card, threadId: null }])) }))}
              onPrint={printCards}
              onUndo={() => undoDocumentChange()}
            />
          )}

          {view === "informes" && report && (
            <ReportsPanel
              report={report}
              onExportPdf={exportReportsPdf}
              onOpenScene={(sceneId) => {
                setView("guion");
                focusScene(sceneId);
              }}
            />
          )}

          {view === "notas" && (
            <NotesPanel
              notes={placedNotes}
              filter={noteFilter}
              includeInPdf={includeNotesInPdf}
              onFilter={setNoteFilter}
              onIncludeInPdf={setIncludeNotesInPdf}
              onResolve={(id, resolved) => updateNote(id, { resolved })}
              onGo={goToNote}
              onAddForScene={() => addNote("scene")}
              onAddForLine={() => addNote("line")}
            />
          )}

          {view === "escaleta" && outlineMode === "lista" && (
            <ol className="outline" aria-label="Escaleta">
              {scenes.length === 0 && <li className="empty-note">La escaleta aparecerá al escribir encabezados de escena.</li>}
              {scenes.map((scene) => {
                const measure = measures.get(scene.id);
                const heading = doc.blocks.find((block) => block.id === scene.id);
                const summary = firstAction(doc.blocks, scene.id);
                return (
                  <li key={scene.id}>
                    {actMap.get(scene.id) && <div className="act-break" role="separator">{actMap.get(scene.id)}</div>}
                    {sequenceLabel(numbering.get(scene.id), numberingMode) && (
                      <div className="sequence-header outline">{sequenceLabel(numbering.get(scene.id), numberingMode)}</div>
                    )}
                    <button
                      className="outline-row"
                      onClick={() => {
                        setView("guion");
                        focusScene(scene.id);
                      }}
                    >
                      <span className="outline-code">{numbering.get(scene.id)?.label}{sceneThreads.get(scene.id) && <i className="thread-dot" style={{ background: sceneThreads.get(scene.id).css }} title={sceneThreads.get(scene.id).name || "Trama"} />}</span>
                      <span className="outline-body">
                        <strong>{scene.title}</strong>
                        {(beatNamesMap.get(scene.id) ?? []).length > 0 && (
                          <span className="beat-chips">{beatNamesMap.get(scene.id).map((name) => <em key={name} className="beat-chip">{name}</em>)}</span>
                        )}
                        <span className={summary ? "outline-summary" : "outline-summary empty"}>{summary || "Sin acción todavía"}</span>
                        <small>
                          {[
                            heading?.storyDay ? `Día ${heading.storyDay}` : null,
                            `${formatEighths(measure?.pageEighths)} pág.`,
                            scene.characters.join(", ") || null,
                          ].filter(Boolean).join(" · ")}
                        </small>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          )}

          {view === "personajes" && (
            <CharacterSheets
              selected={sheetSelected}
              onSelect={setSheetSelected}
              mode={sheetMode}
              onMode={setSheetMode}
              characters={characters}
              scenes={scenes}
              numbering={numbering}
              bible={doc.bible ?? {}}
              candidates={candidates}
              ignoredNames={doc.ignoredNames ?? []}
              knownOnly={new Set(characters.filter((character) => character.count === 0).map((character) => nameKey(character.name)))}
              onConfirmCandidate={confirmCandidate}
              onIgnoreCandidate={ignoreCandidate}
              onRestoreCandidate={restoreCandidate}
              onUpdate={updateSheet}
              onRename={renameCharacter}
              mentionCount={(name) => countMentions(doc.blocks, name)}
              relations={doc.relations ?? emptyRelations()}
              onRelations={(next, options) => patchDocument((current) => ({ ...current, relations: next }), options)}
              onExportRelations={exportRelationsPdf}
              cuesFor={(name) => characterCues(doc.blocks, name, { numbering })}
              onEditPart={(id, type, text, final) => updateBlock(id, { text: final ? normalizeTextForType(type, text) : text })}
              onOpenBlock={(id) => {
                setView("guion");
                focusBlock(id, "start");
              }}
              onOpenScene={(sceneId) => {
                setView("guion");
                focusScene(sceneId);
              }}
            />
          )}

          <div className={hasMarginNotes ? "screenplay-pages has-notes" : "screenplay-pages"} aria-label="Paginas A4 del guion" hidden={view !== "guion"}>
            {renderPages.map((page, pageIndex) => (
              <article
                key={pageIndex}
                className={showBlockGuides ? "screenplay-page" : "screenplay-page hide-guides"}
              >
                <div
                  className="page-editor"
                  onContextMenu={(event) => {
                    if (getEditorSelection(event.currentTarget)) {
                      event.preventDefault();
                      openTagMenu({ left: event.clientX, top: event.clientY + 6, anchorTop: event.clientY });
                    }
                  }}
                  contentEditable
                  suppressContentEditableWarning
                  spellCheck
                  onInput={(event) => {
                    schedulePersist();
                    refreshSuggestions(event.currentTarget);
                  }}
                  onBlur={(event) => {
                    setSuggest(null);
                    syncEditorBlocks(event.currentTarget, true);
                  }}
                  onKeyDown={handleKeyDown}
                  onPaste={handlePaste}
                  onCopy={(event) => handleCopyOrCut(event, false)}
                  onCut={(event) => handleCopyOrCut(event, true)}
                  onDrop={(event) => event.preventDefault()}
                  onDragStart={(event) => event.preventDefault()}
                  onKeyUp={(event) => updateActiveBlockFromSelection(event.currentTarget)}
                  onClick={(event) => {
                    handleEditorClick(event);
                    openTagFromClick(event);
                  }}
                  onMouseUp={(event) => updateActiveBlockFromSelection(event.currentTarget)}
                >
                  {page.entries.map(({ block, before, from, to, more, contCue }) => (
                    <Fragment key={block.id + ":" + from}>
                    {outlineOn && block.type === "scene-heading" && from === 0 && (
                      <>
                        {actMap.get(block.id) && <OutlineAct text={actRowText(actMap.get(block.id), beatNamesMap.get(block.id) ?? [])} />}
                        {numberingMode === "sequences" && numbering.get(block.id)?.startsSequence && (
                          <OutlineSequence
                            label={`SEC. ${numbering.get(block.id).sequence}`}
                            title={numbering.get(block.id).sequenceTitle ?? ""}
                            onChange={(text) => updateSceneMeta(numbering.get(block.id).firstSceneId ?? block.id, { sequenceTitle: text })}
                          />
                        )}
                      </>
                    )}
                    <ScreenplayBlock
                      levels={outlineOn ? levelStyleOf(block.id) : null}
                      block={block}
                      before={before}
                      fragment={{ from, to, more, contCue }}
                      sceneCode={block.type === "scene-heading" ? numbering.get(block.id)?.label : null}
                      noteMarks={noteMarks.get(block.id)}
                      revisionColor={doc.revision?.marks?.[block.id] ?? null}
                      label={block.dual && block.type === "character" ? `${labels[block.type]} ⇄ doble` : labels[block.type]}
                      active={block.id === doc.activeId}
                      suggestion={suggest?.blockId === block.id ? suggest : null}
                      onPickSuggestion={(item) => acceptSuggestion(block.id, item)}
                      setRef={(node) => {
                        if (node) blockRefs.current.set(block.id, node);
                        else blockRefs.current.delete(block.id);
                      }}
                    />
                    {outlineOn && block.type === "scene-heading" && from === 0 && (
                      <OutlineSummary
                        sceneId={block.id}
                        value={cardOf(doc.cards, { id: block.id, title: block.text }, doc.blocks).summary}
                        placeholder={firstAction(doc.blocks, block.id) || "Resumen de la escena"}
                        onChange={(text) => updateCard(block.id, { summary: text })}
                      />
                    )}
                    </Fragment>
                  ))}
                </div>
                <span className="page-number">{pageIndex + 1}.</span>
                {hasMarginNotes && (marginLayout.get(pageIndex)?.length ?? 0) > 0 && (
                  <MarginNotes
                    items={marginLayout.get(pageIndex).map(({ id, top }) => ({ note: visibleNoteList.find((note) => note.id === id), top })).filter((item) => item.note)}
                    activeId={activeNoteId}
                    focusId={noteFocusId}
                    onOpen={openNote}
                    onClose={closeNote}
                    onChange={updateNote}
                    onDelete={deleteNote}
                  />
                )}
              </article>
            ))}
          </div>
          {view === "guion" && !focusMode && placedNotes.length > 0 && (
            <div className="note-nav" role="group" aria-label="Repasar las notas">
              <button className="quiet-button" onClick={() => stepToNote(-1)} disabled={!visibleNoteList.length} title="Nota anterior (Ctrl+Alt+↑)">
                <ChevronUp size={14} />
                Nota anterior
              </button>
              <span className="note-nav-count" aria-live="polite">
                {activeNoteIndex >= 0 ? activeNoteIndex + 1 : "–"} / {visibleNoteList.length}
              </span>
              <button className="quiet-button" onClick={() => stepToNote(1)} disabled={!visibleNoteList.length} title="Nota siguiente (Ctrl+Alt+↓)">
                Nota siguiente
                <ChevronDown size={14} />
              </button>
              <select value={noteView} onChange={(event) => setNoteView(event.target.value)} aria-label="Qué notas se ven en la página">
                <option value="all">Todas las notas</option>
                <option value="pending">Solo pendientes</option>
                <option value="none">Ocultar las notas</option>
              </select>
            </div>
          )}
        </section>

        {showRight && <div
          className="resize-handle right-resize-handle"
          role="separator"
          aria-label="Ajustar panel derecho"
          aria-orientation="vertical"
          onPointerDown={(event) => {
            event.preventDefault();
            setResizePanel({ side: "right" });
          }}
        />}

        {showRight && historyOpen && (
        <aside className="sidebar right-sidebar">
          <PanelHeader title="Propiedades" number="03" />
          {view === "personajes" && sheetMode === "fichas" && sheetSelected ? (
            <div className="metadata-box character-props">
              <strong>{sheetSelected}</strong>
              <div className="scene-meta-fields">
                <label>
                  <span>Rol</span>
                  <select value={sheetData.role ?? ""} onChange={(event) => updateSheet(sheetKey, "role", event.target.value)}>
                    <option value="">Sin rol</option>
                    <option value="protagonista">Protagonista</option>
                    <option value="principal">Principal</option>
                    <option value="secundario">Secundario</option>
                    <option value="pequena-parte">Pequeña parte</option>
                  </select>
                </label>
                <label>
                  <span>Edad</span>
                  <input value={sheetData.age ?? ""} placeholder="30" onChange={(event) => updateSheet(sheetKey, "age", event.target.value)} />
                </label>
                <div className="wide character-color" role="group" aria-label="Color del personaje">
                  <span>Color</span>
                  <div className="thread-colors">
                    {THREAD_COLORS.map((color) => (
                      <button key={color.key} className={sheetData.color === color.key ? "thread-swatch active" : "thread-swatch"} style={{ background: color.css }} title={color.label} aria-label={color.label} aria-pressed={sheetData.color === color.key} onClick={() => updateSheet(sheetKey, "color", sheetData.color === color.key ? "" : color.key)} />
                    ))}
                  </div>
                </div>
              </div>
              <dl>
                <div>
                  <dt>Primera aparición</dt>
                  <dd>{sheetScenes[0] ? <button className="link-button" onClick={() => { goView("guion"); focusScene(sheetScenes[0].id); }}>{numbering.get(sheetScenes[0].id)?.label ? `ESC. ${numbering.get(sheetScenes[0].id).label} · ` : ""}{sheetScenes[0].title}</button> : "--"}</dd>
                </div>
                <div>
                  <dt>Escenas</dt>
                  <dd>{sheetScenes.length}</dd>
                </div>
                <div>
                  <dt>Réplicas</dt>
                  <dd>{sheetCues.length}</dd>
                </div>
                <div>
                  <dt>Palabras</dt>
                  <dd>{sheetWords}</dd>
                </div>
              </dl>
            </div>
          ) : (
            <div className="ms-vacio">
              <h2>Nada que enseñar todavía</h2>
              <p>{view === "personajes" ? "Abre un personaje en Fichas para ver aquí su rol, su color y su primera aparición." : "Elige Personajes para ver los datos de cada personaje."}</p>
            </div>
          )}
        </aside>
        )}
        {showRight && !historyOpen && (
        <aside className="sidebar right-sidebar">
          <PanelHeader title="Propiedades" number="03" />
          <div className="metadata-box">
            <strong>{activeScene ? `${numbering.get(activeScene.id)?.label ? `ESC. ${numbering.get(activeScene.id).label} · ` : ""}${activeHeading?.shortTitle?.trim() || activeScene.title}` : "Sin escena"}</strong>
            {activeHeading && (
              <div className="scene-meta-fields">
                <label className="wide">
                  <span>Título corto</span>
                  <input
                    value={activeHeading.shortTitle ?? ""}
                    placeholder="Opcional: «Lucía espera»"
                    onChange={(event) => updateSceneMeta(activeHeading.id, { shortTitle: event.target.value })}
                  />
                </label>
                <div className="wide scene-heading-line">
                  <span>Encabezado</span>
                  <b>{activeScene?.title}</b>
                </div>
                <label>
                  <span>Día de ficción</span>
                  <input
                    value={activeHeading.storyDay ?? ""}
                    placeholder="1"
                    onChange={(event) => updateSceneMeta(activeHeading.id, { storyDay: event.target.value })}
                  />
                </label>
                <label>
                  <span>Trama</span>
                  <select value={doc.cards?.[activeHeading.id]?.threadId ?? ""} onChange={(event) => updateCard(activeHeading.id, { threadId: event.target.value || null })} disabled={threads.length === 0} title={threads.length === 0 ? "Las tramas se crean en la vista Tarjetas" : undefined}>
                    <option value="">Sin trama</option>
                    {threads.map((thread) => <option key={thread.id} value={thread.id}>{thread.name || "Trama"}</option>)}
                  </select>
                </label>
                <label className="wide">
                  <span>Resumen (el de la tarjeta)</span>
                  <textarea
                    rows={3}
                    value={activeCard?.summary ?? ""}
                    placeholder={firstAction(doc.blocks, activeHeading.id) || "Resumen de la escena"}
                    onChange={(event) => updateCard(activeHeading.id, { summary: event.target.value })}
                  />
                </label>
                <label>
                  <span>Estado</span>
                  <select value={activeCard?.status ?? ""} onChange={(event) => updateCard(activeHeading.id, { status: event.target.value })}>
                    <option value="">Sin estado</option>
                    {CARD_STATUSES.map((status) => <option key={status.key} value={status.key}>{status.label}</option>)}
                  </select>
                </label>
                {beatList.length > 0 && (
                  <label>
                    <span>Momento</span>
                    <select value="" onChange={(event) => event.target.value && patchStructure((current) => setBeatScene(current, event.target.value, activeHeading.id))} aria-label="Poner un momento de la estructura en esta escena">
                      <option value="">{(beatNamesMap.get(activeHeading.id) ?? []).join(", ") || "Ninguno"}</option>
                      {beatList.map((beat) => <option key={beat.id} value={beat.key}>{beat.name}{beat.sceneId === activeHeading.id ? " ✓" : ""}</option>)}
                    </select>
                  </label>
                )}
                {numberingMode === "sequences" && (
                <label className="sequence-join wide" title="Agrupa esta escena con la anterior en una misma secuencia: 2A, 2B, 2C…">
                  <input
                    type="checkbox"
                    checked={!activeNumber?.startsSequence}
                    disabled={activeSceneIndex <= 0 || Boolean(doc.numberLock)}
                    onChange={(event) =>
                      updateSceneMeta(activeHeading.id, { joinPrevious: event.target.checked, sequence: "", letter: "" })
                    }
                  />
                  <span>Sigue la secuencia anterior</span>
                </label>
                )}
                {numberingMode === "sequences" && (
                <label className="wide">
                  <span>{activeNumber ? `Título de la secuencia ${activeNumber.sequence}` : "Título de la secuencia"}</span>
                  <input
                    value={activeNumber?.sequenceTitle ?? ""}
                    placeholder="Opcional: «El robo»"
                    onChange={(event) => updateSceneMeta(activeNumber?.firstSceneId ?? activeHeading.id, { sequenceTitle: event.target.value })}
                  />
                </label>
                )}
                {numberingMode === "sequences" && !doc.numberLock && (
                <details className="wide manual-numbering">
                  <summary>Numeración a mano</summary>
                  <div className="manual-fields">
                    <label>
                      <span>Secuencia</span>
                      <input
                        value={activeHeading.sequence ?? ""}
                        placeholder={activeNumber?.sequence}
                        inputMode="numeric"
                        onChange={(event) => updateSceneMeta(activeHeading.id, { sequence: event.target.value.trim() })}
                      />
                    </label>
                    <label>
                      <span>Letra</span>
                      <input
                        value={activeHeading.letter ?? ""}
                        placeholder={activeNumber?.letter}
                        maxLength={2}
                        onChange={(event) => updateSceneMeta(activeHeading.id, { letter: event.target.value.trim().toUpperCase() })}
                      />
                    </label>
                  </div>
                </details>
                )}
              </div>
            )}
            <dl>
              <div>
                <dt>Personajes</dt>
                <dd>{activeScene?.characters?.join(", ") || "--"}</dd>
              </div>
              <div>
                <dt>Páginas</dt>
                <dd>{measures.get(activeScene?.id)?.pageRange || 1} · {formatEighths(measures.get(activeScene?.id)?.pageEighths)} pág.</dd>
              </div>
              <div>
                <dt>Duración</dt>
                <dd>{formatClock(durations.per.get(activeScene?.id) ?? 0)}</dd>
              </div>
              <div>
                <dt>Localización</dt>
                <dd>{activeScene?.location || "--"}</dd>
              </div>
              <div>
                <dt>Momento</dt>
                <dd>{activeScene?.time || "--"}</dd>
              </div>
            </dl>
          </div>

          <div className="block-column-head">
            <PanelHeader title="Escribiendo" number="04" compact />
            <label className="shortcuts-toggle">
              <input type="checkbox" checked={showShortcuts} onChange={(event) => setShowShortcuts(event.target.checked)} />
              <span>Mostrar atajos</span>
            </label>
          </div>
          <div className={showShortcuts ? "block-list" : "block-list no-shortcuts"} role="listbox" aria-label="Tipo de bloque">
            {NUMBERED_TYPES.map((type, index) => (
              <button
                key={type}
                role="option"
                aria-selected={activeBlock?.type === type}
                className={activeBlock?.type === type ? "block-option active" : "block-option"}
                onClick={() => setBlockType(type)}
              >
                <span className="block-key">{index}</span>
                {labels[type]}
                <span className="block-shortcut">{shortcutModifier()}+{index}</span>
              </button>
            ))}
            <button
              role="option"
              aria-selected={activeBlock?.type === "cast"}
              className={activeBlock?.type === "cast" ? "block-option active" : "block-option"}
              onClick={() => setBlockType("cast")}
              title="La lista de personajes de la escena, como línea impresa"
            >
              <span className="block-key">·</span>
              {labels.cast}
              <span className="block-shortcut" />
            </button>
          </div>

          <div className="block-list no-print-list" aria-label="Esquema: no se imprime">
            <div className="block-list-sep">No se imprime</div>
            <button className="block-option" onClick={focusSummary} title="Va al resumen de la escena, que es el mismo de la tarjeta">
              <span className="block-key">8</span>
              Resumen
              <span className="block-shortcut">{shortcutModifier()}+8</span>
            </button>
            <button className={activeBlock?.type === "note-line" ? "block-option active" : "block-option"} onClick={addInlineNote} title="Una nota entre las líneas del guion que no se imprime">
              <span className="block-key">9</span>
              Nota entre líneas
              <span className="block-shortcut">{shortcutModifier()}+9</span>
            </button>
          </div>

          <PanelHeader title={copy.review} number="05" compact />
          <div className="review-list">
            {issues.length === 0 ? (
              <div className="review-ok">
                <Check size={16} />
                {copy.noIssues}
              </div>
            ) : (
              issues.slice(0, 5).map((issue) => (
                <div className="review-item" key={issue.id}>
                  {issue.text}
                </div>
              ))
            )}
          </div>
        </aside>

        )}
      </section>

      <footer className="ms-estado">
        <div className="ms-estado-datos">
          <span>Pág. <b>{activePage}</b> de {pageCount}</span>
          <span title="Tiempo aproximado: una página, un minuto"><b>{formatClock(timeInfo.at)}</b> de {formatClock(timeInfo.total)}</span>
          {activeScene && <span>Escena <b>{numbering.get(activeScene.id)?.label ?? activeScene.number}</b>{activeBlock ? ` · ${labels[activeBlock.type]}` : ""}</span>}
          {activeBlock && <span className="ms-estado-teclas">{keyHelp(activeBlock.type, labels, shortcutModifier())}</span>}
        </div>
        <div className="ms-estado-interruptores" role="group" aria-label="Qué se ve">
          {[
            ["Esquema", outlineOn, toggleOutline],
            ["Mapa", showMap, () => setShowMap((value) => !value)],
            ["Notas", noteView !== "none", () => setNoteView((value) => (value === "none" ? "all" : "none"))],
            ["Etiquetas", showTags, () => setShowTags((value) => !value)],
            ["Guías", showBlockGuides, () => setShowBlockGuides((value) => !value)],
            ["Panel izq.", showLeft, () => setShowLeft((value) => !value)],
            ["Propiedades", showRight, () => setShowRight((value) => !value)],
          ].map(([text, on, toggle]) => (
            <button key={text} className={on ? "on" : ""} aria-pressed={on} onClick={toggle}>
              {text}
            </button>
          ))}
        </div>
      </footer>
    </main>
  );
}

// Cabecera de secuencia en la lista de escenas: solo si agrupa varias escenas o tiene título.
function sequenceLabel(info, mode = "sequences") {
  if (mode !== "sequences" || !info?.startsSequence || (info.sequenceSize <= 1 && !info.sequenceTitle)) return "";
  return info.sequenceTitle ? `SEC. ${info.sequence} · ${info.sequenceTitle}` : `SEC. ${info.sequence}`;
}

// Primera acción de la escena, como resumen en la escaleta.
function firstAction(blocks, sceneId) {
  const start = blocks.findIndex((block) => block.id === sceneId);
  for (let index = start + 1; index < blocks.length && blocks[index].type !== "scene-heading"; index += 1) {
    if (blocks[index].type === "action" && blocks[index].text.trim()) return blocks[index].text.trim();
  }
  return "";
}

function PanelHeader({ title, shortTitle, number, compact = false, collapsed = false, onToggle }) {
  const className = `${compact ? "panel-header compact" : "panel-header"} ${onToggle ? "toggle-panel-header" : ""} ${collapsed ? "collapsed" : ""}`;
  const content = (
    <>
      <h2>{collapsed ? shortTitle || title : title}</h2>
      <span className="panel-header-meta">
        {number}
        {onToggle && <ChevronDown className="panel-header-chevron" size={14} />}
      </span>
    </>
  );

  if (onToggle) {
    return (
      <button
        type="button"
        className={className}
        aria-expanded={!collapsed}
        onClick={onToggle}
      >
        {content}
      </button>
    );
  }

  return (
    <div className={className}>
      {content}
    </div>
  );
}

function ScreenplayBlock({
  levels,
  block,
  label,
  active,
  before,
  fragment,
  sceneCode,
  noteMarks,
  revisionColor,
  suggestion,
  onPickSuggestion,
  setRef,
}) {
  const from = fragment?.from ?? 0;
  const text = fragment ? fragmentText(block, fragment.from, fragment.to) : block.text;
  return (
    <>
      {fragment?.contCue && (
        <div className="ghost-line" contentEditable={false} aria-hidden="true">
          {fragment.contCue}
        </div>
      )}
      <div
        className={`block-shell ${block.type} ${active ? "active" : ""}${revisionColor ? " revised" : ""}${levels ? " leveled" : ""}`}
        style={{ marginTop: `${before * SCREENPLAY_PAGE.lineHeightPx}px`, ...(levels ? { "--gap": `${before * SCREENPLAY_PAGE.lineHeightPx}px`, "--lv-act": levels.act ?? "transparent", "--lv-seq": levels.sequence ?? "transparent", "--lv-scene": levels.scene ?? "transparent" } : {}), ...(revisionColor ? { "--rev-color": revisionCss(revisionColor) } : {}) }}
      >
        {revisionColor && (
          <span className="rev-mark" contentEditable={false} aria-hidden="true" title="Cambiado en una revisión">*</span>
        )}
        {from === 0 && (
          <span className="block-label" contentEditable={false}>
            {label}
          </span>
        )}
        {from === 0 && noteMarks?.length > 0 && (
          <span className="script-note-marks" contentEditable={false} aria-hidden="true">
            {noteMarks.slice(0, 4).map((note) => (
              <i key={note.id} style={{ background: NOTE_COLORS.find((color) => color.key === note.color)?.css }} title={note.body || "Nota"} />
            ))}
          </span>
        )}
        {sceneCode && (
          <>
            <span className="script-scene-number left" contentEditable={false} aria-hidden="true">{sceneCode}</span>
            <span className="script-scene-number right" contentEditable={false} aria-hidden="true">{sceneCode}</span>
          </>
        )}
        <div
          ref={setRef}
          className="screenplay-block"
          data-block-id={block.id}
          data-part={from}
        >
          {text}
        </div>
        {suggestion && (
          <div className="suggest" contentEditable={false} role="listbox" onMouseDown={(event) => event.preventDefault()}>
            {suggestion.items.map((item, index) => (
              <button
                type="button"
                role="option"
                aria-selected={index === suggestion.index}
                key={item.text}
                className={index === suggestion.index ? "suggest-item active" : "suggest-item"}
                onMouseDown={(event) => {
                  event.preventDefault();
                  onPickSuggestion(item);
                }}
              >
                {item.label}
              </button>
            ))}
            <span className="suggest-hint">Tab completa · ↑↓ elige · Esc cierra</span>
          </div>
        )}
      </div>
      {fragment?.more && (
        <div className="ghost-line" contentEditable={false} aria-hidden="true">
          {MORE_TEXT}
        </div>
      )}
    </>
  );
}

// Un bloque que cae entre dos hojas se pinta en dos tramos (dos nodos con el mismo data-block-id).
// Estas funciones leen y colocan el cursor sobre el bloque entero.
function fragmentNodes(id) {
  return Array.from(document.querySelectorAll(`.screenplay-block[data-block-id="${String(id).replace(/"/g, '\\"')}"]`));
}

function nodeText(node) {
  return node.innerText.replace(/\n$/, "");
}

// Texto de todos los bloques tal como está en pantalla (los tramos de un bloque, unidos en orden).
function liveTexts() {
  const values = new Map();
  document.querySelectorAll(".screenplay-block[data-block-id]").forEach((node) => {
    values.set(node.dataset.blockId, (values.get(node.dataset.blockId) ?? "") + nodeText(node));
  });
  return values;
}

function liveBlockText(id) {
  return fragmentNodes(id).map(nodeText).join("");
}

// Caracteres que hay antes de este tramo, dentro de su bloque.
function fragmentBase(node) {
  const nodes = fragmentNodes(node.dataset.blockId);
  const index = nodes.indexOf(node);
  return nodes.slice(0, Math.max(0, index)).reduce((total, item) => total + nodeText(item).length, 0);
}

function blockCaretOffset(node) {
  return fragmentBase(node) + getCaretOffset(node);
}

// Coloca el cursor en un bloque: al principio, al final o en un desplazamiento del texto entero.
function focusBlockAt(id, placement) {
  const nodes = fragmentNodes(id);
  if (!nodes.length) return;
  if (typeof placement !== "number") {
    focusEditableNode(placement === "start" ? nodes[0] : nodes.at(-1), placement);
    return;
  }
  let remaining = placement;
  for (let index = 0; index < nodes.length; index += 1) {
    const length = nodeText(nodes[index]).length;
    if (remaining <= length || index === nodes.length - 1) {
      focusEditableNode(nodes[index], remaining);
      return;
    }
    remaining -= length;
  }
}

function focusEditableNode(node, placement) {
  const editorNode = node.closest(".page-editor") || node;
  editorNode.focus();
  const selection = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(node);
  if (typeof placement === "number") {
    setRangeAtTextOffset(range, node, placement);
  } else {
    range.collapse(placement === "start");
  }
  selection.removeAllRanges();
  selection.addRange(range);
}

function getCaretOffset(node) {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return 0;
  const range = selection.getRangeAt(0);
  if (!node.contains(range.startContainer)) return 0;
  const preCaretRange = range.cloneRange();
  preCaretRange.selectNodeContents(node);
  preCaretRange.setEnd(range.startContainer, range.startOffset);
  return preCaretRange.toString().length;
}

function hasTextSelectionInside(node) {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return false;
  const range = selection.getRangeAt(0);
  return node.contains(range.startContainer) || node.contains(range.endContainer);
}

function getSelectedBlockNode(editorNode) {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return null;
  const node = selection.focusNode || selection.anchorNode;
  return getClosestBlockNode(node, editorNode);
}

function getEditorSelection(editorNode) {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return null;
  const scope = editorNode.closest(".screenplay-pages") ?? editorNode;
  const anchor = resolveSelectionPoint(selection.anchorNode, selection.anchorOffset, scope);
  const focus = resolveSelectionPoint(selection.focusNode, selection.focusOffset, scope);
  if (!anchor || !focus) return null;
  const anchorComesFirst = isSelectionAnchorBeforeFocus(selection);
  return {
    startBlockNode: anchorComesFirst ? anchor.blockNode : focus.blockNode,
    endBlockNode: anchorComesFirst ? focus.blockNode : anchor.blockNode,
    startOffset: anchorComesFirst ? anchor.offset : focus.offset,
    endOffset: anchorComesFirst ? focus.offset : anchor.offset,
  };
}

// Un extremo de la selección → { blockNode, offset } (offset en el texto entero del bloque). Si cae
// fuera del texto de un bloque (su etiqueta, el número de escena, un (MÁS)/(CONT.) o el propio
// editor, como al seleccionarlo todo) se lleva al bloque más cercano.
function resolveSelectionPoint(container, offset, scope) {
  if (!container) return null;
  const element = container.nodeType === Node.ELEMENT_NODE ? container : container.parentElement;
  const textNodeOf = (shell) => shell?.querySelector?.(".screenplay-block[data-block-id]") ?? null;
  const blockNode = element?.closest?.(".screenplay-block[data-block-id]");
  if (blockNode && scope.contains(blockNode)) return { blockNode, offset: getTextOffsetForPoint(blockNode, container, offset) };
  const shell = element?.closest?.(".block-shell");
  if (shell && scope.contains(shell)) {
    const node = textNodeOf(shell);
    return node ? { blockNode: node, offset: fragmentBase(node) } : null;
  }
  const ghost = element?.closest?.(".ghost-line");
  if (ghost && scope.contains(ghost)) {
    const isMore = ghost.textContent.trim().startsWith("(M");
    const node = textNodeOf(isMore ? ghost.previousElementSibling : ghost.nextElementSibling);
    if (!node) return null;
    return { blockNode: node, offset: fragmentBase(node) + (isMore ? nodeText(node).length : 0) };
  }
  const editor = element?.closest?.(".page-editor");
  if (editor && scope.contains(editor)) {
    const kids = Array.from(editor.children);
    const at = container === editor ? offset : kids.findIndex((kid) => kid.contains(container));
    for (let index = Math.max(0, at); index < kids.length; index += 1) {
      const node = textNodeOf(kids[index]);
      if (node) return { blockNode: node, offset: fragmentBase(node) };
    }
    for (let index = Math.min(at, kids.length) - 1; index >= 0; index -= 1) {
      const node = textNodeOf(kids[index]);
      if (node) return { blockNode: node, offset: fragmentBase(node) + nodeText(node).length };
    }
  }
  return null;
}

function getClosestBlockNode(node, editorNode) {
  if (!node) return null;
  const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
  const blockNode = element?.closest?.(".screenplay-block[data-block-id]");
  return blockNode && editorNode.contains(blockNode) ? blockNode : null;
}

function getTextOffsetForPoint(blockNode, container, offset) {
  if (!blockNode.contains(container)) return 0;
  const range = document.createRange();
  range.selectNodeContents(blockNode);
  range.setEnd(container, offset);
  return fragmentBase(blockNode) + range.toString().length;
}

function isSelectionAnchorBeforeFocus(selection) {
  const anchorRange = document.createRange();
  anchorRange.setStart(selection.anchorNode, selection.anchorOffset);
  anchorRange.collapse(true);
  const focusRange = document.createRange();
  focusRange.setStart(selection.focusNode, selection.focusOffset);
  focusRange.collapse(true);
  return anchorRange.compareBoundaryPoints(Range.START_TO_START, focusRange) <= 0;
}

function placeCaretFromPoint(event) {
  const target = document.elementFromPoint(event.clientX, event.clientY);
  const blockNode = target?.closest?.(".screenplay-block[data-block-id]");
  if (!blockNode) return;

  const range =
    document.caretRangeFromPoint?.(event.clientX, event.clientY) ||
    getCaretRangeFromPosition(event.clientX, event.clientY);
  if (!range || !blockNode.contains(range.startContainer)) {
    focusEditableNode(blockNode, "end");
    return;
  }

  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
}

function getCaretRangeFromPosition(x, y) {
  const position = document.caretPositionFromPoint?.(x, y);
  if (!position) return null;
  const range = document.createRange();
  range.setStart(position.offsetNode, position.offset);
  range.collapse(true);
  return range;
}

function getTextLength(node) {
  return node.innerText.replace(/\n$/, "").length;
}

function isCaretAtStart(node) {
  return getCaretOffset(node) === 0;
}

function isCaretAtEnd(node) {
  return getCaretOffset(node) >= getTextLength(node);
}

function isCaretOnFirstLine(node) {
  return isCaretAtStart(node) || getCaretOffset(node) <= firstLineLength(node);
}

function isCaretOnLastLine(node) {
  const offset = getCaretOffset(node);
  const text = node.innerText.replace(/\n$/, "");
  const lastBreak = text.lastIndexOf("\n");
  return isCaretAtEnd(node) || offset > lastBreak;
}

function firstLineLength(node) {
  const text = node.innerText.replace(/\n$/, "");
  const firstBreak = text.indexOf("\n");
  return firstBreak === -1 ? text.length : firstBreak;
}

// Un trozo del texto de un bloque (con sus tramos si cae entre dos hojas) como Range del navegador.
function rangeForTextSpan(id, start, end) {
  const nodes = fragmentNodes(id);
  if (!nodes.length) return null;
  const point = (node, offset) => {
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    let remaining = Math.max(0, offset);
    let current = walker.nextNode();
    let last = null;
    while (current) {
      if (remaining <= current.textContent.length) return [current, remaining];
      remaining -= current.textContent.length;
      last = current;
      current = walker.nextNode();
    }
    return last ? [last, last.textContent.length] : null;
  };
  let base = 0;
  let from = null;
  let to = null;
  for (const node of nodes) {
    const length = nodeText(node).length;
    if (!from && start <= base + length) from = point(node, start - base);
    if (from && end <= base + length) {
      to = point(node, end - base);
      break;
    }
    base += length;
  }
  if (!from) return null;
  if (!to) {
    const lastNode = nodes.at(-1);
    to = point(lastNode, nodeText(lastNode).length);
  }
  if (!to) return null;
  try {
    const range = document.createRange();
    range.setStart(...from);
    range.setEnd(...to);
    return range;
  } catch {
    return null;
  }
}

function setRangeAtTextOffset(range, node, offset) {
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  let remaining = Math.max(0, offset);
  let current = walker.nextNode();

  while (current) {
    if (remaining <= current.textContent.length) {
      range.setStart(current, remaining);
      range.collapse(true);
      return;
    }
    remaining -= current.textContent.length;
    current = walker.nextNode();
  }

  range.selectNodeContents(node);
  range.collapse(false);
}

function splitTextAt(text, offset) {
  return [text.slice(0, offset), text.slice(offset)];
}

function canMergeBlocks(left, right) {
  if (!left || !right) return false;
  return left.type === right.type && ["action", "dialogue", "parenthetical"].includes(left.type);
}

function joinBlockText(leftText, rightText) {
  const left = String(leftText || "").trimEnd();
  const right = String(rightText || "").trimStart();
  if (!left) return right;
  if (!right) return left;
  return `${left} ${right}`;
}

function createDocSnapshot(doc) {
  return {
    title: doc.title,
    author: doc.author ?? "",
    bible: doc.bible ?? {},
    knownCharacters: doc.knownCharacters ?? [],
    ignoredNames: doc.ignoredNames ?? [],
    sceneNumbering: doc.sceneNumbering ?? "",
    numberLock: doc.numberLock ?? null,
    notes: doc.notes ?? [],
    story: doc.story ?? emptyStory(),
    cards: doc.cards ?? {},
    threads: doc.threads ?? [],
    drafts: doc.drafts ?? [],
    revision: doc.revision ?? emptyRevision(),
    structure: doc.structure ?? emptyStructure(),
    timeline: doc.timeline ?? emptyTimeline(),
    relations: doc.relations ?? emptyRelations(),
    tags: doc.tags ?? [],
    language: doc.language,
    activeId: doc.activeId,
    blocks: doc.blocks.map((block) => ({ ...block })),
  };
}

function hasMeaningfulDocumentChange(current, next) {
  if (current.title !== next.title || current.language !== next.language || (current.author ?? "") !== (next.author ?? "") || current.bible !== next.bible || current.knownCharacters !== next.knownCharacters || current.ignoredNames !== next.ignoredNames || (current.sceneNumbering ?? "") !== (next.sceneNumbering ?? "") || current.numberLock !== next.numberLock || current.notes !== next.notes || current.story !== next.story || current.cards !== next.cards || current.threads !== next.threads || current.drafts !== next.drafts || current.revision !== next.revision || current.structure !== next.structure || current.timeline !== next.timeline || current.relations !== next.relations || current.tags !== next.tags) return true;
  if (current.blocks.length !== next.blocks.length) return true;
  return current.blocks.some((block, index) => {
    const nextBlock = next.blocks[index];
    return (
      !nextBlock ||
      block.id !== nextBlock.id ||
      block.type !== nextBlock.type ||
      block.text !== nextBlock.text ||
      block.sequence !== nextBlock.sequence ||
      block.letter !== nextBlock.letter ||
      block.storyDay !== nextBlock.storyDay ||
      Boolean(block.joinPrevious) !== Boolean(nextBlock.joinPrevious) ||
      (block.sequenceTitle ?? "") !== (nextBlock.sequenceTitle ?? "") ||
      (block.shortTitle ?? "") !== (nextBlock.shortTitle ?? "")
    );
  });
}

function clampNumber(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(Math.max(number, min), max);
}

export default App;
