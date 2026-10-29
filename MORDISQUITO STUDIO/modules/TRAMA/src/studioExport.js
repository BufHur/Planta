import {
  createStudioProject,
  importModuleData,
  nameKey,
} from "../../../core/shared-data/studioProject.js";
import {
  deriveCharacters,
  deriveScenes,
  parseSceneHeading,
} from "./screenplayRules.js";

// Datos del guion para el contrato común v2. TRAMA es dueña de secuencias, escenas,
// personajes y localizaciones; las refs son las suyas (id de bloque para las escenas y el
// nombre normalizado para personajes y localizaciones) y el contrato les da ids estables.
// TRAMA aún no marca secuencias: cada escena abre una secuencia provisional con su número y
// la letra A, que se sustituirá cuando el editor las distinga.
export function tramaStudioData(blocks, title) {
  const scenes = deriveScenes(blocks);
  const locations = new Map();
  const studioScenes = scenes.map((scene) => {
    const parsed = parseSceneHeading(scene.title);
    const locationName = parsed.location || scene.location;
    if (locationName) {
      const key = nameKey(locationName);
      if (!locations.has(key)) locations.set(key, { ref: key, name: locationName, settingTypes: new Set() });
      if (parsed.setting) locations.get(key).settingTypes.add(parsed.setting);
    }
    return {
      ref: scene.id,
      sequenceRef: `sequence-${scene.id}`,
      letter: "A",
      heading: scene.title,
      locationRef: locationName ? nameKey(locationName) : null,
      intExt: parsed.setting || "",
      timeOfDay: parsed.time || scene.time || "",
      characterRefs: scene.characters.map((name) => nameKey(name)),
      summary: firstActionAfterScene(blocks, scene.id),
    };
  });
  return {
    work: { title },
    sequences: scenes.map((scene, index) => ({ ref: `sequence-${scene.id}`, number: String(scene.number), order: index, provisional: true })),
    characters: deriveCharacters(blocks).map((character) => ({ ref: nameKey(character.name), name: character.name })),
    locations: [...locations.values()].map((location) => ({ ...location, settingTypes: [...location.settingTypes] })),
    scenes: studioScenes,
    data: {
      screenplay: {
        blocks: blocks.map((block) => ({ id: block.id, type: block.type, text: block.text })),
      },
    },
  };
}

// Proyecto común con el guion. Si se pasa un proyecto existente, el guion se reimporta en
// él sin perder lo de otros módulos (plantas de SET, fichas de la biblia, días de ORDEN).
export function buildStudioProjectFromTrama(blocks, title, project = createStudioProject({ title, createdBy: "TRAMA" })) {
  return importModuleData(project, "TRAMA", tramaStudioData(blocks, title)).project;
}

export function downloadStudioProjectJson(blocks, title) {
  const payload = buildStudioProjectFromTrama(blocks, title);
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${title || "proyecto"}-mordisquito-studio.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function firstActionAfterScene(blocks, sceneBlockId) {
  const sceneIndex = blocks.findIndex((block) => block.id === sceneBlockId);
  if (sceneIndex === -1) return "";
  const nextSceneIndex = blocks.findIndex(
    (block, index) => index > sceneIndex && block.type === "scene-heading",
  );
  const endIndex = nextSceneIndex === -1 ? blocks.length : nextSceneIndex;
  const action = blocks
    .slice(sceneIndex + 1, endIndex)
    .find((block) => block.type === "action" && block.text.trim());
  return action?.text.trim() || "";
}
