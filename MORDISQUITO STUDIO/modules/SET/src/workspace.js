// Escenarios, escenas y plantas de SET sobre el contrato común v2.
//
// El editor trabaja siempre sobre una planta activa: los objetos, la animación, los ejes y
// los datos de obra y escena de la cabecera son una copia de trabajo. Por debajo, el espacio
// de trabajo guarda:
// - studio: el proyecto común (obra, secuencias, escenas, localizaciones…).
// - sets: la arquitectura de cada escenario (localización), compartida por todas sus escenas.
// - plans: una planta por escena, con lo que solo ocurre en ella.
// Al cambiar de escena o guardar, la copia de trabajo se reparte entre su planta y su
// escenario (commitWorkspace) y la nueva escena se monta uniendo ambos (activatePlan).
import {
  canEdit,
  createEntity,
  createId,
  createStudioProject,
  nameKey,
  normalizeStudioProject,
  sceneLabel,
} from "../../../core/shared-data/studioProject.js";
import { emptyContinuity, normalizeContinuity } from "./continuity.js";

const ARCHITECTURE = ["wall", "door", "window"];

// Muros, puertas, ventanas, rótulos de estancia y muebles son del escenario; personajes,
// cámaras, luces, dibujos, imágenes y textos, de la escena. Un mueble puede marcarse como
// propio de una escena (scope «plan»), por ejemplo una maleta que solo aparece en ella.
export function objectScope(object) {
  if (object.scope === "set" || object.scope === "plan") return object.scope;
  if (ARCHITECTURE.includes(object.type)) return "set";
  if (object.type === "text" && object.textRole === "room") return "set";
  if (object.type === "prop") return "set";
  return "plan";
}

const text = (value) => String(value ?? "").trim();

function emptyPlan(sceneId, overrides = {}) {
  return { id: createId("plan"), sceneId, objects: [], timeline: { duration: 10, loop: false, tracks: {} }, actionAxes: [], layerFolders: [], viewport: null, shootingDate: "", notes: "", ...overrides };
}

// Escena provisional de SET (sin guion de TRAMA) en un escenario.
function addProvisionalScene(studio, { locationId, sequenceId = null, letter = "" } = {}) {
  const scene = createEntity("scenes", { locationId, sequenceId, letter, order: studio.scenes.length }, { module: "SET", provisional: true });
  return { studio: { ...studio, scenes: [...studio.scenes, scene] }, scene };
}

function ensureLocation(studio, name) {
  const existing = studio.locations.find((location) => nameKey(location.name) === nameKey(name) && location.status !== "missing");
  if (existing) return { studio, location: existing };
  const location = createEntity("locations", { name: text(name) || "Escenario" }, { module: "SET", provisional: true });
  return { studio: { ...studio, locations: [...studio.locations, location] }, location };
}

function ensureSequence(studio, number) {
  if (!text(number)) return { studio, sequence: null };
  const existing = studio.sequences.find((sequence) => text(sequence.number) === text(number) && sequence.status !== "missing");
  if (existing) return { studio, sequence: existing };
  const sequence = createEntity("sequences", { number: text(number), order: studio.sequences.length }, { module: "SET", provisional: true });
  return { studio: { ...studio, sequences: [...studio.sequences, sequence] }, sequence };
}

const replaceEntity = (list, entity) => list.map((item) => (item.id === entity.id ? entity : item));

// Espacio de trabajo nuevo a partir de un proyecto SET de una sola planta (o vacío).
export function createWorkspace({ objects = [], timeline, actionAxes = [], layerFolders = [], viewport = null, metadata = {} } = {}) {
  let studio = createStudioProject({ title: metadata.workTitle, createdBy: "SET" });
  studio = { ...studio, work: { title: text(metadata.workTitle), production: text(metadata.production), direction: text(metadata.author) } };
  const located = ensureLocation(studio, metadata.setName || "Escenario 1");
  const sequenced = ensureSequence(located.studio, metadata.sequenceNumber);
  const created = addProvisionalScene(sequenced.studio, { locationId: located.location.id, sequenceId: sequenced.sequence?.id ?? null, letter: text(metadata.sceneLetter).toUpperCase() });
  studio = created.studio;
  if (sequenced.sequence && text(metadata.sequenceTitle)) {
    studio = { ...studio, sequences: replaceEntity(studio.sequences, { ...sequenced.sequence, title: text(metadata.sequenceTitle) }) };
  }
  studio = { ...studio, scenes: replaceEntity(studio.scenes, { ...created.scene, intExt: text(metadata.intExt), timeOfDay: text(metadata.timeOfDay) }) };
  const plan = emptyPlan(created.scene.id, {
    objects: objects.filter((object) => objectScope(object) === "plan"),
    timeline: timeline ?? emptyPlan().timeline,
    actionAxes,
    layerFolders,
    viewport,
    shootingDate: text(metadata.shootingDate),
    notes: metadata.notes ?? "",
  });
  return {
    studio,
    activePlanId: plan.id,
    plans: [plan],
    sets: [{ locationId: located.location.id, objects: objects.filter((object) => objectScope(object) === "set") }],
    continuity: emptyContinuity(),
  };
}

// Espacio de trabajo al abrir un proyecto común. Cada escena con escenario tiene su planta: las
// que aún no la tienen (un guion nuevo de TRAMA, o un proyecto que nunca pasó por SET) reciben
// una vacía. Sin escenario no hay arquitectura que compartir, así que esas escenas esperan a
// tenerlo. Si no queda ninguna planta, se crea una provisional para poder dibujar.
export function workspaceForStudio(input, saved = null) {
  let studio = input;
  const plans = [...(saved?.plans ?? [])];
  studio.scenes
    .filter((scene) => scene.status !== "missing" && scene.locationId && !plans.some((plan) => plan.sceneId === scene.id))
    .forEach((scene) => plans.push(emptyPlan(scene.id)));
  if (!plans.length) {
    const located = ensureLocation(studio, "Escenario 1");
    const created = addProvisionalScene(located.studio, { locationId: located.location.id });
    studio = created.studio;
    plans.push(emptyPlan(created.scene.id));
  }
  return { studio, activePlanId: saved?.activePlanId ?? plans[0].id, plans, sets: saved?.sets ?? [], continuity: normalizeContinuity(saved?.continuity) };
}

export function normalizeWorkspace(input) {
  if (!input?.plans?.length) return null;
  const studio = normalizeStudioProject(input.studio);
  const plans = input.plans.filter((plan) => plan?.id && plan.sceneId).map((plan) => ({ ...emptyPlan(plan.sceneId), ...plan, objects: Array.isArray(plan.objects) ? plan.objects : [] }));
  if (!plans.length) return null;
  return {
    studio,
    activePlanId: plans.some((plan) => plan.id === input.activePlanId) ? input.activePlanId : plans[0].id,
    plans,
    sets: (input.sets ?? []).filter((set) => set?.locationId).map((set) => ({ locationId: set.locationId, objects: Array.isArray(set.objects) ? set.objects : [] })),
    continuity: normalizeContinuity(input.continuity),
  };
}

export function sceneOfPlan(workspace, plan) {
  return workspace.studio.scenes.find((scene) => scene.id === plan?.sceneId) ?? null;
}

export function locationOfPlan(workspace, plan) {
  const scene = sceneOfPlan(workspace, plan);
  return workspace.studio.locations.find((location) => location.id === scene?.locationId) ?? null;
}

// Datos de obra y escena de una planta en el formato plano del diálogo y la cabecera.
export function metadataForPlan(workspace, plan) {
  const { studio } = workspace;
  const scene = sceneOfPlan(workspace, plan);
  const sequence = studio.sequences.find((item) => item.id === scene?.sequenceId);
  const location = locationOfPlan(workspace, plan);
  return {
    workTitle: studio.work.title ?? "",
    production: studio.work.production ?? "",
    author: studio.work.direction ?? "",
    sequenceNumber: sequence?.number ?? "",
    sequenceTitle: sequence?.title ?? "",
    sceneLetter: scene?.letter ?? "",
    setName: location?.name ?? "",
    intExt: scene?.intExt ?? "",
    timeOfDay: scene?.timeOfDay ?? "",
    shootingDate: plan?.shootingDate ?? "",
    notes: plan?.notes ?? "",
  };
}

// Qué datos de escena puede cambiar SET: los que vienen del guion de TRAMA son de TRAMA.
export function sceneInfoLocks(workspace, plan) {
  const scene = sceneOfPlan(workspace, plan);
  const sequence = workspace.studio.sequences.find((item) => item.id === scene?.sequenceId);
  const location = locationOfPlan(workspace, plan);
  return {
    scene: Boolean(scene) && !canEdit("scenes", scene, "SET"),
    sequence: Boolean(sequence) && !canEdit("sequences", sequence, "SET"),
    location: Boolean(location) && !canEdit("locations", location, "SET"),
  };
}

// Vuelca los datos del diálogo en el proyecto común. Cambiar el nombre del escenario lo
// renombra para todas sus escenas; cambiar el número de secuencia lleva la escena a esa
// secuencia (que se crea si no existe).
export function applyMetadata(workspace, planId, metadata) {
  const plan = workspace.plans.find((item) => item.id === planId);
  if (!plan) return workspace;
  const locks = sceneInfoLocks(workspace, plan);
  let studio = { ...workspace.studio, work: { ...workspace.studio.work, title: text(metadata.workTitle), production: text(metadata.production), direction: text(metadata.author) } };
  let scene = studio.scenes.find((item) => item.id === plan.sceneId);
  if (scene && !locks.scene) {
    const sequenced = ensureSequence(studio, metadata.sequenceNumber);
    studio = sequenced.studio;
    scene = { ...scene, sequenceId: sequenced.sequence?.id ?? null, letter: text(metadata.sceneLetter).toUpperCase(), intExt: text(metadata.intExt), timeOfDay: text(metadata.timeOfDay) };
    studio = { ...studio, scenes: replaceEntity(studio.scenes, scene) };
    const sequence = studio.sequences.find((item) => item.id === scene.sequenceId);
    if (sequence && canEdit("sequences", sequence, "SET") && sequence.title !== text(metadata.sequenceTitle)) {
      studio = { ...studio, sequences: replaceEntity(studio.sequences, { ...sequence, title: text(metadata.sequenceTitle) }) };
    }
  }
  const location = studio.locations.find((item) => item.id === scene?.locationId);
  if (location && !locks.location && text(metadata.setName) && location.name !== text(metadata.setName)) {
    studio = { ...studio, locations: replaceEntity(studio.locations, { ...location, name: text(metadata.setName) }) };
  }
  const plans = workspace.plans.map((item) => (item.id === planId ? { ...item, shootingDate: text(metadata.shootingDate), notes: metadata.notes ?? "" } : item));
  return { ...workspace, studio, plans };
}

// Reparte la copia de trabajo de la planta activa entre su planta y su escenario.
export function commitWorkspace(workspace, active) {
  const plan = workspace.plans.find((item) => item.id === workspace.activePlanId);
  if (!plan) return workspace;
  const locationId = sceneOfPlan(workspace, plan)?.locationId;
  const updated = applyMetadata(workspace, plan.id, active.metadata ?? metadataForPlan(workspace, plan));
  const setObjects = active.objects.filter((object) => objectScope(object) === "set");
  const sets = updated.sets.some((set) => set.locationId === locationId)
    ? updated.sets.map((set) => (set.locationId === locationId ? { ...set, objects: setObjects } : set))
    : [...updated.sets, { locationId, objects: setObjects }];
  return {
    ...updated,
    sets,
    plans: updated.plans.map((item) => (item.id === plan.id ? {
      ...item,
      objects: active.objects.filter((object) => objectScope(object) === "plan"),
      timeline: active.timeline,
      actionAxes: active.actionAxes,
      layerFolders: active.layerFolders,
      viewport: active.viewport,
    } : item)),
  };
}

// Copia de trabajo de una planta: la arquitectura de su escenario debajo y la escena encima.
export function activatePlan(workspace, planId) {
  const plan = workspace.plans.find((item) => item.id === planId) ?? workspace.plans[0];
  const locationId = sceneOfPlan(workspace, plan)?.locationId;
  const set = workspace.sets.find((item) => item.locationId === locationId);
  return {
    workspace: { ...workspace, activePlanId: plan.id },
    active: {
      objects: [...(set?.objects ?? []), ...plan.objects],
      timeline: plan.timeline,
      actionAxes: plan.actionAxes,
      layerFolders: plan.layerFolders,
      viewport: plan.viewport,
      metadata: metadataForPlan(workspace, plan),
    },
  };
}

// Nueva escena (planta vacía) en un escenario existente o en uno nuevo.
export function addPlan(workspace, { locationId = null, locationName = "" } = {}) {
  let { studio } = workspace;
  let targetId = locationId;
  if (!targetId) {
    const base = text(locationName) || `Escenario ${studio.locations.length + 1}`;
    let name = base;
    for (let index = 2; studio.locations.some((location) => nameKey(location.name) === nameKey(name)); index += 1) name = `${base} ${index}`;
    const located = ensureLocation(studio, name);
    studio = located.studio;
    targetId = located.location.id;
  }
  const created = addProvisionalScene(studio, { locationId: targetId });
  const plan = emptyPlan(created.scene.id);
  const sets = workspace.sets.some((set) => set.locationId === targetId) ? workspace.sets : [...workspace.sets, { locationId: targetId, objects: [] }];
  return { workspace: { ...workspace, studio: created.studio, plans: [...workspace.plans, plan], sets }, planId: plan.id };
}

// Copia de una planta (misma escena de partida en el mismo escenario) con ids nuevos.
export function duplicatePlan(workspace, planId) {
  const source = workspace.plans.find((item) => item.id === planId);
  const sourceScene = sceneOfPlan(workspace, source);
  if (!source || !sourceScene) return { workspace, planId };
  const created = addProvisionalScene(workspace.studio, { locationId: sourceScene.locationId, sequenceId: sourceScene.sequenceId });
  const studio = { ...created.studio, scenes: replaceEntity(created.studio.scenes, { ...created.scene, intExt: sourceScene.intExt, timeOfDay: sourceScene.timeOfDay }) };
  const idMap = new Map(source.objects.map((object) => [object.id, crypto.randomUUID()]));
  const objects = source.objects.map((object) => ({
    ...object,
    id: idMap.get(object.id),
    trackingTargetId: idMap.get(object.trackingTargetId) ?? object.trackingTargetId ?? null,
  }));
  const tracks = Object.fromEntries(Object.entries(source.timeline?.tracks ?? {}).map(([id, keyframes]) => [idMap.get(id) ?? id, keyframes]));
  const actionAxes = (source.actionAxes ?? []).map((axis) => ({ ...axis, id: crypto.randomUUID(), personAId: idMap.get(axis.personAId) ?? axis.personAId, personBId: idMap.get(axis.personBId) ?? axis.personBId }));
  const plan = emptyPlan(created.scene.id, { objects, timeline: { ...source.timeline, tracks }, actionAxes, layerFolders: source.layerFolders, viewport: source.viewport, notes: source.notes });
  return { workspace: { ...workspace, studio, plans: [...workspace.plans, plan] }, planId: plan.id };
}

// Quita una planta. Su escena desaparece si la había creado SET; el escenario y su
// arquitectura se conservan. Siempre queda al menos una planta.
export function removePlan(workspace, planId) {
  if (workspace.plans.length < 2) return workspace;
  const plan = workspace.plans.find((item) => item.id === planId);
  const scene = sceneOfPlan(workspace, plan);
  const plans = workspace.plans.filter((item) => item.id !== planId);
  const scenes = scene && scene.provisional && scene.origin?.module === "SET"
    ? workspace.studio.scenes.filter((item) => item.id !== scene.id)
    : workspace.studio.scenes;
  return {
    ...workspace,
    studio: { ...workspace.studio, scenes },
    plans,
    activePlanId: workspace.activePlanId === planId ? plans[0].id : workspace.activePlanId,
  };
}

// Etiqueta corta de una planta: «ESC. 3B», o «Escena sin numerar».
export function planLabel(workspace, plan) {
  const scene = sceneOfPlan(workspace, plan);
  const code = scene ? sceneLabel(workspace.studio, scene, "production") : "";
  return code ? `ESC. ${code}` : "Escena sin numerar";
}

// Plantas agrupadas por escenario o por secuencia, en orden de guion.
export function groupPlans(workspace, by = "location") {
  const { studio } = workspace;
  const sequenceOf = (plan) => studio.sequences.find((item) => item.id === sceneOfPlan(workspace, plan)?.sequenceId);
  const sortKey = (plan) => {
    const sequence = sequenceOf(plan);
    const number = Number.parseFloat(sequence?.number);
    return [Number.isFinite(number) ? number : Infinity, text(sequence?.number), text(sceneOfPlan(workspace, plan)?.letter), workspace.plans.indexOf(plan)];
  };
  const compare = (a, b) => {
    const left = sortKey(a);
    const right = sortKey(b);
    for (let index = 0; index < left.length; index += 1) {
      if (left[index] < right[index]) return -1;
      if (left[index] > right[index]) return 1;
    }
    return 0;
  };
  const sorted = [...workspace.plans].sort(compare);
  if (by === "sequence") {
    const groups = new Map();
    sorted.forEach((plan) => {
      const sequence = sequenceOf(plan);
      const key = sequence?.id ?? "none";
      if (!groups.has(key)) groups.set(key, { id: key, title: sequence ? [`Secuencia ${sequence.number}`, sequence.title].filter(Boolean).join(" · ") : "Sin secuencia", plans: [] });
      groups.get(key).plans.push(plan);
    });
    return [...groups.values()];
  }
  return studio.locations
    .map((location) => ({ id: location.id, title: location.name, plans: sorted.filter((plan) => sceneOfPlan(workspace, plan)?.locationId === location.id) }))
    .filter((group) => group.plans.length || workspace.sets.some((set) => set.locationId === group.id && set.objects.length));
}
