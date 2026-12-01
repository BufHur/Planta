// Los PDF de TRAMA usan las letras estándar de jsPDF (Helvetica y Courier), que solo saben dibujar WinAnsi (Windows-1252):
// una letra fuera de ahí (≈, →, una flecha, un símbolo raro de un texto pegado) sale rota y descuadra toda la línea.
// guardDoc() hace que todo texto que llegue al PDF pase por winAnsiSafe(): las letras que no existen se cambian por la
// más parecida (o «?») y se cuentan en doc.__pdfReplaced, para poder comprobar que nuestros propios textos no dependen de ello.

const WIN_ANSI_EXTRA = new Set("€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ");
const LOOKALIKES = { "≈": "~", "→": "->", "←": "<-", "↑": "^", "↓": "v", "−": "-", "‐": "-", "‑": "-", "‒": "-", "⁃": "-", "…": "…", " ": " ", " ": " ", " ": " ", "​": "", "﻿": "", "≤": "<=", "≥": ">=", "≠": "!=", "✓": "v", "✔": "v", "★": "*", "☆": "*", "‣": "-", "◦": "-", "−": "-" };

export function isWinAnsi(char) {
  const code = char.codePointAt(0);
  return code === 9 || code === 10 || code === 13 || (code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff) || WIN_ANSI_EXTRA.has(char);
}

// Devuelve el texto con solo letras WinAnsi y cuántas cambió: { text, replaced }.
export function sanitizeForPdf(value) {
  let replaced = 0;
  let out = "";
  for (const char of String(value ?? "")) {
    if (isWinAnsi(char)) {
      out += char;
      continue;
    }
    replaced += 1;
    if (char in LOOKALIKES) out += LOOKALIKES[char];
    else {
      const base = char.normalize("NFD").replace(/[̀-ͯ]/g, "");
      out += base && [...base].every(isWinAnsi) ? base : "?";
    }
  }
  return { text: out, replaced };
}

export const winAnsiSafe = (value) => sanitizeForPdf(value).text;

// Pasa por winAnsiSafe todo lo que se escribe, se parte o se mide en este documento jsPDF.
export function guardDoc(doc) {
  doc.__pdfReplaced = 0;
  const clean = (value) => {
    if (Array.isArray(value)) return value.map(clean);
    if (typeof value !== "string") return value;
    const result = sanitizeForPdf(value);
    doc.__pdfReplaced += result.replaced;
    return result.text;
  };
  const text = doc.text.bind(doc);
  const split = doc.splitTextToSize.bind(doc);
  const width = doc.getTextWidth.bind(doc);
  doc.text = (value, ...rest) => text(clean(value), ...rest);
  doc.splitTextToSize = (value, ...rest) => split(clean(value), ...rest);
  doc.getTextWidth = (value) => width(clean(value));
  return doc;
}

// Marca de agua (opcional, no se guarda): el texto en diagonal y en gris claro, y en pequeño en el pie. Se dibuja ANTES del
// contenido de la página para que el texto del guion quede por encima y se lea sin problema. No se pone en la portada.

const WATERMARK_ANGLE = 45; // grados, hacia arriba y a la derecha
const WATERMARK_MARGIN = 15; // mm que quedan libres entre el texto girado y el borde de la hoja
const CAP_HEIGHT = 0.7 * 0.3528; // alto aproximado de las letras: 0,7 del cuerpo, y 1 pt = 0,3528 mm

// Dónde va la marca: el tamaño de letra (se reduce si el texto girado no cabe dentro de los márgenes), el punto donde
// empieza el texto (jsPDF gira el texto alrededor de su inicio, no de su centro) y las cuatro esquinas del texto girado.
// El centro del texto cae en el centro de la hoja.
export function watermarkGeometry(doc, text) {
  const label = String(text ?? "").replace(/\s+/g, " ").trim();
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const font = doc.getFont();
  const size = doc.getFontSize();
  doc.setFont("helvetica", "bold").setFontSize(10);
  const perPoint = doc.getTextWidth(label) / 10; // mm de ancho por punto de cuerpo
  doc.setFont(font.fontName, font.fontStyle).setFontSize(size);

  const rad = (WATERMARK_ANGLE * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  // Cabe cuando el rectángulo girado (ancho w, alto h) está dentro de la hoja menos los márgenes:
  // w·cos + h·sin ≤ ancho libre  y  w·sin + h·cos ≤ alto libre.
  const room = Math.min((pageW - 2 * WATERMARK_MARGIN) / (perPoint * cos + CAP_HEIGHT * sin), (pageH - 2 * WATERMARK_MARGIN) / (perPoint * sin + CAP_HEIGHT * cos));
  const fit = Math.max(4, Math.min(46, room));
  const w = perPoint * fit;
  const h = CAP_HEIGHT * fit;
  // Ejes de la hoja (y hacia abajo): a lo largo del texto sube a la derecha; la «arriba» del texto es perpendicular.
  const along = { x: cos, y: -sin };
  const up = { x: -sin, y: -cos };
  const cx = pageW / 2;
  const cy = pageH / 2;
  // Inicio de la línea base: el centro del rectángulo menos media longitud y media altura.
  const start = { x: cx - (along.x * w) / 2 - (up.x * h) / 2, y: cy - (along.y * w) / 2 - (up.y * h) / 2 };
  const corners = [[0, 0], [w, 0], [w, h], [0, h]].map(([u, v]) => ({ x: start.x + along.x * u + up.x * v, y: start.y + along.y * u + up.y * v }));
  return { label, size: fit, start, angle: WATERMARK_ANGLE, width: w, height: h, corners, margin: WATERMARK_MARGIN };
}

export function drawWatermark(doc, text) {
  const label = String(text ?? "").replace(/\s+/g, " ").trim();
  if (!label) return;
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const font = doc.getFont();
  const size = doc.getFontSize();
  const color = doc.getTextColor();
  const geometry = watermarkGeometry(doc, label);
  doc.setFont("helvetica", "bold").setFontSize(geometry.size).setTextColor(225, 225, 225);
  doc.text(label, geometry.start.x, geometry.start.y, { angle: geometry.angle });
  doc.setFont("helvetica", "normal").setFontSize(7).setTextColor(150, 150, 150);
  doc.text(label, width / 2, height - 7, { align: "center", maxWidth: width - 40 });
  doc.setFont(font.fontName, font.fontStyle).setFontSize(size).setTextColor(color);
}
