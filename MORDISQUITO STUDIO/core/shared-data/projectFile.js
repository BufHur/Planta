// Archivo de proyecto de MORDISQUITO STUDIO: «Mi corto.mordi».
//
// Es el proyecto v2 tal cual, en JSON (UTF-8), en un solo archivo. Lo abren igual la Suite y
// cada app suelta, en web y en escritorio. Las imágenes van dentro (data URL) en el apartado de
// la app que las usa. Ver docs/ARCHIVO-DE-PROYECTO.md.

import { LEGACY_SCHEMA_V1, STUDIO_SCHEMA, STUDIO_SCHEMA_VERSION, importModuleData, normalizeStudioProject } from "./studioProject.js";

export const PROJECT_EXTENSION = ".mordi";
export const PROJECT_MIME = "application/x-mordi+json";
// Para los selectores de archivo: también se aceptan los .json y .mordisquito guardados hasta ahora.
export const PROJECT_FILE_TYPES = [{ description: "Proyecto de MORDISQUITO STUDIO", accept: { [PROJECT_MIME]: [PROJECT_EXTENSION, ".mordisquito", ".json"] } }];

export class ProjectFileError extends Error {}

// Lee el texto de un archivo. Devuelve el proyecto y si se puede guardar encima:
// un proyecto hecho con una versión más nueva se abre en solo lectura para no estropearlo.
export function readProjectFile(text) {
  let data;
  try {
    data = JSON.parse(String(text ?? "").replace(/^﻿/, ""));
  } catch {
    throw new ProjectFileError("El archivo está dañado o no es un proyecto de MORDISQUITO STUDIO.");
  }
  if (data?.schemaVersion === LEGACY_SCHEMA_V1) {
    return { project: normalizeStudioProject(data), readOnly: false, migrated: true };
  }
  if (data?.schema !== STUDIO_SCHEMA) {
    if (data?.workspace && data?.version) throw new ProjectFileError("Es un archivo de SET de una versión anterior: ábrelo en SET y guárdalo de nuevo.");
    throw new ProjectFileError("Este archivo no es un proyecto de MORDISQUITO STUDIO.");
  }
  const newer = Number(data.schemaVersion) > STUDIO_SCHEMA_VERSION;
  return { project: normalizeStudioProject(data), readOnly: newer, migrated: false };
}

// Texto para guardar. `app` es quien guarda («SET», «ORDEN»…), para saber de dónde viene.
export function writeProjectFile(project, { app = null, appVersion = null } = {}) {
  const savedWith = { app, appVersion, schemaVersion: STUDIO_SCHEMA_VERSION, at: new Date().toISOString() };
  return `${JSON.stringify({ ...normalizeStudioProject(project), savedWith }, null, 2)}\n`;
}

// Guardar sin pisar a nadie: se vuelve a leer el archivo del disco y solo se cambia lo de la
// app que guarda (sus datos compartidos y su apartado en `modules`).
export function saveIntoProjectFile(diskText, module, incoming, options = {}) {
  const { project, readOnly } = readProjectFile(diskText);
  if (readOnly) throw new ProjectFileError("Este proyecto se guardó con una versión más nueva. Actualiza la app para guardar en él.");
  const result = importModuleData(project, module, incoming);
  return { ...result, text: writeProjectFile(result.project, { app: module, ...options }) };
}

// Nombre de archivo a partir del título de la obra.
export function projectFileName(project) {
  const title = String(project?.work?.title ?? "").trim().replace(/[\\/:*?"<>|]+/g, "").replace(/\s+/g, " ");
  return `${title || "Proyecto"}${PROJECT_EXTENSION}`;
}

// Antes de escribir en un archivo que ya existe (B7 de la auditoría del 11-11): qué hay en él.
// - otherProject: es otro proyecto → preguntar antes de sustituirlo.
// - project: el del disco, para fusionar con mergeOwnModule (apps) en vez de escribir la copia
//   entera, que puede ser vieja (tras recargar la pestaña, o desde otro ordenador).
// Un archivo vacío o que no es un proyecto se trata como nuevo.
export function inspectTarget(diskText, projectId) {
  if (!String(diskText ?? "").trim()) return { exists: false, otherProject: false, project: null, readOnly: false };
  try {
    const { project, readOnly } = readProjectFile(diskText);
    return { exists: true, otherProject: project.id !== projectId, project, readOnly };
  } catch {
    return { exists: true, otherProject: true, project: null, readOnly: false, notAProject: true };
  }
}
