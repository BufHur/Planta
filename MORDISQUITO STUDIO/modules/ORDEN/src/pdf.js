// PDF del plan de rodaje (A4 apaisado): todas las jornadas con sus escenas en orden de
// rodaje, páginas en octavos y una columna por personaje numerado, como el plan clásico.

import { jsPDF } from "jspdf";
import { drawFrame } from "./pdfFrame.js";
import { drawPlanSummary } from "./pdfSummary.js";
import { extrasCount } from "./desglose.js";
import { locationKind, sheetNumber, budgetText, dayEnd, dayHoursOf, ITEM_KINDS, daySchedule, itemMinutes, itemPages, itemPart, TONES as PLAN_TONES, BREAK_KINDS, breakDates, dayMinutes, formatDuration, sceneMinutes, dayLocations, dayPages, formatEighths, numberedCast, shortIntExt, sceneInfo, scenePages, stripTone, unscheduledIds } from "./plan.js";

const TONES = { ...Object.fromEntries(PLAN_TONES.map((tone) => [tone.key, tone.rgb])), missing: [241, 225, 221] };
const INK = [17, 17, 17];
const MUTED = [111, 111, 111];
const LINE = [212, 203, 192];
const PAPER = [232, 225, 215];
const RED = [139, 46, 35];
const BROWN = [138, 106, 74];
const M = 12;
const LINE_HEIGHT = 3.6;

function formatDate(value) {
  return value ? new Date(`${value}T12:00:00`).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "";
}

export function exportPlanPdf(project, plan) {
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "landscape" });
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const title = project.work.title || "Sin título";
  const cast = numberedCast(project);
  const castWidth = cast.length ? Math.min(7, 110 / cast.length) : 0;
  const fixed = [
    { key: "code", label: "ESC.", w: 13 },
    { key: "intExt", label: "I/E", w: 11 },
    { key: "timeOfDay", label: "D/N", w: 17 },
    { key: "kind", label: "L/E", w: 9 },
    { key: "pages", label: "PÁGS.", w: 13 },
    { key: "minutes", label: "TIEMPO", w: 14 },
    { key: "sheet", label: "HOJA", w: 10 },
  ];
  const FIG = 9; // columna de figuración, después de los personajes
  const setWidth = width - 2 * M - fixed.reduce((sum, col) => sum + col.w, 0) - cast.length * castWidth - FIG;
  drawPlanSummary(doc, project, plan, { margin: M }); // primera página: resumen del rodaje
  let y = M;

  const tableHeader = () => {
    doc.setFillColor(...PAPER).rect(M, y, width - 2 * M, 6, "F");
    doc.setFont("helvetica", "bold").setFontSize(7).setTextColor(...INK);
    let x = M;
    fixed.forEach((col) => { doc.text(col.label, x + 1.5, y + 4); x += col.w; });
    doc.text("LOCALIZACIÓN / SINOPSIS", x + 1.5, y + 4);
    x += setWidth;
    cast.forEach(({ number }) => { doc.text(String(number), x + castWidth / 2, y + 4, { align: "center" }); x += castWidth; });
    doc.text("FIG.", x + FIG / 2, y + 4, { align: "center" });
    y += 6;
  };
  const ensure = (needed, withHeader = true) => {
    if (y + needed <= height - M - 6) return;
    doc.addPage();
    y = M;
    if (withHeader) tableHeader();
  };

  // Cabecera del documento
  doc.setFont("helvetica", "bold").setFontSize(18).setTextColor(...INK);
  doc.text("PLAN DE RODAJE", M, y + 6);
  doc.setFont("helvetica", "normal").setFontSize(12);
  doc.text(title, M, y + 12);
  const totalPages = plan.days.reduce((sum, day) => sum + dayPages(project, plan, day), 0);
  const credits = [project.work.production, project.work.direction && `Dirección: ${project.work.direction}`].filter(Boolean).join(" · ");
  doc.setFontSize(8.5).setTextColor(...MUTED);
  doc.text([credits, `${plan.days.length} jornadas · ${new Set(plan.days.flatMap((day) => day.sceneIds)).size} escenas · ${formatEighths(totalPages) || "0"} págs.`].filter(Boolean), width - M, y + 6, { align: "right" });
  y += 17;
  if (cast.length) {
    const legend = doc.splitTextToSize(`PERSONAJES: ${cast.map(({ character, number }) => `${number}. ${character.name}`).join("   ")}`, width - 2 * M);
    doc.setFontSize(8).setTextColor(...INK);
    doc.text(legend, M, y);
    y += legend.length * 3.6 + 3;
  }
  // Leyenda de colores de las tiras
  let lx = M;
  doc.setFont("helvetica", "bold").setFontSize(7).setTextColor(...INK);
  PLAN_TONES.forEach((tone) => {
    doc.setFillColor(...tone.rgb).setDrawColor(...INK).rect(lx, y - 3, 6, 4, "FD");
    doc.text(tone.label, lx + 7.5, y);
    lx += 7.5 + doc.getTextWidth(tone.label) + 6;
  });
  y += 4;
  tableHeader();

  // Una fila por escena entera o por parte (item); las escenas sin jornada no tienen item.
  const sceneRow = (id, item = null) => {
    const info = sceneInfo(project, id);
    const part = item && itemPart(plan, item);
    doc.setFontSize(8);
    const heading = doc.splitTextToSize(`${info.location || info.heading || "Sin encabezado"}${info.missing ? " (ya no está en el guion)" : ""}`, setWidth - 3);
    const summary = info.summary ? doc.splitTextToSize(info.summary, setWidth - 3) : [];
    const rowHeight = 2.4 + (heading.length + summary.length) * LINE_HEIGHT;
    ensure(rowHeight);
    doc.setFillColor(...TONES[stripTone(info)]).setDrawColor(...LINE).rect(M, y, width - 2 * M, rowHeight, "FD");
    const base = y + 3.8;
    let x = M;
    const values = { code: part ? `${info.code} ${part.n}/${part.of}` : info.code, intExt: shortIntExt(info.intExt ?? ""), timeOfDay: info.timeOfDay ?? "", pages: formatEighths(item ? itemPages(project, plan, item) : scenePages(project, id)), minutes: formatDuration(item ? itemMinutes(plan, item) : sceneMinutes(plan, id)), kind: locationKind(project, id), sheet: sheetNumber(project, id) };
    fixed.forEach((col) => {
      doc.setFont("helvetica", col.key === "code" ? "bold" : "normal").setTextColor(...INK);
      doc.text(String(values[col.key]), x + 1.5, base);
      x += col.w;
    });
    doc.setFont("helvetica", "bold").setTextColor(...(info.missing ? RED : INK));
    doc.text(heading, x + 1.5, base);
    if (summary.length) {
      doc.setFont("helvetica", "normal").setTextColor(...MUTED);
      doc.text(summary, x + 1.5, base + heading.length * LINE_HEIGHT);
    }
    x += setWidth;
    const present = new Set(info.characters.map((character) => character.id));
    doc.setFont("helvetica", "bold").setTextColor(...INK);
    cast.forEach(({ character, number }) => {
      doc.setDrawColor(...LINE).line(x, y, x, y + rowHeight);
      if (present.has(character.id)) doc.text(String(number), x + castWidth / 2, base, { align: "center" });
      x += castWidth;
    });
    doc.setDrawColor(...LINE).line(x, y, x, y + rowHeight);
    const extras = extrasCount(plan, id);
    if (extras.present) doc.text(String(extras.total || "X"), x + FIG / 2, base, { align: "center" });
    y += rowHeight;
  };

  // Comida, traslado o nota dentro de la jornada.
  const bannerRow = (item, time) => {
    ensure(6);
    const note = item.type === "note";
    doc.setFillColor(...(note ? BROWN : PAPER)).rect(M, y, width - 2 * M, 5.5, "F");
    doc.setFont("helvetica", "bold").setFontSize(7.5).setTextColor(...(note ? [255, 255, 255] : INK));
    doc.text([time, (item.label || ITEM_KINDS[item.type]).toUpperCase(), item.minutes ? formatDuration(item.minutes) : ""].filter(Boolean).join("  ·  "), M + 2, y + 3.8);
    y += 5.5;
  };

  plan.days.forEach((day, index) => {
    ensure(16);
    doc.setFillColor(...INK).rect(M, y, width - 2 * M, 6.5, "F");
    doc.setFont("helvetica", "bold").setFontSize(9).setTextColor(255, 255, 255);
    doc.text(`JORNADA ${index + 1}${day.date ? `  ·  ${formatDate(day.date)}` : ""}${day.start ? `  ·  ${day.start}–${dayEnd(plan, day)}` : ""}  ·  jornada de ${dayHoursOf(plan, day)} h`, M + 2, y + 4.5);
    doc.setFont("helvetica", "normal");
    doc.text(dayLocations(project, day).join(" / "), width - M - 2, y + 4.5, { align: "right" });
    y += 6.5;
    const { times } = daySchedule(plan, day);
    day.items.forEach((item) => (item.type === "scene" ? sceneRow(item.sceneId, item) : bannerRow(item, times[item.id])));
    ensure(6);
    doc.setFont("helvetica", "bold").setFontSize(7.5).setTextColor(...MUTED);
    const note = day.notes ? `Notas: ${day.notes}` : "";
    doc.text(note, M + 1.5, y + 4, { maxWidth: width - 2 * M - 70 });
    const time = ` · ${budgetText(plan, day)}`;
    doc.text(`FIN DE JORNADA ${index + 1} · ${day.sceneIds.length} esc. · ${formatEighths(dayPages(project, plan, day)) || "0"} págs.${time}`, width - M - 1.5, y + 4, { align: "right" });
    y += 9;
    const dates = breakDates(plan, day);
    (day.breaksAfter ?? []).forEach((item, at) => {
      ensure(8, false);
      doc.setFillColor(...PAPER).rect(M, y - 2, width - 2 * M, 6, "F");
      doc.setFont("helvetica", "bold").setFontSize(8).setTextColor(...MUTED);
      doc.text(`${BREAK_KINDS[item.kind].toUpperCase()}${dates[at] ? `  ·  ${formatDate(dates[at])}` : ""}`, M + 2, y + 2);
      y += 7;
    });
  });

  const pending = unscheduledIds(project, plan);
  if (pending.length) {
    ensure(16);
    doc.setFillColor(...PAPER).rect(M, y, width - 2 * M, 6.5, "F");
    doc.setFont("helvetica", "bold").setFontSize(9).setTextColor(...INK);
    doc.text(`SIN JORNADA · ${pending.length} esc.`, M + 2, y + 4.5);
    y += 6.5;
    pending.forEach((id) => sceneRow(id));
  }

  drawFrame(doc, project, "Plan de rodaje", { margin: M });

  doc.save(`${title} - plan de rodaje.pdf`);
}
