// Presupuesto de ORDEN (antes «FONDO»): partidas sencillas con líneas de concepto, cantidad,
// unidad y precio. Vive en `plan.budget` (dentro de `modules.ORDEN`); ORDEN es la única que lo
// escribe y no hace falta tocar el contrato. Ver docs/FONDO-EN-ORDEN.md.
//
// Este archivo es solo el modelo y las cuentas (sin depender de plan.js); las líneas que se
// rellenan solas están en budgetAuto.js.

import { createId } from "../../../core/shared-data/studioProject.js";

// Partidas sencillas, en este orden.
export const CHAPTERS = [
  { id: 1, name: "Guion y derechos" },
  { id: 2, name: "Equipo técnico" },
  { id: 3, name: "Reparto" },
  { id: 4, name: "Localizaciones y permisos" },
  { id: 5, name: "Arte: decorado, atrezo, vestuario y maquillaje" },
  { id: 6, name: "Material técnico: cámara, luz y sonido" },
  { id: 7, name: "Transporte y dietas" },
  { id: 8, name: "Postproducción y música" },
  { id: 9, name: "Seguros y varios" },
];

export const UNITS = ["jornada", "unidad", "global"];
export const FUNDING_KINDS = ["Fondos propios", "Micromecenazgo", "Subvención o ayuda", "Patrocinio", "Aportación en especie"];
export const FUNDING_STATUS = ["previsto", "pedido", "conseguido"];

export function emptyBudget() {
  return { currency: "EUR", vat: false, vatRate: 21, contingency: 10, lines: [], funding: [], icaaView: false, icaaInfo: emptyIcaaInfo() };
}

const number = (value, fallback = 0) => {
  const parsed = Number(String(value ?? "").replace(",", "."));
  return Number.isFinite(parsed) ? parsed : fallback;
};

export const createLine = (fields = {}) => ({
  id: createId("bud"), chapter: 1, icaa: null, concept: "", quantity: 1, unit: "unidad", price: 0, free: false, estimate: null, source: null, manual: true, ...fields,
});

// Completa lo que falte de un presupuesto guardado (también uno de otra versión o vacío).
export function normalizeBudget(input) {
  const base = emptyBudget();
  const budget = { ...base, ...(input ?? {}) };
  return {
    ...budget,
    currency: "EUR",
    vat: Boolean(budget.vat),
    icaaView: Boolean(budget.icaaView),
    icaaInfo: { ...emptyIcaaInfo(), ...(budget.icaaInfo ?? {}) },
    vatRate: number(budget.vatRate, base.vatRate),
    contingency: number(budget.contingency, base.contingency),
    lines: (budget.lines ?? []).map((line) => ({ ...createLine(), ...line })),
    funding: (budget.funding ?? []).map((item) => ({ id: createId("fnd"), kind: FUNDING_KINDS[0], name: "", amount: 0, status: "previsto", ...item })),
  };
}

// Importe de una línea: una línea cedida o gratis cuenta 0 €.
export const lineTotal = (line) => (line.free ? 0 : round(number(line.quantity) * number(line.price)));
// Valor estimado de lo cedido (en especie): el que se escribió o, si no, cantidad × precio.
export const lineEstimate = (line) => (line.free ? (line.estimate ?? round(number(line.quantity) * number(line.price))) : 0);

export const round = (value) => Math.round((value + Number.EPSILON) * 100) / 100;

export const euro = (value) => new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(round(number(value)));

// --- Cambios sobre el presupuesto del plan (`plan.budget`) ---

const withBudget = (plan, budget) => ({ ...plan, budget });
export const budgetOf = (plan) => plan.budget ?? emptyBudget();

export function addLine(plan, fields = {}) {
  const line = createLine(fields);
  return { plan: withBudget(plan, { ...budgetOf(plan), lines: [...budgetOf(plan).lines, line] }), lineId: line.id };
}

// Cambia campos de una línea manual guardada.
export function updateLine(plan, lineId, fields) {
  const budget = budgetOf(plan);
  return withBudget(plan, { ...budget, lines: budget.lines.map((line) => (line.id === lineId ? { ...line, ...fields } : line)) });
}

export function removeLine(plan, lineId) {
  const budget = budgetOf(plan);
  return withBudget(plan, { ...budget, lines: budget.lines.filter((line) => line.id !== lineId) });
}

// Ajustes del presupuesto: IVA, tipo de IVA, imprevistos (%).
export function updateBudgetSettings(plan, fields) {
  return withBudget(plan, { ...budgetOf(plan), ...fields });
}

export function addFunding(plan, fields = {}) {
  const budget = budgetOf(plan);
  const item = { id: createId("fnd"), kind: FUNDING_KINDS[0], name: "", amount: 0, status: "previsto", ...fields };
  return withBudget(plan, { ...budget, funding: [...budget.funding, item] });
}

export function updateFunding(plan, fundingId, fields) {
  const budget = budgetOf(plan);
  return withBudget(plan, { ...budget, funding: budget.funding.map((item) => (item.id === fundingId ? { ...item, ...fields } : item)) });
}

export function removeFunding(plan, fundingId) {
  const budget = budgetOf(plan);
  return withBudget(plan, { ...budget, funding: budget.funding.filter((item) => item.id !== fundingId) });
}

// Marca o desmarca una línea como «cedida / gratis»: cuenta 0 € pero guarda su valor estimado.
export function setLineFree(line, free) {
  if (free) return { ...line, free: true, estimate: line.estimate ?? round(number(line.quantity) * number(line.price)) };
  return { ...line, free: false };
}

// Totales: por partida, subtotal, imprevistos (% del subtotal), IVA opcional (sobre subtotal +
// imprevistos) y total. `inKind` es el valor estimado de lo cedido (no suma al total).
export function budgetTotals(budget, lines) {
  const chapters = CHAPTERS.map((chapter) => ({ ...chapter, total: round(lines.filter((line) => line.chapter === chapter.id).reduce((sum, line) => sum + lineTotal(line), 0)) }));
  const subtotal = round(chapters.reduce((sum, chapter) => sum + chapter.total, 0));
  const contingency = round(subtotal * (number(budget.contingency) / 100));
  const base = round(subtotal + contingency);
  const vat = budget.vat ? round(base * (number(budget.vatRate) / 100)) : 0;
  return { chapters, subtotal, contingency, base, vat, total: round(base + vat), inKind: round(lines.reduce((sum, line) => sum + lineEstimate(line), 0)) };
}

// Financiación: lo conseguido, lo pedido y lo previsto, y cuánto falta o sobra frente al total.
// `secured` = conseguido; `expected` = conseguido + pedido + previsto.
export function fundingBalance(budget, total) {
  const sum = (status) => round((budget.funding ?? []).filter((item) => item.status === status).reduce((acc, item) => acc + number(item.amount), 0));
  const secured = sum("conseguido");
  const asked = sum("pedido");
  const planned = sum("previsto");
  const expected = round(secured + asked + planned);
  return { secured, asked, planned, expected, missingSecured: round(total - secured), missingExpected: round(total - expected) };
}

// Portada del modelo ICAA: lo que no está ya en la obra (work) ni en el equipo (people).
export const emptyIcaaInfo = () => ({ format: "", color: "", companies: "", countries: "" });
