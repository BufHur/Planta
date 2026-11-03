// PDF de hojas de desglose (A4 vertical): una hoja por escena, en orden de rodaje.

import { jsPDF } from "jspdf";
import { BREAKDOWN_CATEGORIES, formatEighths, numberedCast, sceneBreakdown, sceneInfo, scenePages, scenesInPlanOrder } from "./plan.js";

const INK = [17, 17, 17];
const MUTED = [111, 111, 111];
const LINE = [212, 203, 192];
const PAPER = [232, 225, 215];
const M = 14;
const LINE_HEIGHT = 4;

export function exportBreakdownPdf(project, plan) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const title = project.work.title || "Sin título";
  const castNumbers = new Map(numberedCast(project).map(({ character, number }) => [character.id, number]));
  const colWidth = (width - 2 * M - 4) / 2;

  scenesInPlanOrder(project, plan).forEach(({ id, dayNumber }, index) => {
    if (index) doc.addPage();
    const info = sceneInfo(project, id);
    const breakdown = sceneBreakdown(plan, id);
    let y = M;

    doc.setFont("helvetica", "bold").setFontSize(15).setTextColor(...INK);
    doc.text("HOJA DE DESGLOSE", M, y + 5);
    doc.setFont("helvetica", "normal").setFontSize(10).setTextColor(...MUTED);
    doc.text(title, width - M, y + 5, { align: "right" });
    y += 10;

    // Cabecera de datos de la escena
    const cells = [
      ["ESC.", info.code],
      ["INT/EXT", info.intExt ?? ""],
      ["DÍA/NOCHE", info.timeOfDay ?? ""],
      ["PÁGS.", formatEighths(scenePages(project, id))],
      ["JORNADA", dayNumber ? String(dayNumber) : "—"],
    ];
    const cellWidth = (width - 2 * M) / cells.length;
    cells.forEach(([label, value], at) => {
      const x = M + at * cellWidth;
      doc.setFillColor(...PAPER).setDrawColor(...LINE).rect(x, y, cellWidth, 11, "FD");
      doc.setFont("helvetica", "bold").setFontSize(6.5).setTextColor(...MUTED).text(label, x + 2, y + 3.5);
      doc.setFontSize(10).setTextColor(...INK).text(String(value || ""), x + 2, y + 8.8);
    });
    y += 15;

    doc.setFont("helvetica", "bold").setFontSize(10);
    const heading = doc.splitTextToSize(info.location || info.heading || "Sin encabezado", width - 2 * M);
    doc.text(heading, M, y);
    y += heading.length * 4.6;
    if (info.summary) {
      doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(...MUTED);
      const summary = doc.splitTextToSize(`Sinopsis: ${info.summary}`, width - 2 * M);
      doc.text(summary, M, y);
      y += summary.length * LINE_HEIGHT;
    }
    y += 3;

    // Casillas: reparto del guion y luego cada departamento, a dos columnas.
    const boxes = [
      { label: "Reparto principal", lines: info.characters.map((character) => `${castNumbers.get(character.id) ?? ""}. ${character.name}`) },
      ...BREAKDOWN_CATEGORIES.map((category) => ({
        label: category.label,
        lines: String(breakdown[category.key] ?? "").split("\n").map((line) => line.trim()).filter(Boolean),
      })),
    ];
    doc.setFontSize(8.5);
    const columnY = [y, y];
    boxes.forEach((box) => {
      const column = columnY[0] <= columnY[1] ? 0 : 1;
      const wrapped = box.lines.flatMap((line) => doc.splitTextToSize(`• ${line}`, colWidth - 4));
      const boxHeight = 8 + Math.max(1, wrapped.length) * LINE_HEIGHT;
      const x = M + column * (colWidth + 4);
      const top = columnY[column];
      if (top + boxHeight > height - M - 6) return;
      doc.setDrawColor(...LINE).rect(x, top, colWidth, boxHeight);
      doc.setFillColor(...PAPER).rect(x, top, colWidth, 5.5, "F");
      doc.setFont("helvetica", "bold").setFontSize(7.5).setTextColor(...INK).text(box.label.toUpperCase(), x + 2, top + 3.9);
      doc.setFont("helvetica", "normal").setFontSize(8.5);
      if (wrapped.length) doc.text(wrapped, x + 2, top + 9.5);
      columnY[column] = top + boxHeight + 3;
    });
  });

  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    doc.setFont("helvetica", "normal").setFontSize(7).setTextColor(...MUTED);
    doc.text(`${title} · Desglose`, M, height - 6);
    doc.text(`${page} / ${pages}`, width - M, height - 6, { align: "right" });
  }

  doc.save(`${title} - desglose.pdf`);
}
