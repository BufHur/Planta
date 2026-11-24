// SET y el archivo de proyecto común, «La cena.mordi» (docs/ARCHIVO-DE-PROYECTO.md).
//
// El archivo es el proyecto v2: obra, secuencias, escenas y localizaciones van en lo común, y
// lo propio de SET (escenarios, plantas e imágenes) en modules.SET. Dentro de SET se sigue
// trabajando con el proyecto de siempre: este módulo traduce al abrir y al guardar. Los
// .set.json anteriores se abren aquí y, al guardar, pasan a ser .mordi.
import { ProjectFileError, inspectTarget, projectFileName, readProjectFile, writeProjectFile } from "../../../core/shared-data/projectFile.js";
import { mergeOwnModule } from "../../../core/shared-data/mergeModule.js";
import { canEdit, importModuleData, nameKey } from "../../../core/shared-data/studioProject.js";
import { shotListRows } from "./equipment.js";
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
  return openStudioProject(studio, readOnly);
}

// El proyecto común (del archivo o del almacén de la aplicación única) montado como proyecto de SET.
export function openStudioProject(studio, readOnly = false) {
  const { [MODULE]: saved, ...otherModules } = studio.modules;
  const built = workspaceForStudio({ ...studio, modules: otherModules }, saved);
  const opened = { ...built, plans: renameFiguresByAlias(built.plans, studio.characters) };
  const { workspace, active } = activatePlan(opened, opened.activePlanId);
  const project = normalizeOrExplain({
    version: saved?.version,
    scene: saved?.scene ?? (studio.work.title || undefined),
    ...active,
    workspace,
  });
  return { project, readOnly, legacy: false, baseWork: project.workspace.studio.work };
}

// Guion técnico publicado: cada cámara de cada planta es un plano de su escena (shots, de SET),
// para que ORDEN sume sus tiempos. La referencia une planta y cámara, porque al duplicar una
// escena sus cámaras pueden conservar el id.
export function shotsOf(workspace) {
  return workspace.plans.flatMap((plan) => {
    const scene = workspace.studio.scenes.find((item) => item.id === plan.sceneId);
    if (!scene) return [];
    const set = workspace.sets.find((item) => item.locationId === scene.locationId);
    return shotListRows([...(set?.objects ?? []), ...plan.objects], plan.actionAxes).map((row, order) => ({
      ref: `${plan.id}:${row.id}`,
      sceneId: plan.sceneId,
      number: row.number,
      description: row.description,
      size: row.size,
      angle: [row.cameraAngle, row.height ? `altura ${row.height.toLowerCase()}` : ""].filter(Boolean).join(" · "),
      movement: row.movement,
      equipment: row.equipment,
      lens: `${row.focal} mm`,
      fps: row.fps,
      sound: row.sound,
      setupMinutes: row.setupMinutes,
      shootMinutes: row.shootMinutes,
      order,
    }));
  });
}

// Una figura que aún se llama «Personaje 1» (el nombre automático) no tiene nombre propio: no es
// un personaje del proyecto hasta que la persona le pone nombre (si no, se colaría en el reparto).
const AUTOMATIC_PERSON = /^personaje\s*\d*$/i;
const personName = (object) => {
  const name = object.type === "person" ? String(object.name ?? "").trim() : "";
  return AUTOMATIC_PERSON.test(name) ? "" : name;
};

// Personajes publicados: cada figura con nombre es un personaje del proyecto. Si ya existe uno
// con ese nombre (de TRAMA, o de SET de antes) se enlaza; si no, SET lo crea como provisional.
// Renombrar una figura renombra su personaje provisional (conserva el id para ORDEN): se
// reconoce porque queda justo un provisional de SET sin figura y justo un nombre nuevo. Un
// provisional de SET que ya no tiene figura queda como desaparecido. Las escenas que son de
// SET reciben los personajes de su planta; las de TRAMA ya los traen de su guion.
export function linkCharacters(studio, workspace) {
  const active = studio.characters.filter((character) => character.status !== "missing");
  const known = new Set(active.map((character) => nameKey(character.name)));
  // Si TRAMA renombró a un personaje (el nombre anterior queda en aliases) y la figura aún se
  // llama como antes, es ese personaje: no se crea uno duplicado.
  const byAlias = new Map();
  active.forEach((character) => (character.aliases ?? []).forEach((alias) => {
    const key = nameKey(alias);
    if (key && !known.has(key) && !byAlias.has(key)) byAlias.set(key, character.name);
  }));
  const canonical = (name) => byAlias.get(nameKey(name)) ?? name;
  const names = new Map();
  workspace.plans.forEach((plan) => plan.objects.map(personName).filter(Boolean).map(canonical).forEach((name) => {
    if (!names.has(nameKey(name))) names.set(nameKey(name), name);
  }));
  const own = (character) => character.provisional && character.origin?.module === MODULE;
  const orphans = active.filter((character) => own(character) && !names.has(nameKey(character.name)));
  const added = [...names.keys()].filter((key) => !known.has(key));
  let characters = studio.characters;
  if (orphans.length === 1 && added.length === 1) {
    characters = characters.map((character) => (character.id === orphans[0].id
      ? { ...character, name: names.get(added[0]), origin: { module: MODULE, ref: `name:${added[0]}` } }
      : character));
  }
  const { project, refs } = importModuleData({ ...studio, characters }, MODULE, {
    characters: [...names].map(([key, name]) => ({ ref: `name:${key}`, name })),
  });
  const idOf = (name) => refs.characters[`name:${nameKey(name)}`];
  const used = new Set(Object.values(refs.characters));
  return {
    ...project,
    characters: project.characters.map((character) => (own(character) && !used.has(character.id) && character.status !== "missing"
      ? { ...character, status: "missing" }
      : character)),
    scenes: project.scenes.map((scene) => {
      const plan = workspace.plans.find((item) => item.sceneId === scene.id);
      if (!plan || !canEdit("scenes", scene, MODULE)) return scene;
      return { ...scene, characterIds: [...new Set(plan.objects.map(personName).filter(Boolean).map(canonical).map(idOf))] };
    }),
  };
}

// El proyecto común con lo de SET dentro, a partir de la copia de trabajo. Planos y personajes
// se cotejan con los del disco (`disk`, al guardar encima) para que conserven su id: ORDEN los
// referencia, y los que ya no están quedan como desaparecidos.
export function studioFromProject(project, disk = null) {
  const workspace = commitWorkspace(project.workspace, project);
  const { activePlanId, plans, sets, continuity } = workspace;
  const base = { ...workspace.studio, shots: disk?.shots ?? workspace.studio.shots, characters: disk?.characters ?? workspace.studio.characters };
  const studio = linkCharacters(importModuleData(base, MODULE, { shots: shotsOf(workspace) }).project, workspace);
  return { ...studio, modules: { ...studio.modules, [MODULE]: { version: PROJECT_VERSION, scene: project.scene, activePlanId, plans, sets, continuity } } };
}

// Archivo nuevo.
export function newProjectText(project, options = {}) {
  return writeProjectFile(studioFromProject(project), { app: MODULE, ...options });
}

// Guardar encima: se parte de lo que hay ahora en el disco y solo se cambia lo de SET.
export function saveOverProjectText(diskText, project, baseWork, options = {}) {
  const { project: disk, readOnly } = readProjectFile(diskText);
  if (readOnly) throw new ProjectFileError("Este proyecto se guardó con una versión más nueva. Actualiza SET para guardar en él.");
  return writeProjectFile(mergeOwnModule(disk, studioFromProject(project, disk), MODULE, { baseWork }), { app: MODULE, ...options });
}

// Regla al escribir en un archivo (docs/ARCHIVO-DE-PROYECTO.md): leer siempre antes de escribir.
// - archivo nuevo o vacío → "new": se escribe la copia tal cual;
// - mismo proyecto → "merge": se fusiona solo lo de SET con lo que hay en el disco;
// - otro proyecto (o algo que no es un proyecto) → "other": hay que preguntar; `text` es lo que
//   se escribiría si la persona acepta sustituirlo;
// - proyecto de una versión más nueva → "readonly": no se escribe.
export function writePlan(diskText, project, baseWork, options = {}) {
  const target = inspectTarget(diskText, project.workspace.studio.id);
  if (!target.exists) return { kind: "new", text: newProjectText(project, options) };
  if (target.otherProject) {
    return { kind: "other", title: target.project?.work?.title ?? "", notAProject: Boolean(target.notAProject), text: newProjectText(project, options) };
  }
  if (target.readOnly) return { kind: "readonly" };
  return { kind: "merge", text: saveOverProjectText(diskText, project, baseWork, options) };
}

// «La cena.mordi»; sin título de obra, el nombre de la planta.
export function projectFilenameFor(project) {
  const studio = project.workspace.studio;
  return projectFileName({ work: { title: studio.work.title || project.scene } });
}

// TRAMA renombra a un personaje conservando su id y guardando el nombre anterior en `aliases`
// (LUCIA → LUCÍA MARTÍN, aliases ["LUCIA"]). La figura de la planta que se llamaba como un alias
// toma el nombre del personaje, así que renombrar en TRAMA llega a la planta sin crear un
// personaje duplicado. Si el nombre de la figura ya es el de otro personaje, no se toca.
export function renameFiguresByAlias(plans, characters) {
  const active = characters.filter((character) => character.status !== "missing");
  const current = new Set(active.map((character) => nameKey(character.name)));
  const byAlias = new Map();
  active.forEach((character) => (character.aliases ?? []).forEach((alias) => {
    const key = nameKey(alias);
    if (key && !current.has(key) && !byAlias.has(key)) byAlias.set(key, character.name);
  }));
  if (!byAlias.size) return plans;
  return plans.map((plan) => {
    if (!plan.objects.some((object) => byAlias.has(nameKey(personName(object))))) return plan;
    return { ...plan, objects: plan.objects.map((object) => {
      const name = byAlias.get(nameKey(personName(object)));
      return name ? { ...object, name } : object;
    }) };
  });
}

// Modo incrustado: guardar en el almacén común solo lo de SET sobre lo que haya ahora allí.
export function mergeIntoStore(stored, project, baseWork = null) {
  const local = studioFromProject(project, stored ?? null);
  return stored ? mergeOwnModule(stored, local, MODULE, { baseWork }) : local;
}
