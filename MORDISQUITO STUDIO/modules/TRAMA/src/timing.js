// Tiempos y ayudas de la barra de estado. Una página de guion dura aproximadamente un minuto (un octavo de página, 7,5 s):
// es una estimación para orientarse, no un dato exacto. Puro: no toca la pantalla.
import { nextLogicalType, tabType } from "./screenplayRules.js";

export const SECONDS_PER_EIGHTH = 7.5;

export const sceneSeconds = (eighths) => Math.max(0, Number(eighths) || 0) * SECONDS_PER_EIGHTH;

// «m:ss», o «h:mm:ss» si pasa de una hora.
export function formatClock(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

// La cuenta de tiempos del guion: una sola, de aquí salen la lista de escenas (cada duración y el total), la barra de estado y
// el mapa del guion, así que coinciden siempre. Devuelve { per: Map(idEscena → segundos), total }.
export function sceneDurations(sceneIds, measures) {
  const per = new Map();
  let total = 0;
  sceneIds.forEach((id) => {
    const seconds = sceneSeconds(measures.get(id)?.pageEighths);
    per.set(id, seconds);
    total += seconds;
  });
  return { per, total };
}

// Duración total del guion y segundo en el que empieza el bloque activo: lo anterior (escenas enteras) más el reparto
// del tiempo de su escena según lo escrito antes del bloque. `measures` es el mapa idEscena → { pageEighths }.
export function timePosition(blocks, measures, activeId) {
  const scenes = [];
  blocks.forEach((block) => {
    if (block.type === "scene-heading") scenes.push({ id: block.id, blocks: [block] });
    else if (scenes.length) scenes.at(-1).blocks.push(block);
  });
  const length = (list) => list.reduce((sum, block) => sum + String(block.text ?? "").length + 1, 0);
  let elapsed = 0;
  let at = 0;
  scenes.forEach((scene) => {
    const seconds = sceneSeconds(measures.get(scene.id)?.pageEighths);
    const index = scene.blocks.findIndex((block) => block.id === activeId);
    if (index !== -1) {
      const whole = length(scene.blocks);
      at = elapsed + (whole ? (length(scene.blocks.slice(0, index)) / whole) * seconds : 0);
    }
    elapsed += seconds;
  });
  return { at, total: elapsed };
}

// Ayuda de teclas según el bloque donde estás: qué hacen Intro (bloque lógico siguiente) y Tab.
export function keyHelp(type, labels, modifier = "Ctrl") {
  const name = (value) => labels[value] ?? value;
  return `Intro: ${name(nextLogicalType(type))} · Tab: ${name(tabType(type))} · ${modifier}+0…9: tipo de bloque`;
}

// En la app de escritorio llega Ctrl+número; en el navegador Chrome se queda Ctrl+1…8, así que se enseña Alt+número (que
// vale en los dos sitios).
export const isDesktopApp = () => typeof navigator !== "undefined" && /Electron/i.test(navigator.userAgent);
export const shortcutModifier = () => (isDesktopApp() ? "Ctrl" : "Alt");

// Los tipos de bloque con su número (Ctrl+0…6), en el orden de la columna de Propiedades.
export const NUMBERED_TYPES = ["scene-heading", "action", "character", "dialogue", "parenthetical", "transition", "shot", "lyrics"];
export const typeForDigit = (digit) => NUMBERED_TYPES[Number(digit)] ?? null;
