import { jsPDF } from "jspdf";
import {
  SCREENPLAY_PAGE,
  buildPaginationUnits,
} from "../screenplayFormat.js";

const PAGE = {
  width: 210,
  height: 297,
  top: 25.4,
  bottom: 25.4,
};

const FORMAT = {
  "scene-heading": { x: 38.1, width: 146.5, gap: 8, uppercase: true },
  action: { x: 38.1, width: 146.5, gap: 6 },
  character: { x: 91.44, width: 70.3, gap: 2, uppercase: true },
  dialogue: { x: 60.96, width: 85.54, gap: 6 },
  parenthetical: { x: 78.74, width: 57.9, gap: 2 },
  transition: { x: 139.7, width: 32.2, gap: 8, uppercase: true, align: "right" },
  shot: { x: 38.1, width: 146.5, gap: 6, uppercase: true },
};

function printableText(block) {
  const options = FORMAT[block.type] || FORMAT.action;
  return options.uppercase ? block.text.toUpperCase() : block.text;
}

export function downloadPdf(blocks, title) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  doc.setFont("courier", "normal");
  doc.setFontSize(12);

  addCoverPage(doc, title);
  doc.addPage();

  let y = PAGE.top;
  let usedLines = 0;
  let pageNumber = 1;
  addPageNumber(doc, pageNumber);

  buildPaginationUnits(blocks).forEach((unit) => {
    const startsWithScene = unit.blocks[0]?.type === "scene-heading";
    const gapLines =
      startsWithScene && usedLines > 0 ? SCREENPLAY_PAGE.sceneHeadingGapLines : 0;
    const requiredLines = unit.lines + gapLines;

    if (usedLines > 0 && usedLines + requiredLines > SCREENPLAY_PAGE.maxLines) {
      doc.addPage();
      pageNumber += 1;
      addPageNumber(doc, pageNumber);
      doc.setFontSize(12);
      y = PAGE.top;
      usedLines = 0;
    }

    if (startsWithScene && usedLines > 0) {
      y += gapLines * 4.8;
      usedLines += gapLines;
    }

    unit.blocks.forEach((block) => {
      if (!block.text.trim()) return;
      const options = FORMAT[block.type] || FORMAT.action;
      const lines = doc.splitTextToSize(printableText(block), options.width);
      drawBlock(doc, block, lines, options, y);
      y += lines.length * 4.8 + options.gap;
    });
    usedLines += unit.lines;
  });
  doc.save(`${title || "guion"}.pdf`);
}

function addCoverPage(doc, title) {
  doc.setFont("courier", "bold");
  doc.setFontSize(16);
  doc.text((title || "GUION SIN TÍTULO").toUpperCase(), PAGE.width / 2, 132, {
    align: "center",
  });
  doc.setFont("courier", "normal");
  doc.setFontSize(12);
  doc.text("por El Mordisquito Films", PAGE.width / 2, 148, { align: "center" });
}

function addPageNumber(doc, pageNumber) {
  doc.setFont("courier", "normal");
  doc.setFontSize(12);
  doc.text(`${pageNumber}.`, 195.58, 12.7, { align: "left" });
}

function drawBlock(doc, block, lines, options, y) {
  const textX =
    options.align === "center"
      ? options.x + options.width / 2
      : options.align === "right"
        ? options.x + options.width
        : options.x;
  doc.text(lines, textX, y, { align: options.align || "left", maxWidth: options.width });
}
