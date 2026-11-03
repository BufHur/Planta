// PDF del plan de rodaje en horizontal (A4 vertical), como el «Plan de rodaje Pro»: una fila por
// escena con hora, escena, efecto, decorado, localización, personajes, páginas y duración;
// las barras de comida y traslado entre medias y «Final del día» con su fecha.

import { jsPDF } from "jspdf";
import { drawFrame } from "./pdfFrame.js";
import { drawPlanSummary } from "./pdfSummary.js";
import {
  ITEM_KINDS, TONES, budgetText, dayEnd, dayHoursOf, dayPages, daySchedule, dayBudget, formatDuration, formatEighths, itemMinutes,
  itemPages, itemPart, locationKind, sceneInfo, sceneMinutes, shortIntExt, stripTone, unscheduledIds,
} from "./plan.js";
import { scenePages } from "./contract.js";

const INK = [17, 17, 17];
const MUTED = [111, 111, 111];
const LINE = [212, 203, 192];
const PAPER = [232, 225, 215];
const BROWN = [138, 106, 74];
const TONE = { ...Object.fromEntries(TONES.map((tone) => [tone.key, tone.rgb])), missing: [241, 225, 221] };
const M = 12;
const LINE_HEIGHT = 3.5;

const formatDate = (value) => (value ? new Date(`${value}T12:00:00`).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "sin fecha");

export function exportScheduleListPdf(project, plan) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const title = project.work.title || "Sin título";
  const columns = [
    { key: "time", label: "HORA", w: 12 },
    { key: "code", label: "ESC.", w: 13 },
    { key: "effect", label: "EFECTO", w: 19 },
    { key: "set", label: "DECORADO", w: 0 },
    { key: "kind", label: "L/E", w: 9 },
    { key: "cast", label: "PERSONAJES", w: 34 },
    { key: "pages", label: "PÁGS.", w: 12, right: true },
    { key: "minutes", label: "DURAC.", w: 14, right: true },
  ];
  columns.find((col) => col.key === "set").w = width - 2 * M - columns.reduce((sum, col) => sum + col.w, 0);
  drawPlanSummary(doc, project, plan, { margin: M }); // primera página: resumen del rodaje
  let y = M;

  const header = () => {
    doc.setFillColor(...PAPER).rect(M, y, width - 2 * M, 6, "F");
    doc.setFont("helvetica", "bold").setFontSize(7).setTextColor(...INK);
    let x = M;
    columns.forEach((col) => { doc.text(col.label, col.right ? x + col.w - 1.5 : x + 1.5, y + 4, { align: col.right ? "right" : "left" }); x += col.w; });
    y += 6;
  };
  const ensure = (needed) => {
    if (y + needed <= height - M - 8) return;
    doc.addPage();
    y = M;
    header();
  };

  // Una fila de tabla; `cells` por clave de columna. Devuelve su alto.
  const row = (cells, fill, { bold = false, color = INK } = {}) => {
    doc.setFontSize(7.5);
    const wrapped = Object.fromEntries(columns.map((col) => [col.key, doc.splitTextToSize(String(cells[col.key] ?? ""), col.w - 3)]));
    const lines = Math.max(1, ...Object.values(wrapped).map((text) => text.length));
    const rowHeight = 2.6 + lines * LINE_HEIGHT;
    ensure(rowHeight);
    if (fill) doc.setFillColor(...fill).rect(M, y, width - 2 * M, rowHeight, "F");
    doc.setDrawColor(...LINE).line(M, y + rowHeight, width - M, y + rowHeight);
    let x = M;
    columns.forEach((col) => {
      doc.setFont("helvetica", bold || col.key === "code" || col.key === "time" ? "bold" : "normal").setTextColor(...color);
      doc.text(wrapped[col.key], col.right ? x + col.w - 1.5 : x + 1.5, y + 3.7, { align: col.right ? "right" : "left" });
      x += col.w;
    });
    y += rowHeight;
  };

  const sceneRow = (id, item, time) => {
    const info = sceneInfo(project, id);
    const part = item && itemPart(plan, item);
    row({
      time,
      code: part ? `${info.code} ${part.n}/${part.of}` : info.code,
      effect: [shortIntExt(info.intExt), info.timeOfDay].filter(Boolean).join(" / "),
      set: [info.location || (info.scene?.provisional ? "" : info.heading) || "Sin localización", info.summary].filter(Boolean).join(" — "),
      kind: locationKind(project, id),
      cast: info.characters.map((character) => character.name).join(", "),
      pages: formatEighths(item ? itemPages(project, plan, item) : scenePages(project, id)),
      minutes: formatDuration(item ? itemMinutes(plan, item) : sceneMinutes(plan, id)),
    }, TONE[stripTone(info)]);
  };

  // Cabecera del documento
  doc.setFont("helvetica", "bold").setFontSize(16).setTextColor(...INK).text("PLAN DE RODAJE", M, y + 6);
  doc.setFont("helvetica", "normal").setFontSize(11).text(title, M, y + 12);
  const totalPages = plan.days.reduce((sum, day) => sum + dayPages(project, plan, day), 0);
  doc.setFontSize(8.5).setTextColor(...MUTED).text(`${plan.days.length} jornadas · ${formatEighths(totalPages) || "0"} págs.`, width - M, y + 6, { align: "right" });
  y += 17;
  header();

  plan.days.forEach((day, index) => {
    const { times } = daySchedule(plan, day);
    ensure(14);
    doc.setFillColor(...INK).rect(M, y, width - 2 * M, 6, "F");
    doc.setFont("helvetica", "bold").setFontSize(8).setTextColor(255, 255, 255);
    doc.text(`JORNADA ${index + 1} · ${formatDate(day.date).toUpperCase()}${day.start ? ` · ${day.start}–${dayEnd(plan, day)}` : ""}`, M + 2, y + 4.1);
    doc.setFont("helvetica", "normal").text(`jornada de ${dayHoursOf(plan, day)} h`, width - M - 2, y + 4.1, { align: "right" });
    y += 6;
    day.items.forEach((item) => {
      if (item.type === "scene") sceneRow(item.sceneId, item, times[item.id]);
      else row({ time: times[item.id], set: (item.label || ITEM_KINDS[item.type]).toUpperCase(), minutes: formatDuration(item.minutes) },
        item.type === "note" ? BROWN : PAPER, { bold: true, color: item.type === "note" ? [255, 255, 255] : INK });
    });
    const over = dayBudget(plan, day).left < 0;
    row({
      set: `FINAL DEL DÍA ${String(index + 1).padStart(2, "0")} · ${day.sceneIds.length} esc. · ${budgetText(plan, day)}${day.notes ? ` · ${day.notes}` : ""}`,
      pages: formatEighths(dayPages(project, plan, day)) || "0",
      minutes: formatDuration(dayBudget(plan, day).used) || "0",
    }, PAPER, { bold: true, color: over ? [139, 46, 35] : INK });
    doc.setDrawColor(...INK).setLineWidth(0.5).line(M, y, width - M, y).setLineWidth(0.2);
    y += 3;
  });

  const pending = unscheduledIds(project, plan);
  if (pending.length) {
    ensure(12);
    doc.setFont("helvetica", "bold").setFontSize(8).setTextColor(...MUTED).text(`SIN JORNADA · ${pending.length} esc.`, M, y + 4);
    y += 6;
    pending.forEach((id) => sceneRow(id, null, ""));
  }

  drawFrame(doc, project, "Plan de rodaje", { margin: M });
  doc.save(`${title} - plan de rodaje (horizontal).pdf`);
}
