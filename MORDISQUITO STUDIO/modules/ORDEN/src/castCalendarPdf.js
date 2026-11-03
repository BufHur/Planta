// PDF del calendario de actores (A4 apaisado): una fila por personaje con su actor, una columna
// por jornada con E, C, D o T, y los totales de jornadas trabajadas, descansos y días contratados.

import { jsPDF } from "jspdf";
import { drawFrame } from "./pdfFrame.js";
import { castDayOutOfDays } from "./plan.js";

const INK = [17, 17, 17];
const MUTED = [111, 111, 111];
const LINE = [212, 203, 192];
const PAPER = [232, 225, 215];
const WORK = [210, 210, 210]; // casillas de trabajo: gris, para que se lea en blanco y negro
const M = 12;

const shortDate = (value) => (value ? new Date(`${value}T12:00:00`).toLocaleDateString("es-ES", { day: "numeric", month: "numeric" }) : "");

export function exportCastCalendarPdf(project, plan) {
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "landscape" });
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const title = project.work.title || "Sin título";
  const rows = castDayOutOfDays(project, plan);
  const fixed = [{ label: "Nº", w: 8 }, { label: "PERSONAJE", w: 38 }, { label: "ACTOR / ACTRIZ", w: 42 }];
  const totals = [{ label: "TRAB.", key: "worked" }, { label: "DESC.", key: "rest" }, { label: "TOTAL", key: "total" }];
  const totalWidth = 12;
  const dayWidth = Math.min(12, (width - 2 * M - fixed.reduce((sum, col) => sum + col.w, 0) - totals.length * totalWidth) / Math.max(1, plan.days.length));
  let y = M;

  doc.setFont("helvetica", "bold").setFontSize(16).setTextColor(...INK).text("CALENDARIO DE ACTORES", M, y + 6);
  doc.setFont("helvetica", "normal").setFontSize(11).text(title, M, y + 12);
  doc.setFontSize(8).setTextColor(...MUTED).text("E: empieza · C: continúa · D: descansa (cobra sin rodar) · T: termina · E/T: un solo día", width - M, y + 6, { align: "right" });
  y += 18;

  const header = () => {
    doc.setFillColor(...PAPER).rect(M, y, width - 2 * M, 9, "F");
    doc.setFont("helvetica", "bold").setFontSize(7).setTextColor(...INK);
    let x = M;
    fixed.forEach((col) => { doc.text(col.label, x + 1.5, y + 5.5); x += col.w; });
    plan.days.forEach((day, index) => {
      doc.text(`J${index + 1}`, x + dayWidth / 2, y + 3.8, { align: "center" });
      doc.setFont("helvetica", "normal").setFontSize(6).text(shortDate(day.date), x + dayWidth / 2, y + 7.4, { align: "center" });
      doc.setFont("helvetica", "bold").setFontSize(7);
      x += dayWidth;
    });
    totals.forEach((col) => { doc.text(col.label, x + totalWidth / 2, y + 5.5, { align: "center" }); x += totalWidth; });
    y += 9;
  };
  header();

  rows.forEach((row) => {
    if (y + 7 > height - M - 8) { doc.addPage(); y = M; header(); }
    let x = M;
    doc.setDrawColor(...LINE).line(M, y + 7, width - M, y + 7);
    doc.setFont("helvetica", "bold").setFontSize(8).setTextColor(...INK);
    doc.text(String(row.number), x + 1.5, y + 4.8); x += fixed[0].w;
    doc.text(doc.splitTextToSize(row.character.name, fixed[1].w - 3)[0], x + 1.5, y + 4.8); x += fixed[1].w;
    doc.setFont("helvetica", "normal").text(doc.splitTextToSize(row.actor || "—", fixed[2].w - 3)[0], x + 1.5, y + 4.8); x += fixed[2].w;
    row.statuses.forEach((status) => {
      if (status && status !== "D") doc.setFillColor(...WORK).rect(x + 0.4, y + 0.6, dayWidth - 0.8, 5.8, "F");
      doc.setDrawColor(...LINE).line(x, y, x, y + 7);
      doc.setFont("helvetica", status === "D" ? "normal" : "bold").text(status, x + dayWidth / 2, y + 4.8, { align: "center" });
      x += dayWidth;
    });
    totals.forEach((col) => {
      doc.setDrawColor(...LINE).line(x, y, x, y + 7);
      doc.setFont("helvetica", "bold").text(String(row[col.key]), x + totalWidth / 2, y + 4.8, { align: "center" });
      x += totalWidth;
    });
    y += 7;
  });
  if (!rows.length) doc.setFont("helvetica", "normal").setFontSize(10).setTextColor(...MUTED).text("Ningún personaje tiene jornadas todavía.", M, y + 6);

  drawFrame(doc, project, "Calendario de actores", { margin: M });
  doc.save(`${title} - calendario de actores.pdf`);
}
