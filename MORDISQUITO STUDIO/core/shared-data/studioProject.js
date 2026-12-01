// Contrato común de MORDISQUITO STUDIO, versión 2: «un proyecto en el centro, varias puertas».
//
// Un único proyecto guarda la obra y su estructura narrativa (episodios, secuencias, escenas,
// personajes, localizaciones y planos) con identificadores estables, y un apartado por
// módulo (TRAMA, BIBLIA, SET, ORDEN…) donde cada app guarda lo suyo sin tocar lo demás.
// Cada app puede abrirse sola: crea por debajo un proyecto sencillo con este mismo formato.
//
// Vocabulario: la escena es todo lo que ocurre en un mismo espacio y tiempo; la secuencia es
// la unidad dramática que agrupa una o varias escenas. Las escenas se numeran con la
// secuencia y una letra, siempre: ESC. 3A, ESC. 3B…

export const STUDIO_SCHEMA = "mordisquito-studio-project";
export const STUDIO_SCHEMA_VERSION = 2;
export const LEGACY_SCHEMA_V1 = "mordisquito-studio-project-v1";

export const COLLECTIONS = ["episodes", "sequences", "scenes", "characters", "locations", "shots", "people"];
// Orden de importación: primero lo que otros datos referencian.
const IMPORT_ORDER = ["episodes", "sequences", "characters", "locations", "scenes", "shots", "people"];

// Dueño de cada colección compartida. Solo el dueño la define; los demás la leen y, si el
// dato aún no existe, pueden crearlo como provisional (p. ej. SET usada sin guion). Cuando
// llega el dueño, reconoce el provisional y se queda con él sin cambiar su id.
// Las fichas de personaje (BIBLIA), las plantas (SET) y los días de rodaje (ORDEN) viven en
// el apartado de cada módulo, dentro de `modules`.
// Apartados de `modules` que escribe cada app, además del suyo. Las fichas de personaje
// (BIBLIA) son una pestaña de TRAMA.
export const MODULE_SECTIONS = {
  TRAMA: ["TRAMA", "BIBLIA"],
};
export const sectionsOf = (module) => MODULE_SECTIONS[module] ?? [module];

export const OWNERSHIP = {
  episodes: "TRAMA",
  sequences: "TRAMA",
  scenes: "TRAMA",
  characters: "TRAMA",
  locations: "TRAMA",
  shots: "SET",
  people: "ORDEN", // reparto y equipo técnico; pasará a la futura app de producción
};

// Campos sueltos que un módulo puede escribir aunque el dato sea de otro dueño.
// - FIELD_OWNERSHIP: el campo es de ese módulo (la dirección de una localización es de ORDEN
//   aunque la localización sea de TRAMA).
// - FILLABLE: el campo es del dueño, pero mientras esté vacío cualquier módulo puede
//   rellenarlo, y quien lo rellenó puede seguir corrigiéndolo o vaciarlo (queda anotado en
//   `filledBy`). Cuando el dueño lo manda, lo pisa y la anotación desaparece. (TRAMA aún no
//   calcula páginas ni día de ficción; cuando lo haga, manda ella.)
export const FIELD_OWNERSHIP = {
  locations: { address: "ORDEN", kind: "ORDEN", contact: "ORDEN", permits: "ORDEN" },
};
export const FILLABLE = {
  scenes: ["storyDay", "pageEighths", "pageRange"],
};

const PREFIX = { project: "prj", episodes: "epi", sequences: "seq", scenes: "scn", characters: "chr", locations: "loc", shots: "sht", people: "ppl" };

// Campos que describe cada colección (además de id, origin, provisional y status) y cómo
// apuntan a otras colecciones: las referencias llegan como `ref` del módulo y se guardan como id.
const FIELDS = {
  episodes: { number: "", title: "", order: 0 },
  sequences: { episodeId: null, number: "", title: "", order: 0 },
  scenes: { sequenceId: null, letter: "", heading: "", locationId: null, intExt: "", timeOfDay: "", characterIds: [], summary: "", order: 0,
    title: "",           // título corto y legible: «Lucía espera» (dueño TRAMA; vacío = se enseña el encabezado)
    storyDay: "",        // día de ficción: «1», «2»… (dueño TRAMA)
    pageEighths: null,   // extensión en octavos de página: 10 = 1 2/8 (dueño TRAMA)
    pageRange: "",       // páginas del guion: «3-4» (dueño TRAMA)
    voiceOnlyIds: [] },  // personajes que en la escena solo suenan fuera de plano: V.O. u O.S. (dueño TRAMA)
  characters: { name: "", aliases: [] },
  locations: { name: "", settingTypes: [],
    address: "", kind: "", contact: "", permits: "" }, // kind: "natural" | "estudio"
  shots: { sceneId: null, number: "", description: "", size: "", movement: "", order: 0,
    setupMinutes: null, shootMinutes: null, // tiempo estimado de preparación y de rodaje
    angle: "", equipment: "", lens: "", fps: "", sound: "", notes: "" }, // guion técnico (dueño SET)
  // Reparto (kind "reparto", con characterIds) y equipo técnico (kind "equipo", con department).
  people: { kind: "", name: "", characterIds: [], department: "", role: "", phone: "", email: "",
    agent: "", measurements: "", dates: "" },
};
const LINKS = {
  sequences: { episodeRef: ["episodeId", "episodes"] },
  scenes: { sequenceRef: ["sequenceId", "sequences"], locationRef: ["locationId", "locations"], characterRefs: ["characterIds", "characters"], voiceOnlyRefs: ["voiceOnlyIds", "characters"] },
  shots: { sceneRef: ["sceneId", "scenes"] },
  people: { characterRefs: ["characterIds", "characters"] },
};

export function createId(kind) {
  const random = globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID().replace(/-/g, "").slice(0, 16)
    : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${PREFIX[kind] ?? kind}_${random}`;
}

const now = () => new Date().toISOString();
const text = (value) => String(value ?? "").trim();
export const nameKey = (value) => text(value).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ");

export function createStudioProject({ title = "", createdBy = null } = {}) {
  const stamp = now();
  return {
    schema: STUDIO_SCHEMA,
    schemaVersion: STUDIO_SCHEMA_VERSION,
    id: createId("project"),
    createdAt: stamp,
    updatedAt: stamp,
    createdBy,
    // writer: guionista; logo: imagen (data URL) de la productora; sceneNumbering: cómo se
    // numeran las escenas (ver sceneLabel), lo elige TRAMA.
    work: { title: text(title), writer: "", production: "", direction: "", logo: "", sceneNumbering: "" },
    episodes: [],
    sequences: [],
    scenes: [],
    characters: [],
    locations: [],
    shots: [],
    people: [],
    modules: {},
  };
}

function normalizeEntity(kind, entity) {
  const base = { ...FIELDS[kind] };
  Object.keys(base).forEach((key) => {
    if (entity?.[key] === undefined) return;
    base[key] = Array.isArray(base[key]) ? [...(entity[key] ?? [])] : entity[key];
  });
  return {
    id: entity?.id || createId(kind),
    ...base,
    origin: entity?.origin?.module ? { module: entity.origin.module, ref: String(entity.origin.ref ?? "") } : null,
    provisional: Boolean(entity?.provisional),
    status: entity?.status === "missing" ? "missing" : "active",
    ...(entity?.filledBy && Object.keys(entity.filledBy).length ? { filledBy: { ...entity.filledBy } } : {}),
  };
}

// Crea un dato suelto con su id estable, para módulos que editan sus propios provisionales.
export function createEntity(kind, fields = {}, { module = null, ref = null, provisional = false } = {}) {
  const entity = normalizeEntity(kind, { ...fields, id: undefined, provisional });
  return { ...entity, origin: module ? { module, ref: String(ref ?? entity.id) } : null };
}

// Un módulo solo edita directamente los datos compartidos de los que es dueño o los
// provisionales que creó él (como importModuleData): el provisional de otra app no se toca.
export function canEdit(kind, entity, module) {
  if (!entity) return false;
  if (OWNERSHIP[kind] === module) return true;
  return Boolean(entity.provisional) && (!entity.origin?.module || entity.origin.module === module);
}

// Acepta un proyecto v2 (completando lo que falte) o uno v1 (migrándolo).
// Conserva lo que no conoce (campos que añada una versión más nueva del contrato o de otra
// app): abrir y guardar un proyecto nunca borra datos.
export function normalizeStudioProject(input) {
  if (input?.schemaVersion === LEGACY_SCHEMA_V1) return migrateV1(input);
  const project = createStudioProject();
  const unknown = (source, known) => Object.fromEntries(Object.entries(source ?? {}).filter(([key]) => !known.has(key)));
  const knownEntity = (kind) => new Set([...Object.keys(FIELDS[kind]), "id", "origin", "provisional", "status", "filledBy"]);
  return {
    ...unknown(input, new Set([...Object.keys(project), "schema", "schemaVersion"])),
    ...project,
    ...Object.fromEntries(["id", "createdAt", "updatedAt", "createdBy"].filter((key) => input?.[key]).map((key) => [key, input[key]])),
    work: { ...project.work, ...(input?.work ?? {}) },
    ...Object.fromEntries(COLLECTIONS.map((kind) => [kind, (input?.[kind] ?? []).map((entity) => ({ ...unknown(entity, knownEntity(kind)), ...normalizeEntity(kind, entity) }))])),
    modules: { ...(input?.modules ?? {}) },
  };
}

// v1 derivaba los ids del número o del nombre (scene-012, character-lucia). Se generan ids
// nuevos y el antiguo queda como referencia de origen. Sin secuencias en v1, cada escena
// abre su propia secuencia provisional con su número y la letra A.
export function migrateV1(v1) {
  const module = v1?.sourceModule || "TRAMA";
  const { project } = importModuleData(createStudioProject({ title: v1?.project?.title }), module, {
    complete: false,
    sequences: (v1?.scenes ?? []).map((scene) => ({ ref: `sequence-of-${scene.id}`, number: String(scene.number ?? ""), provisional: true })),
    scenes: (v1?.scenes ?? []).map((scene) => ({
      ref: scene.source?.blockId ?? scene.id,
      sequenceRef: `sequence-of-${scene.id}`,
      letter: "A",
      heading: scene.heading ?? "",
      locationRef: scene.locationId ?? null,
      intExt: scene.setting ?? "",
      timeOfDay: scene.timeOfDay ?? "",
      characterRefs: scene.characterIds ?? [],
      summary: scene.summary ?? "",
    })),
    characters: (v1?.characters ?? []).map((character) => ({ ref: character.id, name: character.name })),
    locations: (v1?.locations ?? []).map((location) => ({ ref: location.id, name: location.name, settingTypes: location.settingTypes ?? [] })),
    data: v1?.screenplay ? { screenplay: v1.screenplay } : undefined,
  });
  return project;
}

// Clave para reconocer un dato que llega sin origen conocido.
function matchKey(kind, entity, project) {
  if (kind === "characters" || kind === "locations") return nameKey(entity.name);
  if (kind === "episodes" || kind === "sequences") return text(entity.number) && `${entity.episodeId ?? ""}#${text(entity.number)}`;
  if (kind === "scenes") {
    const sequence = project.sequences.find((item) => item.id === entity.sequenceId);
    return sequence && text(entity.letter) ? `${sequence.id}#${text(entity.letter).toUpperCase()}` : "";
  }
  if (kind === "shots") return entity.sceneId && text(entity.number) ? `${entity.sceneId}#${text(entity.number)}` : "";
  return "";
}

// Importa los datos de un módulo en el proyecto sin perder nada de los demás:
// - Reconoce cada dato por su origen (módulo + ref) o, si no, por número o nombre.
// - El dueño de una colección actualiza sus datos y adopta los provisionales; un módulo que
//   no es dueño solo crea provisionales y solo modifica los que creó él.
// - Con `complete` (por defecto para el dueño), lo que el dueño dejó de enviar se marca como
//   «missing» en lugar de borrarse: sus plantas, planos y días siguen ahí.
// - `data` sustituye solo el apartado propio del módulo en `modules`.
// Devuelve el proyecto nuevo, el mapa ref → id de cada colección y un informe de cambios.
export function importModuleData(project, module, incoming = {}) {
  const next = { ...project, work: { ...project.work }, modules: { ...project.modules } };
  const refs = {};
  const report = { added: [], updated: [], adopted: [], missing: [], restored: [], ignored: [] };

  Object.entries(incoming.work ?? {}).forEach(([key, value]) => {
    if (text(value)) next.work[key] = text(value);
  });

  IMPORT_ORDER.forEach((kind) => {
    const items = incoming[kind];
    refs[kind] = {};
    if (!Array.isArray(items)) return;
    const owner = OWNERSHIP[kind] === module;
    const list = [...next[kind]];
    const seen = new Set();
    // Primero los datos que ya traen su `id` (o su ref conocido): reclaman su identidad antes de que
    // otro dato nuevo, sin id, la adopte por número o nombre (insertar una escena en medio de un
    // proyecto que empezó en otra app).
    const claimed = (raw) => Boolean(raw.id) || (raw.ref && next[kind].some((entity) => entity.origin?.module === module && entity.origin.ref === String(raw.ref)));
    [...items.filter(claimed), ...items.filter((raw) => !claimed(raw))].forEach((raw) => {
      const resolved = { ...raw };
      Object.entries(LINKS[kind] ?? {}).forEach(([refKey, [field, target]]) => {
        if (!(refKey in raw)) return;
        resolved[field] = Array.isArray(raw[refKey])
          ? raw[refKey].map((ref) => refs[target]?.[ref] ?? lookupByOrigin(next, target, module, ref)).filter(Boolean)
          : refs[target]?.[raw[refKey]] ?? lookupByOrigin(next, target, module, raw[refKey]) ?? null;
      });
      const ref = String(raw.ref ?? "");
      // Un módulo puede señalar con `id` un dato que ya conoce (p. ej. TRAMA al escribir el guion
      // de un proyecto que empezó en SET): así lo adopta aunque no lo haya creado él.
      let index = raw.id ? list.findIndex((entity) => entity.id === raw.id && !seen.has(entity.id)) : -1;
      if (index < 0 && ref) index = list.findIndex((entity) => entity.origin?.module === module && entity.origin.ref === ref);
      // Por número o nombre solo se reconocen datos de otros módulos (o sin origen): los propios
      // ya se reconocen por su ref. Si no, al insertar una escena la nueva se quedaría con la
      // identidad de la que tenía antes ese número, y sus plantas y tiras, en cadena.
      if (index < 0) {
        const key = matchKey(kind, resolved, next);
        index = key ? list.findIndex((entity) => !seen.has(entity.id) && entity.origin?.module !== module && matchKey(kind, entity, next) === key) : -1;
      }
      if (index < 0) {
        const entity = normalizeEntity(kind, { ...resolved, id: undefined, origin: ref ? { module, ref } : null, provisional: !owner || Boolean(raw.provisional) });
        list.push(entity);
        refs[kind][ref] = entity.id;
        seen.add(entity.id);
        report.added.push({ kind, id: entity.id });
        return;
      }
      const current = list[index];
      seen.add(current.id);
      refs[kind][ref] = current.id;
      const mine = current.origin?.module === module;
      if (!owner && !(current.provisional && mine)) {
        const fields = foreignFields(kind, module, current, resolved);
        if (Object.keys(fields).length) {
          const filled = Object.keys(fields).filter((key) => FILLABLE[kind]?.includes(key));
          const filledBy = { ...current.filledBy, ...Object.fromEntries(filled.map((key) => [key, module])) };
          list[index] = withFilledBy({ ...current, ...fields }, filledBy);
          report.updated.push({ kind, id: current.id });
        } else if (!mine) report.ignored.push({ kind, id: current.id });
        return;
      }
      const adopted = owner && current.provisional && !raw.provisional;
      const sent = pickFields(kind, resolved);
      const filledBy = owner ? Object.fromEntries(Object.entries(current.filledBy ?? {}).filter(([key]) => !(key in sent))) : current.filledBy;
      const updated = normalizeEntity(kind, { ...current, ...sent, filledBy, id: current.id, origin: ref ? { module, ref } : current.origin, provisional: owner ? Boolean(raw.provisional) : current.provisional, status: "active" });
      if (current.status === "missing") report.restored.push({ kind, id: current.id });
      if (adopted) report.adopted.push({ kind, id: current.id });
      report.updated.push({ kind, id: current.id });
      list[index] = updated;
    });
    if (owner && incoming.complete !== false) {
      list.forEach((entity, index) => {
        if (seen.has(entity.id) || entity.origin?.module !== module || entity.status === "missing") return;
        list[index] = { ...entity, status: "missing" };
        report.missing.push({ kind, id: entity.id });
      });
    }
    next[kind] = list;
  });

  if (incoming.data !== undefined) next.modules[module] = incoming.data;
  next.updatedAt = now();
  return { project: next, refs, report };
}

// Lo que un módulo que no es dueño puede escribir en un dato ajeno (ver FIELD_OWNERSHIP y FILLABLE).
function foreignFields(kind, module, current, incoming) {
  const empty = (value) => value === null || value === undefined || text(value) === "";
  return Object.fromEntries(Object.keys(FIELDS[kind])
    .filter((key) => incoming[key] !== undefined)
    .filter((key) => FIELD_OWNERSHIP[kind]?.[key] === module
      || (FILLABLE[kind]?.includes(key) && (empty(current[key]) || current.filledBy?.[key] === module)))
    .map((key) => [key, incoming[key]]));
}

function withFilledBy(entity, filledBy) {
  const { filledBy: _old, ...rest } = entity;
  return filledBy && Object.keys(filledBy).length ? { ...rest, filledBy } : rest;
}

function pickFields(kind, entity) {
  return Object.fromEntries(Object.keys(FIELDS[kind]).filter((key) => entity[key] !== undefined).map((key) => [key, entity[key]]));
}

function lookupByOrigin(project, kind, module, ref) {
  if (ref === null || ref === undefined || ref === "") return null;
  return project[kind]?.find((entity) => entity.origin?.module === module && entity.origin.ref === String(ref))?.id ?? null;
}

// Guarda el apartado de un módulo sin tocar nada más.
export function setModuleData(project, module, data) {
  return { ...project, modules: { ...project.modules, [module]: data }, updatedAt: now() };
}

// «3B» a partir de la secuencia y la letra de la escena; vacío si falta alguno.
// Cómo se numeran las escenas del proyecto (work.sceneNumbering, lo elige TRAMA):
// - "none": sin números en el guion (las apps de producción usan «scenes»);
// - "scenes": 1, 2, 3… y, si se insertan escenas con la numeración bloqueada, 2A, 2B…;
// - "sequences": secuencia y letra, 1A, 1B, 2A…
// Si no está elegido: «sequences» si alguna secuencia tiene título o más de una escena; si no, «scenes».
export const SCENE_NUMBERING = ["none", "scenes", "sequences"];
export function sceneNumbering(project) {
  const chosen = project?.work?.sceneNumbering;
  if (SCENE_NUMBERING.includes(chosen)) return chosen;
  const active = (project?.scenes ?? []).filter((scene) => scene.status !== "missing");
  const grouped = active.some((scene) => text(scene.letter).toUpperCase() !== "A")
    || (project?.sequences ?? []).some((sequence) => sequence.status !== "missing" && text(sequence.title));
  return grouped ? "sequences" : "scenes";
}

// Número de una escena tal como se enseña. `where`: "script" (el guion, que puede ir sin
// números) o "production" (SET, ORDEN, PDF de producción: siempre con número). En «scenes», la
// primera escena de cada secuencia es solo su número (3) y las demás llevan letra desde la A
// (la B interna se ve como 3A, la C como 3B), que es como se numeran las escenas insertadas.
export function sceneLabel(project, scene, where = "production") {
  let mode = sceneNumbering(project);
  if (mode === "none") {
    if (where === "script") return "";
    mode = "scenes";
  }
  const sequence = project?.sequences?.find((item) => item.id === scene?.sequenceId);
  const number = text(sequence?.number);
  const letter = text(scene?.letter).toUpperCase() || "A";
  if (!number) return "";
  if (mode === "sequences") return `${number}${letter}`;
  if (letter === "A") return number;
  return `${number}${String.fromCharCode(letter.charCodeAt(0) - 1)}`;
}

// Código interno de la escena (secuencia y letra: «3B»), igual en todos los modos. Para
// enseñarlo, usar sceneLabel.
export function sceneCode(project, scene) {
  const sequence = project.sequences.find((item) => item.id === scene?.sequenceId);
  const number = text(sequence?.number);
  const letter = text(scene?.letter).toUpperCase();
  return number && letter ? `${number}${letter}` : "";
}

// Escenas agrupadas por localización (escenario), en orden de guion: la base de un plan de
// rodaje que no vuelve dos veces al mismo sitio.
export function scenesByLocation(project) {
  const order = (scene) => {
    const sequence = project.sequences.find((item) => item.id === scene.sequenceId);
    return [sequence?.order ?? 0, Number.parseFloat(sequence?.number) || 0, scene.order ?? 0, text(scene.letter)];
  };
  const compare = (a, b) => order(a).reduce((result, value, index) => result || (value < order(b)[index] ? -1 : value > order(b)[index] ? 1 : 0), 0);
  return project.locations.map((location) => ({
    location,
    scenes: project.scenes.filter((scene) => scene.locationId === location.id && scene.status !== "missing").sort(compare),
  }));
}
