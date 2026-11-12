// Recordar el archivo .mordi de cada proyecto tras recargar la pestaña (Chrome y Edge): el enlace
// al archivo (FileSystemFileHandle) se guarda en IndexedDB junto al id del proyecto. Es comodidad:
// la seguridad la da leer el archivo antes de escribir (docs/ARCHIVO-DE-PROYECTO.md, regla B7).
// Copia de la de TRAMA y ORDEN para la carcasa, con su propia base de datos.

const DATABASE = "studio-archivos";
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
    const transaction = db.transaction(STORE, mode);
    const request = action(transaction.objectStore(STORE));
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

export const forgetHandle = (projectId) => run("readwrite", (store) => store.delete(projectId)).catch(() => {});

// Permiso para escribir en un archivo recordado. Hay que llamarlo desde un clic: el navegador
// pregunta la primera vez tras recargar.
export async function canWrite(handle) {
  if (!handle?.queryPermission) return true;
  if ((await handle.queryPermission({ mode: "readwrite" })) === "granted") return true;
  return (await handle.requestPermission({ mode: "readwrite" })) === "granted";
}

// Lo que había en el archivo la última vez que la carcasa lo leyó o escribió (la «base»). Se
// recuerda tras recargar para saber qué cambió fuera y qué cambió aquí (H1): sin ella, lo que una
// app suelta guardó en el archivo antes de recargar parecería viejo y se pisaría.
export const rememberedBase = (projectId) => run("readonly", (store) => store.get(`base:${projectId}`)).then((base) => base ?? null, () => null);

export const rememberBase = (projectId, project) => run("readwrite", (store) => store.put(project, `base:${projectId}`)).catch(() => {});

export const forgetBase = (projectId) => run("readwrite", (store) => store.delete(`base:${projectId}`)).catch(() => {});
