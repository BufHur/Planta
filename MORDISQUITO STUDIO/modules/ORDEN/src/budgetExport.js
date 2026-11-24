// Exportar el presupuesto: PDF (resumen por partidas y detalle, con la cabecera y el pie comunes)
// y hoja de cálculo CSV. Los dos salen de `budgetSheet`, para que cuadren con la pantalla.

import { jsPDF } from "jspdf";
import { drawFrame } from "./pdfFrame.js";
import { budgetOf, budgetTotals, euro, fundingBalance, lineEstimate, lineTotal } from "./budget.js";
import { budgetLines } from "./budgetAuto.js";
import { exportIcaaCsv, exportIcaaPdf } from "./icaaExport.js";

const INK = [17, 17, 17];
const MUTED = [111, 111, 111];
const LINE = [212, 203, 192];
const PAPER = [232, 225, 215];
const M = 14;

// Todo lo que se exporta, calculado una sola vez.
export function budgetSheet(project, plan) {
  const budget = budgetOf(plan);
  const lines = budgetLines(project, plan);
  const totals = budgetTotals(budget, lines);
  return { budget, lines, totals, balance: fundingBalance(budget, totals.total) };
}

const decimal = (value) => String(Math.round((Number(value) || 0) * 100) / 100).replace(".", ",");
const cell = (value) => {
  const text = String(value ?? "");
  return /[;"\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

// CSV para Excel en español: separador «;», decimales con coma, UTF-8 con marca (BOM).
export function budgetCsv(project, plan) {
  const { budget, lines, totals, balance } = budgetSheet(project, plan);
  const rows = [["Partida", "Concepto", "Cantidad", "Unidad", "Precio", "Cedido", "Total", "Valor estimado (cedido)"]];
  totals.chapters.forEach((chapter) => {
    lines.filter((line) => line.chapter === chapter.id).forEach((line) => {
      rows.push([`${chapter.id}. ${chapter.name}`, line.concept, decimal(line.quantity), line.unit, decimal(line.price), line.free ? "sí" : "", decimal(lineTotal(line)), line.free ? decimal(lineEstimate(line)) : ""]);
    });
  });
  rows.push([], ["Resumen"]);
  totals.chapters.forEach((chapter) => rows.push([`${chapter.id}. ${chapter.name}`, "", "", "", "", "", decimal(chapter.total)]));
  rows.push(["Subtotal", "", "", "", "", "", decimal(totals.subtotal)]);
  rows.push([`10. Imprevistos (${decimal(budget.contingency)} %)`, "", "", "", "", "", decimal(totals.contingency)]);
  if (budget.vat) rows.push([`IVA (${decimal(budget.vatRate)} %)`, "", "", "", "", "", decimal(totals.vat)]);
  rows.push(["TOTAL", "", "", "", "", "", decimal(totals.total)]);
  if (totals.inKind) rows.push(["Valor en especie (cedido, no suma)", "", "", "", "", "", decimal(totals.inKind)]);
  if (budget.funding.length) {
    rows.push([], ["Financiación"], ["Fuente", "Nombre", "", "", "", "Estado", "Importe"]);
    budget.funding.forEach((item) => rows.push([item.kind, item.name, "", "", "", item.status, decimal(item.amount)]));
    rows.push(["Conseguido", "", "", "", "", "", decimal(balance.secured)], ["Pedido", "", "", "", "", "", decimal(balance.asked)], ["Previsto", "", "", "", "", "", decimal(balance.planned)]);
    rows.push(["Falta con lo conseguido", "", "", "", "", "", decimal(balance.missingSecured)], ["Falta con todo lo previsto y pedido", "", "", "", "", "", decimal(balance.missingExpected)]);
  }
  return `﻿${rows.map((row) => row.map(cell).join(";")).join("\r\n")}\r\n`;
}

export function exportBudgetCsv(project, plan) {
  if (budgetOf(plan).icaaView) return exportIcaaCsv(project, plan);
  const title = project.work.title || "Sin título";
  const blob = new Blob([budgetCsv(project, plan)], { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${title} - presupuesto.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function exportBudgetPdf(project, plan) {
  if (budgetOf(plan).icaaView) return exportIcaaPdf(project, plan);
  const { budget, lines, totals, balance } = budgetSheet(project, plan);
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const bottom = height - M - 6;
  const title = project.work.title || "Sin título";
  const right = width - M;
  let y = M;

  const ensure = (needed) => { if (y + needed > bottom) { doc.addPage(); y = M; } };
  const text = (value, x, opts = {}) => doc.text(String(value), x, y + 4.2, opts);
  const row = (label, amount, { bold = false, fill = false, size = 9 } = {}) => {
    ensure(6.5);
    if (fill) doc.setFillColor(...PAPER).rect(M, y, width - 2 * M, 6.5, "F");
    doc.setFont("helvetica", bold ? "bold" : "normal").setFontSize(size).setTextColor(...INK);
    text(doc.splitTextToSize(label, width - 2 * M - 40)[0], M + 1.5);
    text(amount, right - 1.5, { align: "right" });
    doc.setDrawColor(...LINE).line(M, y + 6.5, right, y + 6.5);
    y += 6.5;
  };

  doc.setFont("helvetica", "bold").setFontSize(18).setTextColor(...INK).text("PRESUPUESTO", M, y + 8);
  doc.setFont("helvetica", "normal").setFontSize(11).text(title, M, y + 14);
  y += 20;

  // Resumen por partidas
  doc.setFont("helvetica", "bold").setFontSize(8).setTextColor(...MUTED).text("RESUMEN", M, y + 3);
  y += 6;
  totals.chapters.forEach((chapter) => row(`${chapter.id}. ${chapter.name}`, euro(chapter.total)));
  row("Subtotal", euro(totals.subtotal), { bold: true, fill: true });
  row(`10. Imprevistos (${decimal(budget.contingency)} %)`, euro(totals.contingency));
  if (budget.vat) row(`IVA (${decimal(budget.vatRate)} %)`, euro(totals.vat));
  row("TOTAL", euro(totals.total), { bold: true, fill: true, size: 11 });
  if (totals.inKind > 0) {
    ensure(8);
    doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(...MUTED).text(`Además, ${euro(totals.inKind)} en especie (cedido o gratis; no suma al total).`, M, y + 5);
    y += 8;
  }

  // Detalle por partidas
  const columns = [{ label: "CONCEPTO", x: M + 1.5 }, { label: "CANT.", x: M + 108, align: "right" }, { label: "UNIDAD", x: M + 112 }, { label: "PRECIO", x: M + 148, align: "right" }, { label: "TOTAL", x: right - 1.5, align: "right" }];
  const header = () => {
    ensure(14);
    doc.setFillColor(...PAPER).rect(M, y, width - 2 * M, 6, "F");
    doc.setFont("helvetica", "bold").setFontSize(7).setTextColor(...INK);
    columns.forEach((col) => text(col.label, col.x, col.align ? { align: col.align } : {}));
    y += 6;
  };
  totals.chapters.forEach((chapter) => {
    const chapterLines = lines.filter((line) => line.chapter === chapter.id);
    if (!chapterLines.length) return;
    ensure(30);
    y += 4;
    doc.setFont("helvetica", "bold").setFontSize(9).setTextColor(...INK);
    text(`${chapter.id}. ${chapter.name}`, M);
    text(euro(chapter.total), right - 1.5, { align: "right" });
    y += 6;
    header();
    chapterLines.forEach((line) => {
      ensure(6.5);
      doc.setFont("helvetica", "normal").setFontSize(8.5).setTextColor(...INK);
      text(doc.splitTextToSize(line.concept || "—", 100)[0], columns[0].x);
      text(decimal(line.quantity), columns[1].x, { align: "right" });
      text(line.unit, columns[2].x);
      text(euro(line.price), columns[3].x, { align: "right" });
      text(line.free ? `cedido (${euro(lineEstimate(line))})` : euro(lineTotal(line)), columns[4].x, { align: "right" });
      doc.setDrawColor(...LINE).line(M, y + 6, right, y + 6);
      y += 6;
    });
  });

  // Financiación
  if (budget.funding.length) {
    ensure(40);
    y += 8;
    doc.setFont("helvetica", "bold").setFontSize(8).setTextColor(...MUTED).text("FINANCIACIÓN", M, y + 3);
    y += 6;
    budget.funding.forEach((item) => row(`${item.kind}${item.name ? ` · ${item.name}` : ""} (${item.status})`, euro(item.amount)));
    row("Conseguido", euro(balance.secured), { bold: true, fill: true });
    row("Pedido", euro(balance.asked));
    row("Previsto", euro(balance.planned));
    const gap = (value) => (value > 0 ? `faltan ${euro(value)}` : value < 0 ? `sobran ${euro(-value)}` : "cubierto");
    row("Con lo conseguido", gap(balance.missingSecured), { bold: true });
    row("Con todo lo previsto y pedido", gap(balance.missingExpected), { bold: true });
  }

  drawFrame(doc, project, "Presupuesto", { margin: M });
  doc.save(`${title} - presupuesto.pdf`);
}
