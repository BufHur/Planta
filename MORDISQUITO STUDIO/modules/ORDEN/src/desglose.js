// Hoja de desglose de cada escena, como la plantilla «Desglose de guion»: por categoría, una
// lista de elementos con cantidad y procedencia (y, según la categoría, el personaje al que van
// o si es un efecto FX o VFX). Vive en `plan.scenes[sceneId].elements`, junto a las notas de la
// hoja (`notes`) y la fecha de la última modificación (`sheetDate`).
//
// Los personajes de la escena no se desglosan aquí: salen del guion (TRAMA) o de las escenas
// creadas en ORDEN.

import { createId } from "../../../core/shared-data/studioProject.js";

export const SOURCES = ["PROPIO", "PRESTADO", "ALQUILADO", "COMPRADO", "FABRICADO"];
export const FX_TYPES = ["FX", "VFX"];

// Categorías con el color o símbolo de la plantilla y los campos que lleva cada elemento.
// `rgb` sirve para la marca de la categoría en pantalla y en el PDF.
export const CATEGORIES = [
  { key: "wardrobe", label: "Vestuario", mark: "◯", rgb: [60, 60, 60], fields: ["character", "qty", "source"], hint: "Liam – Día 1 – Vestimenta 1" },
  { key: "props", label: "Accesorios y atrezo", mark: "■", rgb: [120, 70, 150], fields: ["qty", "source"], hint: "Llaves del coche" },
  { key: "extras", label: "Figuración", mark: "■", rgb: [70, 130, 80], fields: ["qty"], hint: "Hombres" },
  { key: "set", label: "Decoración", mark: "■", rgb: [205, 165, 30], fields: ["qty", "source"], hint: "Mesas grandes" },
  { key: "makeup", label: "Maquillaje", mark: "✱", rgb: [60, 60, 60], fields: ["character"], hint: "Cicatriz" },
  { key: "hair", label: "Peluquería", mark: "✱", rgb: [60, 60, 60], fields: ["character"], hint: "Pelo engominado" },
  { key: "stunts", label: "Especialistas y dobles", mark: "■", rgb: [215, 120, 40], fields: ["qty"], hint: "Doble de Ana (caída)" },
  { key: "vehicles", label: "Vehículos y animales", mark: "■", rgb: [215, 120, 160], fields: ["qty", "source"], hint: "Mercedes W116" },
  { key: "sound", label: "Música y sonido", mark: "■", rgb: [138, 106, 74], fields: [], hint: "Música de fiesta" },
  { key: "fx", label: "Efectos FX / VFX", mark: "■", rgb: [60, 110, 180], fields: ["fxType"], hint: "Lluvia" },
  { key: "lighting", label: "Efectos de iluminación", mark: "■", rgb: [150, 150, 150], fields: [], hint: "Parpadeo de luz" },
  { key: "equipment", label: "Equipo especial", mark: "☐", rgb: [60, 60, 60], fields: ["qty", "source"], hint: "Dron, grúa, steadicam" },
  { key: "production", label: "Producción", mark: "■", rgb: [111, 111, 111], fields: [], hint: "Permiso de rodaje" },
];

const CATEGORY_KEYS = new Set(CATEGORIES.map((category) => category.key));

// Categorías de las versiones anteriores (texto libre, un elemento por línea) → nuevas.
const LEGACY = { secondary: "production", extras: "extras", stunts: "stunts", wardrobe: "wardrobe", props: "props", set: "set", makeup: "makeup", vehicles: "vehicles", sfx: "fx", sound: "sound", crew: "equipment", production: "production" };

export const createElement = (category, fields = {}) => ({ id: createId("elm"), category, name: "", qty: null, source: "", characterId: "", fxType: "", ...fields });

// «Mesas grandes (2)» → { name: "Mesas grandes", qty: 2 }.
export function parseLine(line) {
  const match = String(line).trim().match(/^(.*?)\s*\((\d+)\)\s*$/);
  return match ? { name: match[1], qty: Number(match[2]) } : { name: String(line).trim(), qty: null };
}

// Desglose de una escena: { elements, notes, sheetDate }. Convierte el formato anterior
// (`breakdown: { categoría: "texto" }`) la primera vez que se lee.
export function sceneSheet(plan, sceneId) {
  const data = plan.scenes[sceneId] ?? {};
  if (data.elements) return { elements: data.elements, notes: data.notes ?? "", sheetDate: data.sheetDate ?? "" };
  const elements = Object.entries(data.breakdown ?? {}).flatMap(([key, text]) => String(text ?? "").split("\n").map((line) => line.trim()).filter(Boolean)
    .map((line) => createElement(LEGACY[key] ?? (CATEGORY_KEYS.has(key) ? key : "production"), parseLine(line))));
  return { elements, notes: "", sheetDate: "" };
}

const today = () => new Date().toISOString().slice(0, 10);

function writeSheet(plan, sceneId, sheet) {
  const { breakdown, ...rest } = plan.scenes[sceneId] ?? {};
  return { ...plan, scenes: { ...plan.scenes, [sceneId]: { ...rest, ...sheet, sheetDate: today() } } };
}

export function addElement(plan, sceneId, category, fields = {}) {
  const sheet = sceneSheet(plan, sceneId);
  const element = createElement(category, fields);
  return { plan: writeSheet(plan, sceneId, { ...sheet, elements: [...sheet.elements, element] }), elementId: element.id };
}

export function updateElement(plan, sceneId, elementId, fields) {
  const sheet = sceneSheet(plan, sceneId);
  return writeSheet(plan, sceneId, { ...sheet, elements: sheet.elements.map((element) => (element.id === elementId ? { ...element, ...fields } : element)) });
}

export function removeElement(plan, sceneId, elementId) {
  const sheet = sceneSheet(plan, sceneId);
  return writeSheet(plan, sceneId, { ...sheet, elements: sheet.elements.filter((element) => element.id !== elementId) });
}

export function setSheetNotes(plan, sceneId, notes) {
  return writeSheet(plan, sceneId, { ...sceneSheet(plan, sceneId), notes });
}

export const elementsOf = (plan, sceneId, category) => sceneSheet(plan, sceneId).elements.filter((element) => element.category === category);

// Figuración de la escena: suma de cantidades (un grupo sin cantidad cuenta como presente).
export function extrasCount(plan, sceneId) {
  const extras = elementsOf(plan, sceneId, "extras").filter((element) => element.name.trim() || element.qty);
  return { present: extras.length > 0, total: extras.reduce((sum, element) => sum + (element.qty || 0), 0) };
}

// «Mesas grandes (2) · ALQUILADO», con el personaje delante si lo lleva.
export function elementText(project, element) {
  const character = element.characterId ? project.characters.find((item) => item.id === element.characterId)?.name : "";
  return [
    [character && `${character}:`, element.name, element.qty ? `(${element.qty})` : ""].filter(Boolean).join(" "),
    element.fxType, element.source,
  ].filter(Boolean).join(" · ");
}

export const hasSheet = (plan, sceneId) => {
  const sheet = sceneSheet(plan, sceneId);
  return sheet.elements.some((element) => element.name.trim()) || Boolean(sheet.notes.trim());
};

// Resumen del rodaje por procedencia: qué se alquila, se compra, se pide prestado… y en qué
// escenas y jornadas. `scenes` es la lista de escenas en orden de plan ({ id, dayNumber }).
// Avisa si algo alquilado se usa en jornadas no seguidas (se paga el alquiler entre medias).
export function sourcingSummary(plan, scenes) {
  const groups = new Map();
  scenes.forEach(({ id, dayNumber }) => {
    sceneSheet(plan, id).elements.filter((element) => element.source && element.name.trim()).forEach((element) => {
      const key = `${element.source}|${element.category}|${element.name.trim().toLowerCase()}`;
      const entry = groups.get(key) ?? { source: element.source, category: element.category, name: element.name.trim(), qty: 0, sceneIds: [], days: [] };
      entry.qty = Math.max(entry.qty, element.qty || 0);
      if (!entry.sceneIds.includes(id)) entry.sceneIds.push(id);
      if (dayNumber && !entry.days.includes(dayNumber)) entry.days.push(dayNumber);
      groups.set(key, entry);
    });
  });
  return [...groups.values()]
    .map((entry) => {
      const days = [...entry.days].sort((a, b) => a - b);
      const gaps = entry.source === "ALQUILADO" && days.some((day, index) => index > 0 && day - days[index - 1] > 1);
      return { ...entry, days, gaps };
    })
    .sort((a, b) => SOURCES.indexOf(a.source) - SOURCES.indexOf(b.source) || a.name.localeCompare(b.name));
}

// Figuración de una jornada según el desglose de sus escenas: «Clientes del banco (8) · 1A».
export function dayExtrasText(project, plan, day, codeOf) {
  return day.sceneIds.flatMap((id) => elementsOf(plan, id, "extras").filter((element) => element.name.trim())
    .map((element) => `${element.name.trim()}${element.qty ? ` (${element.qty})` : ""} · ${codeOf(id)}`)).join("\n");
}
