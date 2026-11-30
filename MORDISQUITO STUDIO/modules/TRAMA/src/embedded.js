import { mergeOwnModule } from "../../../core/shared-data/mergeModule.js";
import { buildStudioProjectFromTrama } from "./studioExport.js";

// Modo incrustado (docs/APLICACION-UNICA.md): TRAMA dentro de la carcasa de MORDISQUITO STUDIO,
// con ?proyecto=<id>&incrustada=1. La carcasa es dueña del archivo y TRAMA solo lee y guarda
// en el almacén común, cambiando únicamente lo suyo.

export const EMBEDDED = new URLSearchParams(globalThis.location?.search ?? "").get("incrustada") === "1";

// Guarda el guion en el proyecto del almacén. Siempre relee el almacén antes de guardar y aplica
// solo lo de TRAMA (mergeOwnModule): otra sección o la carcasa pueden haber escrito entre medias.
// `base` es { project, baseWork }: el proyecto tal como TRAMA lo leyó o guardó por última vez.
// Devuelve el proyecto guardado, que pasa a ser la nueva `base`.
// `extras`: lo demás que TRAMA guarda aparte del guion (knownCharacters, ignoredNames, sceneNumbering, numberLock, notes…).
export async function saveScreenplayToStore(store, id, { blocks, title, author, base, characterIds, characterAliases, bible, ...extras }) {
  const stored = await store.getProject(id);
  if (!stored) throw new Error(`No existe el proyecto ${id}.`);
  const local = buildStudioProjectFromTrama(blocks, title, base?.project ?? stored, author, { characterIds, characterAliases, bible, ...extras });
  const merged = mergeOwnModule(stored, local, "TRAMA", { baseWork: base?.baseWork ?? stored.work });
  return store.saveProject(merged);
}
