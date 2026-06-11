export const PROJECT_VERSION = 6;
export const EMPTY_VIEWPORT = { centerX: 0, centerY: 0, zoom: 1 };

const TYPE_DEFAULTS = {
  camera: {
    width: 62,
    height: 44,
    trackingTargetId: null,
    fieldOfViewVisible: true,
    fieldOfViewAngle: 54,
    fieldOfViewDistance: 220,
  },
  person: {
    width: 46,
    height: 46,
    lookDirectionVisible: true,
    movementArrowVisible: false,
    actionText: "",
  },
  light: {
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
    swingDirection: "in",
    hingeSide: "left",
  },
  window: {
    width: 120,
    height: 18,
    windowKind: "sliding",
  },
};

const SUPPORTED_TYPES = ["camera", "person", "light", "door", "window", "wall"];

export function createObject(type, name, overrides = {}) {
  if (type === "wall") return createWall(overrides.wallKind ?? "fixed", overrides);
  return {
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
    notes: "",
    ...TYPE_DEFAULTS[type],
    ...overrides,
  };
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
    notes: overrides.notes ?? "",
  };
}

export function nextAutomaticName(objects, type, wallKind) {
  const count = objects.filter((object) => object.type === type && (!wallKind || object.wallKind === wallKind)).length;
  if (type === "camera") return `Cámara ${String.fromCharCode(65 + count)}`;
  if (type === "person") return `Personaje ${count + 1}`;
  if (type === "light") return `Luz ${count + 1}`;
  if (type === "door") return `Puerta ${count + 1}`;
  if (type === "window") return `Ventana ${count + 1}`;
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
    return createObject(object.type, name, { ...object, name, label: name });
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
  const objects = normalizeObjects(input?.objects ?? input ?? [], options);
  return {
    app: "PLANTA",
    version: PROJECT_VERSION,
    savedAt: input?.savedAt ?? new Date().toISOString(),
    scene: input?.scene ?? "Nueva planta",
    units: "cm",
    gridSize: 20,
    viewport: normalizeViewport(input?.viewport),
    objects,
  };
}

export function createProject(objects, viewport, scene = "Nueva planta") {
  return {
    app: "PLANTA",
    version: PROJECT_VERSION,
    savedAt: new Date().toISOString(),
    scene,
    units: "cm",
    gridSize: 20,
    viewport: normalizeViewport(viewport),
    objects,
  };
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
