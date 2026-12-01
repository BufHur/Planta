// Línea de tiempo de la historia: el orden del guion frente al orden de la historia (día de ficción y momento del día).
// Puro: no toca la pantalla. modules.TRAMA.timeline = { order: { [idEscena]: n }, notFlashback: [idEscena] }
// El día de ficción es `storyDay` del encabezado (el mismo campo que el panel «Escena activa» y que lee SET).
// Ordenar dentro de un mismo día y momento solo cambia `order`: no mueve nada en el guion.

export const TIME_OF_DAY = ["Madrugada", "Amanecer", "Mañana", "Mediodía", "Día", "Tarde", "Atardecer", "Noche", "Medianoche"];

const plain = (value) => String(value ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// Posición del momento del día en la lista (0 a 8). Si no se reconoce, «Día». «Más tarde» se trata aparte.
export function timeRank(time) {
  const value = plain(time);
  const found = TIME_OF_DAY.findIndex((name) => value.includes(plain(name)));
  if (found < 0) return TIME_OF_DAY.indexOf("Día");
  // «mediodia» contiene «dia»: se prefiere la coincidencia más larga
  const longest = TIME_OF_DAY.map((name, index) => ({ name, index })).filter(({ name }) => value.includes(plain(name))).sort((a, b) => b.name.length - a.name.length)[0];
  return longest.index;
}

export const isLater = (time) => /mas tarde/.test(plain(time));

// El día de ficción como número (puede ser 0 o negativo); null si no hay o no es un número.
export function dayNumber(storyDay) {
  const text = String(storyDay ?? "").trim().replace(",", ".");
  if (!text) return null;
  const value = Number(text.replace(/^dia\s*/i, ""));
  return Number.isFinite(value) ? value : null;
}

export function emptyTimeline() {
  return { order: {}, notFlashback: [] };
}

export function isEmptyTimeline(timeline) {
  return !timeline || (!Object.keys(timeline.order ?? {}).length && !(timeline.notFlashback ?? []).length);
}

export function sanitizeTimeline(raw) {
  const base = emptyTimeline();
  if (!raw || typeof raw !== "object") return base;
  const order = {};
  if (raw.order && typeof raw.order === "object" && !Array.isArray(raw.order)) {
    Object.entries(raw.order).forEach(([id, n]) => {
      if (id && Number.isFinite(n)) order[id] = n;
    });
  }
  const notFlashback = Array.isArray(raw.notFlashback) ? [...new Set(raw.notFlashback.filter((id) => typeof id === "string" && id))] : [];
  return { order, notFlashback };
}

// La línea de tiempo. scenes: [{ id, storyDay, time }] en el orden del guion.
// Devuelve:
//   script: las escenas con día, en el orden del guion;
//   story: esas mismas en el orden de la historia (día, momento, orden fijado a mano y, si no, orden del guion);
//   noDay: las que no tienen día de ficción;
//   days: [{ day, scenes: [id…] }] en orden;
//   crossings: [[a, b]] parejas de escenas que se cruzan (el guion y la historia las ordenan al revés);
//   flashbacks: ids de las escenas que vuelven atrás en el tiempo (salvo las que se quitaron con notFlashback).
export function buildTimeline(scenes, timeline = emptyTimeline()) {
  const withIndex = scenes.map((scene, index) => ({ ...scene, index }));
  const noDay = withIndex.filter((scene) => dayNumber(scene.storyDay) === null).map((scene) => scene.id);
  let previous = null;
  const dated = [];
  withIndex.forEach((scene) => {
    const day = dayNumber(scene.storyDay);
    if (day === null) {
      previous = null;
      return;
    }
    // «Más tarde» va justo después de la escena anterior del mismo día.
    const sameDay = previous && previous.day === day;
    const rank = isLater(scene.time) && sameDay ? previous.rank + 0.01 : timeRank(scene.time);
    const entry = { id: scene.id, index: scene.index, day, rank, storyDay: scene.storyDay, time: scene.time };
    dated.push(entry);
    previous = entry;
  });
  const manual = (entry) => timeline.order?.[entry.id];
  const story = [...dated].sort((a, b) => {
    if (a.day !== b.day) return a.day - b.day;
    const rankA = Math.floor(a.rank);
    const rankB = Math.floor(b.rank);
    if (rankA !== rankB) return rankA - rankB;
    const x = manual(a);
    const y = manual(b);
    if (x !== undefined && y !== undefined && x !== y) return x - y;
    return a.rank - b.rank || a.index - b.index;
  });
  const position = new Map(story.map((entry, index) => [entry.id, index]));
  const crossings = [];
  for (let i = 0; i < dated.length; i += 1) {
    for (let j = i + 1; j < dated.length; j += 1) {
      if (position.get(dated[i].id) > position.get(dated[j].id)) crossings.push([dated[i].id, dated[j].id]);
    }
  }
  // Vuelve atrás: su sitio en la historia es anterior al de alguna escena que el guion cuenta antes.
  const notFlashback = new Set(timeline.notFlashback ?? []);
  const flashbacks = [];
  let furthest = -1;
  dated.forEach((entry) => {
    const at = position.get(entry.id);
    if (at < furthest && !notFlashback.has(entry.id)) flashbacks.push(entry.id);
    furthest = Math.max(furthest, at);
  });
  const days = [];
  story.forEach((entry) => {
    const last = days.at(-1);
    if (last && last.day === entry.day) last.scenes.push(entry.id);
    else days.push({ day: entry.day, scenes: [entry.id] });
  });
  return { script: dated.map((entry) => entry.id), story: story.map((entry) => entry.id), noDay, days, crossings, flashbacks };
}

// El grupo de escenas que comparten día y momento con una (las que se pueden reordenar entre sí), en el orden actual.
function groupOf(scenes, sceneId, timeline) {
  const built = buildTimeline(scenes, timeline);
  const byId = new Map(scenes.map((scene) => [scene.id, scene]));
  const target = byId.get(sceneId);
  if (!target || !built.story.includes(sceneId)) return { built, group: [] };
  const day = dayNumber(target.storyDay);
  const rank = Math.floor(timeRank(target.time));
  const group = built.story.filter((id) => {
    const scene = byId.get(id);
    return dayNumber(scene.storyDay) === day && Math.floor(timeRank(scene.time)) === rank;
  });
  return { built, group };
}

// «Antes · Después»: mueve una escena una posición dentro de su día y momento. No cambia nada del guion.
// Devuelve la línea de tiempo nueva, o la misma si no se puede mover.
export function moveInStory(scenes, timeline, sceneId, direction) {
  const { group } = groupOf(scenes, sceneId, timeline);
  const at = group.indexOf(sceneId);
  const to = at + (direction < 0 ? -1 : 1);
  if (at < 0 || to < 0 || to >= group.length) return timeline;
  const next = [...group];
  [next[at], next[to]] = [next[to], next[at]];
  const order = { ...(timeline.order ?? {}) };
  next.forEach((id, index) => { order[id] = index; });
  return { ...timeline, order };
}

// ¿Se puede mover antes / después? (para activar o no los botones)
export function canMoveInStory(scenes, timeline, sceneId) {
  const { group } = groupOf(scenes, sceneId, timeline);
  const at = group.indexOf(sceneId);
  return { before: at > 0, after: at >= 0 && at < group.length - 1 };
}

// Quita (o devuelve) la etiqueta «Flashback» de una escena.
export function setFlashback(timeline, sceneId, isFlashback) {
  const rest = (timeline.notFlashback ?? []).filter((id) => id !== sceneId);
  return { ...timeline, notFlashback: isFlashback ? rest : [...rest, sceneId] };
}
