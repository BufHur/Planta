// Guardar lo de una app encima del proyecto del disco sin pisar a las demás.
//
// La app trabaja sobre su copia (`local`) y, al guardar, vuelve a leer el archivo (`stored`):
// de su copia solo se lleva lo que es suyo según el contrato. Lo demás, y lo que no entiende,
// se queda como está en el disco. Nació en ORDEN (`mergeOwn`) y vale para todas las apps.

import { COLLECTIONS, FIELD_OWNERSHIP, FILLABLE, OWNERSHIP, canEdit, sectionsOf } from "./studioProject.js";

const empty = (value) => value === null || value === undefined || String(value).trim() === "";
const filling = (kind, entity, key, module) => FILLABLE[kind]?.includes(key) && !canEdit(kind, entity, module);
const ownProvisional = (entity, module) => Boolean(entity?.provisional) && entity.origin?.module === module;
const BOOKKEEPING = new Set(["id", "origin", "provisional", "status", "filledBy"]);

// ¿Puede el módulo escribir este campo de este dato? Mismas reglas que importModuleData:
// dueño o provisional, campo con dueño propio, o campo FILLABLE vacío o rellenado por él.
export function canWriteField(kind, entity, key, module) {
  if (!entity) return false;
  return canEdit(kind, entity, module) || FIELD_OWNERSHIP[kind]?.[key] === module
    || Boolean(FILLABLE[kind]?.includes(key) && (empty(entity[key]) || entity.filledBy?.[key] === module));
}

// Escribe los campos permitidos de un dato compartido; los demás se ignoran. Al rellenar un
// campo FILLABLE ajeno se anota en `filledBy`; al vaciarlo, la anotación desaparece.
export function writeFields(project, kind, id, fields, module) {
  const entity = project[kind].find((item) => item.id === id);
  const allowed = Object.fromEntries(Object.entries(fields).filter(([key]) => canWriteField(kind, entity, key, module)));
  if (!Object.keys(allowed).length) return project;
  const filledBy = { ...entity.filledBy };
  Object.entries(allowed).filter(([key]) => filling(kind, entity, key, module)).forEach(([key, value]) => {
    if (empty(value)) delete filledBy[key];
    else filledBy[key] = module;
  });
  return { ...project, [kind]: project[kind].map((item) => (item.id === id ? withFilledBy({ ...entity, ...allowed }, filledBy) : item)) };
}

function keepOthersFields(kind, entity, stored, module) {
  if (!stored) return entity;
  const kept = {};
  const filledBy = { ...entity.filledBy };
  Object.entries(FIELD_OWNERSHIP[kind] ?? {}).forEach(([key, owner]) => {
    if (owner !== module && key in stored) kept[key] = stored[key];
  });
  (FILLABLE[kind] ?? []).forEach((key) => {
    const by = stored.filledBy?.[key];
    if (by && by !== module && empty(entity[key])) {
      kept[key] = stored[key];
      filledBy[key] = by;
    }
  });
  return Object.keys(kept).length ? withFilledBy({ ...entity, ...kept }, filledBy) : entity;
}

function withFilledBy(entity, filledBy) {
  const { filledBy: _old, ...rest } = entity;
  return Object.keys(filledBy).length ? { ...rest, filledBy } : rest;
}

// Une la copia de la app con el proyecto del disco:
// 1. work: solo los campos que la app cambió respecto a `baseWork` (lo que leyó al abrir).
// 2. modules: los apartados de la app (el suyo y los de MODULE_SECTIONS), de su copia; el resto, del disco.
// 3. Colecciones de las que es dueña: su copia, más lo que otras apps crearon entretanto.
// 4. Sus provisionales: de su copia, salvo que el dueño ya los haya adoptado en el disco.
// 5. Datos ajenos: del disco, con los campos que el contrato le deja escribir.
export function mergeOwnModule(stored, local, module, { baseWork = null } = {}) {
  if (!stored) return local;
  const changedWork = baseWork
    ? Object.fromEntries(Object.entries(local.work ?? {}).filter(([key, value]) => value !== baseWork[key]))
    : local.work;
  const merged = {
    ...stored,
    work: { ...stored.work, ...changedWork },
    modules: {
      ...stored.modules,
      ...Object.fromEntries(sectionsOf(module).filter((key) => local.modules?.[key] !== undefined).map((key) => [key, local.modules[key]])),
    },
  };
  COLLECTIONS.forEach((kind) => {
    const localList = local[kind] ?? [];
    const storedList = stored[kind] ?? [];
    const localIds = new Set(localList.map((entity) => entity.id));
    if (OWNERSHIP[kind] === module) {
      // La copia del dueño manda, salvo en los campos de otras apps que haya en el disco:
      // los que son suyos (FIELD_OWNERSHIP) y los que rellenaron y el dueño deja vacíos.
      const storedOf = new Map(storedList.map((entity) => [entity.id, entity]));
      const othersNew = storedList.filter((entity) => !localIds.has(entity.id) && entity.provisional && entity.origin?.module !== module);
      merged[kind] = [...localList.map((entity) => keepOthersFields(kind, entity, storedOf.get(entity.id), module)), ...othersNew];
      return;
    }
    const storedById = new Map(storedList.map((entity) => [entity.id, entity]));
    const mine = localList.filter((entity) => ownProvisional(entity, module)
      && (!storedById.has(entity.id) || ownProvisional(storedById.get(entity.id), module)));
    const mineIds = new Set(mine.map((entity) => entity.id));
    const localById = new Map(localList.map((entity) => [entity.id, entity]));
    const list = storedList.filter((entity) => !mineIds.has(entity.id)).map((entity) => {
      const copy = localById.get(entity.id);
      if (!copy) return entity;
      const fields = Object.keys(copy).filter((key) => !BOOKKEEPING.has(key) && key in entity
        && JSON.stringify(copy[key]) !== JSON.stringify(entity[key]) && canWriteField(kind, entity, key, module));
      if (!fields.length) return entity;
      const filledBy = { ...entity.filledBy };
      fields.filter((key) => filling(kind, entity, key, module)).forEach((key) => {
        if (copy.filledBy?.[key] === module && !empty(copy[key])) filledBy[key] = module;
        else delete filledBy[key];
      });
      return withFilledBy({ ...entity, ...Object.fromEntries(fields.map((key) => [key, copy[key]])) }, filledBy);
    });
    merged[kind] = [...list, ...mine];
  });
  return merged;
}
