// Posiciones numeradas de personajes y cámaras, como en las plantas a mano: la posición 1
// es el propio objeto y cada «＋ Posición» añade la siguiente (2, 3…). La trayectoria une
// las posiciones en orden; no hace falta animar nada para dibujar un movimiento.
//
// Un personaje pasa suave por sus posiciones (curva automática, sin tiradores); una posición
// marcada como esquina se recorre con giro seco. Las cámaras van en recta, como sobre una vía.

export const POSITION_TYPES = ["person", "camera"];
const SAMPLES_PER_SEGMENT = 24;

export function hasPositions(object) {
  return POSITION_TYPES.includes(object?.type) && (object.positions?.length ?? 0) > 0;
}

export function isCurvedTrajectory(object) {
  return object?.type === "person" && !object.straightTrajectory;
}

function rawChain(object) {
  return [{ id: null, x: object.x, y: object.y, rotation: object.rotation || 0, corner: false }, ...object.positions];
}

// Tramos cúbicos tipo Catmull-Rom: la tangente de cada posición sigue la dirección entre
// la anterior y la siguiente. En una esquina (o en recta) la tangente es nula y el
// recorrido llega y sale en línea recta.
function curveSegments(object, chain) {
  const curved = isCurvedTrajectory(object);
  const tangent = (index) => {
    const point = chain[index];
    if (!curved || point.corner) return { x: 0, y: 0 };
    const previous = chain[index - 1] ?? point;
    const next = chain[index + 1] ?? point;
    return { x: (next.x - previous.x) / 6, y: (next.y - previous.y) / 6 };
  };
  const tangents = chain.map((_, index) => tangent(index));
  return chain.slice(1).map((to, index) => {
    const from = chain[index];
    return {
      from,
      c1: { x: from.x + tangents[index].x, y: from.y + tangents[index].y },
      c2: { x: to.x - tangents[index + 1].x, y: to.y - tangents[index + 1].y },
      to,
    };
  });
}

function cubicAt(segment, t) {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return {
    x: a * segment.from.x + b * segment.c1.x + c * segment.c2.x + d * segment.to.x,
    y: a * segment.from.y + b * segment.c1.y + c * segment.c2.y + d * segment.to.y,
  };
}

function headingAt(segment, t) {
  const u = 1 - t;
  let dx = 3 * u * u * (segment.c1.x - segment.from.x) + 6 * u * t * (segment.c2.x - segment.c1.x) + 3 * t * t * (segment.to.x - segment.c2.x);
  let dy = 3 * u * u * (segment.c1.y - segment.from.y) + 6 * u * t * (segment.c2.y - segment.c1.y) + 3 * t * t * (segment.to.y - segment.c2.y);
  if (Math.hypot(dx, dy) < 1e-6) {
    dx = segment.to.x - segment.from.x;
    dy = segment.to.y - segment.from.y;
  }
  return Math.hypot(dx, dy) < 1e-6 ? null : Math.atan2(dy, dx) * 180 / Math.PI + 90;
}

// Un personaje sin giro propio mira hacia donde llega por la curva; una cámara conserva su
// orientación (un travelling lateral no gira la cámara).
export function positionChain(object) {
  if (!hasPositions(object)) return [];
  const chain = rawChain(object).map((point) => ({ ...point, corner: Boolean(point.corner) }));
  const segments = curveSegments(object, chain);
  for (let index = 1; index < chain.length; index += 1) {
    if (chain[index].rotation !== null && chain[index].rotation !== undefined) continue;
    const heading = object.type === "person" ? headingAt(segments[index - 1], 1) : null;
    chain[index].rotation = heading === null ? chain[index - 1].rotation : Math.round(heading);
  }
  return chain;
}

// Recorrido muestreado: puntos con la distancia acumulada, el tramo y su orientación.
export function positionSamples(object) {
  const chain = positionChain(object);
  if (chain.length < 2) return [];
  const segments = curveSegments(object, chain);
  const samples = [{ x: chain[0].x, y: chain[0].y, distance: 0, segment: 0, t: 0 }];
  segments.forEach((segment, segmentIndex) => {
    for (let step = 1; step <= SAMPLES_PER_SEGMENT; step += 1) {
      const t = step / SAMPLES_PER_SEGMENT;
      const point = cubicAt(segment, t);
      const previous = samples.at(-1);
      samples.push({ ...point, distance: previous.distance + Math.hypot(point.x - previous.x, point.y - previous.y), segment: segmentIndex, t });
    }
  });
  return samples;
}

// Dónde colocar la siguiente posición: un paso al frente para el personaje y uno lateral
// para la cámara, a partir de la última posición.
export function nextPositionPoint(object, distance = 140) {
  const last = positionChain(object).at(-1) ?? { x: object.x, y: object.y, rotation: object.rotation || 0 };
  const angle = ((last.rotation || 0) + (object.type === "person" ? -90 : 90)) * Math.PI / 180;
  return { x: Math.round(last.x + Math.cos(angle) * distance), y: Math.round(last.y + Math.sin(angle) * distance) };
}

// Punto del recorrido a una fracción (0–1) de su longitud total, para previsualizar. El
// personaje mira según la curva; la cámara gira de una posición a la siguiente.
export function positionAlong(object, progress) {
  const chain = positionChain(object);
  const samples = positionSamples(object);
  if (samples.length < 2) return null;
  const segments = curveSegments(object, chain);
  const target = Math.min(1, Math.max(0, progress)) * samples.at(-1).distance;
  const index = Math.max(1, samples.findIndex((sample) => sample.distance >= target));
  const before = samples[index - 1];
  const after = samples[index] ?? samples.at(-1);
  const local = after.distance > before.distance ? (target - before.distance) / (after.distance - before.distance) : 1;
  const segmentIndex = after.segment;
  const t = (after.segment === before.segment ? before.t : 0) + (after.t - (after.segment === before.segment ? before.t : 0)) * local;
  const from = chain[segmentIndex];
  const to = chain[segmentIndex + 1];
  const heading = object.type === "person" ? headingAt(segments[segmentIndex], t) : null;
  return {
    x: before.x + (after.x - before.x) * local,
    y: before.y + (after.y - before.y) * local,
    rotation: heading === null ? from.rotation + (to.rotation - from.rotation) * t : heading,
  };
}

// Cada personaje tiene su propia línea discontinua y cada forma de llevar la cámara la suya
// (apuntes: steadicam en recta, cámara en mano con una línea propia). Planta y leyenda las comparten.
export const PERSON_DASHES = ["9 6", "2 5", "12 5 2 5", "16 5 3 5 3 5", "5 4", "1 4"];
export const CAMERA_DASHES = { "Cámara en mano": "2 5", "Dron": "12 4 2 4" };

export function trajectoryDash(object, objects) {
  if (object.type === "camera") return CAMERA_DASHES[object.shotMovement];
  const people = objects.filter((item) => item.type === "person");
  return PERSON_DASHES[Math.max(0, people.indexOf(object)) % PERSON_DASHES.length];
}
