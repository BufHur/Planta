// Guardar el proyecto de la aplicación única en un archivo .mordi que puede haber cambiado
// desde fuera (otra app suelta, otro ordenador) sin pisar lo de nadie (X3 de la auditoría).
//
// Tres versiones: `base` (el archivo tal como se leyó o escribió por última vez), `disk` (el
// archivo ahora) y `local` (el proyecto del navegador). Por cada app (TRAMA, SET, ORDEN):
// - solo cambió la copia del navegador → se lleva la del navegador;
// - solo cambió el archivo → se queda la del archivo;
// - cambiaron las dos → conflicto: lo decide la persona;
// - sin `base` (tras recargar): si el archivo es anterior a la copia, es su antecesor y gana
//   la copia; si no, conflicto.

import { mergeOwnModule } from "./mergeModule.js";
import { sectionsOf } from "./studioProject.js";

export const APP_MODULES = ["TRAMA", "SET", "ORDEN"];
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const sectionChanged = (module, one, other) => sectionsOf(module).some((key) => !same(one?.modules?.[key], other?.modules?.[key]));

export function planFileSave(base, disk, local) {
  const plan = { takeLocal: [], takeDisk: [], conflicts: [] };
  APP_MODULES.forEach((module) => {
    if (!sectionChanged(module, disk, local)) return;
    if (!base) {
      if (String(disk.updatedAt) <= String(local.updatedAt)) plan.takeLocal.push(module);
      else plan.conflicts.push(module);
      return;
    }
    const diskChanged = sectionChanged(module, disk, base);
    const localChanged = sectionChanged(module, local, base);
    if (diskChanged && localChanged) plan.conflicts.push(module);
    else if (diskChanged) plan.takeDisk.push(module);
    else plan.takeLocal.push(module);
  });
  return plan;
}

// Proyecto a escribir: el del archivo, con lo de `takeLocal` traído de la copia del navegador y
// los campos de la obra que la copia cambió respecto a la base.
export function applyFileSave(base, disk, local, { takeLocal = [] } = {}) {
  let result = disk;
  takeLocal.forEach((module) => {
    result = mergeOwnModule(result, local, module, { baseWork: base?.work ?? disk.work });
  });
  const reference = base?.work ?? disk.work;
  const changedWork = Object.fromEntries(Object.entries(local.work ?? {}).filter(([key, value]) => value !== reference?.[key]));
  return {
    ...result,
    work: { ...result.work, ...changedWork },
    updatedAt: String(local.updatedAt) > String(disk.updatedAt) ? local.updatedAt : disk.updatedAt,
  };
}

// Firma del contenido (sin las marcas de hora): sirve para saber si hay cambios sin guardar.
export function contentSignature(project) {
  const { updatedAt: _updatedAt, savedWith: _savedWith, ...rest } = project ?? {};
  return JSON.stringify(rest);
}
