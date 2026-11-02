// Colocación de los rótulos del eje de acción («EJE 1 · 180° · …» y «LADO DE CÁMARA»). Cada
// rótulo corre a lo largo de la línea del eje y se busca el tramo donde no lo tapa nada: ni
// muros (ni sus cotas), ni personajes, cámaras, focos, atrezo, puertas o textos. Puede quedar
// dentro o fuera del decorado; la exportación amplía su encuadre para incluirlo.

export const AXIS_LABEL_SIZE = 11;
export const CAMERA_SIDE_LABEL_SIZE = 9;
const LABEL_HEIGHT_FACTOR = 1.2;
// Anchura aproximada de un carácter en mayúsculas de Manrope 600, más el espaciado de letras.
export const textWidth = (text, size, spacing) => text.length * size * (0.7 + spacing) + 8;

const FOOTPRINT = { camera: [68, 68], person: [50, 50], light: [62, 62] };
const BLOCKING = new Set(["person", "camera", "light", "prop", "door", "window", "text"]);

function box(x, y, width, height, rotation = 0) {
  const angle = (rotation * Math.PI) / 180;
  const halfWidth = Math.abs(Math.cos(angle)) * width / 2 + Math.abs(Math.sin(angle)) * height / 2;
  const halfHeight = Math.abs(Math.sin(angle)) * width / 2 + Math.abs(Math.cos(angle)) * height / 2;
  return { minX: x - halfWidth, minY: y - halfHeight, maxX: x + halfWidth, maxY: y + halfHeight };
}

// Lo que un rótulo no debe pisar: cajas (objetos y cotas de muro) y tramos de muro con su grosor.
export function labelObstacles(objects) {
  const rects = [];
  const segments = [];
  objects.filter((object) => object.visible !== false).forEach((object) => {
    if (object.type === "wall") {
      const at = (t) => ({
        x: (1 - t) ** 2 * object.x1 + 2 * (1 - t) * t * object.controlX + t ** 2 * object.x2,
        y: (1 - t) ** 2 * object.y1 + 2 * (1 - t) * t * object.controlY + t ** 2 * object.y2,
      });
      for (let index = 0; index < 8; index += 1) {
        const from = at(index / 8);
        const to = at((index + 1) / 8);
        segments.push({ x1: from.x, y1: from.y, x2: to.x, y2: to.y, clearance: object.thickness / 2 + 6 });
      }
      // Cota del muro, centrada debajo de su punto medio.
      const center = at(0.5);
      rects.push(box(center.x, center.y + object.thickness / 2 + 18, 48, 14));
      return;
    }
    if (!BLOCKING.has(object.type)) return;
    // Las puertas ocupan también el barrido de su hoja, a uno y otro lado del muro.
    const [width, height] = FOOTPRINT[object.type] ?? (object.type === "door" ? [object.width ?? 90, (object.width ?? 90) * 2] : [object.width ?? 40, object.height ?? 40]);
    rects.push(box(object.x, object.y, width, height, FOOTPRINT[object.type] ? 0 : object.rotation));
    (object.positions ?? []).forEach((position) => rects.push(box(position.x, position.y, width, height)));
  });
  return { rects, segments };
}

function distanceToSegment(point, segment) {
  const dx = segment.x2 - segment.x1;
  const dy = segment.y2 - segment.y1;
  const lengthSquared = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((point.x - segment.x1) * dx + (point.y - segment.y1) * dy) / lengthSquared));
  return Math.hypot(point.x - (segment.x1 + dx * t), point.y - (segment.y1 + dy * t));
}

const blocked = (point, { rects, segments }) => rects.some((rect) => point.x >= rect.minX && point.x <= rect.maxX && point.y >= rect.minY && point.y <= rect.maxY)
  || segments.some((segment) => distanceToSegment(point, segment) <= segment.clearance);

// Busca el centro de un rótulo de `width` × `height`, paralelo al eje y a `offset` de su línea
// (por el lado de la normal), entre `from` y `to` (distancias desde `origin`). Se queda con el
// sitio que menos pisa y, a igualdad, con el más cercano a `preferred`.
// Cuántos puntos de un rótulo (rectángulo centrado en `center` y orientado según `direction`)
// caen sobre algo.
function overlap(center, direction, width, height, obstacles) {
  const normal = { x: -direction.y, y: direction.x };
  let count = 0;
  for (let along = -width / 2; along <= width / 2 + 0.01; along += Math.max(4, width / 16)) {
    [-height / 2, 0, height / 2].forEach((across) => {
      if (blocked({ x: center.x + direction.x * along + normal.x * across, y: center.y + direction.y * along + normal.y * across }, obstacles)) count += 1;
    });
  }
  return count;
}

export function placeAlongAxis({ origin, direction, normal, from, to, preferred, offset, width, height, obstacles, step = 10 }) {
  const centerAt = (t) => ({ x: origin.x + direction.x * t + normal.x * offset, y: origin.y + direction.y * t + normal.y * offset });
  let best = null;
  for (let t = from + width / 2; t <= to - width / 2; t += step) {
    const center = centerAt(t);
    const cost = overlap(center, direction, width, height, obstacles);
    const distance = Math.abs(t - preferred);
    if (!best || cost < best.cost || (cost === best.cost && distance < best.distance)) best = { cost, distance, center };
  }
  return best?.center ?? centerAt(preferred);
}

// Rótulo horizontal junto a un objeto (el aviso de salto de eje bajo su cámara): prueba debajo,
// a los lados y encima, cada vez más lejos, y se queda con el primer sitio que no pisa nada (o
// con el que menos pisa).
export function placeNear({ center, width, height, obstacles, distance = 50 }) {
  const horizontal = { x: 1, y: 0 };
  let best = null;
  [distance, distance + 25, distance + 55, distance + 90].forEach((radius) => {
    [90, 60, 120, 0, 180, 30, 150, -90, -60, -120, -30, -150].forEach((degrees) => {
      const angle = degrees * Math.PI / 180;
      // Hacia los lados el rótulo se aparta también su media anchura.
      const reach = radius + Math.abs(Math.cos(angle)) * width / 2;
      const point = { x: center.x + Math.cos(angle) * reach, y: center.y + Math.sin(angle) * radius };
      const cost = overlap(point, horizontal, width, height, obstacles);
      if (!best || cost < best.cost) best = { cost, point };
    });
  });
  return best.point;
}

export function axisLabelText(report) {
  const { nameA, nameB } = report.geometry;
  return `${report.label.toUpperCase()}${report.primary ? " · 180°" : ""} · ${nameA} — ${nameB}${report.tie ? " · EMPATE: ELIGE LADO" : ""}`;
}

// Posición de los dos rótulos de un eje. `geometry` es la de axesReport (a, b, length).
export function axisLabelLayout(geometry, side, labelText, obstacles) {
  const { a, b, length } = geometry;
  const direction = { x: (b.x - a.x) / length, y: (b.y - a.y) / length };
  const toSide = side || 1;
  const normal = { x: -direction.y * toSide, y: direction.x * toSide };
  const away = { x: -normal.x, y: -normal.y };
  const common = { origin: a, direction, from: -600, to: length + 600, preferred: length + 130, obstacles };
  const label = placeAlongAxis({
    ...common, normal: away, offset: 16,
    width: textWidth(labelText, AXIS_LABEL_SIZE, 0.12), height: AXIS_LABEL_SIZE * LABEL_HEIGHT_FACTOR,
  });
  const cameraSide = side === 0 ? null : placeAlongAxis({
    ...common, normal, offset: 34,
    width: textWidth("LADO DE CÁMARA", CAMERA_SIDE_LABEL_SIZE, 0.14), height: CAMERA_SIDE_LABEL_SIZE * LABEL_HEIGHT_FACTOR,
  });
  return { label, cameraSide };
}

// Puntos que la exportación debe incluir en su encuadre: los centros de los rótulos de cada
// eje visible y los extremos del rótulo largo.
export function axisLabelPoints(reports, objects) {
  const obstacles = labelObstacles(objects);
  return reports.filter((report) => report.visible && report.geometry).flatMap((report) => {
    const text = axisLabelText(report);
    const { label, cameraSide } = axisLabelLayout(report.geometry, report.side, text, obstacles);
    const { a, b, length } = report.geometry;
    const half = textWidth(text, AXIS_LABEL_SIZE, 0.12) / 2;
    const along = { x: (b.x - a.x) / length * half, y: (b.y - a.y) / length * half };
    return [label, { x: label.x - along.x, y: label.y - along.y }, { x: label.x + along.x, y: label.y + along.y }, ...(cameraSide ? [cameraSide] : [])];
  });
}
