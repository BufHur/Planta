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
export function drawWatermark(doc, text) {
  const label = String(text ?? "").replace(/\s+/g, " ").trim();
  if (!label) return;
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const font = doc.getFont();
  const size = doc.getFontSize();
  const color = doc.getTextColor();
  // El tamaño se ajusta para que el texto quepa en la diagonal de la hoja.
  doc.setFont("helvetica", "bold").setFontSize(10);
  const unit = doc.getTextWidth(label) / 10;
  const fit = Math.max(10, Math.min(46, 200 / unit));
  doc.setFontSize(fit).setTextColor(225, 225, 225);
  doc.text(label, width / 2, height / 2, { align: "center", angle: 45 });
  doc.setFont("helvetica", "normal").setFontSize(7).setTextColor(150, 150, 150);
  doc.text(label, width / 2, height - 7, { align: "center", maxWidth: width - 40 });
  doc.setFont(font.fontName, font.fontStyle).setFontSize(size).setTextColor(color);
}