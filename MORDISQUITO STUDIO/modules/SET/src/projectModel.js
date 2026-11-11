import { normalizeSceneInfo } from "./sceneInfo.js";
import { normalizeTimeline } from "./timeline.js";
import { normalizeActionAxes } from "./framing.js";
import { cameraVariant } from "./equipment.js";
import { activatePlan, commitWorkspace, createWorkspace, metadataForPlan, normalizeWorkspace } from "./workspace.js";

// 11: varias escenas por escenario sobre el contrato común v2 (workspace).
export const PROJECT_VERSION = 11;
export const EMPTY_VIEWPORT = { centerX: 0, centerY: 0, zoom: 1 };
export const PERSON_COLORS = ["#36586B", "#80643B", "#596B45", "#6D4E68", "#8B5A4A", "#3F6B67", "#665B4C", "#4F5874"];

const TYPE_DEFAULTS = {
  camera: {
    width: 62,
    height: 44,
    trackingTargetId: null,
    fieldOfViewVisible: true,
    fieldOfViewAngle: 54,
    fieldOfViewDistance: 220,
    movementMode: "fixed",
    showTrajectory: true,
    positionPath: null,
    cameraSubtype: null,
    // Nota libre del equipo (modelo, soporte, accesorios); no cambia el dibujo.
    cameraEquipment: "",
    cameraSensorWidth: 36,
    shotNumber: "",
    shotSize: "",
    shotAngle: "",
    shotHeight: "",
    shotMovement: "",
    shotDescription: "",
    // Guion técnico: fotogramas por segundo, sonido y tiempos (minutos) de preparación y rodaje.
    shotFps: "",
    shotSound: "",
    shotSetupMinutes: null,
    shotShootMinutes: null,
    // Posiciones siguientes (2, 3…) de un travelling; la posición 1 es la propia cámara.
    positions: [],
    // Eje de acción de referencia: null = automático (según quién está en cuadro), "none" = no comprobar.
    axisId: null,
    // Cruzar el eje a propósito (p. ej. para marcar un cambio): no se avisa, se anota.
    axisCrossingIntended: false,
  },
  person: {
    width: 46,
    height: 46,
    lookDirectionVisible: true,
    movementArrowVisible: false,
    actionText: "",
    // Posiciones siguientes (2, 3…) del personaje; la posición 1 es el propio personaje.
    positions: [],
    // La trayectoria pasa en curva por las posiciones salvo que se pida recta.
    straightTrajectory: false,
    movementMode: "fixed",
    showTrajectory: true,
    positionPath: null,
  },
  light: {
    // Función en el esquema de iluminación (Principal, Relleno…); vacía si no se indica.
    lightRole: "",
    width: 62,
    height: 46,
    lightBeamVisible: true,
    lightBeamAngle: 45,
    lightBeamDistance: 190,
    lightType: "Foco",
  },
  door: {
    width: 90,
    height: 18,
    doorKind: "swing",
    swingDirection: "in",
    hingeSide: "left",
  },
  window: {
    width: 120,
    height: 18,
    windowKind: "sliding",
  },
  prop: {
    width: 70,
    height: 70,
    propKind: "chair",
    opacity: 1,
  },
  shape: {
    width: 100,
    height: 100,
    shapeKind: "rectangle",
    fill: "#f3efe8",
    strokeColor: "#111111",
    strokeWidth: 2,
    opacity: 1,
    semanticUse: "",
  },
  drawing: {
    width: 100,
    height: 100,
    drawingKind: "freehand",
    points: [],
    closed: false,
    fill: "none",
    strokeColor: "#111111",
    strokeWidth: 3,
    smoothing: "medium",
    opacity: 1,
  },
  image: {
    width: 240,
    height: 160,
    imageContentWidth: 240,
    imageContentHeight: 160,
    src: "",
    opacity: 1,
    imageOffsetX: 0,
    imageOffsetY: 0,
    imageScale: 1,
  },
  text: {
    width: 180,
    height: 50,
    text: "Texto",
    fontFamily: "Manrope",
    fontSize: 24,
    fontWeight: 400,
    textAlign: "center",
    fill: "#111111",
    backgroundColor: "transparent",
    opacity: 1,
  },
};

const SUPPORTED_TYPES = ["camera", "person", "light", "door", "window", "prop", "shape", "drawing", "image", "text", "wall"];

export function createObject(type, name, overrides = {}) {
  if (type === "wall") return createWall(overrides.wallKind ?? "fixed", overrides);
  const object = {
    id: overrides.id ?? crypto.randomUUID(),
    type,
    name,
    label: name,
    x: 0,
    y: 0,
    rotation: 0,
    color: "#111111",
    locked: false,
    visible: true,
    groupId: null,
    folderId: null,
    notes: "",
    ...TYPE_DEFAULTS[type],
    ...overrides,
  };
  if (["camera", "person"].includes(type)) {
    object.positionPath = normalizePositionPath(object.positionPath);
    object.movementMode = object.positionPath ? object.movementMode ?? "path" : object.movementMode ?? "fixed";
    object.showTrajectory = object.showTrajectory !== false;
    object.positions = normalizePositions(object.positions);
  }
  if (type === "drawing") {
    object.drawingKind = object.drawingKind === "vector" ? "vector" : "freehand";
    object.closed = Boolean(object.closed);
    object.fill = "none";
    object.smoothing = ["low", "medium", "high", "none"].includes(object.smoothing) ? object.smoothing : "medium";
    object.points = normalizeDrawingPoints(object.points);
  }
  if (type === "image") {
    object.imageContentWidth = Math.max(10, Number(overrides.imageContentWidth) || object.width);
    object.imageContentHeight = Math.max(10, Number(overrides.imageContentHeight) || object.height);
  }
  return object;
}

function normalizeDrawingPoints(points) {
  if (!Array.isArray(points)) return [];
  return points
    .filter((point) => Number.isFinite(Number(point?.x)) && Number.isFinite(Number(point?.y)))
    .map((point) => ({
      x: Number(point.x),
      y: Number(point.y),
      ...(Number.isFinite(Number(point.inX)) && Number.isFinite(Number(point.inY)) ? { inX: Number(point.inX), inY: Number(point.inY) } : {}),
      ...(Number.isFinite(Number(point.outX)) && Number.isFinite(Number(point.outY)) ? { outX: Number(point.outX), outY: Number(point.outY) } : {}),
    }));
}

function normalizePositions(positions) {
  if (!Array.isArray(positions)) return [];
  return positions
    .filter((position) => Number.isFinite(Number(position?.x)) && Number.isFinite(Number(position?.y)))
    .map((position) => ({
      id: position.id ?? crypto.randomUUID(),
      x: Number(position.x),
      y: Number(position.y),
      rotation: Number.isFinite(Number(position.rotation)) && position.rotation !== null ? Number(position.rotation) : null,
      corner: Boolean(position.corner),
    }));
}

function normalizePositionPath(positionPath) {
  if (!positionPath || !Array.isArray(positionPath.points)) return null;
  const points = positionPath.points
    .filter((point) => Number.isFinite(Number(point?.x)) && Number.isFinite(Number(point?.y)))
    .map((point) => ({
      x: Number(point.x),
      y: Number(point.y),
      ...(Number.isFinite(Number(point.inX)) && Number.isFinite(Number(point.inY)) ? { inX: Number(point.inX), inY: Number(point.inY) } : {}),
      ...(Number.isFinite(Number(point.outX)) && Number.isFinite(Number(point.outY)) ? { outX: Number(point.outX), outY: Number(point.outY) } : {}),
    }));
  if (points.length < 2) return null;
  return {
    type: ["pen", "circle", "ellipse"].includes(positionPath.type) ? positionPath.type : "pen",
    closed: Boolean(positionPath.closed),
    points,
  };
}

export function nextPersonColor(objects) {
  const count = objects.filter((object) => object.type === "person").length;
  return PERSON_COLORS[count % PERSON_COLORS.length];
}

export function createWall(wallKind = "fixed", overrides = {}) {
  const x1 = overrides.x1 ?? 0;
  const y1 = overrides.y1 ?? 0;
  const x2 = overrides.x2 ?? x1 + 200;
  const y2 = overrides.y2 ?? y1;
  return {
    id: overrides.id ?? crypto.randomUUID(),
    type: "wall",
    wallKind,
    name: overrides.name ?? (wallKind === "fixed" ? "Muro fijo" : "Muro móvil"),
    label: overrides.label ?? overrides.name ?? (wallKind === "fixed" ? "Muro fijo" : "Muro móvil"),
    x1,
    y1,
    x2,
    y2,
    controlX: overrides.controlX ?? (x1 + x2) / 2,
    controlY: overrides.controlY ?? (y1 + y2) / 2,
    thickness: overrides.thickness ?? 15,
    pathId: overrides.pathId ?? null,
    color: overrides.color ?? "#4f514f",
    locked: overrides.locked ?? false,
    visible: overrides.visible ?? true,
    groupId: overrides.groupId ?? null,
    folderId: overrides.folderId ?? null,
    notes: overrides.notes ?? "",
  };
}

export function nextAutomaticName(objects, type, wallKind) {
  const count = objects.filter((object) => object.type === type && (!wallKind || object.wallKind === wallKind)).length;
  if (type === "camera") return `Cámara ${String.fromCharCode(65 + count)}`;
  if (type === "person") return `Personaje ${count + 1}`;
  if (type === "light") return `${wallKind && wallKind !== "Foco" ? wallKind : "Luz"} ${count + 1}`;
  if (type === "door") return `Puerta ${count + 1}`;
  if (type === "window") return `Ventana ${count + 1}`;
  if (type === "prop") {
    const labels = {
      chair: "Silla", "table-square": "Mesa cuadrada", "table-rectangular": "Mesa rectangular",
      "table-round": "Mesa redonda", "table-oval": "Mesa ovalada", sofa: "Sofá", bed: "Cama",
      wardrobe: "Armario", car: "Coche", bicycle: "Bicicleta", suitcase: "Maleta", crate: "Caja",
      laptop: "Portátil", phone: "Móvil", book: "Libro", cup: "Taza", bottle: "Botella",
      clapperboard: "Claqueta", radio: "Radio", monitor: "Monitor", "floor-lamp": "Lámpara",
      "coat-rack": "Perchero", mirror: "Espejo", "director-chair": "Silla de dirección",
      "boom-mic": "Pértiga", plant: "Planta",
    };
    return `${labels[wallKind] ?? "Atrezzo"} ${count + 1}`;
  }
  if (type === "shape") return `${wallKind === "ellipse" ? "Círculo" : wallKind === "triangle" ? "Triángulo" : "Rectángulo"} ${count + 1}`;
  if (type === "drawing") return `Dibujo ${count + 1}`;
  if (type === "image") return `Imagen ${count + 1}`;
  if (type === "text") return `Texto ${count + 1}`;
  return `${wallKind === "mobile" ? "Muro móvil" : "Muro fijo"} ${count + 1}`;
}

function isOriginalDemo(objects) {
  const demo = [
    ["camera", 250, 435],
    ["camera", 735, 455],
    ["person", 435, 345],
    ["person", 620, 345],
    ["light", 315, 185],
  ];
  return objects.length === demo.length && demo.every(([type, x, y], index) => {
    const object = objects[index];
    return object?.type === type && object.x === x && object.y === y;
  });
}

export function normalizeObjects(input, { removeDemo = false } = {}) {
  if (!Array.isArray(input)) throw new Error("El proyecto no contiene objetos válidos.");
  if (removeDemo && isOriginalDemo(input)) return [];

  const supported = input.filter((object) => SUPPORTED_TYPES.includes(object?.type));
  return supported.map((object, index) => {
    if (object.type === "wall") {
      return createWall(object.wallKind === "mobile" ? "mobile" : "fixed", object);
    }
    const name = object.name || object.label || nextAutomaticName(supported.slice(0, index), object.type);
    // Las cámaras de antes de «Equipo» pasan su tipo a esa nota para no perder el dato.
    const equipment = object.type === "camera" && object.cameraEquipment == null && object.cameraSubtype
      ? { cameraEquipment: cameraVariant(object.cameraSubtype).label }
      : {};
    return createObject(object.type, name, { ...object, ...equipment, name, label: name });
  });
}

export function normalizeViewport(viewport) {
  return {
    centerX: Number.isFinite(viewport?.centerX) ? viewport.centerX : 0,
    centerY: Number.isFinite(viewport?.centerY) ? viewport.centerY : 0,
    zoom: Math.min(4, Math.max(0.1, Number.isFinite(viewport?.zoom) ? viewport.zoom : 1)),
  };
}

export function normalizeProject(input, options = {}) {
  const inputObjects = Array.isArray(input) ? input : input?.objects;
  if (!Array.isArray(inputObjects)) throw new Error("El archivo no contiene un proyecto SET válido.");
  if (input?.version > PROJECT_VERSION) throw new Error("Este proyecto necesita una versión más reciente de SET.");
  validateObjects(inputObjects);
  const objects = normalizeObjects(inputObjects, options);
  const objectIds = new Set(objects.map((object) => object.id));
  const layerFolders = Array.isArray(input?.layerFolders)
    ? input.layerFolders
      .filter((folder) => folder?.id)
      .map((folder, index) => ({
        id: folder.id,
        name: folder.name || `Carpeta ${index + 1}`,
        collapsed: Boolean(folder.collapsed),
      }))
    : [];
  const folderIds = new Set(layerFolders.map((folder) => folder.id));
  const normalizedObjects = objects.map((object) => ({
    ...object,
    folderId: folderIds.has(object.folderId) && objectIds.has(object.id) ? object.folderId : null,
  }));
  const project = {
    app: "SET",
    version: PROJECT_VERSION,
    savedAt: input?.savedAt ?? new Date().toISOString(),
    scene: input?.scene ?? "Nueva planta",
    metadata: {
      production: input?.metadata?.production ?? "",
      author: input?.metadata?.author ?? "",
      shootingDate: input?.metadata?.shootingDate ?? "",
      notes: input?.metadata?.notes ?? "",
      // Obra y escena (título, secuencia, ESC., escenario, INT./EXT., momento del día).
      ...normalizeSceneInfo(input?.metadata),
    },
    units: "cm",
    gridSize: 20,
    viewport: normalizeViewport(input?.viewport),
    objects: normalizedObjects,
    layerFolders,
    timeline: normalizeTimeline(input?.timeline, normalizedObjects),
    // Las versiones anteriores guardaban un único eje en actionAxis.
    actionAxes: normalizeActionAxes(input?.actionAxes, normalizedObjects, input?.actionAxis),
  };
  return { ...project, ...restoreWorkspace(input?.workspace, project, options) };
}

// Escenarios y escenas. Un proyecto anterior a la versión 11 se convierte en un escenario
// con una escena. En el archivo, la planta activa y su escenario viajan solo en `objects`
// (sin duplicar); aquí se reconstruyen y se normalizan las demás plantas y escenarios.
// Comprueba los objetos de un archivo antes de abrirlo: los de la escena activa y los de
// las demás escenas y escenarios guardados en él.
function validateObjects(inputObjects) {
  const ids = new Set();
  inputObjects.forEach((object) => {
    if (!object || !SUPPORTED_TYPES.includes(object.type)) throw new Error("El proyecto contiene un tipo de objeto no compatible.");
    if (object.id != null) {
      if (typeof object.id !== "string" || !object.id || ids.has(object.id)) throw new Error("El proyecto contiene identificadores repetidos o inválidos.");
      ids.add(object.id);
    }
    const numericFields = ["x", "y", "rotation", "width", "height", "x1", "y1", "x2", "y2", "controlX", "controlY", "thickness", "opacity", "fieldOfViewAngle", "cameraSensorWidth", "shotSetupMinutes", "shotShootMinutes"];
    numericFields.forEach((key) => {
      if (object[key] != null && !Number.isFinite(object[key])) throw new Error(`Valor inválido: ${key}.`);
    });
    ["width", "height", "thickness", "cameraSensorWidth"].forEach((key) => {
      if (object[key] != null && object[key] <= 0) throw new Error(`El valor de ${key} debe ser positivo.`);
    });
    if (object.type === "image" && object.src && !/^data:image\/(png|jpeg|webp|gif);base64,/i.test(object.src)) {
      throw new Error("Las imágenes del proyecto deben estar incorporadas como PNG, JPG, WEBP o GIF.");
    }
  });
}

function restoreWorkspace(input, project, options) {
  const active = { objects: project.objects, timeline: project.timeline, actionAxes: project.actionAxes, layerFolders: project.layerFolders, viewport: project.viewport, metadata: project.metadata };
  const stored = normalizeWorkspace(input);
  if (!stored) return { workspace: createWorkspace(active) };
  const activePlan = stored.plans.find((plan) => plan.id === stored.activePlanId);
  const activeSceneLocation = stored.studio.scenes.find((scene) => scene.id === activePlan.sceneId)?.locationId;
  const sets = stored.sets.map((set) => {
    if (set.locationId === activeSceneLocation) return set;
    validateObjects(set.objects);
    return { ...set, objects: normalizeObjects(set.objects, options) };
  });
  const plans = stored.plans.map((plan) => {
    if (plan.id === activePlan.id) return plan;
    validateObjects(plan.objects);
    const objects = normalizeObjects(plan.objects, options);
    const setObjects = sets.find((set) => set.locationId === stored.studio.scenes.find((scene) => scene.id === plan.sceneId)?.locationId)?.objects ?? [];
    return { ...plan, objects, timeline: normalizeTimeline(plan.timeline, [...setObjects, ...objects]), actionAxes: normalizeActionAxes(plan.actionAxes, objects) };
  });
  const workspace = commitWorkspace({ ...stored, sets, plans }, { ...active, metadata: metadataForPlan(stored, activePlan) });
  return { workspace, metadata: { ...project.metadata, ...activatePlan(workspace, workspace.activePlanId).active.metadata } };
}

// Para guardar: reparte la copia de trabajo y quita del espacio de trabajo los objetos de la
// planta activa y de su escenario, que ya van en `objects`.
function packWorkspace(workspace, active) {
  if (!workspace) return undefined;
  const committed = commitWorkspace(workspace, active);
  const plan = committed.plans.find((item) => item.id === committed.activePlanId);
  const locationId = committed.studio.scenes.find((scene) => scene.id === plan?.sceneId)?.locationId;
  return {
    ...committed,
    plans: committed.plans.map((item) => (item.id === plan?.id ? { ...item, objects: null } : item)),
    sets: committed.sets.map((set) => (set.locationId === locationId ? { ...set, objects: null } : set)),
  };
}

export function createProject(objects, viewport, scene = "Nueva planta", timeline, metadata = {}, layerFolders = [], actionAxes = [], workspace = null) {
  const normalizedTimeline = normalizeTimeline(timeline, objects);
  const normalizedAxes = normalizeActionAxes(actionAxes, objects);
  return {
    app: "SET",
    version: PROJECT_VERSION,
    savedAt: new Date().toISOString(),
    scene,
    metadata: {
      production: metadata.production ?? "",
      author: metadata.author ?? "",
      shootingDate: metadata.shootingDate ?? "",
      notes: metadata.notes ?? "",
      ...normalizeSceneInfo(metadata),
    },
    units: "cm",
    gridSize: 20,
    viewport: normalizeViewport(viewport),
    objects,
    layerFolders,
    timeline: normalizedTimeline,
    actionAxes: normalizedAxes,
    workspace: packWorkspace(workspace, { objects, timeline: normalizedTimeline, actionAxes: normalizedAxes, layerFolders, viewport, metadata }),
  };
}

// Las ediciones crean objetos nuevos y conservan los no tocados, así que basta comparar
// referencias y solo serializar los valores pequeños que cambian. Evita convertir a texto
// el proyecto entero (con sus imágenes) en cada movimiento del ratón.
const valuesEquivalent = (left, right) => left === right
  || (typeof left === "object" && typeof right === "object" && left !== null && right !== null
    && JSON.stringify(left) === JSON.stringify(right));

function objectEquivalent(left, right) {
  if (left === right) return true;
  if (!left || !right) return false;
  const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
  for (const key of keys) {
    if (!valuesEquivalent(left[key], right[key])) return false;
  }
  return true;
}

export function projectsEquivalent(left, right) {
  if (left === right) return true;
  if (!left || !right) return false;
  const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
  for (const key of keys) {
    if (left[key] === right[key]) continue;
    if (key === "objects") {
      const a = left.objects;
      const b = right.objects;
      if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
      if (!a.every((object, index) => objectEquivalent(object, b[index]))) return false;
      continue;
    }
    if (!valuesEquivalent(left[key], right[key])) return false;
  }
  return true;
}

export function selectionWithGroups(objects, ids) {
  const selected = new Set(ids);
  const groupIds = new Set(
    objects
      .filter((object) => selected.has(object.id) && object.groupId)
      .map((object) => object.groupId),
  );
  if (groupIds.size) {
    objects.forEach((object) => {
      if (groupIds.has(object.groupId)) selected.add(object.id);
    });
  }
  return [...selected];
}

export function reorderObjects(objects, id, direction) {
  const index = objects.findIndex((object) => object.id === id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= objects.length) return objects;
  const reordered = [...objects];
  [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
  return reordered;
}
