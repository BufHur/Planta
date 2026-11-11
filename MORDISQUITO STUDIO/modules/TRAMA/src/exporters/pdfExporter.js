import { jsPDF } from "jspdf";
import { SCREENPLAY_PAGE, blockTextLines, layoutScreenplay } from "../screenplayFormat.js";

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
};

export function downloadPdf(blocks, title) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  doc.setFont("courier", "normal");
  doc.setFontSize(12);

  addCoverPage(doc, title);

  layoutScreenplay(blocks).forEach((page, pageIndex) => {
    doc.addPage();
    doc.setFont("courier", "normal");
    doc.setFontSize(12);
    addPageNumber(doc, pageIndex + 1);

    let line = 0;
    page.entries.forEach(({ block, before }) => {
      line += before;
      const options = FORMAT[block.type] || FORMAT.action;
      const text = options.uppercase ? block.text.toUpperCase() : block.text;
      const lines = blockTextLines({ ...block, text });
      lines.forEach((value) => {
        // Si un bloque enorme no cabe en la página, sigue en otra hoja en vez de salirse.
        if (line >= SCREENPLAY_PAGE.maxLines + 3) {
          doc.addPage();
          addPageNumber(doc, `${pageIndex + 1}`);
          line = 0;
        }
        const y = PAGE.top + line * SCREENPLAY_PAGE.lineMm;
        if (options.align === "right") doc.text(value, options.x + options.width, y, { align: "right" });
        else doc.text(value, options.x, y);
        line += 1;
      });
    });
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
