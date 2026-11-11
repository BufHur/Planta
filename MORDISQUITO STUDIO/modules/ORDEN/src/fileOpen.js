import { contentSignature } from "../../../core/shared-data/fileMerge.js";

// Abrir y guardar el archivo de proyecto (.mordi) sin perder trabajo: decisiones que no dependen
// de la pantalla, para poder probarlas (auditoría 11-11, B7 y B8; docs/ARCHIVO-DE-PROYECTO.md).

const dateOf = (project) => {
  const value = project?.updatedAt ? new Date(project.updatedAt) : null;
  return value && !Number.isNaN(value.getTime())
    ? value.toLocaleString("es-ES", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })
    : "fecha desconocida";
};
const titleOf = (project) => project?.work?.title || "Sin título";

// B8 y X4: al abrir un archivo, ¿tiene este navegador una copia del mismo proyecto con cambios
// posteriores a los del archivo? Entonces hay que preguntar antes de sustituirla. Se compara el
// contenido y no solo la hora: el almacén pone la hora al guardar, así que reabrir el mismo
// archivo sin cambios no es una versión más reciente.
export function browserCopyIsNewer(local, fromFile) {
  return Boolean(local && fromFile && local.id === fromFile.id
    && String(local.updatedAt ?? "") > String(fromFile.updatedAt ?? "")
    && contentSignature(local) !== contentSignature(fromFile));
}

export const newerCopyQuestion = (local) =>
  `En este navegador hay una versión de «${titleOf(local)}» más reciente que la del archivo (${dateOf(local)}). Si sigues, se sustituye por la del archivo. ¿Seguir?`;

// B7: qué hacer al escribir en un archivo, según lo que ya hay en él (inspectTarget):
// - "write": archivo nuevo o vacío → la copia tal cual;
// - "merge": el mismo proyecto → fusionar con lo del disco (solo cambia lo de ORDEN);
// - "ask": otro proyecto (o algo que no es un proyecto) → preguntar antes de sustituirlo;
// - "readOnly": el mismo proyecto, guardado con una versión más nueva → no escribir.
export function writePlan(target) {
  if (!target.exists) return "write";
  if (target.otherProject) return "ask";
  return target.readOnly ? "readOnly" : "merge";
}

export const otherProjectQuestion = (target, project) =>
  `Ese archivo es otro proyecto${target.project ? ` («${titleOf(target.project)}»)` : ""}. ¿Sustituirlo por «${titleOf(project)}»?`;
