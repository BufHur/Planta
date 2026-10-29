export const STUDIO_PROJECT_SCHEMA_VERSION = "mordisquito-studio-project-v1";

export function createStudioProject({
  sourceModule,
  title,
  scenes = [],
  characters = [],
  locations = [],
  screenplay = null,
}) {
  return {
    schemaVersion: STUDIO_PROJECT_SCHEMA_VERSION,
    sourceModule,
    exportedAt: new Date().toISOString(),
    project: {
      title,
    },
    scenes,
    characters,
    locations,
    screenplay,
  };
}

export function createSceneId(number) {
  return `scene-${String(number).padStart(3, "0")}`;
}

export function createCharacterId(name) {
  return `character-${slugify(name)}`;
}

export function createLocationId(name) {
  return `location-${slugify(name)}`;
}

export function slugify(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

