// Orden de rodaje (orden del día) de una jornada, A4 vertical: se reparte al equipo la víspera.

import { jsPDF } from "jspdf";
import { drawFrame } from "./pdfFrame.js";
import { dayExtrasText } from "./desglose.js";
import { creditsFromCrew } from "./contract.js";
import { citedCastRows, generalCallOf, wrapOf, daySchedule, itemPages, dayPages, formatEighths, numberedCast, sceneInfo, scenePages } from "./plan.js";

const INK = [17, 17, 17];
const MUTED = [111, 111, 111];
const LINE = [212, 203, 192];
const PAPER = [232, 225, 215];
const M = 12;
const LINE_HEIGHT = 3.6;

function formatDate(value) {
  return value ? new Date(`${value}T12:00:00`).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "";
}

export function exportCallSheetPdf(project, plan, dayId) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const inner = width - 2 * M;
  const half = width / 2 + 4;
  const index = plan.days.findIndex((day) => day.id === dayId);
  const day = plan.days[index];
  const call = day.call;
  const production = plan.production;
  const title = project.work.title || "Sin título";
  const castNumbers = new Map(numberedCast(project).map(({ character, number }) => [character.id, number]));
  const locationNumber = (name) => {
    const at = project.locations.findIndex((location) => location.name === name);
    return at < 0 ? "" : String(at + 1);
  };
  let y = M;

  const ensure = (needed) => {
    if (y + needed <= height - M - 6) return;
    doc.addPage();
    y = M;
  };
  const label = (text, x, at, value) => {
    doc.setFont("helvetica", "bold").text(text, x, at);
    if (value) doc.setFont("helvetica", "normal").text(value, x + doc.getTextWidth(text) + 1.5, at);
  };

  // Tabla con cabecera gris; cada fila crece con su texto más largo.
  const table = (cols, rows, fills = []) => {
    const total = cols.reduce((sum, col) => sum + col.w, 0);
    const widths = cols.map((col) => (col.w / total) * inner);
    const head = () => {
      doc.setFillColor(...PAPER).setDrawColor(...INK).rect(M, y, inner, 6, "FD");
      doc.setFont("helvetica", "bold").setFontSize(7.5).setTextColor(...INK);
      let x = M;
      cols.forEach((col, at) => {
        doc.text(col.label, x + widths[at] / 2, y + 4.1, { align: "center" });
        x += widths[at];
      });
      y += 6;
    };
    ensure(14);
    head();
    rows.forEach((row, rowIndex) => {
      doc.setFontSize(8.5);
      const cells = row.map((cell, at) => {
        const data = typeof cell === "object" && cell ? cell : { text: cell };
        const titleLines = data.title ? doc.splitTextToSize(data.title, widths[at] - 3) : [];
        const textLines = data.text ? doc.splitTextToSize(String(data.text), widths[at] - 3) : [];
        return { ...data, titleLines, textLines };
      });
      const rowHeight = 2.6 + Math.max(1, ...cells.map((cell) => cell.titleLines.length + cell.textLines.length)) * LINE_HEIGHT;
      if (y + rowHeight > height - M - 6) {
        doc.addPage();
        y = M;
        head();
      }
      if (fills[rowIndex]) doc.setFillColor(...fills[rowIndex]).rect(M, y, inner, rowHeight, "F");
      let x = M;
      cells.forEach((cell, at) => {
        doc.setDrawColor(...LINE).rect(x, y, widths[at], rowHeight);
        const align = cols[at].align ?? "center";
        const tx = align === "left" ? x + 1.5 : x + widths[at] / 2;
        let ty = y + 4;
        if (cell.titleLines.length) {
          doc.setFont("helvetica", "bold").setTextColor(...INK).text(cell.titleLines, tx, ty, { align });
          ty += cell.titleLines.length * LINE_HEIGHT;
        }
        if (cell.textLines.length) {
          doc.setFont("helvetica", cell.bold ? "bold" : "normal").setTextColor(...(cell.muted ? MUTED : INK));
          doc.text(cell.textLines, tx, ty, { align });
        }
        x += widths[at];
      });
      y += rowHeight;
    });
    doc.setTextColor(...INK);
  };

  // Equipo por departamentos
  // Sin cabecera escrita, sale del equipo técnico de Producción.
  const written = production.credits.filter((row) => row.department || row.names);
  const credits = written.length ? written : creditsFromCrew(project);
  if (credits.length) {
    doc.setFont("helvetica", "normal").setFontSize(7.5).setTextColor(...INK);
    const lines = doc.splitTextToSize(credits.map((row) => `${(row.department ?? "").toUpperCase()} – ${row.names ?? ""}`).join(".  "), inner);
    doc.text(lines, M, y + 3);
    y += lines.length * 3.3 + 3;
    doc.setDrawColor(...INK).line(M, y, width - M, y);
    y += 4;
  }

  doc.setFont("helvetica", "bold").setFontSize(20).setTextColor(...INK);
  doc.text(title.toUpperCase(), width / 2, y + 8, { align: "center" });
  y += 17;

  // Dirección y nº de orden
  const top = y;
  doc.setFontSize(9);
  [["DIRECCIÓN:", project.work.direction], ["PRODUCCIÓN:", project.work.production]]
    .filter(([, value]) => value)
    .forEach(([text, value]) => {
      label(text, M, y, value);
      y += 4.5;
    });
  doc.setFont("helvetica", "normal").setFontSize(12).text(`ORDEN DE RODAJE Nº ${index + 1}`, width - M, top, { align: "right" });
  doc.setFont("helvetica", "bold").text(day.date ? formatDate(day.date) : "Fecha por definir", width - M, top + 5.5, { align: "right" });
  y = Math.max(y, top + 6) + 6;

  // Contactos (izquierda) y horario (derecha)
  doc.setFontSize(8.5);
  let left = y;
  if (production.contacts.length) {
    doc.setFont("helvetica", "bold").text("Contactos en rodaje:", M, left);
    left += 4.2;
    production.contacts.forEach((contact) => {
      const text = doc.splitTextToSize(`${contact.role ? `${contact.role}: ` : ""}${contact.name ?? ""}${contact.phone ? ` (${contact.phone})` : ""}`, half - M - 6);
      doc.setFont("helvetica", "normal").text(text, M, left);
      left += text.length * 4.2;
    });
  }
  let right = y;
  doc.setFont("helvetica", "bold").setFontSize(10);
  doc.text(`HORARIO DE LA JORNADA: ${[generalCallOf(day), wrapOf(plan, day)].filter(Boolean).join(" – ") || "—"}`, half, right);
  right += 5;
  doc.setFontSize(8.5);
  [["CITACIÓN GENERAL:", generalCallOf(day)], ["LISTOS:", call.ready], ["COMIDA:", call.lunch], ["BOCATA:", call.snack], ["CENA:", call.dinner]]
    .filter(([, value]) => value)
    .forEach(([text, value]) => {
      label(text, half + 4, right, value);
      right += 4.2;
    });
  y = Math.max(left, right) + 4;

  // Localizaciones, punto de encuentro, previsión y hospital
  const places = [...new Set(day.sceneIds.map((id) => sceneInfo(project, id).scene?.locationId).filter(Boolean))];
  left = y;
  doc.setFont("helvetica", "bold").text(places.length > 1 ? "LOCALIZACIONES:" : "LOCALIZACIÓN:", M, left);
  left += 4.2;
  places.forEach((id) => {
    const location = project.locations.find((item) => item.id === id);
    const text = doc.splitTextToSize(`${locationNumber(location.name)}. ${location.name}${location.address ? `. ${location.address}` : ""}`, half - M - 6);
    doc.setFont("helvetica", "normal").text(text, M, left);
    left += text.length * 4.2;
  });
  if (call.meetingPoint) {
    const text = doc.splitTextToSize(call.meetingPoint, half - M - 38);
    label("Punto de encuentro:", M, left);
    doc.setFont("helvetica", "normal").text(text, M + 32, left);
    left += text.length * 4.2;
  }
  right = y;
  if (call.weather) {
    const text = doc.splitTextToSize(call.weather, width - M - half);
    doc.setFont("helvetica", "bold").text("PREVISIÓN METEOROLÓGICA:", half, right);
    doc.setFont("helvetica", "normal").text(text, half, right + 4.2);
    right += 4.2 + text.length * 4.2;
  }
  if (call.sunrise || call.sunset) {
    label("AMANECE:", half, right, call.sunrise || "—");
    label("ANOCHECE:", half + 32, right, call.sunset || "—");
    right += 4.2;
  }
  y = Math.max(left, right) + 2;
  if (production.hospital) {
    const text = doc.splitTextToSize(production.hospital, inner - 42);
    label("HOSPITAL MÁS CERCANO:", M, y);
    doc.setFont("helvetica", "normal").text(text, M + 41, y);
    y += text.length * 4.2;
  }
  y += 5;

  // Escenas en orden de rodaje (+ escena de reserva)
  const schedule = daySchedule(plan, day).times;
  const sceneRow = (id, reserve) => {
    const info = sceneInfo(project, id);
    const item = day.items.find((entry) => entry.type === "scene" && entry.sceneId === id);
    return [
      reserve ? "Reserva" : call.times[id] || (item && schedule[item.id]) || "",
      locationNumber(info.location),
      { text: info.code, bold: true },
      { title: info.location || info.heading || "", text: info.summary ?? "", muted: true },
      [info.intExt, info.timeOfDay].filter(Boolean).join("/"),
      info.characters.map((character) => castNumbers.get(character.id)).join(", "),
      formatEighths(item ? itemPages(project, plan, item) : scenePages(project, id)),
    ];
  };
  const sceneRows = day.sceneIds.map((id) => sceneRow(id, false));
  const fills = day.sceneIds.map(() => null);
  if (call.reserveSceneId) {
    sceneRows.push(sceneRow(call.reserveSceneId, true));
    fills.push(PAPER);
  }
  table([
    { label: "HORA", w: 12 }, { label: "LOC.", w: 9 }, { label: "ESC.", w: 10 }, { label: "SET – SINOPSIS", w: 70, align: "left" },
    { label: "EFECTO", w: 20 }, { label: "PERS.", w: 14 }, { label: "PÁGS.", w: 11 },
  ], sceneRows, fills);
  doc.setFont("helvetica", "bold").setFontSize(8.5).text(`TOTAL PÁGS.: ${formatEighths(dayPages(project, plan, day)) || "0"}`, width - M, y + 4.5, { align: "right" });
  y += 10;

  // Citación de actores y figuración
  const castRows = citedCastRows(project, plan, day).map((row) => [
    String(row.castNumber), { text: row.character.name, bold: true }, row.actor, row.scenes.join(", "), { text: row.status, bold: true },
    row.call.pickup ?? "", row.call.makeup ?? "", row.call.ready ?? "", row.call.end ?? "",
  ]);
  const extras = call.extras || dayExtrasText(project, plan, day, (id) => sceneInfo(project, id).code).replaceAll("\n", "; ");
  if (extras) castRows.push(["", { text: "FIGURACIÓN", bold: true }, extras, "", "", "", "", "", ""]);
  if (castRows.length) {
    table([
      { label: "Nº", w: 6 }, { label: "PERSONAJE", w: 20, align: "left" }, { label: "ACTOR / ACTRIZ", w: 24, align: "left" }, { label: "ESC.", w: 14 },
      { label: "ECDT", w: 8 }, { label: "RECOGIDA", w: 12 }, { label: "VEST./MAQ./PEL.", w: 16 }, { label: "LISTOS", w: 10 }, { label: "FIN", w: 9 },
    ], castRows);
    y += 7;
  }

  // Citación del equipo técnico, en tres columnas
  const crew = call.crew.filter((row) => row.role);
  if (crew.length) {
    const rows = Math.ceil(crew.length / 3);
    ensure(10 + rows * 4.5);
    doc.setFillColor(...PAPER).setDrawColor(...INK).rect(M, y, inner, 6, "FD");
    doc.setFont("helvetica", "bold").setFontSize(8).text("CITACIÓN ESPECÍFICA EQUIPO TÉCNICO", width / 2, y + 4.1, { align: "center" });
    doc.setDrawColor(...INK).rect(M, y + 6, inner, rows * 4.5 + 2);
    doc.setFont("helvetica", "normal").setFontSize(8.5);
    crew.forEach((row, at) => doc.text(`${row.role}: ${row.time ?? ""}`, M + 2 + Math.floor(at / rows) * (inner / 3), y + 10.5 + (at % rows) * 4.5));
    y += 6 + rows * 4.5 + 8;
  }

  // Notas al equipo
  const notes = call.teamNotes.split("\n").map((line) => line.trim()).filter(Boolean);
  if (notes.length) {
    doc.setFontSize(8.5);
    const lines = notes.flatMap((note) => doc.splitTextToSize(`- ${note}`, inner - 36));
    ensure(lines.length * 4 + 8);
    doc.setDrawColor(...INK).line(M, y, width - M, y);
    doc.setFont("helvetica", "bold").text("NOTAS AL EQUIPO:", M, y + 5);
    doc.setFont("helvetica", "normal").text(lines, M + 34, y + 5);
  }

  drawFrame(doc, project, `Orden de rodaje nº ${index + 1}`, { margin: M, note: "ECDT: Empieza (primer día), Continúa, Descansa (no trabaja ese día), Termina (último día)." });

  doc.save(`${title} - orden de rodaje ${index + 1}.pdf`);
}
