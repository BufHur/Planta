// «Ver como modelo ICAA»: reordena las mismas líneas del presupuesto en las cuentas del modelo
// oficial de presupuesto/coste del ICAA (icaaModel.js), sin duplicar datos. Ver
// docs/FONDO-EN-ORDEN.md, sección 5.
//
// - `line.icaa` guarda una cuenta («03.03.01») o un subcapítulo («02.01»). Si no hay, se sugiere
//   una (`suggestIcaa`) a partir del origen de la línea; la persona la cambia con un selector.
// - Con un subcapítulo, la cuenta se numera seguida al exportar: el reparto queda 02.02.01, 02.02.02…
// - Imprevistos e IVA quedan fuera del total del modelo. Lo cedido cuenta 0 €.
// - Los avisos del resumen complementario sugieren, nunca bloquean.

import { ICAA_MODEL } from "./icaaModel.js";
import { budgetOf, budgetTotals, lineTotal, round } from "./budget.js";
import { budgetLines } from "./budgetAuto.js";

export const ICAA_NOTE = "Modelo ICAA presupuesto/coste 2025";
export const ICAA_DISCLAIMER = "Ayuda para rellenar el modelo oficial del ICAA; no lo sustituye. Para presentar la solicitud, usa el modelo del Ministerio.";

// --- Índice del modelo ---
const SUBS = new Map();
const ACCOUNTS = new Map();
ICAA_MODEL.chapters.forEach((chapter) => chapter.subchapters.forEach((sub) => {
  SUBS.set(sub.code, { chapter, sub });
  sub.accounts.forEach((account) => ACCOUNTS.set(account.code, { chapter, sub, account }));
}));

export const icaaChapters = () => ICAA_MODEL.chapters;
export const isIcaaAccount = (code) => ACCOUNTS.has(code);
export const isIcaaSub = (code) => SUBS.has(code);
export const isIcaaCode = (code) => ACCOUNTS.has(code) || SUBS.has(code);
export const accountName = (code) => ACCOUNTS.get(code)?.account.name ?? "";

// Opciones del selector: por capítulo, cada subcapítulo (numerando líneas) y sus cuentas con nombre.
export function icaaOptions() {
  return ICAA_MODEL.chapters.map((chapter) => ({
    chapter: `${chapter.code} ${chapter.name}`,
    items: chapter.subchapters.flatMap((sub) => [
      { code: sub.code, label: `${sub.code} ${sub.name} (numerar líneas)` },
      ...sub.accounts.filter((account) => account.name.trim()).map((account) => ({ code: account.code, label: `${account.code} ${account.name.trim()}` })),
    ]),
  }));
}

// --- Cuenta sugerida ---
const norm = (text) => String(text ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const key = (text) => norm(text).split(" ").filter((word) => !["de", "del", "la", "el", "y", "en"].includes(word)).join(" ");

// Cuenta de equipo técnico (03.xx) cuyo nombre coincide con el puesto: la que se llama igual, o
// la de nombre más largo contenido en el puesto (o que lo contiene).
function crewAccount(role) {
  const wanted = key(role);
  if (wanted.length < 4) return null;
  let best = null;
  ACCOUNTS.forEach(({ account, chapter }, code) => {
    if (chapter.code !== "03") return;
    const name = key(account.name);
    if (name.length < 6 && name !== wanted) return;
    let score = 0;
    if (name === wanted) score = 1000;
    else if (wanted.includes(name)) score = name.length;
    else if (name.includes(wanted) && wanted.length >= 6) score = wanted.length - 1;
    if (score > (best?.score ?? 0)) best = { code, score };
  });
  return best?.code ?? null;
}

const CREW_SUBS = [
  [/fotograf|camara|foquista|operador/, "03.03"], [/vestuario|figurin|sastr/, "03.05"], [/maquill/, "03.06"], [/peluqu/, "03.07"],
  [/efectos|fx|armero/, "03.08"], [/sonido/, "03.09"], [/montaje|montador|editor/, "03.10"], [/electric|maquinist|best boy|gaffer/, "03.11"],
  [/decorac|arte|ambient|atrecis|constructor|carpinter/, "03.04"], [/direccion|casting|script|secretari|ayudante de dir/, "03.01"], [/produc|localizac|regidor|cajero/, "03.02"],
];
const DEPARTMENT_SUB = { Producción: "03.02", Dirección: "03.01", Fotografía: "03.03", Sonido: "03.09", Arte: "03.04", Postproducción: "03.10" };

function suggestCrew(person) {
  const role = norm(person.role);
  if (/guionista/.test(role)) return "01.01.03";
  if (/compositor|musica/.test(role)) return "01.02.03";
  if (person.department === "Postproducción" && !/editor|montador|montaje/.test(role)) return "05.02";
  const account = crewAccount(person.role);
  if (account) return account;
  const found = CREW_SUBS.find(([pattern]) => pattern.test(role));
  return found?.[1] ?? DEPARTMENT_SUB[person.department] ?? "03.12";
}

// Material técnico según lo que dice el nombre (planos de SET o desglose).
function suggestEquipment(name) {
  const text = norm(name);
  if (/objetiv|lente|optica|zoom/.test(text)) return "06.01.03";
  if (/camara|arri|blackmagic|canon|sony/.test(text)) return "06.01.01";
  if (/grua|jib|crane/.test(text)) return "06.01.11";
  if (/sonido|micro|pertiga|grabador|boom|lavalier/.test(text)) return "06.01.21";
  if (/luz|foco|led|reflector|difusor|bandera|iluminac|tungsteno|panel/.test(text)) return "06.01.07";
  if (/tripode|dolly|carro|steadicam|estabilizador|rail|slider|maquinista/.test(text)) return "06.01.08";
  return "06.01";
}

// Desglose: [alquilado, adquirido] por categoría.
const BREAKDOWN_ACCOUNT = {
  props: ["04.02.02", "04.02.04"], set: ["04.02.01", "04.02.03"], wardrobe: ["04.03.01", "04.03.02"], makeup: ["04.05.02", "04.05.02"],
  hair: ["04.05.01", "04.05.01"], vehicles: ["04.02.07", "04.02.07"], fx: ["04.02.09", "04.02.09"], lighting: ["06.01.07", "06.01.09"],
  sound: ["06.01.21", "06.01.21"], production: ["05.03", "05.03"], stunts: ["02.06", "02.06"],
};

// Por la partida sencilla, para líneas hechas a mano.
const MANUAL_BY_CHAPTER = { 1: "01.01.03", 2: "03.12", 3: "02.02", 4: "04.01.08", 5: "04.02", 6: "06.01", 7: "06.02", 8: "05.02", 9: "10.01.03" };

export function suggestIcaa(project, line) {
  const source = line.source;
  if (source?.kind === "person") {
    const person = (project.people ?? []).find((item) => item.id === source.id);
    if (person?.kind === "reparto") return "02.02";
    if (person) return suggestCrew(person);
  }
  if (source?.kind === "per-diem") return "07.03.03";
  if (source?.kind === "location") return project.locations.find((item) => item.id === source.id)?.kind === "estudio" ? "05.01.01" : "04.01.08";
  if (source?.kind === "equipment") return suggestEquipment(source.id);
  if (source?.kind === "breakdown") {
    const [origin, category, ...name] = String(source.id).split("|");
    if (category === "equipment") return suggestEquipment(name.join("|"));
    const pair = BREAKDOWN_ACCOUNT[category];
    return pair ? pair[origin === "COMPRADO" ? 1 : 0] : "04.02";
  }
  // A mano: por la partida sencilla y, si ayuda, por el concepto.
  const text = norm(line.concept);
  if (line.chapter === 7) return /hotel|aloj/.test(text) ? "07.03.01" : /dieta|comida/.test(text) ? "07.03.03" : "06.02";
  if (line.chapter === 4 && /permiso|licencia|limpieza/.test(text)) return "05.03";
  if (line.chapter === 9 && !/seguro/.test(text)) return "11.01";
  if (line.chapter === 8 && /musica|compositor/.test(text)) return "01.02.03";
  if (line.chapter === 1 && /derecho/.test(text)) return "01.01.01";
  return MANUAL_BY_CHAPTER[line.chapter] ?? "11.01";
}

// Cuenta o subcapítulo efectivos: el que eligió la persona o el sugerido.
export const effectiveIcaa = (project, line) => (isIcaaCode(line.icaa) ? line.icaa : suggestIcaa(project, line));

// --- El presupuesto en el modelo ---
const pad = (n) => String(n).padStart(2, "0");
const sum = (items) => round(items.reduce((total, item) => total + item.total, 0));

export function buildIcaa(project, plan, { showAll = false } = {}) {
  const lines = budgetLines(project, plan);
  const byAccount = new Map();
  const bySub = new Map();
  lines.forEach((line) => {
    const code = effectiveIcaa(project, line);
    const target = isIcaaAccount(code) ? byAccount : bySub;
    target.set(code, [...(target.get(code) ?? []), line]);
  });

  const chapters = ICAA_MODEL.chapters.map((chapter) => {
    const subchapters = chapter.subchapters.map((sub) => {
      const rows = sub.accounts.map((account) => {
        const accountLines = byAccount.get(account.code) ?? [];
        return { code: account.code, label: account.name.trim(), numbered: false, lines: accountLines, total: sum(accountLines.map((line) => ({ total: lineTotal(line) }))) };
      });
      // Las líneas que van al subcapítulo ocupan primero los huecos libres del modelo (cuentas sin
      // nombre, en orden: reparto 02.02.01, 02.02.02…) y, si no caben, siguen numerándose tras la
      // última cuenta. Un código nunca sale dos veces; las cuentas con nombre no se tocan.
      const holes = rows.filter((row) => !row.label && row.lines.length === 0);
      let next = sub.accounts.length + 1;
      (bySub.get(sub.code) ?? []).forEach((line) => {
        const hole = holes.shift();
        if (hole) {
          Object.assign(hole, { label: line.concept, numbered: true, lines: [line], total: lineTotal(line) });
        } else {
          rows.push({ code: `${sub.code}.${pad(next)}`, label: line.concept, numbered: true, lines: [line], total: lineTotal(line) });
          next += 1;
        }
      });
      const total = sum(rows);
      return { code: sub.code, name: sub.name, total, rows: showAll ? rows : rows.filter((row) => row.lines.length > 0 && row.total !== 0) };
    });
    const total = sum(subchapters);
    return { code: chapter.code, name: chapter.name, total, remuneration: ["01", "02", "03"].includes(chapter.code) ? total : null, subchapters: showAll ? subchapters : subchapters.filter((sub) => sub.rows.length > 0) };
  });

  const total = sum(chapters);
  return { chapters, total, summary: icaaSummary(chapters), outside: { contingency: budgetTotals(budgetOf(plan), lines).contingency } };
}

// Resumen complementario: coste de realización (capítulos 01 a 10 sin el productor ejecutivo) y
// los límites del modelo sobre él. Si alguno se pasa, hay aviso; nunca se bloquea.
export const ICAA_LIMITS = [
  { key: "executive", label: "Productor ejecutivo (03.02.01)", percent: 5 },
  { key: "general", label: "Gastos generales (capítulo 11)", percent: 7 },
  { key: "advertising", label: "Publicidad (12.02)", percent: 40 },
  { key: "interest", label: "Intereses pasivos (12.03)", percent: 20 },
];

export function icaaSummary(chapters) {
  const allRows = chapters.flatMap((chapter) => chapter.subchapters.flatMap((sub) => sub.rows));
  const executive = round(allRows.filter((row) => row.code === "03.02.01").reduce((acc, row) => acc + row.total, 0));
  const sub = (code) => chapters.flatMap((chapter) => chapter.subchapters).find((item) => item.code === code)?.total ?? 0;
  const realization = round(chapters.filter((chapter) => Number(chapter.code) <= 10).reduce((acc, chapter) => acc + chapter.total, 0) - executive);
  const amounts = { executive, general: chapters.find((chapter) => chapter.code === "11")?.total ?? 0, advertising: sub("12.02"), interest: sub("12.03") };
  const limits = ICAA_LIMITS.map((item) => {
    const limit = round(realization * (item.percent / 100));
    const amount = amounts[item.key];
    return { ...item, amount, limit, actual: realization > 0 ? round((amount / realization) * 100) : 0, over: amount > limit };
  });
  return { realization, limits, warnings: limits.filter((item) => item.over) };
}

// --- Cambios y portada ---
export function updateIcaaInfo(plan, fields) {
  const budget = budgetOf(plan);
  return { ...plan, budget: { ...budget, icaaInfo: { ...budget.icaaInfo, ...fields } } };
}

// Portada del modelo: lo que ya está en la obra y el equipo se toma de ahí; el resto, de icaaInfo.
export function icaaCover(project, plan) {
  const info = budgetOf(plan).icaaInfo ?? {};
  const director = (project.people ?? []).find((person) => person.kind === "equipo" && person.status !== "missing" && /^director$/i.test(norm(person.role)) && person.name.trim());
  return {
    title: project.work.title || "Sin título",
    format: info.format ?? "",
    color: info.color ?? "",
    company: info.companies || project.work.production || "",
    director: director?.name.trim() || project.work.direction || "",
    countries: info.countries ?? "",
  };
}
