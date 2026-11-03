// PDF de hojas de desglose (A4 vertical), como la plantilla «Desglose de guion»: una hoja por
// escena, en orden de rodaje, con sus datos, los personajes y, por categoría (con su color o
// símbolo), los elementos con cantidad y procedencia. Al final, las notas.

import { jsPDF } from "jspdf";
import { drawFrame } from "./pdfFrame.js";
import { formatEighths, numberedCast, sceneInfo, scenesInPlanOrder, sheetNumber, shortIntExt } from "./plan.js";
import { scenePages } from "./contract.js";
import { CATEGORIES, elementText, sceneSheet } from "./desglose.js";

const INK = [17, 17, 17];
const MUTED = [111, 111, 111];
const LINE = [212, 203, 192];
const PAPER = [232, 225, 215];
const RED = [139, 46, 35];
const M = 14;
const LINE_HEIGHT = 3.9;

const formatDate = (value) => (value ? new Date(`${value}T12:00:00`).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" }) : "");

export function exportBreakdownPdf(project, plan) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const title = project.work.title || "Sin título";
  const castNumbers = new Map(numberedCast(project).map(({ character, number }) => [character.id, number]));
  const colWidth = (width - 2 * M - 4) / 2;
  const bottom = height - M - 8;

  scenesInPlanOrder(project, plan).forEach(({ id, dayNumber }, index) => {
    if (index) doc.addPage();
    const info = sceneInfo(project, id);
    const sheet = sceneSheet(plan, id);
    let y = M;

    doc.setFont("helvetica", "bold").setFontSize(14).setTextColor(...INK);
    doc.text(`HOJA DE DESGLOSE #${sheetNumber(project, id)}`, M, y + 5);
    doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(...MUTED);
    doc.text(formatDate(sheet.sheetDate), width - M, y + 5, { align: "right" });
    y += 10;

    // Datos de la escena
    const cells = [
      ["Nº ESCENA", info.code],
      ["I/E", shortIntExt(info.intExt)],
      ["DECORADO", info.location || info.heading || ""],
      ["D/N", info.timeOfDay ?? ""],
      ["PÁGINAS", formatEighths(scenePages(project, id))],
      ["PG. GUION", info.scene?.pageRange ?? ""],
      ["DÍA FICCIÓN", info.scene?.storyDay ?? ""],
      ["JORNADA", dayNumber ? String(dayNumber) : "—"],
    ];
    const widths = [16, 12, 52, 20, 18, 18, 22, 0];
    widths[widths.length - 1] = width - 2 * M - widths.reduce((sum, w) => sum + w, 0);
    let x = M;
    cells.forEach(([label, value], at) => {
      doc.setFillColor(...PAPER).setDrawColor(...LINE).rect(x, y, widths[at], 11, "FD");
      doc.setFont("helvetica", "bold").setFontSize(6).setTextColor(...MUTED).text(label, x + 1.5, y + 3.4);
      doc.setFontSize(9).setTextColor(...INK).text(doc.splitTextToSize(String(value || ""), widths[at] - 3)[0] ?? "", x + 1.5, y + 8.6);
      x += widths[at];
    });
    y += 14;
    if (info.summary) {
      doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(...INK);
      const summary = doc.splitTextToSize(`DESCRIPCIÓN: ${info.summary}`, width - 2 * M);
      doc.text(summary, M, y + 1);
      y += summary.length * LINE_HEIGHT + 2;
    }

    // Casillas: personajes del guion y cada categoría con elementos, a dos columnas.
    const boxes = [
      { label: "PERSONAJES", rgb: RED, mark: "", lines: info.characters.map((character) => `${character.name} (${castNumbers.get(character.id) ?? "—"})`) },
      ...CATEGORIES.map((category) => ({
        label: category.label.toUpperCase(), rgb: category.rgb, mark: category.mark === "■" ? "" : category.mark,
        lines: sheet.elements.filter((element) => element.category === category.key && element.name.trim()).map((element) => elementText(project, element)),
      })).filter((box) => box.lines.length),
    ];
    const columnY = [y, y];
    boxes.forEach((box) => {
      doc.setFontSize(8.5);
      const wrapped = box.lines.flatMap((line) => doc.splitTextToSize(`• ${line}`, colWidth - 4));
      const boxHeight = 8 + Math.max(1, wrapped.length) * LINE_HEIGHT;
      let column = columnY[0] <= columnY[1] ? 0 : 1;
      if (columnY[column] + boxHeight > bottom) {
        // No cabe en esta página: sigue en una nueva, para no perder nada.
        doc.addPage();
        columnY[0] = M;
        columnY[1] = M;
        column = 0;
      }
      const left = M + column * (colWidth + 4);
      const top = columnY[column];
      doc.setDrawColor(...LINE).rect(left, top, colWidth, boxHeight);
      doc.setFillColor(...PAPER).rect(left, top, colWidth, 5.5, "F");
      doc.setFillColor(...box.rgb).rect(left + 1.5, top + 1.5, 2.5, 2.5, "F");
      doc.setFont("helvetica", "bold").setFontSize(7.5).setTextColor(...INK).text(box.label, left + 5.5, top + 3.9);
      doc.setFont("helvetica", "normal").setFontSize(8.5);
      if (wrapped.length) doc.text(wrapped, left + 2, top + 9.5);
      columnY[column] = top + boxHeight + 3;
    });

    if (sheet.notes.trim()) {
      let notesY = Math.max(...columnY);
      const notes = doc.splitTextToSize(sheet.notes, width - 2 * M - 4);
      if (notesY + 8 + notes.length * LINE_HEIGHT > bottom) { doc.addPage(); notesY = M; }
      doc.setFont("helvetica", "bold").setFontSize(7.5).setTextColor(...INK).text("NOTAS", M, notesY + 3);
      doc.setFont("helvetica", "normal").setFontSize(8.5).text(notes, M, notesY + 8);
    }
  });

  drawFrame(doc, project, "Hoja de desglose", { margin: M });
  doc.save(`${title} - desglose.pdf`);
}
