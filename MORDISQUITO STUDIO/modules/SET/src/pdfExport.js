// Generador de PDF sin dependencias para SET: A4 apaisado, fuentes estándar Helvetica
// (WinAnsiEncoding cubre el español) y la planta incrustada como JPEG.
// La medición del texto se inyecta para poder usar el lienzo del navegador o, en las
// pruebas, una aproximación.

import { heightAngleStrokes } from "./equipment.js";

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

const SHOT_COLUMNS = [
  { key: "number", label: "Nº", width: 36 },
  { key: "camera", label: "Cámara", width: 96 },
  { key: "optics", label: "Óptica", width: 116 },
  { key: "inFrame", label: "En cuadro", width: 118 },
  { key: "size", label: "Tamaño", width: 96 },
  { key: "cameraAngle", label: "Angulación", width: 88 },
  { key: "movement", label: "Movimiento", width: 76 },
  { key: "description", label: "Descripción", width: 0 },
];

function shotCells(row) {
  return {
    number: [{ text: row.number || "—", bold: true }],
    camera: [{ text: row.name, bold: true }, { text: row.equipment, size: 7.5, color: STONE }],
    optics: [{ text: `${row.focal} mm` }, { text: `${row.angle}° · ${row.sensor}`, size: 7.5, color: STONE }],
    inFrame: [{ text: row.inFrame }, ...(row.axisWarning ? [{ text: row.axisWarning, bold: true, color: BITE }] : [])],
    size: [{ text: row.size || "—" }],
    cameraAngle: [{ text: row.cameraAngle || "—" }, ...(row.height ? [{ text: `Altura ${row.height.toLowerCase()}`, size: 7.5, color: STONE }] : [])],
    movement: [{ text: row.movement || "—" }],
    description: [{ text: row.description || "" }],
  };
}

// Construye el PDF de la planta. Devuelve un Uint8Array.
export function buildPlanPdf({ title, details = "", exportedLabel = "", plan = null, rows = [], notes = "", measure }) {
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

  // Página 1: cajetín y planta.
  newPage();
  text(M, H - M - 16, title || "Planta de cámara", { size: 20, bold: true });
  if (details) text(M, H - M - 32, details, { size: 9.5, fill: STONE });
  text(W - M, H - M - 12, "PLANTA DE CÁMARA", { size: 9, bold: true, fill: BITE, align: "right" });
  if (exportedLabel) text(W - M, H - M - 26, exportedLabel, { size: 8, fill: STONE, align: "right" });
  const headerBottom = H - M - 42;
  line(M, headerBottom, W - M, headerBottom, { width: 1.2, stroke: INK });
  const footerTop = M + 16;
  if (plan) {
    const boxTop = headerBottom - 10;
    const boxBottom = footerTop + 6;
    const boxWidth = W - M * 2;
    const boxHeight = boxTop - boxBottom;
    const scale = Math.min(boxWidth / plan.width, boxHeight / plan.height);
    const drawWidth = plan.width * scale;
    const drawHeight = plan.height * scale;
    page.push({ type: "image", x: M + (boxWidth - drawWidth) / 2, y: boxBottom + (boxHeight - drawHeight) / 2, width: drawWidth, height: drawHeight });
  }

  // Lista de planos: tabla paginada con la cabecera repetida.
  if (rows.length) {
    const tableWidth = W - M * 2;
    const fixed = SHOT_COLUMNS.reduce((sum, column) => sum + column.width, 0);
    const columns = SHOT_COLUMNS.map((column) => ({ ...column, width: column.width || tableWidth - fixed }));
    const padding = 4;
    const lineHeight = (size) => size * 1.28;
    let y = 0;
    const tableHeader = (continued) => {
      newPage();
      text(M, H - M - 14, `Lista de planos${continued ? " (continuación)" : ""}`, { size: 14, bold: true });
      text(W - M, H - M - 12, title || "", { size: 8.5, fill: STONE, align: "right" });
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
      const symbol = heightAngleStrokes(row.height, row.cameraAngle);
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
    if (notes) {
      const noteLines = wrapText(notes, tableWidth, 9, false, measure);
      if (y - 24 - noteLines.length * 11.5 < footerTop + 6) tableHeader(true);
      y -= 22;
      text(M, y, "Notas", { size: 10, bold: true });
      noteLines.forEach((value) => {
        y -= 11.5;
        text(M, y, value, { size: 9 });
      });
    }
  }

  // Pie con numeración, ya conocido el total de páginas.
  pages.forEach((items, index) => {
    page = items;
    line(M, M + 10, W - M, M + 10);
    text(M, M, "SET · El Mordisquito Films", { size: 7.5, fill: STONE });
    text(W - M, M, `Página ${index + 1} de ${pages.length}`, { size: 7.5, fill: STONE, align: "right" });
  });

  return serializePdf(pages, { title, plan });
}

function contentStream(items) {
  return items.map((item) => {
    if (item.type === "text") return `BT /${item.bold ? "F2" : "F1"} ${num(item.size)} Tf ${color(item.fill)} rg ${num(item.x)} ${num(item.y)} Td ${pdfString(item.value)} Tj ET`;
    if (item.type === "line") return `${num(item.width)} w ${color(item.stroke)} RG ${num(item.x1)} ${num(item.y1)} m ${num(item.x2)} ${num(item.y2)} l S`;
    return `q ${num(item.width)} 0 0 ${num(item.height)} ${num(item.x)} ${num(item.y)} cm /Im1 Do Q`;
  }).join("\n");
}

function serializePdf(pages, { title, plan }) {
  // Cada objeto es una cadena binaria (un carácter por byte).
  const objects = [];
  const add = (body) => objects.push(body) && objects.length;
  const catalog = add("");
  const pagesId = add("");
  const regular = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  const bold = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const image = plan
    ? add(`<< /Type /XObject /Subtype /Image /Width ${plan.pixelWidth} /Height ${plan.pixelHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${plan.jpeg.length} >>\nstream\n${plan.jpeg}\nendstream`)
    : null;
  const resources = `<< /Font << /F1 ${regular} 0 R /F2 ${bold} 0 R >>${image ? ` /XObject << /Im1 ${image} 0 R >>` : ""} >>`;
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
