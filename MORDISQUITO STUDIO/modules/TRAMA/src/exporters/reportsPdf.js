// PDF de los informes del guion (A4 vertical). Es un documento de trabajo, no el guion: lleva la cabecera y el pie comunes
// de los PDF de MORDISQUITO STUDIO (design-system/README.md): obra · productora · documento, y dirección · fecha · página n / N.
import { jsPDF } from "jspdf";
import { guardDoc } from "./pdfText.js";
import { formatDuration, formatPages } from "../reports.js";

const INK = [17, 17, 17];
const MUTED = [111, 111, 111];
const LINE = [212, 203, 192];
const RED = [139, 46, 35];
const M = 14;

const today = () => new Date().toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" });
const imageFormat = (dataUrl) => (String(dataUrl).match(/^data:image\/(png|jpe?g|webp)/i)?.[1] ?? "").toUpperCase().replace("JPG", "JPEG");
const pages = (eighths) => (eighths / 8).toLocaleString("es-ES", { maximumFractionDigits: 1 });

// Cabecera y pie en todas las páginas ya hechas. work: { title, production, direction, logo }.
export function drawFrame(doc, work, documentName) {
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const total = doc.getNumberOfPages();
  for (let page = 1; page <= total; page += 1) {
    doc.setPage(page);
    let right = width - M;
    const format = work.logo && imageFormat(work.logo);
    if (format) {
      try {
        doc.addImage(work.logo, format, right - 14, 2.2, 14, 5.6, undefined, "FAST");
        right -= 17;
      } catch {
        // Un logo que jsPDF no entiende no debe impedir el PDF.
      }
    }
    doc.setFont("helvetica", "bold").setFontSize(7.5).setTextColor(...INK);
    const title = work.title || "Sin título";
    const titleWidth = doc.getTextWidth(title); // en negrita, como se dibuja
    doc.text(title, M, 6.5);
    if (work.production) {
      doc.setFont("helvetica", "normal").setTextColor(...MUTED);
      doc.text(` · ${work.production}`, M + titleWidth, 6.5);
    }
    doc.setFont("helvetica", "bold").setTextColor(...INK).text(documentName.toUpperCase(), right, 6.5, { align: "right" });
    doc.setDrawColor(...LINE).setLineWidth(0.2).line(M, 8.2, width - M, 8.2);
    doc.setFont("helvetica", "normal").setFontSize(7).setTextColor(...MUTED);
    doc.text([work.direction && `Dirección: ${work.direction}`, today()].filter(Boolean).join(" · "), M, height - 5.5);
    doc.text(`${page} / ${total}`, width - M, height - 5.5, { align: "right" });
  }
}

// Informes → PDF. `report`: lo que devuelve buildReports(). `work`: datos de la obra { title, production, direction, logo }.
// Devuelve el documento jsPDF (sin guardar), para poder comprobarlo; downloadReportsPdf lo guarda.
export function buildReportsPdf(report, work = {}) {
  const doc = guardDoc(new jsPDF({ unit: "mm", format: "a4" }));
  const width = doc.internal.pageSize.getWidth();
  const bottom = doc.internal.pageSize.getHeight() - 14;
  const usable = width - 2 * M;
  let y = 18;

  const need = (height) => {
    if (y + height <= bottom) return;
    doc.addPage();
    y = 18;
  };
  const heading = (text) => {
    need(18);
    y += 3;
    doc.setFont("helvetica", "bold").setFontSize(11).setTextColor(...RED).text(text.toUpperCase(), M, y);
    y += 2;
    doc.setDrawColor(...LINE).setLineWidth(0.2).line(M, y, width - M, y);
    y += 5;
    doc.setTextColor(...INK);
  };
  // columns: [{ label, width (mm), align, value(item) }]
  const table = (columns, items) => {
    const draw = (cells, bold) => {
      doc.setFont("helvetica", bold ? "bold" : "normal").setFontSize(8.5).setTextColor(...INK);
      const lines = cells.map((cell, index) => doc.splitTextToSize(String(cell ?? ""), columns[index].width - 2));
      const height = Math.max(...lines.map((entry) => entry.length)) * 3.8 + 1.6;
      need(height);
      let x = M;
      lines.forEach((entry, index) => {
        const right = columns[index].align === "right";
        doc.text(entry, right ? x + columns[index].width - 1 : x + 1, y + 3, { align: right ? "right" : "left" });
        x += columns[index].width;
      });
      y += height;
    };
    draw(columns.map((column) => column.label), true);
    doc.setDrawColor(...INK).setLineWidth(0.25).line(M, y - 0.4, M + usable, y - 0.4);
    items.forEach((item) => {
      draw(columns.map((column) => column.value(item)), false);
      doc.setDrawColor(...LINE).setLineWidth(0.1).line(M, y - 0.4, M + usable, y - 0.4);
    });
    y += 2;
  };

  const { totals, scenes, characters, locations, settings, dayNight } = report;
  doc.setFont("helvetica", "bold").setFontSize(15).setTextColor(...INK).text("Informes del guion", M, y);
  y += 7;
  doc.setFont("helvetica", "normal").setFontSize(9.5).setTextColor(...MUTED);
  const summary = `${totals.scenes} ${totals.scenes === 1 ? "escena" : "escenas"} · ${formatPages(totals)} · duración estimada ${formatDuration(totals.minutes)} (una página, un minuto aprox.) · ${characters.length} ${characters.length === 1 ? "personaje" : "personajes"}`;
  doc.text(doc.splitTextToSize(summary, usable), M, y);
  y += 6;

  heading("Personajes");
  table(
    [
      { label: "Personaje", width: usable - 18 * 3 - 40, value: (c) => c.name },
      { label: "Escenas", width: 18, align: "right", value: (c) => c.scenes },
      { label: "Réplicas", width: 18, align: "right", value: (c) => c.cues },
      { label: "Palabras", width: 18, align: "right", value: (c) => c.words },
      { label: "Primera vez", width: 40, value: (c) => (c.first ? `${c.first.label ? `Esc. ${c.first.label}` : "Escena"} · pág. ${c.first.page}` : "—") },
    ],
    characters,
  );

  // Gráfica: una fila por personaje y una columna por escena.
  if (characters.length && scenes.length) {
    heading("En qué escenas sale cada personaje");
    const nameWidth = Math.min(46, Math.max(...characters.map((c) => doc.getTextWidth(c.name))) + 3);
    const cell = Math.max(2.2, Math.min(6, (usable - nameWidth) / scenes.length));
    need(6 + characters.length * 4.6);
    doc.setFont("helvetica", "normal").setFontSize(6).setTextColor(...MUTED);
    scenes.forEach((scene, index) => doc.text(String(scene.label || scene.number), M + nameWidth + index * cell + cell / 2, y, { align: "center", maxWidth: cell + 1 }));
    y += 2.5;
    characters.forEach((character) => {
      need(4.6);
      doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(...INK).text(character.name, M, y + 3, { maxWidth: nameWidth - 1 });
      doc.setDrawColor(...LINE).setLineWidth(0.1).line(M + nameWidth, y + 4.3, M + nameWidth + cell * scenes.length, y + 4.3);
      character.presence.forEach((here, index) => {
        if (here) doc.setFillColor(...INK).rect(M + nameWidth + index * cell + 0.3, y + 0.6, cell - 0.6, 3.2, "F");
      });
      y += 4.6;
    });
    y += 3;
  }

  heading("Localizaciones");
  table(
    [
      { label: "Localización", width: usable - 18 * 3, value: (r) => r.name },
      { label: "Escenas", width: 18, align: "right", value: (r) => r.scenes },
      { label: "Páginas", width: 18, align: "right", value: (r) => pages(r.eighths) },
      { label: "Duración", width: 18, align: "right", value: (r) => formatDuration(r.minutes) },
    ],
    locations,
  );

  const small = (label) => [
    { label, width: usable - 18 * 2, value: (r) => r.name },
    { label: "Escenas", width: 18, align: "right", value: (r) => r.scenes },
    { label: "Duración", width: 18, align: "right", value: (r) => formatDuration(r.minutes) },
  ];
  heading("Momento del día");
  table(small("Momento"), dayNight);
  heading("Interior y exterior");
  table(small("Lugar"), settings);

  heading("Duración por escena");
  table(
    [
      { label: "Esc.", width: 14, value: (s) => s.label || s.number },
      { label: "Encabezado", width: usable - 14 - 16 - 16 - 20, value: (s) => s.title },
      { label: "Pág.", width: 16, align: "right", value: (s) => s.pages },
      { label: "Octavos", width: 16, align: "right", value: (s) => s.eighths },
      { label: "Duración", width: 20, align: "right", value: (s) => formatDuration(s.minutes) },
    ],
    scenes,
  );
  need(8);
  doc.setFont("helvetica", "bold").setFontSize(9).setTextColor(...INK).text(`Total: ${pages(totals.eighths)} páginas · ${formatDuration(totals.minutes)}`, M, y + 3);

  drawFrame(doc, work, "Informes del guion");
  return doc;
}

export function downloadReportsPdf(report, work = {}, fileName = "informes") {
  buildReportsPdf(report, work).save(`${fileName}.pdf`);
}
