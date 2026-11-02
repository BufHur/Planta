// Leyenda de la planta, como en las plantas profesionales: solo explica lo que aparece en el
// plano (personajes y sus líneas, cámaras, travellings, movimientos, símbolos y muros).
// Cada fila es un rótulo y una muestra hecha de formas simples (trazos, polígonos, círculos y
// texto) en una caja de 34 × 20 con el origen a la izquierda y en el centro vertical (y hacia
// abajo). Así la misma leyenda se dibuja en SVG (imágenes) y en PDF (columna de la hoja).
import { heightAngleStrokes, heightAngleText, movementMark } from "./equipment.js";
import { hasPositions, trajectoryDash } from "./positions.js";

export const LEGEND_SAMPLE_WIDTH = 34;
const INK = "#111111";
const STONE = "#6f6f6f";
const PAPER = "#faf8f3";
const WALL = "#4f514f";
const MORDISCO = "#8b2e23";

const stroke = (points, { color = INK, width = 1.4, dash = null, closed = false } = {}) => ({ type: "path", points, stroke: color, width, dash, closed });
const fill = (points, color = INK) => ({ type: "path", points, fill: color, closed: true });
const arrow = (x, y, color = INK) => fill([[x, y], [x - 8, y - 4], [x - 8, y + 4]], color);
const upArrow = (x, y) => fill([[x, y], [x - 4, y + 7], [x + 4, y + 7]]);
const box = (x, y, width, height, options) => ({ type: "path", points: [[x, y], [x + width, y], [x + width, y + height], [x, y + height]], closed: true, ...options });

function arcPoints(cx, cy, radius, from, to, steps = 10) {
  return Array.from({ length: steps + 1 }, (_, index) => {
    const angle = (from + (to - from) * index / steps) * Math.PI / 180;
    return [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius];
  });
}

// `withAxis`: hay algún eje de acción visible en la planta.
export function legendRows(objects, { heightAngleStyle = "none", withAxis = false } = {}) {
  const visible = objects.filter((object) => object.visible !== false);
  const people = visible.filter((object) => object.type === "person");
  const cameras = visible.filter((object) => object.type === "camera");
  const walls = visible.filter((object) => object.type === "wall");
  const rows = [];
  const end = LEGEND_SAMPLE_WIDTH;

  people.forEach((person) => {
    const color = person.color || INK;
    const moves = hasPositions(person) && person.showTrajectory !== false;
    rows.push({
      label: person.name,
      shapes: [
        { type: "circle", cx: 6, cy: 0, r: 5.5, fill: color },
        ...(moves ? [stroke([[15, 0], [end - 5, 0]], { color, width: 1.5, dash: trajectoryDash(person, objects) }), arrow(end, 0, color)] : []),
      ],
    });
  });

  if (cameras.length) {
    rows.push({
      label: "Cámara y n.º de plano",
      shapes: [
        { type: "circle", cx: 15, cy: 0, r: 9, fill: PAPER, stroke: INK, width: 1.3 },
        { type: "text", x: 15, y: 3.6, value: "1", size: 9.5, bold: true, align: "center" },
      ],
    });
  }
  // Travelling sobre vía (línea continua) y las cámaras con línea propia.
  const carriers = [[undefined, "Travelling"], ["Cámara en mano", "Cámara en mano"], ["Dron", "Dron"]];
  carriers.forEach(([movement, label]) => {
    const used = cameras.some((camera) => hasPositions(camera) && camera.showTrajectory !== false
      && (carriers.some(([key]) => key && key === camera.shotMovement) ? camera.shotMovement : undefined) === movement);
    if (used) rows.push({ label, shapes: [stroke([[2, 0], [end - 5, 0]], { width: 1.5, dash: trajectoryDash({ type: "camera", shotMovement: movement }, []) }), arrow(end, 0)] });
  });

  const kinds = new Set(cameras.map((camera) => movementMark(camera.shotMovement)?.kind).filter(Boolean));
  if (kinds.has("pan")) {
    // Arco sobre el objetivo con la flecha en el sentido del giro.
    const points = arcPoints(16, 14, 17, 205, 325);
    const [tipX, tipY] = points.at(-1);
    const tangent = 325 * Math.PI / 180;
    const [tx, ty] = [-Math.sin(tangent), Math.cos(tangent)];
    const wing = (side) => [tipX - tx * 7 + ty * 3.5 * side, tipY - ty * 7 - tx * 3.5 * side];
    rows.push({ label: "Panorámica", shapes: [stroke(points.slice(0, -1)), fill([[tipX, tipY], wing(1), wing(-1)])] });
  }
  if (kinds.has("dolly")) rows.push({ label: "Travelling in / out", shapes: [stroke([[2, -3], [20, -3], [20, -8], [31, 0], [20, 8], [20, 3], [2, 3]], { closed: true })] });
  if (kinds.has("tilt")) rows.push({ label: "Tilt", shapes: [stroke([[14, 9], [14, -4]]), upArrow(14, -10)] });
  if (kinds.has("crane")) rows.push({ label: "Grúa", shapes: [stroke([[4, 9], [10, -2], [16, 9]], { closed: true }), stroke([[24, 9], [24, -4]]), upArrow(24, -10)] });

  if (heightAngleStyle === "text" && cameras.some((camera) => heightAngleText(camera.shotHeight, camera.shotAngle))) {
    rows.push({ label: "Altura y angulación", shapes: [{ type: "text", x: 2, y: 3.5, value: "ALTA", size: 8, bold: true }] });
  }
  if (heightAngleStyle === "symbol" && cameras.some((camera) => heightAngleStrokes(camera.shotHeight, camera.shotAngle).length)) {
    rows.push({
      label: "Altura y angulación (barra: alturas; ojo: cámara; rayos: angulación)",
      shapes: heightAngleStrokes("Normal", "Normal").map(([x1, y1, x2, y2]) => stroke([[8 + x1 * 20, -10 + y1 * 20], [8 + x2 * 20, -10 + y2 * 20]], { width: 1.2 })),
    });
  }

  if (withAxis) rows.push({ label: "Eje de acción (180°)", shapes: [stroke([[2, 0], [end, 0]], { color: MORDISCO, width: 1.4, dash: "7 3 1.5 3" })] });

  if (walls.some((wall) => wall.wallKind !== "mobile")) {
    rows.push({
      label: "Muro fijo",
      shapes: [box(2, -6, end - 2, 12, { fill: PAPER, stroke: WALL, width: 1.3 }), ...[6, 13, 20, 27].map((x) => stroke([[x, 5], [x + 6, -5]], { color: STONE, width: 0.9 }))],
    });
  }
  if (walls.some((wall) => wall.wallKind === "mobile")) {
    rows.push({ label: "Muro móvil", shapes: [box(2, -6, end - 2, 12, { fill: PAPER, stroke: WALL, width: 1.3 })] });
  }
  return rows;
}

const escapeXml = (value) => String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[char]);
const FONT = "Manrope, Helvetica, Arial, sans-serif";

export function shapeToSvg(shape) {
  if (shape.type === "circle") {
    return `<circle cx="${shape.cx}" cy="${shape.cy}" r="${shape.r}" fill="${shape.fill ?? "none"}"${shape.stroke ? ` stroke="${shape.stroke}" stroke-width="${shape.width ?? 1}"` : ""}/>`;
  }
  if (shape.type === "text") {
    const anchor = shape.align === "center" ? "middle" : shape.align === "right" ? "end" : "start";
    return `<text x="${shape.x}" y="${shape.y}" font-family="${FONT}" font-size="${shape.size}" font-weight="${shape.bold ? 700 : 400}" text-anchor="${anchor}" fill="${shape.color ?? INK}">${escapeXml(shape.value)}</text>`;
  }
  const d = shape.points.map(([x, y], index) => `${index ? "L" : "M"} ${Math.round(x * 100) / 100} ${Math.round(y * 100) / 100}`).join(" ") + (shape.closed ? " Z" : "");
  return `<path d="${d}" fill="${shape.fill ?? "none"}"${shape.stroke ? ` stroke="${shape.stroke}" stroke-width="${shape.width ?? 1}" stroke-linecap="round" stroke-linejoin="round"` : ""}${shape.dash ? ` stroke-dasharray="${shape.dash}"` : ""}/>`;
}

// Leyenda en SVG colocada en (x, y), para añadirla como franja aparte en PNG o JPG. Devuelve
// su marcado y su tamaño, o null si no hay nada que explicar.
export function buildLegend(objects, { x = 0, y = 0, heightAngleStyle = "none", withAxis = false } = {}) {
  const rows = legendRows(objects, { heightAngleStyle, withAxis });
  if (!rows.length) return null;
  const longest = Math.max(...rows.map((row) => String(row.label).length));
  const width = Math.max(170, LEGEND_SAMPLE_WIDTH + 30 + longest * 6.6);
  const height = 44 + rows.length * 24;
  const body = rows.map((row, index) => `<g transform="translate(14 ${44 + index * 24})">${row.shapes.map(shapeToSvg).join("")}<text x="${LEGEND_SAMPLE_WIDTH + 12}" y="4" font-family="${FONT}" font-size="11.5" fill="${INK}">${escapeXml(row.label)}</text></g>`).join("");
  const markup = `<g class="plan-legend" transform="translate(${x} ${y})">`
    + `<text x="14" y="22" font-family="${FONT}" font-size="10" font-weight="700" letter-spacing="1.6" fill="${STONE}">LEYENDA</text>`
    + body
    + `</g>`;
  return { markup, width, height, rows: rows.map((row) => row.label) };
}
