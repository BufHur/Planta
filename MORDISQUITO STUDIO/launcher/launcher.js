// Carcasa de MORDISQUITO STUDIO: una sola aplicación con secciones (ver docs/APLICACION-UNICA.md).
// La carcasa es dueña del archivo .mordi; cada sección es una app incrustada que trabaja sobre
// el proyecto del almacén común y guarda sola lo suyo.

import { createProjectStore, PROJECT_PARAM, usedModules } from "../core/shared-data/projectStore.js";
import { PROJECT_FILE_TYPES, inspectTarget, projectFileName, readProjectFile, writeProjectFile } from "../core/shared-data/projectFile.js";
import { applyFileSave, contentSignature, planFileSave } from "../core/shared-data/fileMerge.js";
import { createId } from "../core/shared-data/studioProject.js";
import { canWrite, forgetBase, forgetHandle, rememberBase, rememberHandle, rememberedBase, rememberedHandle } from "./fileHandles.js";

// Secciones del proyecto. `url` es null mientras la app no funcione dentro de la carcasa.
// Las tres secciones funcionan en modo incrustado: abren el proyecto del almacén y guardan solas
const SECTIONS = [
  { id: "TRAMA", name: "Guion", url: "../modules/TRAMA/dist/app.html" },
  { id: "SET", name: "Planta", url: "../modules/SET/dist/app.html" },
  { id: "ORDEN", name: "Plan de rodaje", url: "../modules/ORDEN/dist/app.html" },
];
const EMBEDDED_PARAM = "incrustada";

const store = createProjectStore();
const $ = (id) => document.getElementById(id);
// id de proyecto → { handle, base, savedAt }: el archivo enlazado (Chrome y Edge, también tras
// recargar), el proyecto tal como se leyó o escribió en él por última vez (para saber qué cambió
// y qué cambió fuera) y la hora del último guardado.
const files = new Map();
let current = null;
let section = null;
const SECTION_NAME = { TRAMA: "Guion", SET: "Planta", ORDEN: "Plan de rodaje" };

const titleOf = (project) => project.work.title || "Sin título";
const dateOf = (project) => new Date(project.updatedAt).toLocaleDateString("es", { day: "numeric", month: "short", year: "numeric" });
const hourOf = (date) => new Date(date).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });
const countOf = (project) => {
  const scenes = project.scenes.filter((scene) => scene.status !== "missing").length;
  return `${scenes} ${scenes === 1 ? "escena" : "escenas"} · ${project.locations.length} ${project.locations.length === 1 ? "localización" : "localizaciones"}`;
};
const sectionNames = (project) => usedModules(project).map((id) => SECTIONS.find((item) => item.id === id)?.name).filter(Boolean);

function element(tag, props = {}, children = []) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

async function showHome() {
  current = null;
  section = null;
  $("stage").src = "about:blank";
  $("workspace").hidden = true;
  $("home").hidden = false;
  history.replaceState(null, "", location.pathname);
  const projects = await store.listProjects();
  $("empty").hidden = projects.length > 0;
  $("projects").replaceChildren(...projects.map((project) => element("li", {}, [
    element("button", { className: "card", onclick: () => showProject(project.id) }, [
      element("strong", { textContent: titleOf(project) }),
      element("span", { textContent: `${countOf(project)} · ${dateOf(project)}` }),
      element("span", { className: "tags", textContent: sectionNames(project).join(" · ").toUpperCase() }),
    ]),
  ])));
}

async function showProject(id, sectionId = null) {
  current = await store.getProject(id);
  if (!current) return showHome();
  $("home").hidden = true;
  $("workspace").hidden = false;
  $("title").value = current.work.title;
  refreshStatus();
  if (!files.get(id)?.handle) restoreLink(id);
  $("guide").hidden = current.exampleOf !== EXAMPLE || sessionStorageGet("guia-cerrada") === "1";
  // Por defecto, la última sección con datos; si no hay ninguna, el guion.
  const used = usedModules(current);
  openSection(sectionId ?? SECTIONS.find((item) => item.url && used.includes(item.id))?.id ?? "TRAMA");
}

// Acuerdo con las apps incrustadas: antes de cambiar de sección, salir o guardar el archivo,
// la carcasa pide a la sección abierta que vuelque lo pendiente al almacén y espera su
// respuesta («mordisquito:guardado»). Si la app no responde (aún no lo implementa), sigue a
// los 1000 ms. Sin esto, un cambio hecho justo antes de cambiar de sección podría perderse.
const FLUSH_TIMEOUT = 1000;
function flushSection() {
  const frame = $("stage").contentWindow;
  if (!current || !section || !frame) return Promise.resolve(false);
  return new Promise((resolve) => {
    const done = (saved) => {
      window.removeEventListener("message", onMessage);
      clearTimeout(timer);
      resolve(saved);
    };
    const onMessage = (event) => {
      if (event.source === frame && event.data?.type === "mordisquito:guardado" && event.data.id === current.id) done(true);
    };
    const timer = setTimeout(() => done(false), FLUSH_TIMEOUT);
    window.addEventListener("message", onMessage);
    frame.postMessage({ type: "mordisquito:guardar", id: current.id }, location.origin);
  });
}

async function openSection(id) {
  if (section) await flushSection();
  section = SECTIONS.find((item) => item.id === id && item.url) ?? SECTIONS.find((item) => item.url);
  $("sections").replaceChildren(...SECTIONS.map((item) => element("button", {
    textContent: item.name,
    className: item.id === section.id ? "activa" : "",
    disabled: !item.url,
    title: item.url ? "" : "Próximamente",
    onclick: () => openSection(item.id),
  })));
  // Al cambiar de sección la app anterior se cierra (y vuelca lo pendiente) y la nueva lee el almacén.
  $("stage").src = `${section.url}?${PROJECT_PARAM}=${encodeURIComponent(current.id)}&${EMBEDDED_PARAM}=1`;
  history.replaceState(null, "", `?${PROJECT_PARAM}=${encodeURIComponent(current.id)}&seccion=${section.id}`);
}

// Mensajes puntuales (errores, avisos): se ven unos segundos y luego vuelve el estado normal.
let statusOverride = "";
let statusTimer = 0;
function setStatus(text) {
  statusOverride = text;
  $("status").textContent = text;
  $("status").classList.add("dirty");
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => {
    statusOverride = "";
    refreshStatus();
  }, 8000);
}

// ¿Tiene el proyecto cambios que no están en el archivo? (X5) Se compara el contenido, no la hora.
const isEmpty = (project) => !project.scenes.length && !Object.keys(project.modules ?? {}).length && !project.work.title;
function isDirty(project) {
  const entry = files.get(project.id);
  if (!entry?.base) return !isEmpty(project);
  return contentSignature(project) !== contentSignature(entry.base);
}

function refreshStatus() {
  if (!current) return;
  const entry = files.get(current.id);
  const dirty = isDirty(current);
  const name = entry?.handle?.name;
  let text;
  if (name) text = `${name} · ${dirty ? "cambios sin guardar" : entry.savedAt ? `guardado ${hourOf(entry.savedAt)}` : "sin cambios"}`;
  else if (entry?.base) text = dirty ? "Cambios sin descargar" : `Descargado ${hourOf(entry.savedAt ?? Date.now())}`;
  else text = "Solo en este equipo · sin guardar en archivo";
  $("status").textContent = text;
  $("status").classList.toggle("dirty", dirty && Boolean(entry?.base));
}

// Tras recargar: recupera el archivo enlazado y la base recordada (lo que había en el archivo la
// última vez que se leyó o escribió aquí). No se toma como base el archivo de ahora (H1): si una
// app suelta lo cambió entretanto, sus cambios parecerían viejos y se pisarían al guardar.
async function restoreLink(id) {
  const handle = await rememberedHandle(id);
  if (!handle) return;
  files.set(id, { handle, base: await rememberedBase(id), savedAt: null });
  if (current?.id === id) refreshStatus();
}

function linkFile(id, handle, base, savedAt = null) {
  files.set(id, { handle, base, savedAt });
  if (handle) rememberHandle(id, handle);
  rememberBase(id, base);
}

async function importProject(text, handle = null) {
  const { project, readOnly } = readProjectFile(text);
  const link = handle && !readOnly ? handle : null;
  // N3: si este navegador ya tiene ese proyecto con cambios más recientes que el archivo, preguntar.
  // Si el contenido es el mismo, no hay nada que preguntar (el almacén pone la hora al guardar).
  const local = await store.getProject(project.id);
  if (local && contentSignature(local) !== contentSignature(project) && String(local.updatedAt) > String(project.updatedAt)
    && !confirm(`En este equipo hay una versión de «${titleOf(local)}» más reciente que la del archivo (${dateOf(local)}). Si sigues, se sustituye por la del archivo. ¿Seguir?`)) {
    // Se queda con la del navegador, y el archivo queda enlazado: su base es lo que hay en él.
    linkFile(local.id, link, project);
    return showProject(local.id);
  }
  const saved = await store.saveProject(project);
  linkFile(saved.id, link, project);
  await showProject(saved.id);
  if (readOnly) setStatus("Proyecto de una versión más nueva: se guardará como copia");
}

$("new-project").onclick = async () => {
  const project = await store.createProject({ title: "" });
  await showProject(project.id);
  $("title").focus();
};

// Ejemplo común «La cena» (examples/la-cena): guion de TRAMA, planta y guion técnico de SET y
// plan de ORDEN en un mismo proyecto. Cada copia recibe su propio id (H7), marcada con
// `exampleOf`; si ya hay una, se puede seguir con ella o empezar otra desde el original. No se
// enlaza a ningún archivo: guardar pide dónde.
const EXAMPLE = "la-cena";
const EXAMPLE_URL = "../examples/la-cena/La%20cena.mordi";
$("open-example").onclick = async () => {
  $("home-message").textContent = "";
  try {
    const existing = (await store.listProjects()).find((project) => project.exampleOf === EXAMPLE);
    if (existing && confirm(`Ya tienes una copia del ejemplo («${titleOf(existing)}»).

Aceptar: seguir con ella.
Cancelar: abrir otra copia desde el original.`)) {
      return showProject(existing.id, "TRAMA");
    }
    const { project } = readProjectFile(await (await fetch(EXAMPLE_URL)).text());
    const copy = await store.saveProject({ ...project, id: createId("project"), exampleOf: EXAMPLE, work: { ...project.work, title: existing ? `${project.work.title} (copia)` : project.work.title } });
    await showProject(copy.id, "TRAMA");
  } catch {
    $("home-message").textContent = "No se ha podido abrir el ejemplo.";
  }
};

$("open-file").onclick = async () => {
  $("home-message").textContent = "";
  if (!window.showOpenFilePicker) return $("import-file").click();
  try {
    const [handle] = await window.showOpenFilePicker({ types: PROJECT_FILE_TYPES, multiple: false });
    await importProject(await (await handle.getFile()).text(), /\.mordi$/i.test(handle.name) ? handle : null);
  } catch (error) {
    if (error?.name !== "AbortError") $("home-message").textContent = error.message;
  }
};

$("import-file").onchange = async (event) => {
  const file = event.target.files[0];
  event.target.value = "";
  if (!file) return;
  try {
    await importProject(await file.text());
  } catch (error) {
    $("home-message").textContent = error.message;
  }
};

$("title").onchange = async () => {
  // Se relee el almacén: la sección abierta puede haber guardado desde que se cargó la carcasa.
  await flushSection();
  const stored = await store.getProject(current.id);
  current = await store.saveProject({ ...stored, work: { ...stored.work, title: $("title").value.trim() } });
};

$("back").onclick = async () => {
  await flushSection();
  await showHome();
};

// Guardar: en el archivo del proyecto (si no lo hay, pregunta dónde). Guardar como: siempre
// pregunta dónde y el proyecto pasa a guardarse en ese archivo nuevo.
// Antes de escribir se lee el archivo (B7) y se junta con el del navegador (X3): lo que otra
// app o otro ordenador cambió en el archivo no se pierde.
async function saveFile({ asCopy = false } = {}) {
  try {
    await flushSection();
    // Lo que vale es el almacén: ahí guarda cada sección lo suyo.
    const local = await store.getProject(current.id);
    const entry = files.get(local.id);
    let handle = asCopy ? null : entry?.handle ?? null;
    if (handle && !(await canWrite(handle))) handle = null;
    if (!handle && window.showSaveFilePicker) {
      handle = await window.showSaveFilePicker({ suggestedName: projectFileName(local), types: PROJECT_FILE_TYPES });
    }
    let toWrite = local;
    let reload = false;
    if (handle) {
      let diskText = "";
      try {
        diskText = await (await handle.getFile()).text();
      } catch (error) {
        if (error?.name !== "NotFoundError") throw error;
        // El archivo se movió o se borró: se olvida el enlace y se explica (X10).
        await forgetHandle(local.id);
        files.set(local.id, { ...entry, handle: null });
        refreshStatus();
        setStatus("El archivo ya no está donde estaba. Usa «Guardar como…».");
        return;
      }
      const target = inspectTarget(diskText, local.id);
      if (target.readOnly) { // X12
        setStatus("Ese archivo es de una versión más nueva: guarda una copia con «Guardar como…».");
        return;
      }
      if (target.exists && target.otherProject
        && !confirm(`Ese archivo es otro proyecto${target.project ? ` («${titleOf(target.project)}»)` : ""}. ¿Sustituirlo por «${titleOf(local)}»?`)) return;
      if (target.project && !target.otherProject) {
        const base = entry?.handle && entry.handle.name === handle.name ? entry.base : null;
        const plan = planFileSave(base, target.project, local);
        const takeLocal = [...plan.takeLocal];
        if (plan.conflicts.length) {
          const names = plan.conflicts.map((id) => SECTION_NAME[id]).join(", ");
          if (confirm(`El archivo tiene cambios hechos fuera de esta ventana en: ${names}. ¿Conservar los del archivo?

Aceptar: se conservan los del archivo.
Cancelar: te pregunto si prefieres sustituirlos.`)) {
            plan.takeDisk.push(...plan.conflicts);
          } else if (confirm(`¿Sustituir los cambios del archivo en ${names} por los de este proyecto? Se perderán los del archivo.`)) {
            takeLocal.push(...plan.conflicts);
          } else return;
        }
        toWrite = applyFileSave(base, target.project, local, { takeLocal });
        reload = plan.takeDisk.length > 0;
      }
      if (!(await canWrite(handle))) throw Object.assign(new Error("permiso"), { name: "NotAllowedError" });
      const writable = await handle.createWritable();
      await writable.write(writeProjectFile(toWrite, { app: "STUDIO" }));
      await writable.close();
    } else {
      const link = element("a", { href: URL.createObjectURL(new Blob([writeProjectFile(local, { app: "STUDIO" })], { type: "application/json" })), download: projectFileName(local) });
      link.click();
      URL.revokeObjectURL(link.href);
    }
    linkFile(local.id, handle, toWrite, Date.now());
    if (reload || contentSignature(local) !== contentSignature(toWrite)) {
      // El navegador se queda con lo que se escribió (incluido lo que vino del archivo) y la
      // sección abierta lo vuelve a leer (H2): así el rótulo no se queda en «sin guardar».
      current = await store.saveProject(toWrite);
      if (reload) await openSection(section.id);
    }
    refreshStatus();
  } catch (error) {
    if (error?.name === "AbortError") return;
    setStatus(error?.name === "NotAllowedError" ? "No hay permiso para escribir en el archivo. Usa «Guardar como…»." : "No se ha podido guardar el archivo.");
  }
}

$("save-file").onclick = () => saveFile();
$("save-as").onclick = () => saveFile({ asCopy: true });

// Ctrl+S y Ctrl+Mayús+S también con el foco dentro de una sección (X8): se engancha a cada marco
// al cargarse, en captura, para que el navegador no abra «Guardar página como».
function shortcut(event) {
  if (!current || !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "s") return;
  event.preventDefault();
  event.stopPropagation();
  saveFile({ asCopy: event.shiftKey });
}
window.addEventListener("keydown", shortcut);
$("stage").addEventListener("load", () => {
  try {
    $("stage").contentWindow.addEventListener("keydown", shortcut, true);
  } catch {
    // Marco de otro origen: no se puede enganchar.
  }
});

$("delete").onclick = async () => {
  if (!confirm(`¿Borrar «${titleOf(current)}» de este equipo? No se puede deshacer. Si no lo has guardado en un archivo, guárdalo antes.`)) return;
  await store.deleteProject(current.id);
  files.delete(current.id);
  forgetHandle(current.id);
  forgetBase(current.id);
  await showHome();
};

// Al recargar se vuelve al mismo proyecto y sección.
const params = new URLSearchParams(location.search);
if (params.get(PROJECT_PARAM)) showProject(params.get(PROJECT_PARAM), params.get("seccion"));
else showHome();

// Aviso al cerrar si el proyecto abierto tiene cambios que no están en un archivo.
window.addEventListener("beforeunload", (event) => {
  if (current && isDirty(current)) event.preventDefault();
});

// Las secciones guardan en el almacén por su cuenta: la carcasa refresca su copia y el rótulo.
setInterval(async () => {
  if (!current) return;
  current = (await store.getProject(current.id)) ?? current;
  if (!statusOverride) refreshStatus();
}, 1500);

// Guía del ejemplo: por dónde empezar (H8). Se puede cerrar y no vuelve en esta pestaña.
function sessionStorageGet(key) {
  try { return sessionStorage.getItem(key); } catch { return null; }
}
$("guide-close").onclick = () => {
  $("guide").hidden = true;
  try { sessionStorage.setItem("guia-cerrada", "1"); } catch { /* sin almacenamiento: solo se oculta */ }
};
