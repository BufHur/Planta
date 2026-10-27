const DATABASE_NAME = "set-editor";
const DATABASE_VERSION = 1;
const STORE_NAME = "workspace";

export const STORED_PROJECT_KEY = "current-project";
export const STORED_BACKUP_KEY = "backup-project";
export const STORED_RECENTS_KEY = "recent-projects";
// Versión candidata a copia de recuperación: pasa a ser la copia cuando tiene la antigüedad mínima.
export const STORED_PENDING_BACKUP_KEY = "pending-backup";
export const BACKUP_INTERVAL_MS = 5 * 60 * 1000;

// Contenido que cuenta como cambio de la planta: la fecha de guardado y el encuadre
// del lienzo no lo son, para que desplazarse o hacer zoom no renueve la copia.
export function projectContentKey(project) {
  if (!project) return "";
  const { savedAt, viewport, ...content } = project;
  return JSON.stringify(content);
}

// Decide qué copias escribir al guardar. La copia de recuperación siempre tiene al menos
// BACKUP_INTERVAL_MS de antigüedad: guardar no la sustituye por el estado inmediatamente anterior.
export function planBackupRotation({ previous, pending, contentChanged, now = Date.now() }) {
  if (!previous || !contentChanged) return {};
  if (!pending) return { pending: previous };
  const pendingTime = Date.parse(pending.savedAt);
  if (Number.isFinite(pendingTime) && now - pendingTime < BACKUP_INTERVAL_MS) return {};
  return { backup: pending, pending: previous };
}

let databasePromise;
let saveQueue = Promise.resolve();
let expectedProject;
let projectLoaded = false;

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("No se pudo acceder al almacenamiento local."));
  });
}

function openDatabase() {
  if (!globalThis.indexedDB) return Promise.reject(new Error("IndexedDB no está disponible en este navegador."));
  if (!databasePromise) {
    databasePromise = new Promise((resolve, reject) => {
      const request = globalThis.indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(STORE_NAME)) request.result.createObjectStore(STORE_NAME);
      };
      request.onsuccess = () => {
        request.result.onversionchange = () => { request.result.close(); databasePromise = undefined; };
        resolve(request.result);
      };
      request.onerror = () => reject(request.error ?? new Error("No se pudo abrir el almacenamiento local."));
      request.onblocked = () => reject(new Error("Otra pestaña está bloqueando la actualización del almacenamiento."));
    }).catch((error) => { databasePromise = undefined; throw error; });
  }
  return databasePromise;
}

export async function readStoredValue(key) {
  const database = await openDatabase();
  const transaction = database.transaction(STORE_NAME, "readonly");
  const value = await requestResult(transaction.objectStore(STORE_NAME).get(key));
  if (key === STORED_PROJECT_KEY && !projectLoaded) {
    expectedProject = JSON.stringify(value);
    projectLoaded = true;
  }
  return value;
}

export async function writeStoredValue(key, value) {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).put(value, key);
    transaction.oncomplete = () => {
      if (key === STORED_PROJECT_KEY) {
        expectedProject = JSON.stringify(value);
        projectLoaded = true;
      }
      resolve(value);
    };
    transaction.onerror = () => reject(transaction.error ?? new Error("No se pudo guardar en el navegador."));
    transaction.onabort = () => reject(transaction.error ?? new Error("El navegador canceló el guardado."));
  });
}

export async function deleteStoredValue(key) {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).delete(key);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("No se pudo actualizar el almacenamiento."));
    transaction.onabort = () => reject(transaction.error ?? new Error("El navegador canceló la operación."));
  });
}

export function saveProjectLocally(project) {
  const operation = saveQueue.then(async () => {
    const database = await openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      const store = transaction.objectStore(STORE_NAME);
      const read = store.get(STORED_PROJECT_KEY);
      const pendingRead = store.get(STORED_PENDING_BACKUP_KEY);
      const backupCount = store.count(STORED_BACKUP_KEY);
      let hasBackup = false;
      let conflict;
      let committedProject;
      let committedSerialized;
      // Las peticiones de una transacción terminan en orden: al terminar el recuento ya están las tres lecturas.
      backupCount.onsuccess = () => {
        const previous = read.result;
        const previousSerialized = JSON.stringify(previous);
        // Compare inside the write transaction so another tab cannot race this save.
        if (!projectLoaded || previousSerialized !== expectedProject) {
          conflict = new Error("Otra pestaña ha guardado cambios en este proyecto. Exporta tu trabajo como archivo antes de recargar para abrir la versión guardada. No se ha sobrescrito ninguno de sus cambios.");
          conflict.code = "STORAGE_CONFLICT";
          transaction.abort();
          return;
        }
        const contentChanged = !previous || projectContentKey(previous) !== projectContentKey(project);
        if (previous && !contentChanged && JSON.stringify(previous.viewport) === JSON.stringify(project.viewport)) {
          committedProject = previous;
          committedSerialized = previousSerialized;
          hasBackup = backupCount.result > 0;
          return;
        }
        const rotation = planBackupRotation({ previous, pending: pendingRead.result, contentChanged });
        if (rotation.backup) store.put(rotation.backup, STORED_BACKUP_KEY);
        if (rotation.pending) store.put(rotation.pending, STORED_PENDING_BACKUP_KEY);
        store.put(project, STORED_PROJECT_KEY);
        hasBackup = Boolean(rotation.backup) || backupCount.result > 0;
        committedProject = project;
      };
      transaction.oncomplete = () => {
        expectedProject = committedSerialized ?? JSON.stringify(committedProject);
        resolve(hasBackup);
      };
      transaction.onerror = transaction.onabort = () => reject(conflict ?? transaction.error ?? new Error("No se pudo guardar el proyecto."));
    });
  });
  saveQueue = operation.catch(() => undefined);
  return operation;
}

export async function migrateLegacyWorkspace({ project, backup, recentProjects }) {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    // Read and migrate atomically, including simultaneous first launches.
    const transaction = database.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    const workspace = {};
    for (const [field, key, legacy] of [
      ["project", STORED_PROJECT_KEY, project],
      ["backup", STORED_BACKUP_KEY, backup],
      ["recentProjects", STORED_RECENTS_KEY, recentProjects],
    ]) {
      const request = store.get(key);
      request.onsuccess = () => {
        const value = request.result ?? legacy;
        if (request.result == null && legacy != null) store.put(legacy, key);
        workspace[field] = value ?? (field === "recentProjects" ? [] : null);
      };
    }
    transaction.oncomplete = () => {
      expectedProject = JSON.stringify(workspace.project ?? undefined);
      projectLoaded = true;
      resolve(workspace);
    };
    transaction.onerror = transaction.onabort = () => reject(transaction.error ?? new Error("No se pudo recuperar el proyecto guardado."));
  });
}
