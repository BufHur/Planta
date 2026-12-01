import { jsPDF } from "jspdf";
import { drawWatermark, guardDoc } from "./pdfText.js";
import { latestColor, revisionHeader, revisionList } from "../revision.js";
import { MORE_TEXT, SCREENPLAY_PAGE, blockTextLines, layoutScreenplay } from "../screenplayFormat.js";
import { sceneNumbering } from "../studioExport.js";

const PAGE = {
  width: 210,
  height: 297,
  top: 25.4,
};

// Posición horizontal (mm) de cada tipo de bloque. Los anchos salen de COLUMNS (en caracteres),
// igual que en pantalla, así que el PDF parte las líneas por el mismo sitio.
const FORMAT = {
  "scene-heading": { x: 38.1, uppercase: true },
  action: { x: 38.1 },
  character: { x: 91.44, uppercase: true },
  dialogue: { x: 60.96 },
  parenthetical: { x: 78.74 },
  transition: { x: 139.7, width: 32.2, uppercase: true, align: "right" },
  shot: { x: 38.1, uppercase: true },
  cast: { x: 38.1, uppercase: true },
  lyrics: { x: 60.96, italic: true },
};

// Número de escena a los dos lados del encabezado, como en un guion de rodaje.
const SCENE_NUMBER_X = { left: 28, right: 186 };

const COVER_TEXT = {
  es: { by: "Escrito por", version: "Versión del" },
  en: { by: "Written by", version: "Version of" },
};

// Asterisco de «línea cambiada» en el margen derecho (modo revisión).
const REVISION_MARK_X = 200;

// options: { author, production, language, date, watermark, revision, notes } — todo opcional.
// `revision`: { marks, history } del modo revisión: asterisco en cada línea cambiada, «Revisión azul · fecha» en la
// cabecera de esas páginas y la lista de revisiones en la portada. Sin colorear el papel (se imprime en blanco y negro).
export function downloadPdf(blocks, title, options = {}) {
  buildScriptPdf(blocks, title, options).save(`${title || "guion"}.pdf`);
}

export function buildScriptPdf(blocks, title, options = {}) {
  const doc = guardDoc(new jsPDF({ unit: "mm", format: "a4" }));
  doc.setFont("courier", "normal");
  doc.setFontSize(12);

  const revision = options.revision ?? null;
  const revised = new Set(Object.keys(revision?.marks ?? {}));
  const hasRevision = revised.size > 0;
  addCoverPage(doc, title, { ...options, revisions: hasRevision ? revisionList(revision) : [] });

  const codes = sceneNumbering(blocks, { mode: options.sceneNumbering, lock: options.numberLock });
  layoutScreenplay(blocks).forEach((page, pageIndex) => {
    doc.addPage();
    drawWatermark(doc, options.watermark);
    doc.setFont("courier", "normal");
    doc.setFontSize(12);
    addPageNumber(doc, pageIndex + 1);
    // Las páginas con cambios llevan la tanda en la cabecera: «Revisión azul · 3 dic 2026».
    const color = hasRevision ? latestColor(revision, page.entries.map((entry) => entry.block.id)) : null;
    if (color) {
      doc.setFontSize(10).text(revisionHeader(revision, color), 38.1, 12.7);
      doc.setFontSize(12);
    }

    let line = 0;
    page.entries.forEach(({ block, before, from, to, more, contCue }) => {
      line += before;
      const format = FORMAT[block.type] || FORMAT.action;
      const text = format.uppercase ? block.text.toUpperCase() : block.text;
      // Un diálogo partido repite arriba el personaje con (CONT.) y pone (MÁS) debajo del tramo.
      if (contCue) {
        doc.text(contCue, FORMAT.character.x, PAGE.top + line * SCREENPLAY_PAGE.lineMm);
        line += 1;
      }
      const lines = blockTextLines({ ...block, text }).slice(from, to);
      doc.setFont("courier", format.italic ? "italic" : "normal");
      lines.forEach((value, lineIndex) => {
        // Si un bloque enorme no cabe en la página, sigue en otra hoja en vez de salirse.
        if (line >= SCREENPLAY_PAGE.maxLines + 3) {
          doc.addPage();
          drawWatermark(doc, options.watermark);
          doc.setFont("courier", "normal").setFontSize(12);
          addPageNumber(doc, `${pageIndex + 1}`);
          line = 0;
        }
        const y = PAGE.top + line * SCREENPLAY_PAGE.lineMm;
        if (revised.has(block.id)) doc.text("*", REVISION_MARK_X, y);
        if (format.align === "right") doc.text(value, format.x + format.width, y, { align: "right" });
        else doc.text(value, format.x, y);
        if (block.type === "scene-heading" && from === 0 && lineIndex === 0 && codes.get(block.id)?.label) {
          const code = codes.get(block.id).label;
          doc.text(code, SCENE_NUMBER_X.left, y);
          doc.text(code, SCENE_NUMBER_X.right, y);
        }
        line += 1;
      });
      if (format.italic) doc.setFont("courier", "normal");
      if (more) {
        doc.text(MORE_TEXT, FORMAT.character.x, PAGE.top + line * SCREENPLAY_PAGE.lineMm);
        line += 1;
      }
    });
  });
  if (options.notes?.length) addNotesPages(doc, options.notes, options.watermark);
  return doc;
}

// Notas del guion al final del PDF: una por entrada, con su página, su escena, el fragmento y el texto.
function addNotesPages(doc, notes, watermark = "") {
  const left = 25;
  const width = PAGE.width - 2 * left;
  const bottom = 280;
  doc.addPage();
  drawWatermark(doc, watermark);
  let y = 30;
  doc.setFont("helvetica", "bold").setFontSize(13).text("NOTAS DEL GUION", left, y);
  y += 10;
  const need = (height) => {
    if (y + height <= bottom) return;
    doc.addPage();
    drawWatermark(doc, watermark);
    y = 25;
  };
  notes.forEach((note, index) => {
    doc.setFont("helvetica", "normal").setFontSize(10);
    const quote = note.quote ? doc.splitTextToSize(`«${note.quote}»`, width) : [];
    const body = doc.splitTextToSize(note.body || "(sin texto)", width);
    need(7 + (quote.length + body.length) * 4.6 + 4);
    doc.setFont("helvetica", "bold").setFontSize(9.5);
    const where = [note.page ? `Pág. ${note.page}` : "Sin sitio", note.scene ? `ESC. ${note.scene}` : "", note.color, note.resolved ? "RESUELTA" : ""].filter(Boolean).join(" · ");
    doc.text(`${index + 1}. ${where}`, left, y, { maxWidth: width });
    y += 5.2;
    doc.setFont("helvetica", "italic").setFontSize(10);
    quote.forEach((line) => {
      doc.text(line, left + 3, y);
      y += 4.6;
    });
    doc.setFont("helvetica", "normal").setFontSize(10);
    body.forEach((line) => {
      doc.text(line, left + 3, y);
      y += 4.6;
    });
    y += 4;
  });
}

// Portada: título, «Escrito por» y autor en el centro; productora y fecha abajo.
export function addCoverPage(doc, title, { author = "", production = "", language = "es", date = new Date(), revisions = [] } = {}) {
  const text = COVER_TEXT[language] ?? COVER_TEXT.es;
  const center = PAGE.width / 2;

  doc.setFont("courier", "bold");
  doc.setFontSize(18);
  const titleLines = doc.splitTextToSize((title || "GUION SIN TÍTULO").toUpperCase(), 120);
  let y = 105;
  titleLines.forEach((value) => {
    doc.text(value, center, y, { align: "center" });
    y += 8;
  });

  doc.setFont("courier", "normal");
  doc.setFontSize(12);
  if (String(author).trim()) {
    y += 8;
    doc.text(text.by, center, y, { align: "center" });
    y += 8;
    doc.splitTextToSize(String(author).trim(), 120).forEach((value) => {
      doc.text(value, center, y, { align: "center" });
      y += 5.5;
    });
  }

  // Lista de revisiones (modo revisión): «Revisiones: Azul (3 dic 2026) · Rosa (5 dic 2026)».
  if (revisions.length) {
    doc.setFontSize(9);
    doc.text(doc.splitTextToSize(`Revisiones: ${revisions.join(" · ")}`, 150), center, PAGE.height - 45, { align: "center" });
  }
  doc.setFontSize(10);
  const when = date.toLocaleDateString(language === "en" ? "en-GB" : "es-ES", { day: "numeric", month: "long", year: "numeric" });
  doc.text(`${text.version} ${when}`, 195.58, PAGE.height - 20, { align: "right" });
  if (String(production).trim()) doc.text(String(production).trim(), 38.1, PAGE.height - 20);
  doc.setFontSize(12);
}

function addPageNumber(doc, pageNumber) {
  doc.setFont("courier", "normal");
  doc.setFontSize(12);
  doc.text(`${pageNumber}.`, 195.58, 12.7, { align: "left" });
}
