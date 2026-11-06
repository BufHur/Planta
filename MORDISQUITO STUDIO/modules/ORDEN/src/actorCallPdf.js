// Citación individual de actores (A4 vertical): una hoja por actor para enviarle, con su hora
// de recogida, vestuario y maquillaje, listos y fin; dónde tiene que estar; solo sus escenas del
// día con su hora; lo que lleva según el desglose (vestuario, maquillaje, peluquería) y los
// contactos de producción. Cada actor se cita a su hora, que decide la persona en la orden.

import { jsPDF } from "jspdf";
import { drawFrame } from "./pdfFrame.js";
import { castCallRows, daySchedule, formatDuration, formatEighths, itemMinutes, itemPages, itemPart, sceneInfo, shortIntExt, dayEnd } from "./plan.js";
import { elementText, elementsOf } from "./desglose.js";

const INK = [17, 17, 17];
const MUTED = [111, 111, 111];
const LINE = [212, 203, 192];
const PAPER = [232, 225, 215];
const M = 16;
const LINE_HEIGHT = 4.4;

const longDate = (value) => (value ? new Date(`${value}T12:00:00`).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "sin fecha");

// `characterIds`: solo esos actores; sin indicar, todos los citados ese día.
export function exportActorCallsPdf(project, plan, dayId, characterIds = null) {
  const index = plan.days.findIndex((day) => day.id === dayId);
  const day = plan.days[index];
  if (!day) return;
  const call = day.call;
  const rows = castCallRows(project, plan, day).filter((row) => !characterIds || characterIds.includes(row.character.id));
  if (!rows.length) return;
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const bottom = height - M - 8;
  const title = project.work.title || "Sin título";
  const { times } = daySchedule(plan, day);

  rows.forEach((row, at) => {
    if (at) doc.addPage();
    let y = M;
    const ensure = (needed) => { if (y + needed > bottom) { doc.addPage(); y = M; } };
    const heading = (text) => {
      ensure(10);
      doc.setFont("helvetica", "bold").setFontSize(8).setTextColor(...MUTED).text(text, M, y + 4);
      doc.setDrawColor(...LINE).line(M, y + 5.5, width - M, y + 5.5);
      y += 8;
    };
    const lines = (text, { bold = false, size = 9.5 } = {}) => {
      doc.setFont("helvetica", bold ? "bold" : "normal").setFontSize(size).setTextColor(...INK);
      const wrapped = doc.splitTextToSize(text, width - 2 * M);
      ensure(wrapped.length * LINE_HEIGHT);
      doc.text(wrapped, M, y + 3.5);
      y += wrapped.length * LINE_HEIGHT + 1;
    };

    // Cabecera de la citación
    doc.setFont("helvetica", "bold").setFontSize(18).setTextColor(...INK).text(`CITACIÓN · ${(row.actor || row.character.name).toUpperCase()}`, M, y + 7);
    doc.setFont("helvetica", "normal").setFontSize(10.5).setTextColor(...MUTED);
    doc.text(`${row.castNumber}. ${row.character.name} · Orden de rodaje nº ${index + 1} · ${longDate(day.date)}`, M, y + 14);
    y += 21;

    // Horas del actor, en grande
    const hours = [
      ["RECOGIDA", row.call.pickup], ["VEST. / MAQ. / PEL.", row.call.makeup], ["LISTOS", row.call.ready], ["FIN", row.call.end],
    ];
    const boxWidth = (width - 2 * M) / hours.length;
    hours.forEach(([label, value], at2) => {
      const x = M + at2 * boxWidth;
      doc.setFillColor(...PAPER).setDrawColor(...LINE).rect(x, y, boxWidth, 17, "FD");
      doc.setFont("helvetica", "bold").setFontSize(7).setTextColor(...MUTED).text(label, x + 3, y + 5);
      doc.setFontSize(16).setTextColor(...INK).text(value || "—", x + 3, y + 13.5);
    });
    y += 20;
    doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(...MUTED);
    doc.text([
      row.firstTime ? `Tu primera escena empieza hacia las ${row.firstTime}.` : "",
      `Situación: ${row.status === "E/T" ? "empieza y termina hoy" : { E: "empieza hoy", C: "continúa", T: "termina hoy", D: "descansa" }[row.status] ?? "—"}.`,
    ].filter(Boolean).join("  "), M, y + 3);
    y += 9;

    // Dónde
    heading("DÓNDE");
    if (call.meetingPoint) lines(`Punto de encuentro: ${call.meetingPoint}`, { bold: true });
    const places = [...new Set(row.items.map((item) => sceneInfo(project, item.sceneId).scene?.locationId).filter(Boolean))];
    places.forEach((id) => {
      const location = project.locations.find((item) => item.id === id);
      if (location) lines(`${location.name}${location.address ? ` — ${location.address}` : ""}`);
    });
    if (!call.meetingPoint && !places.length) lines("Pendiente de confirmar.");

    // Sus escenas del día
    heading("TUS ESCENAS DE HOY");
    row.items.forEach((item) => {
      const info = sceneInfo(project, item.sceneId);
      const part = itemPart(plan, item);
      const minutes = itemMinutes(plan, item);
      const head = [
        times[item.id], `Esc. ${info.code}${part ? ` (${part.n}/${part.of})` : ""}`, [shortIntExt(info.intExt), info.timeOfDay].filter(Boolean).join(" / "),
        info.location || info.heading, formatEighths(itemPages(project, plan, item)) && `${formatEighths(itemPages(project, plan, item))} págs.`, minutes && formatDuration(minutes),
      ].filter(Boolean).join(" · ");
      lines(head, { bold: true });
      if (info.summary) lines(info.summary, { size: 9 });
      const others = info.characters.filter((character) => character.id !== row.character.id).map((character) => character.name);
      if (others.length) lines(`Con: ${others.join(", ")}`, { size: 8.5 });
      y += 1;
    });

    // Lo que lleva según el desglose
    const looks = row.items.flatMap((item) => ["wardrobe", "makeup", "hair"].flatMap((category) => elementsOf(plan, item.sceneId, category)
      .filter((element) => element.characterId === row.character.id && element.name.trim())
      .map((element) => ({ category, text: elementText({ characters: [] }, element), code: sceneInfo(project, item.sceneId).code }))));
    if (looks.length) {
      heading("VESTUARIO, MAQUILLAJE Y PELUQUERÍA");
      const label = { wardrobe: "Vestuario", makeup: "Maquillaje", hair: "Peluquería" };
      looks.forEach((look) => lines(`${label[look.category]} (esc. ${look.code}): ${look.text}`));
    }

    // Horario general y contactos
    heading("JORNADA");
    lines([
      call.generalCall && `Citación general ${call.generalCall}`, call.lunch && `comida ${call.lunch}`,
      (call.wrap || dayEnd(plan, day)) && `fin de jornada ${call.wrap || dayEnd(plan, day)}`,
    ].filter(Boolean).join(" · ") || "Horario general pendiente.");
    if (call.weather) lines(`Previsión: ${call.weather}`);
    const contacts = (plan.production.contacts ?? []).filter((contact) => contact.name || contact.phone);
    if (contacts.length) {
      heading("CONTACTOS");
      contacts.forEach((contact) => lines([contact.role, contact.name, contact.phone].filter(Boolean).join(" · ")));
    }
    if (plan.production.hospital) lines(`Hospital más cercano: ${plan.production.hospital}`, { size: 8.5 });
    if (call.teamNotes?.trim()) {
      heading("NOTAS");
      lines(call.teamNotes);
    }
  });

  drawFrame(doc, project, `Citación · Orden nº ${index + 1}`, { margin: M });
  const who = rows.length === 1 ? ` - ${rows[0].actor || rows[0].character.name}` : "";
  doc.save(`${title} - citación ${index + 1}${who}.pdf`);
}
