// Almacén común de proyectos de MORDISQUITO STUDIO.
//
// El lanzador y las apps guardan aquí los proyectos v2 cuando se sirven desde el mismo sitio
// (mismo origen): todas ven el mismo almacén. Una app abierta desde el lanzador recibe el id
// en la dirección (`?proyecto=prj_…`), lo lee con `getProject`, y al guardar solo cambia su
// apartado con `saveModuleData`.

import { createStudioProject, normalizeStudioProject, setModuleData } from "./studioProject.js";

export const STORE_DATABASE = "mordisquito-studio";
export const STORE_NAME = "projects";
export const PROJECT_PARAM = "proyecto";

// Almacén en IndexedDB. Para las pruebas basta cualquier objeto con get/put/delete/all.
export function indexedDbBackend(indexedDB = globalThis.indexedDB) {
  const open = () => new Promise((resolve, reject) => {
    if (!indexedDB) return reject(new Error("IndexedDB no está disponible en este navegador."));
    const request = indexedDB.open(STORE_DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME, { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  const run = (mode, action) => open().then((db) => new Promise((resolve, reject) => {
    const request = action(db.transaction(STORE_NAME, mode).objectStore(STORE_NAME));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }));
  return {
    get: (id) => run("readonly", (store) => store.get(id)),
    put: (project) => run("readwrite", (store) => store.put(project)),
    delete: (id) => run("readwrite", (store) => store.delete(id)),
    all: () => run("readonly", (store) => store.getAll()),
  };
}

export function memoryBackend() {
  const items = new Map();
  return {
    get: async (id) => structuredClone(items.get(id)),
    put: async (project) => { items.set(project.id, structuredClone(project)); },
    delete: async (id) => { items.delete(id); },
    all: async () => [...items.values()].map((project) => structuredClone(project)),
  };
}

export function createProjectStore(backend = indexedDbBackend()) {
  const save = async (project) => {
    const saved = { ...normalizeStudioProject(project), updatedAt: new Date().toISOString() };
    await backend.put(saved);
    return saved;
  };
  return {
    // Los más recientes primero.
    async listProjects() {
      const projects = await backend.all();
      return projects.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
    },
    async getProject(id) {
      const project = await backend.get(id);
      return project ? normalizeStudioProject(project) : null;
    },
    async createProject({ title = "" } = {}) {
      return save(createStudioProject({ title }));
    },
    saveProject: save,
    async saveModuleData(id, module, data) {
      const project = await this.getProject(id);
      if (!project) throw new Error(`No existe el proyecto ${id}.`);
      return save(setModuleData(project, module, data));
    },
    deleteProject: (id) => backend.delete(id),
  };
}

// Id del proyecto en la dirección de la app (`?proyecto=…`), o null si se abrió sola.
export function projectIdFromUrl(url = globalThis.location?.href) {
  if (!url) return null;
  return new URL(url).searchParams.get(PROJECT_PARAM);
}

// Apps que usan algún apartado del proyecto, para mostrarlas en la tarjeta.
export function usedModules(project) {
  return Object.keys(project?.modules ?? {}).filter((module) => Object.keys(project.modules[module] ?? {}).length);
}
