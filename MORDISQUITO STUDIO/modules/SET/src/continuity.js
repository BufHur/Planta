// Continuidad (raccord) dentro de SET: docs/RACCORD-EN-SET.md.
//
// Todo vive en modules.SET.continuity (SET es la única que lo escribe) y se enlaza por id,
// nunca por nombre. Este módulo no toca la interfaz: son funciones puras para que se puedan
// probar. SET sugiere y avisa; la persona decide.
//
//   continuity = {
//     scenes: { [sceneId]: { notes, characters: { [characterId]: ficha }, props: [...], shots: { [shotRef]: {...} }, accepted: [clave] } },
//     assets: { [assetId]: "data:image/jpeg;base64,…" },
//   }
import { createId, sceneLabel } from "../../../core/shared-data/studioProject.js";

export const MAX_PROJECT_BYTES = 20 * 1024 * 1024;

export const emptyContinuity = () => ({ scenes: {}, assets: {} });

const text = (value) => String(value ?? "").trim();
const list = (value) => (Array.isArray(value) ? value : []);

export const emptyCharacter = () => ({ wardrobe: "", hair: "", makeup: "", props: "", state: "", photos: [], sameAs: null });
export const emptySceneData = () => ({ notes: "", characters: {}, props: [], shots: {}, accepted: [] });

function normalizeCharacter(input) {
  const base = emptyCharacter();
  return {
    wardrobe: String(input?.wardrobe ?? base.wardrobe),
    hair: String(input?.hair ?? base.hair),
    makeup: String(input?.makeup ?? base.makeup),
    props: String(input?.props ?? base.props),
    state: String(input?.state ?? base.state),
    photos: list(input?.photos).filter((id) => typeof id === "string"),
    sameAs: typeof input?.sameAs === "string" && input.sameAs ? input.sameAs : null,
  };
}

function normalizeScene(input) {
  return {
    notes: String(input?.notes ?? ""),
    characters: Object.fromEntries(Object.entries(input?.characters ?? {}).map(([id, ficha]) => [id, normalizeCharacter(ficha)])),
    props: list(input?.props).map((prop) => ({
      id: typeof prop?.id === "string" && prop.id ? prop.id : createId("prp"),
      objectId: typeof prop?.objectId === "string" && prop.objectId ? prop.objectId : null,
      name: String(prop?.name ?? ""),
      start: String(prop?.start ?? ""),
      end: String(prop?.end ?? ""),
    })),
    shots: Object.fromEntries(Object.entries(input?.shots ?? {}).map(([ref, shot]) => [ref, { notes: String(shot?.notes ?? ""), photos: list(shot?.photos).filter((id) => typeof id === "string") }])),
    accepted: list(input?.accepted).filter((key) => typeof key === "string"),
  };
}

export function normalizeContinuity(input) {
  if (!input || typeof input !== "object") return emptyContinuity();
  return {
    scenes: Object.fromEntries(Object.entries(input.scenes ?? {}).map(([id, data]) => [id, normalizeScene(data)])),
    assets: Object.fromEntries(Object.entries(input.assets ?? {}).filter(([, value]) => typeof value === "string")),
  };
}

export const sceneData = (continuity, sceneId) => continuity?.scenes?.[sceneId] ?? emptySceneData();
export const characterData = (continuity, sceneId, characterId) => sceneData(continuity, sceneId).characters[characterId] ?? emptyCharacter();

export function patchScene(continuity, sceneId, patch) {
  const current = sceneData(continuity, sceneId);
  const next = typeof patch === "function" ? patch(current) : { ...current, ...patch };
  return { ...continuity, scenes: { ...continuity.scenes, [sceneId]: next } };
}

export function patchCharacter(continuity, sceneId, characterId, patch) {
  return patchScene(continuity, sceneId, (scene) => ({
    ...scene,
    characters: { ...scene.characters, [characterId]: { ...(scene.characters[characterId] ?? emptyCharacter()), ...patch } },
  }));
}

export const hasContent = (ficha) => Boolean(ficha && (text(ficha.wardrobe) || text(ficha.hair) || text(ficha.makeup) || text(ficha.props) || text(ficha.state) || ficha.photos?.length));

// Orden de la historia: secuencia, escena y letra (como el guion).
function storyKey(studio, scene) {
  const sequence = studio.sequences.find((item) => item.id === scene.sequenceId);
  return [sequence?.order ?? 0, Number.parseFloat(sequence?.number) || 0, scene.order ?? 0, text(scene.letter)];
}
export function storyOrder(studio) {
  const compare = (a, b) => {
    const left = storyKey(studio, a);
    const right = storyKey(studio, b);
    for (let i = 0; i < left.length; i += 1) {
      if (left[i] < right[i]) return -1;
      if (left[i] > right[i]) return 1;
    }
    return 0;
  };
  return studio.scenes.filter((scene) => scene.status !== "missing").slice().sort(compare);
}

export const sceneName = (studio, scene) => {
  const label = sceneLabel(studio, scene, "production");
  return label ? `ESC. ${label}` : "Escena sin numerar";
};

// Otras escenas del mismo día de ficción en las que sale el personaje: de ahí se puede copiar
// («Igual que en…»). Sin día de ficción no se ofrece nada: no hay forma de saber que son seguidas.
export function copySources(studio, continuity, sceneId, characterId) {
  const scene = studio.scenes.find((item) => item.id === sceneId);
  const day = text(scene?.storyDay);
  if (!day) return [];
  return storyOrder(studio).filter((other) => other.id !== sceneId
    && text(other.storyDay) === day
    && other.characterIds.includes(characterId)
    && hasContent(characterData(continuity, other.id, characterId)));
}

// «Igual que en…»: copia la ficha (las fotos se comparten por id) y deja anotado de dónde viene.
export function copyCharacter(continuity, toSceneId, characterId, fromSceneId) {
  const source = characterData(continuity, fromSceneId, characterId);
  return patchCharacter(continuity, toSceneId, characterId, { ...source, photos: [...source.photos], sameAs: fromSceneId });
}

// Vestuario, peluquería y maquillaje que el desglose de ORDEN ya tiene para el personaje en la
// escena. Solo lectura: se ofrece como sugerencia.
export function ordenSuggestions(studio, sceneId, characterId) {
  const elements = studio.modules?.ORDEN?.scenes?.[sceneId]?.elements;
  const forCharacter = (categories) => list(elements)
    .filter((element) => categories.includes(element?.category) && element.characterId === characterId && text(element.name))
    .map((element) => text(element.name));
  return { wardrobe: forCharacter(["wardrobe"]), makeup: forCharacter(["makeup", "hair"]) };
}

// ---- Fotos -------------------------------------------------------------------------------

export function addAsset(continuity, dataUrl) {
  const id = createId("img");
  return { continuity: { ...continuity, assets: { ...continuity.assets, [id]: dataUrl } }, id };
}

function usedAssets(continuity) {
  const used = new Set();
  Object.values(continuity.scenes).forEach((scene) => {
    Object.values(scene.characters).forEach((ficha) => ficha.photos.forEach((id) => used.add(id)));
    Object.values(scene.shots).forEach((shot) => shot.photos.forEach((id) => used.add(id)));
  });
  return used;
}

// Quita las fotos que ya no usa nadie (al borrar una foto o una ficha).
export function pruneAssets(continuity) {
  const used = usedAssets(continuity);
  return { ...continuity, assets: Object.fromEntries(Object.entries(continuity.assets).filter(([id]) => used.has(id))) };
}

export const continuityBytes = (continuity) => Object.values(continuity?.assets ?? {}).reduce((sum, value) => sum + value.length, 0);
export const overBudget = (continuity) => continuityBytes(continuity) > MAX_PROJECT_BYTES;

// ---- Atrezo de la escena -----------------------------------------------------------------

// Objetos de la planta (atrezo) que aún no están en la lista de continuidad de la escena.
export function missingPlanProps(continuity, sceneId, objects) {
  const listed = new Set(sceneData(continuity, sceneId).props.map((prop) => prop.objectId).filter(Boolean));
  return list(objects).filter((object) => object?.type === "prop" && object.visible !== false && !listed.has(object.id));
}

// Trae a la lista los objetos de la planta, cada uno enlazado por id (renombrarlo en la planta
// no rompe el enlace: el nombre de la lista es suyo).
export function addPlanProps(continuity, sceneId, objects) {
  const missing = missingPlanProps(continuity, sceneId, objects);
  if (!missing.length) return continuity;
  return patchScene(continuity, sceneId, (scene) => ({
    ...scene,
    props: [...scene.props, ...missing.map((object) => ({ id: createId("prp"), objectId: object.id, name: text(object.name) || "Objeto", start: "", end: "" }))],
  }));
}

export const addManualProp = (continuity, sceneId) => patchScene(continuity, sceneId, (scene) => ({
  ...scene,
  props: [...scene.props, { id: createId("prp"), objectId: null, name: "", start: "", end: "" }],
}));

export const patchProp = (continuity, sceneId, propId, patch) => patchScene(continuity, sceneId, (scene) => ({
  ...scene,
  props: scene.props.map((prop) => (prop.id === propId ? { ...prop, ...patch } : prop)),
}));

export const removeProp = (continuity, sceneId, propId) => patchScene(continuity, sceneId, (scene) => ({
  ...scene,
  props: scene.props.filter((prop) => prop.id !== propId),
}));

// Un objeto que ya no está en la planta sigue en la lista (la persona decide si lo quita).
export const propIsOnPlan = (prop, objects) => !prop.objectId || list(objects).some((object) => object.id === prop.objectId);

// ---- Por plano ----------------------------------------------------------------------------

// shotRef = el ref con el que SET publica el plano en shots del contrato: «planId:cameraId».
export const shotRefOf = (planId, cameraId) => `${planId}:${cameraId}`;
export const shotData = (continuity, sceneId, ref) => sceneData(continuity, sceneId).shots[ref] ?? { notes: "", photos: [] };

export const patchShot = (continuity, sceneId, ref, patch) => patchScene(continuity, sceneId, (scene) => ({
  ...scene,
  shots: { ...scene.shots, [ref]: { ...(scene.shots[ref] ?? { notes: "", photos: [] }), ...patch } },
}));

// ---- Avisos (sugerir, nunca bloquear) -----------------------------------------------------

const same = (a, b) => text(a).toLocaleLowerCase("es-ES") === text(b).toLocaleLowerCase("es-ES");

// Avisos de la escena. Cada uno tiene una clave estable (`key`) para poder darlo por bueno
// («cambio intencionado»); `accepted` dice si ya lo está.
// - wardrobe: mismo personaje, mismo día de ficción, la escena anterior donde sale en la historia
//   y vestuario distinto → «¿Seguro? En la 1A llevaba camisa azul».
// - missing: un personaje del guion de la escena sin ficha de continuidad (aviso suave).
export function continuityWarnings(studio, continuity, sceneId) {
  const scene = studio.scenes.find((item) => item.id === sceneId);
  if (!scene) return [];
  const data = sceneData(continuity, sceneId);
  const order = storyOrder(studio);
  const index = order.findIndex((item) => item.id === sceneId);
  const day = text(scene.storyDay);
  const warnings = [];
  (scene.characterIds ?? []).forEach((characterId) => {
    const character = studio.characters.find((item) => item.id === characterId);
    if (!character || character.status === "missing") return;
    const ficha = data.characters[characterId];
    if (!hasContent(ficha)) {
      warnings.push({ key: `missing:${characterId}`, kind: "missing", characterId, message: `${character.name} no tiene ficha de continuidad en esta escena.` });
      return;
    }
    if (!day || !text(ficha.wardrobe)) return;
    // Escena anterior en la historia donde sale el personaje y tiene vestuario anotado.
    const previous = order.slice(0, Math.max(index, 0)).reverse()
      .find((other) => other.characterIds.includes(characterId) && text(characterData(continuity, other.id, characterId).wardrobe));
    if (!previous || text(previous.storyDay) !== day) return;
    const before = characterData(continuity, previous.id, characterId).wardrobe;
    if (same(before, ficha.wardrobe)) return;
    warnings.push({
      key: `wardrobe:${previous.id}:${characterId}`,
      kind: "wardrobe",
      characterId,
      sceneId: previous.id,
      message: `¿Seguro? En la ${sceneName(studio, previous).replace(/^ESC\. /, "")} ${character.name} llevaba ${text(before)}.`,
    });
  });
  return warnings.map((warning) => ({ ...warning, accepted: data.accepted.includes(warning.key) }));
}

export const acceptWarning = (continuity, sceneId, key) => patchScene(continuity, sceneId, (scene) => ({
  ...scene,
  accepted: scene.accepted.includes(key) ? scene.accepted : [...scene.accepted, key],
}));

export const unacceptWarning = (continuity, sceneId, key) => patchScene(continuity, sceneId, (scene) => ({
  ...scene,
  accepted: scene.accepted.filter((item) => item !== key),
}));

// ---- Hoja de continuidad (datos para el PDF) -----------------------------------------------

// Escenas de un mismo día de ficción, en el orden de la historia (para el PDF «por día»).
export function scenesOfStoryDay(studio, sceneId) {
  const day = text(studio.scenes.find((item) => item.id === sceneId)?.storyDay);
  if (!day) return storyOrder(studio).filter((scene) => scene.id === sceneId);
  return storyOrder(studio).filter((scene) => text(scene.storyDay) === day);
}

// Una escena lista para dibujar en el PDF: solo texto y ids de foto, sin decidir el diseño.
// `shotRows`: los planos de la escena (cámaras) como los da shotListRows.
export function continuitySheet(studio, continuity, sceneId, { shotRows = [], planId = "" } = {}) {
  const scene = studio.scenes.find((item) => item.id === sceneId);
  const data = sceneData(continuity, sceneId);
  const location = studio.locations.find((item) => item.id === scene?.locationId);
  const warnings = continuityWarnings(studio, continuity, sceneId).filter((warning) => warning.kind === "wardrobe");
  return {
    sceneId,
    title: scene ? sceneName(studio, scene) : "Escena",
    subtitle: [scene?.storyDay ? `Día ${text(scene.storyDay)}` : "", [scene?.intExt, scene?.timeOfDay].filter(Boolean).join(" "), location?.name].filter(Boolean).join(" · "),
    notes: text(data.notes),
    characters: (scene?.characterIds ?? [])
      .map((id) => studio.characters.find((character) => character.id === id))
      .filter((character) => character && character.status !== "missing")
      .map((character) => {
        const ficha = characterData(continuity, sceneId, character.id);
        const from = ficha.sameAs ? studio.scenes.find((item) => item.id === ficha.sameAs) : null;
        return {
          name: character.name,
          sameAs: from ? sceneName(studio, from) : "",
          rows: [["Vestuario", ficha.wardrobe], ["Peinado", ficha.hair], ["Maquillaje", ficha.makeup], ["En las manos", ficha.props], ["Estado", ficha.state]].filter(([, value]) => text(value)),
          photos: ficha.photos.filter((id) => continuity.assets[id]),
          empty: !hasContent(ficha),
        };
      }),
    props: data.props.filter((prop) => text(prop.name) || text(prop.start) || text(prop.end)),
    shots: shotRows
      .map((row) => {
        const shot = data.shots[shotRefOf(planId, row.id)] ?? { notes: "", photos: [] };
        return { title: [row.number ? `Plano ${row.number}` : row.name, row.size].filter(Boolean).join(" · "), notes: text(shot.notes), photos: shot.photos.filter((id) => continuity.assets[id]) };
      })
      .filter((shot) => shot.notes || shot.photos.length),
    warnings: warnings.map((warning) => ({ message: warning.message, accepted: warning.accepted })),
  };
}
