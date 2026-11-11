// Recordar el archivo .mordi de cada proyecto tras recargar la pestaña (Chrome y Edge): el enlace
// al archivo (FileSystemFileHandle) se guarda en IndexedDB junto al id del proyecto. Es comodidad:
// la seguridad la da leer el archivo antes de escribir (B7, docs/ARCHIVO-DE-PROYECTO.md).

const DATABASE = "orden-archivos";
const STORE = "enlaces";

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) return reject(new Error("Sin IndexedDB"));
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run(mode, action) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    // La conexión se cierra al terminar: si no, queda abierta y bloquea cualquier cambio de esa base de datos.
    let transaction;
    let request;
    try {
      transaction = db.transaction(STORE, mode);
      request = action(transaction.objectStore(STORE));
    } catch (error) {
      db.close();
      reject(error);
      return;
    }
    transaction.oncomplete = () => {
      db.close();
      resolve(request?.result);
    };
    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };
    transaction.onabort = () => {
      db.close();
      reject(transaction.error);
    };
  });
}

// Enlace guardado para un proyecto, o null (también si el navegador no puede guardarlos).
export const rememberedHandle = (projectId) => run("readonly", (store) => store.get(projectId)).then((handle) => handle ?? null, () => null);

export const rememberHandle = (projectId, handle) => run("readwrite", (store) => store.put(handle, projectId)).catch(() => {});

// Olvida el enlace de un proyecto (p. ej. si el archivo se movió o se borró).
export const forgetHandle = (projectId) => run("readwrite", (store) => store.delete(projectId)).catch(() => {});

// Permiso para escribir en un archivo recordado. Hay que llamarlo desde un clic: el navegador
// pregunta la primera vez tras recargar.
export async function canWrite(handle) {
  if (!handle?.queryPermission) return true;
  if ((await handle.queryPermission({ mode: "readwrite" })) === "granted") return true;
  return (await handle.requestPermission({ mode: "readwrite" })) === "granted";
}
