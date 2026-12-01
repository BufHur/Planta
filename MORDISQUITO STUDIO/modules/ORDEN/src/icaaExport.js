// Exportar el presupuesto en el formato del modelo ICAA: PDF (portada, resumen por capítulos, un
// capítulo por página y resumen complementario) y hoja de cálculo CSV. Sale de `buildIcaa`, igual
// que la pantalla, así que los totales cuadran. Es una ayuda para rellenar el modelo oficial, no
// lo sustituye.

import { jsPDF } from "jspdf";
import { drawFrame } from "./pdfFrame.js";
import { euro, lineTotal } from "./budget.js";
import { ICAA_DISCLAIMER, ICAA_NOTE, buildIcaa, icaaCover } from "./icaa.js";

const INK = [17, 17, 17];
const MUTED = [111, 111, 111];
const LINE = [212, 203, 192];
const PAPER = [232, 225, 215];
const M = 14;

const decimal = (value) => String(Math.round((Number(value) || 0) * 100) / 100).replace(".", ",");
const cell = (value) => {
  const text = String(value ?? "");
  return /[;"\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};
const hasRemuneration = (chapter) => chapter.remuneration !== null;

// Nombre de la cuenta con el de la persona o empresa detrás: «Director de fotografía — Ana Gil».
const rowText = (row) => {
  if (row.numbered || !row.label) return row.lines[0]?.concept ?? "";
  return row.lines.length === 1 && row.lines[0].concept !== row.label ? `${row.label} — ${row.lines[0].concept.replace(`${row.label} — `, "")}` : row.label;
};

// CSV para Excel en español (separador «;», coma decimal, UTF-8 con BOM).
export function icaaCsv(project, plan) {
  const view = buildIcaa(project, plan);
  const cover = icaaCover(project, plan);
  const rows = [
    ["Presupuesto/coste (modelo ICAA)"], [ICAA_DISCLAIMER], [],
    ["Título", cover.title], ["Formato", cover.format], ["Color o blanco y negro", cover.color], ["Empresa productora", cover.company], ["Director", cover.director], ["Países", cover.countries], [],
    ["Cuenta", "Concepto", "Nombre", "Remuneración bruta", "Importe"],
  ];
  view.chapters.forEach((chapter) => {
    chapter.subchapters.forEach((sub) => {
      sub.rows.forEach((row) => {
        const total = decimal(row.total);
        const label = row.numbered || !row.label ? row.lines[0]?.concept ?? "" : row.label;
        const names = row.numbered ? "" : row.lines.map((line) => line.concept).join(" + ");
        rows.push([row.code, label, names === label ? "" : names, hasRemuneration(chapter) ? total : "", total]);
        // Varias líneas en una cuenta: cada una con su importe, debajo, para ver de dónde sale el total.
        if (!row.numbered && row.lines.length > 1) row.lines.forEach((item) => rows.push(["", item.concept, "", hasRemuneration(chapter) ? decimal(lineTotal(item)) : "", decimal(lineTotal(item))]));
      });
      rows.push([sub.code, `Total ${sub.name}`, "", hasRemuneration(chapter) ? decimal(sub.total) : "", decimal(sub.total)]);
    });
    if (chapter.total || chapter.subchapters.length) rows.push([chapter.code, `TOTAL ${chapter.name}`, "", hasRemuneration(chapter) ? decimal(chapter.total) : "", decimal(chapter.total)], []);
  });
  rows.push(["", "TOTAL MODELO ICAA", "", "", decimal(view.total)]);
  rows.push(["", `Fuera del modelo: imprevistos (${decimal(plan.budget.contingency)} %)`, "", "", decimal(view.outside.contingency)], []);
  rows.push(["Resumen complementario"], ["", "Coste de realización (capítulos 01 a 10 sin el productor ejecutivo)", "", "", decimal(view.summary.realization)]);
  view.summary.limits.forEach((item) => rows.push(["", `${item.label}: máximo ${item.percent} % (${decimal(item.limit)})${item.over ? " — AVISO: se pasa" : ""}`, "", "", decimal(item.amount)]));
  return `﻿${rows.map((row) => row.map(cell).join(";")).join("\r\n")}\r\n`;
}

export function exportIcaaCsv(project, plan) {
  const blob = new Blob([icaaCsv(project, plan)], { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${project.work.title || "Sin título"} - presupuesto ICAA.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function exportIcaaPdf(project, plan) {
  const view = buildIcaa(project, plan);
  const cover = icaaCover(project, plan);
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const bottom = height - M - 10;
  const right = width - M;
  let y = M;

  const ensure = (needed) => { if (y + needed > bottom) { doc.addPage(); y = M + 4; } };
  const text = (value, x, opts = {}) => doc.text(String(value), x, y + 4.2, opts);
  const line = (label, amount, { bold = false, fill = false, size = 9, indent = 0 } = {}) => {
    ensure(6.5);
    if (fill) doc.setFillColor(...PAPER).rect(M, y, width - 2 * M, 6.5, "F");
    doc.setFont("helvetica", bold ? "bold" : "normal").setFontSize(size).setTextColor(...INK);
    text(doc.splitTextToSize(label, width - 2 * M - 46 - indent)[0], M + 1.5 + indent);
    if (amount !== null) text(amount, right - 1.5, { align: "right" });
    doc.setDrawColor(...LINE).line(M, y + 6.5, right, y + 6.5);
    y += 6.5;
  };

  // Portada
  doc.setFont("helvetica", "bold").setFontSize(20).setTextColor(...INK).text("PRESUPUESTO / COSTE", M, y + 10);
  doc.setFont("helvetica", "normal").setFontSize(10).setTextColor(...MUTED).text("Película largo/cortometraje · modelo ICAA", M, y + 17);
  y += 28;
  [["Título", cover.title], ["Formato", cover.format], ["Color o blanco y negro", cover.color], ["Empresa productora", cover.company], ["Director", cover.director], ["Países", cover.countries]].forEach(([label, value]) => {
    doc.setFont("helvetica", "bold").setFontSize(8).setTextColor(...MUTED).text(label.toUpperCase(), M, y + 3);
    doc.setFont("helvetica", "normal").setFontSize(11).setTextColor(...INK).text(value || "—", M + 55, y + 3.5);
    doc.setDrawColor(...LINE).line(M, y + 6, right, y + 6);
    y += 9;
  });
  y += 6;

  // Resumen por capítulos
  doc.setFont("helvetica", "bold").setFontSize(8).setTextColor(...MUTED).text("RESUMEN POR CAPÍTULOS", M, y + 3);
  y += 6;
  view.chapters.forEach((chapter) => line(`${chapter.code}. ${chapter.name}`, euro(chapter.total)));
  line("TOTAL MODELO ICAA", euro(view.total), { bold: true, fill: true, size: 11 });
  line(`Fuera del modelo: imprevistos (${plan.budget.contingency} %)`, euro(view.outside.contingency), { size: 8.5 });
  doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(...MUTED);
  doc.text(doc.splitTextToSize(`${ICAA_DISCLAIMER} El modelo no tiene imprevistos ni IVA.`, width - 2 * M), M, y + 6);

  // Un capítulo por página, con sus cuentas, nombres e importes
  view.chapters.filter((chapter) => chapter.subchapters.length).forEach((chapter) => {
    doc.addPage();
    y = M + 4;
    doc.setFont("helvetica", "bold").setFontSize(13).setTextColor(...INK).text(`${chapter.code}. ${chapter.name}`, M, y + 5);
    doc.text(euro(chapter.total), right, y + 5, { align: "right" });
    y += 12;
    chapter.subchapters.forEach((sub) => {
      ensure(22);
      doc.setFillColor(...PAPER).rect(M, y, width - 2 * M, 6, "F");
      doc.setFont("helvetica", "bold").setFontSize(8.5).setTextColor(...INK);
      text(`${sub.code} ${sub.name}`, M + 1.5);
      if (hasRemuneration(chapter)) text("REM. BRUTA", right - 36, { align: "right" });
      text("IMPORTE", right - 1.5, { align: "right" });
      y += 6;
      sub.rows.forEach((row) => {
        ensure(6.5);
        doc.setFont("helvetica", "normal").setFontSize(8.5).setTextColor(...INK);
        text(row.code, M + 1.5);
        text(doc.splitTextToSize(rowText(row), 98)[0], M + 24);
        if (hasRemuneration(chapter)) text(euro(row.total), right - 36, { align: "right" });
        text(euro(row.total), right - 1.5, { align: "right" });
        doc.setDrawColor(...LINE).line(M, y + 6, right, y + 6);
        y += 6;
        if (!row.numbered && row.lines.length > 1) {
          row.lines.forEach((item) => {
            ensure(5);
            doc.setFont("helvetica", "normal").setFontSize(7.5).setTextColor(...MUTED);
            text(doc.splitTextToSize(item.concept, 94)[0], M + 28);
            // El importe de cada línea, a la derecha, para ver de dónde sale el total de la cuenta.
            if (hasRemuneration(chapter)) text(euro(lineTotal(item)), right - 36, { align: "right" });
            text(euro(lineTotal(item)), right - 1.5, { align: "right" });
            y += 4.6;
          });
        }
      });
      line(`Total ${sub.code}`, euro(sub.total), { bold: true });
      y += 3;
    });
  });

  // Resumen complementario
  doc.addPage();
  y = M + 4;
  doc.setFont("helvetica", "bold").setFontSize(13).setTextColor(...INK).text("RESUMEN COMPLEMENTARIO", M, y + 5);
  y += 14;
  line("Coste de realización (capítulos 01 a 10, sin el productor ejecutivo)", euro(view.summary.realization), { bold: true, fill: true });
  view.summary.limits.forEach((item) => {
    line(`${item.label}: máximo ${item.percent} % = ${euro(item.limit)}${item.over ? `  ⚠ se pasa (${item.actual} %)` : ""}`, euro(item.amount), { bold: item.over });
  });
  if (view.summary.warnings.length) {
    y += 3;
    doc.setFont("helvetica", "normal").setFontSize(8.5).setTextColor(...MUTED);
    doc.text(doc.splitTextToSize("Los avisos son una ayuda para ajustar el presupuesto; no impiden presentarlo.", width - 2 * M), M, y + 4);
  }

  drawFrame(doc, project, "Presupuesto ICAA", { margin: M, note: `${ICAA_NOTE}. ${ICAA_DISCLAIMER}` });
  doc.save(`${project.work.title || "Sin título"} - presupuesto ICAA.pdf`);
}
