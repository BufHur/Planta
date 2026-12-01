// PDF de los documentos de Historia (idea, logline, sinopsis, tratamiento): portada del guion (título y autor) y el mismo
// aspecto que el guion (Courier 12). Es un documento literario, como el guion: va sin la cabecera y el pie de los PDF de
// producción. Solo salen los documentos marcados y que no están vacíos.
import { jsPDF } from "jspdf";
import { drawWatermark, guardDoc } from "./pdfText.js";
import { STORY_DOCS, parseBlocks, parseInline } from "../storyDocs.js";
import { addCoverPage } from "./pdfExporter.js";

const LEFT = 30;
const RIGHT = 25;
const TOP = 25.4;
const BOTTOM = 270;
const LINE = 5.2; // mm por línea de Courier 12 con un poco de aire

// Escribe un párrafo con negrita y cursiva, partiendo las líneas por palabras. Devuelve la y siguiente.
function writeParagraph(doc, text, y, { bold = false, newPage }) {
  const width = 210 - LEFT - RIGHT;
  const words = [];
  parseInline(text).forEach((part) => {
    part.text.split(/(\s+)/).filter(Boolean).forEach((piece) => words.push({ text: piece, bold: bold || part.bold, italic: part.italic }));
  });
  const fontOf = (word) => (word.bold && word.italic ? "bolditalic" : word.bold ? "bold" : word.italic ? "italic" : "normal");
  const lines = [[]];
  let used = 0;
  words.forEach((word) => {
    doc.setFont("courier", fontOf(word)).setFontSize(12);
    const size = doc.getTextWidth(word.text);
    if (/^\s+$/.test(word.text)) {
      if (lines.at(-1).length) { lines.at(-1).push(word); used += size; }
      return;
    }
    if (used + size > width && lines.at(-1).length) {
      lines.push([]);
      used = 0;
    }
    lines.at(-1).push(word);
    used += size;
  });
  lines.forEach((line) => {
    if (y + LINE > BOTTOM) y = newPage();
    let x = LEFT;
    line.forEach((word) => {
      doc.setFont("courier", fontOf(word)).setFontSize(12);
      doc.text(word.text, x, y);
      x += doc.getTextWidth(word.text);
    });
    y += LINE;
  });
  return y;
}

// story: { idea, logline, synopsis, treatment, pdfInclude }. meta: { title, author, language }.
export function buildStoryPdf(story, { title = "", author = "", language = "es", watermark = "" } = {}, include = story?.pdfInclude ?? []) {
  const doc = guardDoc(new jsPDF({ unit: "mm", format: "a4" }));
  doc.setFont("courier", "normal").setFontSize(12);
  addCoverPage(doc, title, { author, language });
  let page = 1;
  const newPage = () => {
    doc.addPage();
    drawWatermark(doc, watermark);
    page += 1;
    doc.setFont("courier", "normal").setFontSize(12);
    doc.text(`${page - 1}.`, 195.58, 12.7);
    return TOP;
  };
  let y = null;
  STORY_DOCS.filter((entry) => include.includes(entry.key) && String(story?.[entry.key] ?? "").trim()).forEach((entry) => {
    y = newPage();
    doc.setFont("courier", "bold").setFontSize(14).text(entry.title.toUpperCase(), LEFT, y);
    y += LINE * 2;
    parseBlocks(story[entry.key]).forEach((block) => {
      if (block.type === "heading" && y + LINE * 3 > BOTTOM) y = newPage();
      y = writeParagraph(doc, block.text, y, { bold: block.type === "heading", newPage });
      y += block.type === "heading" ? LINE * 0.4 : LINE * 0.8;
    });
  });
  return doc;
}

export function downloadStoryPdf(story, meta, include) {
  buildStoryPdf(story, meta, include).save(`${meta.title || "guion"} - historia.pdf`);
}
