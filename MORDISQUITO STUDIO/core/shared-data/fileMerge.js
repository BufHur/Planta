// Guardar el proyecto de la aplicación única en un archivo .mordi que puede haber cambiado
// desde fuera (otra app suelta, otro ordenador) sin pisar lo de nadie (X3, H1, H2).
//
// Tres versiones: `base` (el archivo tal como se leyó o escribió por última vez; se recuerda
// también tras recargar), `disk` (el archivo ahora) y `local` (el proyecto del navegador).
// Por cada app (TRAMA, SET, ORDEN) se compara TODO lo que esa app escribe: sus apartados en
// `modules`, las listas de las que es dueña (escenas, personajes, reparto…), sus provisionales y
// los campos sueltos que le tocan en datos ajenos (direcciones de ORDEN, páginas rellenadas…):
// - solo cambió la copia del navegador → se lleva la del navegador;
// - solo cambió el archivo → se queda la del archivo;
// - cambiaron las dos → conflicto: lo decide la persona;
// - sin `base` (no se sabe qué había) y distintas → conflicto.

import { mergeOwnModule } from "./mergeModule.js";
import { COLLECTIONS, FIELD_OWNERSHIP, FILLABLE, OWNERSHIP, sectionsOf } from "./studioProject.js";

export const APP_MODULES = ["TRAMA", "SET", "ORDEN"];
const byId = (list) => [...list].sort((a, b) => String(a.id).localeCompare(String(b.id)));

// Lo que una app escribe en el proyecto, en una forma comparable.
export function moduleSlice(project, module) {
  const slice = { sections: {}, collections: {} };
  sectionsOf(module).forEach((key) => {
    slice.sections[key] = project?.modules?.[key] ?? null;
  });
  COLLECTIONS.forEach((kind) => {
    const list = project?.[kind] ?? [];
    const others = Object.entries(FIELD_OWNERSHIP[kind] ?? {}).filter(([, owner]) => owner !== module).map(([key]) => key);
    const mine = Object.entries(FIELD_OWNERSHIP[kind] ?? {}).filter(([, owner]) => owner === module).map(([key]) => key);
    const fillable = FILLABLE[kind] ?? [];
    if (OWNERSHIP[kind] === module) {
      // Lo del dueño, sin los campos que escriben otras apps.
      slice.collections[kind] = byId(list).map((entity) => {
        const copy = { ...entity };
        others.forEach((key) => delete copy[key]);
        fillable.forEach((key) => {
          if (entity.filledBy?.[key] && entity.filledBy[key] !== module) delete copy[key];
        });
        delete copy.filledBy;
        return copy;
      });
      return;
    }
    const entries = byId(list).flatMap((entity) => {
      if (entity.provisional && entity.origin?.module === module) return [entity];
      const fields = Object.fromEntries([
        ...mine.filter((key) => entity[key] !== undefined && entity[key] !== "").map((key) => [key, entity[key]]),
        ...fillable.filter((key) => entity.filledBy?.[key] === module).map((key) => [key, entity[key]]),
      ]);
      return Object.keys(fields).length ? [{ id: entity.id, ...fields }] : [];
    });
    if (entries.length) slice.collections[kind] = entries;
  });
  return JSON.stringify(slice);
}

const changed = (module, one, other) => moduleSlice(one, module) !== moduleSlice(other, module);

export function planFileSave(base, disk, local) {
  const plan = { takeLocal: [], takeDisk: [], conflicts: [] };
  APP_MODULES.forEach((module) => {
    if (!changed(module, disk, local)) return;
    if (!base) {
      plan.conflicts.push(module);
      return;
    }
    const diskChanged = changed(module, disk, base);
    const localChanged = changed(module, local, base);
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
