import { positionSamples } from "./positions.js";

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function snapValue(value, gridSize = 20) {
  return Math.round(value / gridSize) * gridSize;
}

export function snapPoint(point, objects, gridSize = 20, threshold = 12, excludeId) {
  let candidate = { x: snapValue(point.x, gridSize), y: snapValue(point.y, gridSize) };
  let bestDistance = Math.hypot(candidate.x - point.x, candidate.y - point.y);

  objects.forEach((object) => {
    if (object.id === excludeId) return;
    const snapTargets = object.type === "wall"
      ? [{ x: object.x1, y: object.y1 }, { x: object.x2, y: object.y2 }]
      : [{ x: object.x, y: object.y }];
    snapTargets.forEach((endpoint) => {
      const distance = Math.hypot(endpoint.x - point.x, endpoint.y - point.y);
      if (distance < threshold && distance < bestDistance) {
        candidate = endpoint;
        bestDistance = distance;
      }
    });
  });

  return bestDistance <= threshold ? candidate : point;
}

export function snapWallNode(point, objects, threshold = 12, excludeIds = []) {
  const excluded = new Set(excludeIds);
  let nearest = null;
  objects.forEach((object) => {
    if (object.type !== "wall" || excluded.has(object.id)) return;
    [
      { x: object.x1, y: object.y1 },
      { x: object.x2, y: object.y2 },
    ].forEach((endpoint) => {
      const distance = Math.hypot(endpoint.x - point.x, endpoint.y - point.y);
      if (distance <= threshold && (!nearest || distance < nearest.distance)) {
        nearest = { ...endpoint, distance };
      }
    });
  });
  return nearest ? { x: nearest.x, y: nearest.y } : null;
}

export function isClosingWallChain(point, origin, completedSegments = 0, threshold = 12) {
  if (!point || !origin || completedSegments < 2) return false;
  return Math.hypot(point.x - origin.x, point.y - origin.y) <= threshold;
}

export function wallPath(wall) {
  return `M ${wall.x1} ${wall.y1} Q ${wall.controlX} ${wall.controlY} ${wall.x2} ${wall.y2}`;
}

const wallEndpointKey = (point) => `${Math.round(point.x * 10) / 10}:${Math.round(point.y * 10) / 10}`;

export function wallNetworkIds(objects, wallId) {
  const walls = objects.filter((object) => object.type === "wall");
  const byId = new Map(walls.map((wall) => [wall.id, wall]));
  const start = byId.get(wallId);
  if (!start) return [];
  const compatible = (wall) => wall.wallKind === start.wallKind && wall.thickness === start.thickness;
  const endpointMap = new Map();
  walls.filter(compatible).forEach((wall) => {
    [
      { x: wall.x1, y: wall.y1 },
      { x: wall.x2, y: wall.y2 },
    ].forEach((point) => {
      const key = wallEndpointKey(point);
      if (!endpointMap.has(key)) endpointMap.set(key, []);
      endpointMap.get(key).push(wall.id);
    });
  });
  const connected = new Set();
  const pending = [wallId];
  while (pending.length) {
    const id = pending.pop();
    if (connected.has(id)) continue;
    connected.add(id);
    const wall = byId.get(id);
    if (!wall) continue;
    [
      { x: wall.x1, y: wall.y1 },
      { x: wall.x2, y: wall.y2 },
    ].forEach((point) => {
      endpointMap.get(wallEndpointKey(point))?.forEach((neighborId) => {
        if (!connected.has(neighborId)) pending.push(neighborId);
      });
    });
  }
  return [...connected];
}

export function wallNodeUpdates(objects, wall, side, point) {
  const origin = side === "start" ? { x: wall.x1, y: wall.y1 } : { x: wall.x2, y: wall.y2 };
  const key = wallEndpointKey(origin);
  return objects
    .filter((object) => object.type === "wall")
    .filter((object) => object.wallKind === wall.wallKind && object.thickness === wall.thickness)
    .filter((object) => (
      wallEndpointKey({ x: object.x1, y: object.y1 }) === key
      || wallEndpointKey({ x: object.x2, y: object.y2 }) === key
    ))
    .map((object) => {
      const atStart = wallEndpointKey({ x: object.x1, y: object.y1 }) === key;
      const oldPoint = atStart ? { x: object.x1, y: object.y1 } : { x: object.x2, y: object.y2 };
      const dx = point.x - oldPoint.x;
      const dy = point.y - oldPoint.y;
      return {
        id: object.id,
        patch: atStart
          ? { x1: point.x, y1: point.y, controlX: object.controlX + dx / 2, controlY: object.controlY + dy / 2 }
          : { x2: point.x, y2: point.y, controlX: object.controlX + dx / 2, controlY: object.controlY + dy / 2 },
      };
    });
}

export function wallSegmentMoveUpdates(objects, wall, dx, dy) {
  const byId = new Map();
  const sourceById = new Map(objects.map((object) => [object.id, object]));
  [
    ...wallNodeUpdates(objects, wall, "start", { x: wall.x1 + dx, y: wall.y1 + dy }),
    ...wallNodeUpdates(objects, wall, "end", { x: wall.x2 + dx, y: wall.y2 + dy }),
  ].forEach(({ id, patch }) => {
    const previous = byId.get(id)?.patch ?? {};
    const source = sourceById.get(id);
    const merged = { ...previous, ...patch };
    if (source && Number.isFinite(previous.controlX) && Number.isFinite(patch.controlX)) {
      merged.controlX = previous.controlX + (patch.controlX - source.controlX);
      merged.controlY = previous.controlY + (patch.controlY - source.controlY);
    }
    byId.set(id, { id, patch: merged });
  });
  return [...byId.values()];
}

export function wallStructureSelectionIds(objects, wallId) {
  const wallIds = wallNetworkIds(objects, wallId);
  const wallSet = new Set(wallIds);
  const openingIds = objects
    .filter((object) => ["door", "window"].includes(object.type) && wallSet.has(object.wallId))
    .map((object) => object.id);
  return [...wallIds, ...openingIds];
}

export function isFreeWallEndpoint(objects, wall, side) {
  const point = side === "start" ? { x: wall.x1, y: wall.y1 } : { x: wall.x2, y: wall.y2 };
  const key = wallEndpointKey(point);
  const connections = objects
    .filter((object) => object.type === "wall")
    .filter((object) => object.wallKind === wall.wallKind && object.thickness === wall.thickness)
    .filter((object) => (
      wallEndpointKey({ x: object.x1, y: object.y1 }) === key
      || wallEndpointKey({ x: object.x2, y: object.y2 }) === key
    ));
  return connections.length === 1;
}

export function constrainPointToAngles(origin, point, stepDegrees = 45) {
  const dx = point.x - origin.x;
  const dy = point.y - origin.y;
  const distance = Math.hypot(dx, dy);
  if (!distance) return point;
  const step = stepDegrees * Math.PI / 180;
  const angle = Math.round(Math.atan2(dy, dx) / step) * step;
  return {
    x: origin.x + Math.cos(angle) * distance,
    y: origin.y + Math.sin(angle) * distance,
  };
}

export function buildWallRuns(walls) {
  const groups = new Map();
  walls.forEach((wall) => {
    const styleKey = `${wall.wallKind}:${wall.thickness}:${wall.color ?? ""}`;
    if (!groups.has(styleKey)) groups.set(styleKey, []);
    groups.get(styleKey).push(wall);
  });

  const runs = [];
  groups.forEach((groupWalls) => {
    const adjacency = new Map();
    groupWalls.forEach((wall) => {
      [
        { side: "start", point: { x: wall.x1, y: wall.y1 } },
        { side: "end", point: { x: wall.x2, y: wall.y2 } },
      ].forEach((endpoint) => {
        const key = wallEndpointKey(endpoint.point);
        if (!adjacency.has(key)) adjacency.set(key, []);
        adjacency.get(key).push({ wall, side: endpoint.side });
      });
    });

    const unused = new Set(groupWalls.map((wall) => wall.id));
    while (unused.size) {
      const candidates = groupWalls.filter((wall) => unused.has(wall.id));
      const first = candidates.find((wall) => {
        const startDegree = adjacency.get(wallEndpointKey({ x: wall.x1, y: wall.y1 }))
          ?.filter(({ wall: item }) => unused.has(item.id)).length ?? 0;
        const endDegree = adjacency.get(wallEndpointKey({ x: wall.x2, y: wall.y2 }))
          ?.filter(({ wall: item }) => unused.has(item.id)).length ?? 0;
        return startDegree <= 1 || endDegree <= 1;
      }) ?? candidates[0];
      const firstStartDegree = adjacency.get(wallEndpointKey({ x: first.x1, y: first.y1 }))
        ?.filter(({ wall }) => unused.has(wall.id)).length ?? 0;
      let side = firstStartDegree <= 1 ? "start" : "end";
      let current = first;
      const runStart = side === "start"
        ? { x: current.x1, y: current.y1, dx: current.controlX - current.x1, dy: current.controlY - current.y1 }
        : { x: current.x2, y: current.y2, dx: current.controlX - current.x2, dy: current.controlY - current.y2 };
      let d = `M ${runStart.x} ${runStart.y}`;
      const wallIds = [];
      let runEnd = runStart;

      while (current) {
        const forward = side === "start";
        const end = forward ? { x: current.x2, y: current.y2 } : { x: current.x1, y: current.y1 };
        runEnd = forward
          ? { ...end, dx: current.x2 - current.controlX, dy: current.y2 - current.controlY }
          : { ...end, dx: current.x1 - current.controlX, dy: current.y1 - current.controlY };
        d += ` Q ${current.controlX} ${current.controlY} ${end.x} ${end.y}`;
        wallIds.push(current.id);
        unused.delete(current.id);
        const next = adjacency.get(wallEndpointKey(end))?.find(({ wall }) => unused.has(wall.id));
        if (!next) break;
        current = next.wall;
        side = next.side;
      }

      const closed = wallIds.length > 2 && wallEndpointKey(runStart) === wallEndpointKey(runEnd);
      runs.push({
        id: wallIds.join(":"),
        d: closed ? `${d} Z` : d,
        wallIds,
        walls: wallIds.map((id) => groupWalls.find((wall) => wall.id === id)),
        wallKind: first.wallKind,
        thickness: first.thickness,
        color: first.color,
        start: closed ? null : runStart,
        end: closed ? null : runEnd,
        closed,
      });
    }
  });
  return runs;
}

// Trama de los muros fijos: rayas a 45° respecto al propio muro (no a la pantalla),
// recortadas a su grosor y a sus extremos, para que se vea igual en cualquier ángulo.
export function wallHatchPath(walls, thickness, spacing = 12) {
  const half = Math.max(0.5, thickness / 2 - 1);
  const parts = [];
  walls.forEach((drawn) => {
    // Se recorre siempre en el mismo sentido (hacia la derecha, o hacia abajo si es
    // vertical) para que la trama no cambie según hacia dónde se dibujó el muro.
    const reversed = drawn.x2 - drawn.x1 < -1e-6 || (Math.abs(drawn.x2 - drawn.x1) <= 1e-6 && drawn.y2 < drawn.y1);
    const wall = reversed ? { ...drawn, x1: drawn.x2, y1: drawn.y2, x2: drawn.x1, y2: drawn.y1 } : drawn;
    const steps = 48;
    const samples = [{ t: 0, s: 0 }];
    let previous = quadraticPoint(wall, 0);
    for (let index = 1; index <= steps; index += 1) {
      const point = quadraticPoint(wall, index / steps);
      samples.push({ t: index / steps, s: samples[index - 1].s + Math.hypot(point.x - previous.x, point.y - previous.y) });
      previous = point;
    }
    const length = samples[steps].s;
    if (length < 1) return;
    const frameAt = (s) => {
      const clamped = Math.min(length, Math.max(0, s));
      const index = Math.max(1, samples.findIndex((sample) => sample.s >= clamped));
      const a = samples[index - 1];
      const b = samples[index];
      const t = a.t + (b.t - a.t) * ((clamped - a.s) / ((b.s - a.s) || 1));
      const point = quadraticPoint(wall, t);
      let dx = 2 * (1 - t) * (wall.controlX - wall.x1) + 2 * t * (wall.x2 - wall.controlX);
      let dy = 2 * (1 - t) * (wall.controlY - wall.y1) + 2 * t * (wall.y2 - wall.controlY);
      if (Math.hypot(dx, dy) < 1e-6) { dx = wall.x2 - wall.x1; dy = wall.y2 - wall.y1; }
      const size = Math.hypot(dx, dy) || 1;
      return { point, nx: -dy / size, ny: dx / size };
    };
    const offsetPoint = (s, v) => {
      const frame = frameAt(s);
      return `${(frame.point.x + frame.nx * v).toFixed(2)} ${(frame.point.y + frame.ny * v).toFixed(2)}`;
    };
    const first = ((length % spacing) / 2) - Math.ceil(half / spacing) * spacing;
    for (let center = first; center < length + half; center += spacing) {
      const from = Math.max(-half, -center);
      const to = Math.min(half, length - center);
      if (to - from < 0.5) continue;
      parts.push(`M ${offsetPoint(center + from, from)} L ${offsetPoint(center + to, to)}`);
    }
  });
  return parts.join(" ");
}

export function quadraticPoint(wall, t) {
  const u = 1 - t;
  return {
    x: u * u * wall.x1 + 2 * u * t * wall.controlX + t * t * wall.x2,
    y: u * u * wall.y1 + 2 * u * t * wall.controlY + t * t * wall.y2,
  };
}

export function wallLength(wall, steps = 32) {
  let length = 0;
  let previous = { x: wall.x1, y: wall.y1 };
  for (let index = 1; index <= steps; index += 1) {
    const current = quadraticPoint(wall, index / steps);
    length += Math.hypot(current.x - previous.x, current.y - previous.y);
    previous = current;
  }
  return length;
}

export function wallCenter(wall) {
  return quadraticPoint(wall, 0.5);
}

export function nearestWallParameter(wall, point, steps = 128) {
  let bestT = 0;
  let bestDistance = Infinity;
  for (let index = 0; index <= steps; index += 1) {
    const t = index / steps;
    const candidate = quadraticPoint(wall, t);
    const distance = Math.hypot(candidate.x - point.x, candidate.y - point.y);
    if (distance < bestDistance) {
      bestT = t;
      bestDistance = distance;
    }
  }
  return { t: bestT, distance: bestDistance };
}

export function splitWallGeometry(wall, t) {
  const cut = clamp(t, 0, 1);
  const p0 = { x: wall.x1, y: wall.y1 };
  const p1 = { x: wall.controlX, y: wall.controlY };
  const p2 = { x: wall.x2, y: wall.y2 };
  const firstControl = {
    x: p0.x + (p1.x - p0.x) * cut,
    y: p0.y + (p1.y - p0.y) * cut,
  };
  const secondControl = {
    x: p1.x + (p2.x - p1.x) * cut,
    y: p1.y + (p2.y - p1.y) * cut,
  };
  const splitPoint = {
    x: firstControl.x + (secondControl.x - firstControl.x) * cut,
    y: firstControl.y + (secondControl.y - firstControl.y) * cut,
  };
  return {
    first: {
      x1: p0.x,
      y1: p0.y,
      controlX: firstControl.x,
      controlY: firstControl.y,
      x2: splitPoint.x,
      y2: splitPoint.y,
    },
    second: {
      x1: splitPoint.x,
      y1: splitPoint.y,
      controlX: secondControl.x,
      controlY: secondControl.y,
      x2: p2.x,
      y2: p2.y,
    },
  };
}

export function splitWallAndOpenings(objects, wallId, point, newWallId) {
  const wallIndex = objects.findIndex((object) => object.id === wallId && object.type === "wall");
  if (wallIndex < 0) return null;
  const wall = objects[wallIndex];
  const { t } = nearestWallParameter(wall, point);
  const minimumT = Math.min(0.25, 10 / Math.max(1, wallLength(wall)));
  if (t <= minimumT || t >= 1 - minimumT) return null;

  const geometry = splitWallGeometry(wall, t);
  const first = { ...wall, ...geometry.first };
  const second = {
    ...wall,
    ...geometry.second,
    id: newWallId,
    name: `${wall.name} B`,
    label: `${wall.name} B`,
  };
  const next = [...objects];
  next.splice(wallIndex, 1, first, second);
  return next.map((object) => {
    if (!["door", "window"].includes(object.type) || object.wallId !== wall.id || !Number.isFinite(object.wallT)) return object;
    if (object.wallT <= t) {
      return { ...object, wallId: first.id, wallT: object.wallT / t };
    }
    return { ...object, wallId: second.id, wallT: (object.wallT - t) / (1 - t) };
  });
}

export function doorPlacementOnWall(objects, point, threshold = 45) {
  let placement = null;
  objects.filter((object) => object.type === "wall").forEach((wall) => {
    for (let index = 0; index <= 64; index += 1) {
      const t = index / 64;
      const candidate = quadraticPoint(wall, t);
      const distance = Math.hypot(candidate.x - point.x, candidate.y - point.y);
      if (distance > threshold || (placement && distance >= placement.distance)) continue;
      const dx = 2 * (1 - t) * (wall.controlX - wall.x1) + 2 * t * (wall.x2 - wall.controlX);
      const dy = 2 * (1 - t) * (wall.controlY - wall.y1) + 2 * t * (wall.y2 - wall.controlY);
      placement = {
        x: candidate.x,
        y: candidate.y,
        rotation: Math.atan2(dy, dx) * 180 / Math.PI,
        wallId: wall.id,
        wallT: t,
        wallThickness: wall.thickness,
        distance,
      };
    }
  });
  return placement;
}

export function openingPlacementOnWall(wall, point, openingWidth = 0) {
  if (!wall) return null;
  const length = Math.max(1, wallLength(wall));
  const edgeMargin = Math.min(0.49, Math.max(0, openingWidth / 2 / length));
  let placement = null;
  for (let index = 0; index <= 128; index += 1) {
    const rawT = index / 128;
    const t = clamp(rawT, edgeMargin, 1 - edgeMargin);
    const candidate = quadraticPoint(wall, t);
    const distance = Math.hypot(candidate.x - point.x, candidate.y - point.y);
    if (placement && distance >= placement.distance) continue;
    const dx = 2 * (1 - t) * (wall.controlX - wall.x1) + 2 * t * (wall.x2 - wall.controlX);
    const dy = 2 * (1 - t) * (wall.controlY - wall.y1) + 2 * t * (wall.y2 - wall.controlY);
    placement = {
      x: candidate.x,
      y: candidate.y,
      rotation: Math.atan2(dy, dx) * 180 / Math.PI,
      wallId: wall.id,
      wallT: t,
      wallThickness: wall.thickness,
      distance,
    };
  }
  return placement;
}

export function openingPlacementOnNetwork(objects, wallId, point, openingWidth = 0) {
  const connectedIds = new Set(wallNetworkIds(objects, wallId));
  let placement = null;
  objects.forEach((object) => {
    if (object.type !== "wall" || !connectedIds.has(object.id)) return;
    const candidate = openingPlacementOnWall(object, point, openingWidth);
    if (candidate && (!placement || candidate.distance < placement.distance)) placement = candidate;
  });
  return placement;
}

export function alignAttachedOpenings(objects) {
  const walls = new Map(objects.filter((object) => object.type === "wall").map((wall) => [wall.id, wall]));
  return objects.map((object) => {
    if (!["door", "window"].includes(object.type) || !object.wallId || !Number.isFinite(object.wallT)) return object;
    const wall = walls.get(object.wallId);
    if (!wall) return { ...object, wallId: null, wallT: null };
    const t = clamp(object.wallT, 0, 1);
    const point = quadraticPoint(wall, t);
    const dx = 2 * (1 - t) * (wall.controlX - wall.x1) + 2 * t * (wall.x2 - wall.controlX);
    const dy = 2 * (1 - t) * (wall.controlY - wall.y1) + 2 * t * (wall.y2 - wall.controlY);
    return {
      ...object,
      x: point.x,
      y: point.y,
      rotation: Math.atan2(dy, dx) * 180 / Math.PI,
      wallThickness: wall.thickness,
    };
  });
}

export const alignAttachedDoors = alignAttachedOpenings;

export function objectBounds(object) {
  if (object.type === "wall") {
    const points = Array.from({ length: 17 }, (_, index) => quadraticPoint(object, index / 16));
    const padding = object.thickness / 2 + 28;
    return {
      minX: Math.min(...points.map((point) => point.x)) - padding,
      minY: Math.min(...points.map((point) => point.y)) - padding,
      maxX: Math.max(...points.map((point) => point.x)) + padding,
      maxY: Math.max(...points.map((point) => point.y)) + padding,
    };
  }

  // El cono de la cámara y el haz de la luz cuentan con su forma real (un triángulo girado),
  // no como un círculo alrededor del objeto: así el encuadre exportado no deja márgenes vacíos.
  const angle = (object.rotation || 0) * Math.PI / 180;
  const at = ([px, py]) => ({ x: object.x + px * Math.cos(angle) - py * Math.sin(angle), y: object.y + px * Math.sin(angle) + py * Math.cos(angle) });
  const half = Math.hypot(object.width ?? 50, object.height ?? 50) / 2;
  const points = [
    { x: object.x - half, y: object.y - half },
    // Nombre debajo del objeto.
    { x: object.x + half, y: object.y + half + 34 },
  ];
  if (object.type === "camera") {
    // Número de plano, altura y angulación y movimiento, a la derecha y arriba.
    points.push({ x: object.x + 130, y: object.y - 48 });
    if (object.fieldOfViewVisible !== false) {
      const distance = object.fieldOfViewDistance ?? 220;
      const spread = Math.tan((object.fieldOfViewAngle ?? 54) * Math.PI / 360) * distance;
      points.push(at([-distance, 7 - spread]), at([-distance, 7 + spread]));
    }
  }
  if (object.type === "light" && object.lightBeamVisible !== false) {
    const distance = object.lightBeamDistance ?? 190;
    const spread = Math.tan((object.lightBeamAngle ?? 45) * Math.PI / 360) * distance;
    points.push(at([-spread, distance]), at([spread, distance]));
  }
  if (object.type === "person" && object.movementArrowVisible) points.push(at([0, 84]));
  return {
    minX: Math.min(...points.map((point) => point.x)) - 10,
    minY: Math.min(...points.map((point) => point.y)) - 10,
    maxX: Math.max(...points.map((point) => point.x)) + 10,
    maxY: Math.max(...points.map((point) => point.y)) + 10,
  };
}

// Puntos de las trayectorias visibles (personajes y cámaras), para que la exportación las incluya.
export function trajectoryPoints(objects, timeline) {
  const positioned = objects.flatMap((object) => object.visible !== false ? positionSamples(object).filter((_, index) => index % 4 === 0) : []);
  return [...positioned, ...legacyTrajectoryPoints(objects, timeline)];
}

function legacyTrajectoryPoints(objects, timeline) {
  return objects
    .filter((object) => ["person", "camera"].includes(object.type) && object.visible !== false && object.showTrajectory !== false)
    .flatMap((object) => [
      ...(timeline?.tracks?.[object.id] ?? []).filter((frame) => Number.isFinite(frame.values?.x) && Number.isFinite(frame.values?.y)).map((frame) => ({ x: frame.values.x, y: frame.values.y })),
      ...(object.movementMode === "path" ? object.positionPath?.points ?? [] : []),
    ]);
}

export function contentBounds(objects, margin = 80, extraPoints = []) {
  if (!objects.length) return { minX: -400, minY: -300, maxX: 400, maxY: 300, width: 800, height: 600 };
  const bounds = [
    ...objects.map(objectBounds),
    ...extraPoints.map((point) => ({ minX: point.x - 30, minY: point.y - 30, maxX: point.x + 30, maxY: point.y + 30 })),
  ];
  const minX = Math.min(...bounds.map((item) => item.minX)) - margin;
  const minY = Math.min(...bounds.map((item) => item.minY)) - margin;
  const maxX = Math.max(...bounds.map((item) => item.maxX)) + margin;
  const maxY = Math.max(...bounds.map((item) => item.maxY)) + margin;
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}

export function moveObject(object, dx, dy) {
  if (object.type === "wall") {
    return {
      ...object,
      x1: object.x1 + dx,
      y1: object.y1 + dy,
      x2: object.x2 + dx,
      y2: object.y2 + dy,
      controlX: object.controlX + dx,
      controlY: object.controlY + dy,
    };
  }
  return {
    ...object,
    x: object.x + dx,
    y: object.y + dy,
    positionPath: translatePositionPath(object.positionPath, dx, dy),
    ...(Array.isArray(object.positions) ? { positions: object.positions.map((position) => ({ ...position, x: position.x + dx, y: position.y + dy })) } : {}),
  };
}

export function translatePositionPath(positionPath, dx, dy) {
  if (!positionPath || !Array.isArray(positionPath.points) || (!dx && !dy)) return positionPath ?? null;
  return {
    ...positionPath,
    points: positionPath.points.map((point) => ({
      ...point,
      x: point.x + dx,
      y: point.y + dy,
      ...(Number.isFinite(point.inX) && Number.isFinite(point.inY) ? { inX: point.inX + dx, inY: point.inY + dy } : {}),
      ...(Number.isFinite(point.outX) && Number.isFinite(point.outY) ? { outX: point.outX + dx, outY: point.outY + dy } : {}),
    })),
  };
}

export function rotatePoint(point, center, angleDegrees) {
  const angle = angleDegrees * Math.PI / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const dx = point.x - center.x;
  const dy = point.y - center.y;
  return {
    x: center.x + dx * cos - dy * sin,
    y: center.y + dx * sin + dy * cos,
  };
}

// Qué objetos se giran a mano: no los muros, ni puertas y ventanas pegadas a un muro (giran
// con él), ni una cámara que sigue a un personaje (se orienta sola), ni lo bloqueado.
export function canRotate(object) {
  if (!object || object.locked || object.type === "wall") return false;
  if (["door", "window"].includes(object.type) && object.wallId) return false;
  return !(object.type === "camera" && object.trackingTargetId);
}

export const normalizeRotation = (rotation) => ((Math.round(rotation) % 360) + 360) % 360;

export function cameraRotationTowards(camera, target) {
  return Math.atan2(target.y - camera.y, target.x - camera.x) * 180 / Math.PI - 180;
}

export function orientTrackedCameras(objects) {
  const targets = new Map(objects
    .filter((object) => object.type !== "wall")
    .map((object) => [object.id, object]));
  return objects.map((object) => {
    if (object.type !== "camera" || !object.trackingTargetId) return object;
    const target = targets.get(object.trackingTargetId);
    // El vínculo solo se pierde si el objetivo ya no existe; si está oculto se conserva
    // y la cámara mantiene su orientación hasta que vuelva a mostrarse.
    if (!target || target.id === object.id) return { ...object, trackingTargetId: null };
    if (target.visible === false) return object;
    return { ...object, rotation: cameraRotationTowards(object, target) };
  });
}
