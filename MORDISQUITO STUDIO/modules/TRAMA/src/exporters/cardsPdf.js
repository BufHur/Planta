// PDF de las tarjetas (corcho): 6 por página A4 (2 columnas × 3 filas), con la cabecera y el pie comunes. Es un documento de
// trabajo: sirve para recortar las tarjetas y ponerlas en la pared.
import { jsPDF } from "jspdf";
import { guardDoc } from "./pdfText.js";
import { CARD_STATUSES, threadHex } from "../cards.js";
import { drawFrame } from "./reportsPdf.js";

const M = 12;
const GAP = 6;
const PER_PAGE = 6;

const hexToRgb = (hex) => [1, 3, 5].map((index) => Number.parseInt(hex.slice(index, index + 2), 16));

// cards: [{ label, title, summary, status, threadName, threadColor, pages, characters }].
export function buildCardsPdf(cards, work = {}) {
  const doc = guardDoc(new jsPDF({ unit: "mm", format: "a4" }));
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const cellW = (width - 2 * M - GAP) / 2;
  const cellH = (height - 2 * M - 8 - 2 * GAP - 8) / 3;
  const top = M + 6;

  if (!cards.length) {
    doc.setFont("helvetica", "normal").setFontSize(11).text("No hay tarjetas.", M, top + 6);
  }
  cards.forEach((card, index) => {
    if (index > 0 && index % PER_PAGE === 0) doc.addPage();
    const slot = index % PER_PAGE;
    const x = M + (slot % 2) * (cellW + GAP);
    const y = top + Math.floor(slot / 2) * (cellH + GAP);
    // Marco de recorte y filete del color de la trama
    doc.setDrawColor(150, 150, 150).setLineWidth(0.2).setLineDashPattern([1.2, 1.2], 0).rect(x, y, cellW, cellH);
    doc.setLineDashPattern([], 0);
    if (card.threadColor) doc.setFillColor(...hexToRgb(threadHex(card.threadColor))).rect(x, y, 2.4, cellH, "F");
    const left = x + 5;
    const inner = cellW - 9;
    let line = y + 6;
    doc.setFont("helvetica", "bold").setFontSize(9).setTextColor(17, 17, 17);
    doc.text(card.label ? `ESC. ${card.label}` : "ESC.", left, line);
    const status = CARD_STATUSES.find((entry) => entry.key === card.status)?.label ?? "";
    doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(111, 111, 111);
    doc.text(status.toUpperCase(), x + cellW - 3, line, { align: "right" });
    line += 5.5;
    doc.setFont("helvetica", "bold").setFontSize(9.5).setTextColor(17, 17, 17);
    const title = doc.splitTextToSize(card.title || "(sin encabezado)", inner).slice(0, 2);
    doc.text(title, left, line);
    line += title.length * 4.2 + 1.5;
    doc.setFont("helvetica", "normal").setFontSize(9);
    const room = Math.max(1, Math.floor((y + cellH - 14 - line) / 4));
    const summary = doc.splitTextToSize(card.summary || "", inner);
    const shown = summary.slice(0, room);
    if (summary.length > room && shown.length) shown[shown.length - 1] = `${shown[shown.length - 1].replace(/\s*\S*$/, "")}…`;
    doc.text(shown, left, line);
    doc.setFontSize(7.5).setTextColor(111, 111, 111);
    const foot = [card.pages ? `pág. ${card.pages}` : "", card.threadName ? `Trama: ${card.threadName}` : "", card.characters?.length ? card.characters.join(", ") : ""].filter(Boolean).join(" · ");
    doc.text(doc.splitTextToSize(foot, inner).slice(0, 2), left, y + cellH - 7);
    doc.setTextColor(17, 17, 17);
  });
  drawFrame(doc, work, "Tarjetas de escena");
  return doc;
}

export function downloadCardsPdf(cards, work = {}, fileName = "tarjetas") {
  buildCardsPdf(cards, work).save(`${fileName}.pdf`);
}
