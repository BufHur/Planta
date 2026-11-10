// SET y el archivo de proyecto común, «La cena.mordi» (docs/ARCHIVO-DE-PROYECTO.md).
//
// El archivo es el proyecto v2: obra, secuencias, escenas y localizaciones van en lo común, y
// lo propio de SET (escenarios, plantas e imágenes) en modules.SET. Dentro de SET se sigue
// trabajando con el proyecto de siempre: este módulo traduce al abrir y al guardar. Los
// .set.json anteriores se abren aquí y, al guardar, pasan a ser .mordi.
import { ProjectFileError, projectFileName, readProjectFile, writeProjectFile } from "../../../core/shared-data/projectFile.js";
import { mergeOwnModule } from "../../../core/shared-data/mergeModule.js";
import { PROJECT_VERSION, normalizeProject } from "./projectModel.js";
import { activatePlan, commitWorkspace, workspaceForStudio } from "./workspace.js";

const MODULE = "SET";

function normalizeOrExplain(data) {
  try {
    return normalizeProject(data);
  } catch (error) {
    throw new ProjectFileError(error.message);
  }
}

function parse(text) {
  try {
    return JSON.parse(String(text ?? "").replace(/^﻿/, ""));
  } catch {
    return null; // readProjectFile explica que el archivo está dañado.
  }
}

// Abre el texto de un archivo. `legacy`: era un archivo antiguo de SET, que no se sobrescribe
// (al guardar se crea un .mordi). `baseWork` es la obra tal como se leyó, para que al guardar
// solo se escriba lo que SET haya cambiado.
export function openProjectText(text) {
  const data = parse(text);
  if (Array.isArray(data) || Array.isArray(data?.objects)) {
    return { project: normalizeOrExplain(data), readOnly: false, legacy: true, baseWork: null };
  }
  const { project: studio, readOnly } = readProjectFile(text);
  const { [MODULE]: saved, ...otherModules } = studio.modules;
  const opened = workspaceForStudio({ ...studio, modules: otherModules }, saved);
  const { workspace, active } = activatePlan(opened, opened.activePlanId);
  const project = normalizeOrExplain({
    version: saved?.version,
    scene: saved?.scene ?? (studio.work.title || undefined),
    ...active,
    workspace,
  });
  return { project, readOnly, legacy: false, baseWork: project.workspace.studio.work };
}

// El proyecto común con lo de SET dentro, a partir de la copia de trabajo.
export function studioFromProject(project) {
  const { studio, activePlanId, plans, sets } = commitWorkspace(project.workspace, project);
  return { ...studio, modules: { ...studio.modules, [MODULE]: { version: PROJECT_VERSION, scene: project.scene, activePlanId, plans, sets } } };
}

// Archivo nuevo.
export function newProjectText(project, options = {}) {
  return writeProjectFile(studioFromProject(project), { app: MODULE, ...options });
}

// Guardar encima: se parte de lo que hay ahora en el disco y solo se cambia lo de SET.
export function saveOverProjectText(diskText, project, baseWork, options = {}) {
  const { project: disk, readOnly } = readProjectFile(diskText);
  if (readOnly) throw new ProjectFileError("Este proyecto se guardó con una versión más nueva. Actualiza SET para guardar en él.");
  return writeProjectFile(mergeOwnModule(disk, studioFromProject(project), MODULE, { baseWork }), { app: MODULE, ...options });
}

// «La cena.mordi»; sin título de obra, el nombre de la planta.
export function projectFilenameFor(project) {
  const studio = project.workspace.studio;
  return projectFileName({ work: { title: studio.work.title || project.scene } });
}
