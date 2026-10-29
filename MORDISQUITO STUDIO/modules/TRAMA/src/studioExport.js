import {
  createCharacterId,
  createLocationId,
  createSceneId,
  createStudioProject,
} from "../../../core/shared-data/studioProjectSchema.js";
import {
  deriveCharacters,
  deriveScenes,
  parseSceneHeading,
} from "./screenplayRules.js";

export function buildStudioProjectFromTrama(blocks, title) {
  const scenes = deriveStudioScenes(blocks);
  const characters = deriveStudioCharacters(blocks, scenes);
  const locations = deriveStudioLocations(scenes);

  return createStudioProject({
    sourceModule: "TRAMA",
    title,
    scenes,
    characters,
    locations,
    screenplay: {
      blocks: blocks.map((block) => ({
        id: block.id,
        type: block.type,
        text: block.text,
      })),
    },
  });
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

function deriveStudioScenes(blocks) {
  const tramaScenes = deriveScenes(blocks);
  return tramaScenes.map((scene) => {
    const parsed = parseSceneHeading(scene.title);
    const sceneId = createSceneId(scene.number);
    const characterIds = scene.characters.map((name) => createCharacterId(name));
    return {
      id: sceneId,
      number: scene.number,
      heading: scene.title,
      setting: parsed.setting || "",
      locationId: createLocationId(parsed.location || scene.location),
      locationName: parsed.location || scene.location,
      timeOfDay: parsed.time || scene.time,
      characterIds,
      summary: firstActionAfterScene(blocks, scene.id),
      source: {
        module: "TRAMA",
        blockId: scene.id,
      },
    };
  });
}

function deriveStudioCharacters(blocks, scenes) {
  const sceneIdsByCharacter = new Map();

  scenes.forEach((scene) => {
    scene.characterIds.forEach((characterId) => {
      if (!sceneIdsByCharacter.has(characterId)) {
        sceneIdsByCharacter.set(characterId, new Set());
      }
      sceneIdsByCharacter.get(characterId).add(scene.id);
    });
  });

  return deriveCharacters(blocks).map((character) => {
    const id = createCharacterId(character.name);
    return {
      id,
      name: character.name,
      sceneIds: Array.from(sceneIdsByCharacter.get(id) || []),
      dialogueBlocks: character.count,
    };
  });
}

function deriveStudioLocations(scenes) {
  const locations = new Map();

  scenes.forEach((scene) => {
    if (!scene.locationName) return;
    const id = scene.locationId;
    if (!locations.has(id)) {
      locations.set(id, {
        id,
        name: scene.locationName,
        sceneIds: [],
        settingTypes: new Set(),
      });
    }
    const location = locations.get(id);
    location.sceneIds.push(scene.id);
    if (scene.setting) location.settingTypes.add(scene.setting);
  });

  return Array.from(locations.values()).map((location) => ({
    ...location,
    settingTypes: Array.from(location.settingTypes),
  }));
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
