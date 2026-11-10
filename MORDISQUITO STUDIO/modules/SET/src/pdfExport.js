// Generador de PDF sin dependencias para SET: A4 apaisado, fuentes estándar Helvetica
// (WinAnsiEncoding cubre el español) y la planta incrustada como JPEG.
// La medición del texto se inyecta para poder usar el lienzo del navegador o, en las
// pruebas, una aproximación.

import { durationLabel, heightAngleStrokes, shotListTotals } from "./equipment.js";

export const PAGE = { width: 841.89, height: 595.28, margin: 34 };
const INK = [0.067, 0.067, 0.067];
const STONE = [0.435, 0.435, 0.435];
const BITE = [0.545, 0.18, 0.137];
const RULE = [0.8, 0.8, 0.8];

const WIN_ANSI_EXTRA = {
  "€": 0x80, "‚": 0x82, "„": 0x84, "…": 0x85, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94,
  "•": 0x95, "–": 0x96, "—": 0x97, "™": 0x99,
};

// Texto a bytes WinAnsi como cadena binaria (un carácter por byte).
export function encodeWinAnsi(text) {
  let output = "";
  for (const character of String(text ?? "")) {
    const code = character.codePointAt(0);
    if (WIN_ANSI_EXTRA[character]) output += String.fromCharCode(WIN_ANSI_EXTRA[character]);
    else if (code < 256 && !(code >= 0x80 && code <= 0x9f)) output += character;
    else output += "?";
  }
  return output;
}

const pdfString = (text) => `(${encodeWinAnsi(text).replace(/[\\()]/g, (match) => `\\${match}`).replace(/[\r\n\t]/g, " ")})`;
const num = (value) => (Math.round(value * 100) / 100).toString();
const color = ([r, g, b]) => `${num(r)} ${num(g)} ${num(b)}`;

// Divide un texto en líneas que caben en `width`. Respeta los saltos de línea del original
// y parte las palabras que no caben solas.
export function wrapText(text, width, size, bold, measure) {
  const lines = [];
  String(text ?? "").split(/\r?\n/).forEach((paragraph) => {
    let line = "";
    paragraph.split(/\s+/).filter(Boolean).forEach((word) => {
      const candidate = line ? `${line} ${word}` : word;
      if (measure(candidate, size, bold) <= width) {
        line = candidate;
        return;
      }
      if (line) lines.push(line);
      line = "";
      let rest = word;
      while (measure(rest, size, bold) > width && rest.length > 1) {
        let cut = rest.length - 1;
        while (cut > 1 && measure(rest.slice(0, cut), size, bold) > width) cut -= 1;
        lines.push(rest.slice(0, cut));
        rest = rest.slice(cut);
      }
      line = rest;
    });
    lines.push(line);
  });
  return lines.length ? lines : [""];
}

// Columnas del guion técnico, como la plantilla de rodaje: plano, cámara y equipo, encuadre,
// óptica, fps, sonido, tiempos y descripción (con quién está en cuadro).
const SHOT_COLUMNS = [
  { key: "number", label: "Nº", width: 30 },
  { key: "camera", label: "Cámara · equipo", width: 98 },
  { key: "size", label: "Plano", width: 78 },
  { key: "cameraAngle", label: "Ángulo", width: 82 },
  { key: "movement", label: "Movimiento", width: 76 },
  { key: "optics", label: "Óptica", width: 56 },
  { key: "fps", label: "Fps", width: 30 },
  { key: "sound", label: "Sonido", width: 58 },
  { key: "setup", label: "Prep.", width: 40 },
  { key: "shoot", label: "Rodaje", width: 40 },
  { key: "description", label: "Descripción", width: 0 },
];

const minutesCell = (value) => [{ text: value === null || value === undefined ? "—" : `${value} min` }];

function shotCells(row) {
  return {
    number: [{ text: row.number || "—", bold: true }],
    camera: [{ text: row.name, bold: true }, { text: row.equipment, size: 7.5, color: STONE }],
    size: [{ text: row.size || "—" }],
    cameraAngle: [{ text: row.cameraAngle || "—" }, ...(row.height ? [{ text: `Altura ${row.height.toLowerCase()}`, size: 7.5, color: STONE }] : [])],
    movement: [{ text: row.movement || "—" }],
    optics: [{ text: `${row.focal} mm` }, { text: row.sensor, size: 7.5, color: STONE }],
    fps: [{ text: row.fps || "—" }],
    sound: [{ text: row.sound || "—" }],
    setup: minutesCell(row.setupMinutes),
    shoot: minutesCell(row.shootMinutes),
    description: [
      { text: row.description || "" },
      ...(row.inFrame ? [{ text: `En cuadro: ${row.inFrame}`, size: 7.5, color: STONE }] : []),
      ...(row.axisWarning ? [{ text: row.axisWarning, size: 7.5, color: STONE }] : []),
    ],
  };
}

// Construye el PDF de la planta. Devuelve un Uint8Array.
//
// Hoja fija: la planta ocupa todo lo posible a la izquierda y una columna a la derecha lleva
// siempre en el mismo orden la obra, la escena (secuencia, ESC., escenario, INT./EXT. y
// momento), los créditos y la leyenda, que nunca se superpone al dibujo. Las hojas de la
// lista de planos repiten arriba la línea que identifica la escena.
//
// Con `sheets` se encadenan varias escenas (un escenario o una secuencia completos): cada
// una con su hoja de planta y su lista de planos, y la numeración de páginas es común.
// `logo`: el de la productora (work.logo) ya en JPEG ({ jpeg, pixelWidth, pixelHeight }), para la cabecera común.
export function buildPlanPdf({ sheets = null, sheet: singleSheet = {}, plan: singlePlan = null, rows: singleRows = [], notes: singleNotes = "", legend: singleLegend = [], documentTitle = "", logo = null, measure }) {
  const entries = sheets ?? [{ sheet: singleSheet, plan: singlePlan, rows: singleRows, notes: singleNotes, legend: singleLegend }];
  const { width: W, height: H, margin: M } = PAGE;
  const pages = [];
  let page;
  const newPage = () => {
    page = [];
    pages.push(page);
  };
  const text = (x, y, value, { size = 9, bold = false, fill = INK, align = "left" } = {}) => {
    const offset = align === "right" ? measure(value, size, bold) : align === "center" ? measure(value, size, bold) / 2 : 0;
    page.push({ type: "text", x: x - offset, y, value, size, bold, fill });
  };
  const line = (x1, y1, x2, y2, { width = 0.6, stroke = RULE } = {}) => page.push({ type: "line", x1, y1, x2, y2, width, stroke });
  const footerTop = M + 16;
  // Cabecera común de los PDF de MORDISQUITO STUDIO (design-system/README.md): obra ·
  // productora a la izquierda y el documento a la derecha, sobre el margen superior. La hoja
  // de planta no la lleva: su columna derecha ya dice obra, escena y créditos.
  const commonHeader = (sheet, documentName) => {
    const work = sheet.workTitle || "Sin título";
    const headerY = H - M + 12;
    text(M, headerY, work, { size: 7.5, bold: true });
    if (sheet.production) text(M + measure(work, 7.5, true), headerY, ` · ${sheet.production}`, { size: 7.5, fill: STONE });
    let right = W - M;
    if (logo) {
      // El logo, a la derecha y a la altura de la línea, con su proporción (sin pasar de 64 pt de ancho).
      const height = 14;
      const width = Math.min(64, height * logo.pixelWidth / logo.pixelHeight);
      page.push({ type: "image", image: entries.length, x: right - width, y: headerY - 3, width, height: width * logo.pixelHeight / logo.pixelWidth });
      right -= width + 8;
    }
    text(right, headerY, documentName.toUpperCase(), { size: 7.5, bold: true, align: "right" });
    line(M, headerY - 5, W - M, headerY - 5);
  };
  entries.forEach(({ sheet = {}, plan = null, rows = [], notes = "", legend = [] }, entryIndex) => {
  const title = sheet.workTitle || sheet.fileTitle || "Planta de cámara";

  // Página 1: planta y columna.
  newPage();
  const columnWidth = 188;
  const columnX = W - M - columnWidth;
  const top = H - M;
  if (plan) {
    const boxRight = columnX - 16;
    const boxWidth = boxRight - M;
    const boxHeight = top - (footerTop + 6);
    const scale = Math.min(boxWidth / plan.width, boxHeight / plan.height);
    const drawWidth = plan.width * scale;
    const drawHeight = plan.height * scale;
    page.push({ type: "image", image: entryIndex, x: M + (boxWidth - drawWidth) / 2, y: footerTop + 6 + (boxHeight - drawHeight) / 2, width: drawWidth, height: drawHeight });
  }
  line(columnX - 8, top, columnX - 8, footerTop + 6, { width: 0.8, stroke: RULE });

  let y = top - 6;
  const label = (value) => {
    text(columnX, y, value.toUpperCase(), { size: 6.5, bold: true, fill: STONE });
    y -= 12;
  };
  const block = (value, { size = 9, bold = false, fill = INK, gap = 1.25, maxLines = 3 } = {}) => {
    wrapText(value, columnWidth, size, bold, measure).slice(0, maxLines).forEach((lineValue) => {
      y -= size * 0.25;
      text(columnX, y, lineValue, { size, bold, fill });
      y -= size * gap;
    });
  };
  const rule = () => {
    y -= 2;
    line(columnX, y, W - M, y, { width: 0.6, stroke: RULE });
    y -= 12;
  };

  label("Obra");
  block(title, { size: 14, bold: true, gap: 1.2 });
  rule();
  if (sheet.sequence) block(sheet.sequence, { size: 8.5, fill: STONE, maxLines: 2 });
  if (sheet.sceneCode) {
    y -= 18;
    text(columnX, y, sheet.sceneCode, { size: 24, bold: true, fill: BITE });
    y -= 16;
  }
  if (sheet.setName) block(sheet.setName, { size: 12, bold: true, maxLines: 2 });
  if (sheet.timeLabel) block(sheet.timeLabel, { size: 9.5 });
  if (!sheet.sceneCode && !sheet.setName && sheet.fileTitle && sheet.fileTitle !== title) block(sheet.fileTitle, { size: 11, bold: true });
  rule();
  (sheet.credits ?? []).filter(([, value]) => value).forEach(([name, value]) => {
    label(name);
    block(value, { size: 9, maxLines: 2 });
    y -= 3;
  });
  if ((sheet.credits ?? []).some(([, value]) => value)) rule();

  // Leyenda: cada fila con su muestra (formas de legend.js) a escala y su rótulo.
  if (legend.length) {
    label("Leyenda");
    const scale = 0.72;
    const rowHeight = 17;
    const limit = footerTop + 22;
    for (let index = 0; index < legend.length; index += 1) {
      if (y - rowHeight < limit) {
        text(columnX, y - 4, `… y ${legend.length - index} más en la lista de planos`, { size: 7, fill: STONE });
        break;
      }
      const centerY = y - 4;
      legend[index].shapes.forEach((shape) => drawShape(page, shape, columnX, centerY, scale, measure));
      const labelLines = wrapText(legend[index].label, columnWidth - 34, 8.5, false, measure);
      text(columnX + 34, centerY - 3, labelLines[0] + (labelLines.length > 1 ? "…" : ""), { size: 8.5 });
      y -= rowHeight;
    }
  }
  text(W - M, footerTop + 4, "PLANTA DE CÁMARA", { size: 7.5, bold: true, fill: BITE, align: "right" });

  // Guion técnico: tabla paginada con la cabecera repetida y los tiempos sumados al final.
  if (rows.length) {
    const tableWidth = W - M * 2;
    const fixed = SHOT_COLUMNS.reduce((sum, column) => sum + column.width, 0);
    const columns = SHOT_COLUMNS.map((column) => ({ ...column, width: column.width || tableWidth - fixed }));
    const padding = 4;
    const lineHeight = (size) => size * 1.28;
    let y = 0;
    const tableHeader = (continued) => {
      newPage();
      commonHeader(sheet, "Guion técnico");
      text(M, H - M - 14, `Guion técnico${continued ? " (continuación)" : ""}`, { size: 14, bold: true });
      text(W - M, H - M - 12, sheet.heading || title, { size: 8.5, fill: STONE, align: "right" });
      let x = M;
      const headerY = H - M - 40;
      columns.forEach((column) => {
        text(x + padding, headerY, column.label.toUpperCase(), { size: 7, bold: true, fill: STONE });
        x += column.width;
      });
      line(M, headerY - 5, W - M, headerY - 5, { width: 1, stroke: INK });
      y = headerY - 5;
    };
    tableHeader(false);
    rows.forEach((row) => {
      const cells = shotCells(row);
      // Símbolo de altura y angulación a la derecha de su celda: reserva sitio al texto.
      const symbol = sheet.heightAngleSymbols === false ? [] : heightAngleStrokes(row.height, row.cameraAngle);
      const symbolSpace = (key) => (key === "cameraAngle" && symbol.length ? 16 : 0);
      const laidOut = columns.map((column) => cells[column.key].flatMap((segment) => {
        const size = segment.size ?? 8.5;
        return wrapText(segment.text, column.width - padding * 2 - symbolSpace(column.key), size, segment.bold, measure)
          .map((value) => ({ value, size, bold: Boolean(segment.bold), fill: segment.color ?? INK }));
      }));
      const rowHeight = Math.max(symbol.length ? 22 : 0, ...laidOut.map((cellLines) => cellLines.reduce((sum, item) => sum + lineHeight(item.size), 0))) + padding * 2;
      if (y - rowHeight < footerTop + 6) tableHeader(true);
      let x = M;
      laidOut.forEach((cellLines, index) => {
        let cursor = y - padding;
        cellLines.forEach((item) => {
          cursor -= lineHeight(item.size);
          text(x + padding, cursor + item.size * 0.28, item.value, { size: item.size, bold: item.bold, fill: item.fill });
        });
        if (columns[index].key === "cameraAngle" && symbol.length) {
          const left = x + columns[index].width - padding - 12;
          const top = y - padding - 1;
          symbol.forEach(([x1, y1, x2, y2]) => line(left + x1 * 16, top - y1 * 16, left + x2 * 16, top - y2 * 16, { width: 0.7, stroke: INK }));
        }
        x += columns[index].width;
      });
      y -= rowHeight;
      line(M, y, W - M, y);
    });
    const totals = shotListTotals(rows);
    if (y - 20 < footerTop + 6) tableHeader(true);
    y -= 16;
    text(M, y, `Tiempo estimado: preparación ${durationLabel(totals.setup)} · rodaje ${durationLabel(totals.shoot)} · total ${durationLabel(totals.total)}`, { size: 9, bold: true });
    if (totals.pending) text(W - M, y, totals.pending === 1 ? "1 plano sin tiempo" : `${totals.pending} planos sin tiempo`, { size: 8, fill: STONE, align: "right" });
    if (notes) {
      const noteLines = wrapText(notes, tableWidth, 9, false, measure);
      if (y - 24 - noteLines.length * 11.5 < footerTop + 6) tableHeader(true);
      y -= 22;
      text(M, y, "Notas de la escena", { size: 10, bold: true });
      noteLines.forEach((value) => {
        y -= 11.5;
        text(M, y, value, { size: 9 });
      });
    }
  }

  });

  // Pie común en todas las páginas, ya conocido el total: dirección · fecha · «n / N».
  const first = entries[0]?.sheet ?? {};
  pages.forEach((items, index) => {
    page = items;
    line(M, M + 10, W - M, M + 10);
    text(M, M, [first.direction && `Dirección: ${first.direction}`, first.exportedLabel].filter(Boolean).join(" · "), { size: 7.5, fill: STONE });
    text(W - M, M, `${index + 1} / ${pages.length}`, { size: 7.5, fill: STONE, align: "right" });
  });

  const title = documentTitle || [first.workTitle || first.fileTitle || "Planta de cámara", entries.length === 1 ? first.sceneCode : ""].filter(Boolean).join(" · ");
  return serializePdf(pages, { title, images: [...entries.map((entry) => entry.plan), logo] });
}

const hexColor = (hex) => {
  const value = String(hex ?? "").replace("#", "");
  if (!/^[0-9a-f]{6}$/i.test(value)) return INK;
  return [0, 2, 4].map((offset) => parseInt(value.slice(offset, offset + 2), 16) / 255);
};

// Dibuja una forma de la leyenda (coordenadas con y hacia abajo) en la página, con el origen
// de la muestra en (x, y) del PDF y a la escala indicada.
function drawShape(page, shape, x, y, scale, measure) {
  const at = ([px, py]) => [x + px * scale, y - py * scale];
  if (shape.type === "text") {
    const size = shape.size * scale;
    const offset = shape.align === "center" ? measure(shape.value, size, shape.bold) / 2 : 0;
    page.push({ type: "text", x: x + shape.x * scale - offset, y: y - shape.y * scale, value: shape.value, size, bold: Boolean(shape.bold), fill: hexColor(shape.color) });
    return;
  }
  const points = shape.type === "circle"
    ? Array.from({ length: 20 }, (_, index) => [shape.cx + Math.cos(index * Math.PI / 10) * shape.r, shape.cy + Math.sin(index * Math.PI / 10) * shape.r])
    : shape.points;
  page.push({
    type: "path",
    points: points.map(at),
    closed: shape.type === "circle" || Boolean(shape.closed),
    fill: shape.fill ? hexColor(shape.fill) : null,
    stroke: shape.stroke ? hexColor(shape.stroke) : null,
    width: (shape.width ?? 1) * scale,
    dash: shape.dash ? String(shape.dash).split(/[\s,]+/).map((value) => Number(value) * scale) : null,
  });
}

function contentStream(items) {
  return items.map((item) => {
    if (item.type === "text") return `BT /${item.bold ? "F2" : "F1"} ${num(item.size)} Tf ${color(item.fill)} rg ${num(item.x)} ${num(item.y)} Td ${pdfString(item.value)} Tj ET`;
    if (item.type === "path") {
      const outline = item.points.map(([px, py], index) => `${num(px)} ${num(py)} ${index ? "l" : "m"}`).join(" ") + (item.closed ? " h" : "");
      const paint = item.fill && item.stroke ? "B" : item.fill ? "f" : "S";
      return `q ${item.dash ? `[${item.dash.map(num).join(" ")}] 0 d ` : ""}${num(item.width)} w ${item.fill ? `${color(item.fill)} rg ` : ""}${item.stroke ? `${color(item.stroke)} RG ` : ""}1 J 1 j ${outline} ${paint} Q`;
    }
    if (item.type === "line") return `${num(item.width)} w ${color(item.stroke)} RG ${num(item.x1)} ${num(item.y1)} m ${num(item.x2)} ${num(item.y2)} l S`;
    return `q ${num(item.width)} 0 0 ${num(item.height)} ${num(item.x)} ${num(item.y)} cm /Im${(item.image ?? 0) + 1} Do Q`;
  }).join("\n");
}

function serializePdf(pages, { title, images = [] }) {
  // Cada objeto es una cadena binaria (un carácter por byte).
  const objects = [];
  const add = (body) => objects.push(body) && objects.length;
  const catalog = add("");
  const pagesId = add("");
  const regular = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  const bold = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  // Una imagen por escena; cada hoja de planta dibuja la suya (/Im1, /Im2…). La última es el logo.
  const imageIds = images.map((plan) => (plan
    ? add(`<< /Type /XObject /Subtype /Image /Width ${plan.pixelWidth} /Height ${plan.pixelHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${plan.jpeg.length} >>\nstream\n${plan.jpeg}\nendstream`)
    : null));
  const xObjects = imageIds.map((id, index) => (id ? `/Im${index + 1} ${id} 0 R` : "")).filter(Boolean).join(" ");
  const resources = `<< /Font << /F1 ${regular} 0 R /F2 ${bold} 0 R >>${xObjects ? ` /XObject << ${xObjects} >>` : ""} >>`;
  const pageIds = pages.map((items) => {
    const stream = contentStream(items);
    const content = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    return add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${num(PAGE.width)} ${num(PAGE.height)}] /Resources ${resources} /Contents ${content} 0 R >>`);
  });
  objects[catalog - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;
  const info = add(`<< /Title ${pdfString(title || "Planta de cámara")} /Producer (SET) /Creator (SET - El Mordisquito Films) >>`);

  let output = "%PDF-1.4\n%\xe2\xe3\xcf\xd3\n";
  const offsets = objects.map((body, index) => {
    const offset = output.length;
    output += `${index + 1} 0 obj\n${body}\nendobj\n`;
    return offset;
  });
  const xref = output.length;
  output += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("")}`;
  output += `trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  const bytes = new Uint8Array(output.length);
  for (let index = 0; index < output.length; index += 1) bytes[index] = output.charCodeAt(index) & 0xff;
  return bytes;
}

// Convierte bytes (Uint8Array) en cadena binaria para incrustarlos en el PDF.
export function bytesToBinary(bytes) {
  let output = "";
  for (let index = 0; index < bytes.length; index += 0x8000) {
    output += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  }
  return output;
}
