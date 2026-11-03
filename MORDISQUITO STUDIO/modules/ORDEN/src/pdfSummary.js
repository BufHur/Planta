// Primera página de los PDF del plan de rodaje: resumen del rodaje. Jornada a jornada (fecha,
// horario, duración, localizaciones, escenas, páginas y lo que queda o sobra), con los días sin
// rodaje en su sitio, y debajo el reparto con sus jornadas. Deja la página siguiente lista.

import { BREAK_KINDS, budgetText, breakDates, castDayOutOfDays, dayBudget, dayEnd, dayHoursOf, dayLocations, dayPages, formatEighths } from "./plan.js";

const INK = [17, 17, 17];
const MUTED = [111, 111, 111];
const LINE = [212, 203, 192];
const PAPER = [232, 225, 215];
const RED = [139, 46, 35];

const formatDate = (value) => (value ? new Date(`${value}T12:00:00`).toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" }) : "sin fecha");

export function drawPlanSummary(doc, project, plan, { margin = 12 } = {}) {
  if (!plan.days.length) return;
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const bottom = height - margin - 8;
  let y = margin;

  const title = project.work.title || "Sin título";
  doc.setFont("helvetica", "bold").setFontSize(16).setTextColor(...INK).text("PLAN DE RODAJE · RESUMEN", margin, y + 6);
  doc.setFont("helvetica", "normal").setFontSize(11).text(title, margin, y + 12);
  const dated = plan.days.filter((day) => day.date).map((day) => day.date).sort();
  const pages = plan.days.reduce((sum, day) => sum + dayPages(project, plan, day), 0);
  const scenes = new Set(plan.days.flatMap((day) => day.sceneIds)).size;
  doc.setFontSize(9).setTextColor(...MUTED).text([
    `${plan.days.length} jornadas · ${scenes} escenas · ${formatEighths(pages) || "0"} págs.`,
    dated.length ? `Del ${formatDate(dated[0])} al ${formatDate(dated.at(-1))}` : "Sin fechas todavía",
  ], width - margin, y + 6, { align: "right" });
  y += 20;

  // Tabla de jornadas
  const columns = [
    { label: "JORNADA", w: 18 }, { label: "FECHA", w: 26 }, { label: "HORARIO", w: 24 }, { label: "DURAC.", w: 15 },
    { label: "LOCALIZACIONES", w: 0 }, { label: "ESC.", w: 11 }, { label: "PÁGS.", w: 14 }, { label: "OCUPACIÓN", w: 44 },
  ];
  columns[4].w = width - 2 * margin - columns.reduce((sum, col) => sum + col.w, 0);
  const header = () => {
    doc.setFillColor(...PAPER).rect(margin, y, width - 2 * margin, 6, "F");
    doc.setFont("helvetica", "bold").setFontSize(7).setTextColor(...INK);
    let x = margin;
    columns.forEach((col) => { doc.text(col.label, x + 1.5, y + 4); x += col.w; });
    y += 6;
  };
  const row = (cells, { fill = null, color = INK, bold = false } = {}) => {
    doc.setFontSize(8);
    const wrapped = cells.map((cell, at) => doc.splitTextToSize(String(cell ?? ""), columns[at].w - 3));
    const rowHeight = 2.6 + Math.max(1, ...wrapped.map((text) => text.length)) * 3.5;
    if (y + rowHeight > bottom) { doc.addPage(); y = margin; header(); }
    if (fill) doc.setFillColor(...fill).rect(margin, y, width - 2 * margin, rowHeight, "F");
    doc.setDrawColor(...LINE).line(margin, y + rowHeight, width - margin, y + rowHeight);
    let x = margin;
    wrapped.forEach((text, at) => {
      doc.setFont("helvetica", bold || at === 0 ? "bold" : "normal").setTextColor(...(at === 7 && color ? color : INK));
      doc.text(text, x + 1.5, y + 3.7);
      x += columns[at].w;
    });
    y += rowHeight;
  };
  header();
  plan.days.forEach((day, index) => {
    const over = dayBudget(plan, day).left < 0;
    row([
      `J${index + 1}`, formatDate(day.date), day.start ? `${day.start}–${dayEnd(plan, day)}` : "—", `${dayHoursOf(plan, day)} h`,
      dayLocations(project, day).join(" / ") || "—", day.sceneIds.length, formatEighths(dayPages(project, plan, day)) || "0", budgetText(plan, day),
    ], { color: over ? RED : INK });
    const dates = breakDates(plan, day);
    (day.breaksAfter ?? []).forEach((item, at) => row(["", formatDate(dates[at]), "", "", BREAK_KINDS[item.kind].toUpperCase(), "", "", ""], { fill: PAPER, bold: true }));
  });

  // Reparto con sus jornadas
  const cast = castDayOutOfDays(project, plan);
  if (cast.length) {
    y += 6;
    if (y + 14 > bottom) { doc.addPage(); y = margin; }
    doc.setFont("helvetica", "bold").setFontSize(9).setTextColor(...INK).text("REPARTO", margin, y + 3);
    y += 6;
    doc.setFontSize(8);
    cast.forEach((item) => {
      const days = item.statuses.map((status, at) => (status && status !== "D" ? `J${at + 1}` : "")).filter(Boolean).join(", ");
      const line = doc.splitTextToSize(`${item.number}. ${item.character.name}${item.actor ? ` (${item.actor})` : ""} — ${item.worked} jornada${item.worked === 1 ? "" : "s"}${item.rest ? `, ${item.rest} de descanso` : ""}: ${days}`, width - 2 * margin);
      if (y + line.length * 3.6 > bottom) { doc.addPage(); y = margin; }
      doc.setFont("helvetica", "normal").setTextColor(...INK).text(line, margin, y + 3);
      y += line.length * 3.6 + 1;
    });
  }
  doc.addPage();
}
