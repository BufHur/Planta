// Carcasa de MORDISQUITO STUDIO: una sola aplicación con secciones (ver docs/APLICACION-UNICA.md).
// La carcasa es dueña del archivo .mordi; cada sección es una app incrustada que trabaja sobre
// el proyecto del almacén común y guarda sola lo suyo.

import { createProjectStore, PROJECT_PARAM, usedModules } from "../core/shared-data/projectStore.js";
import { PROJECT_FILE_TYPES, inspectTarget, projectFileName, readProjectFile, writeProjectFile } from "../core/shared-data/projectFile.js";

// Secciones del proyecto. `url` es null mientras la app no funcione dentro de la carcasa.
// Planta (SET) queda oculta hasta que SET tenga el modo incrustado: hoy abriría su propio
// trabajo, no el proyecto, y lo dibujado no entraría en el archivo (N1, auditoría 11-11 tarde).
const SECTIONS = [
  { id: "TRAMA", name: "Guion", url: "../modules/TRAMA/dist/app.html" },
  { id: "SET", name: "Planta", url: null },
  { id: "ORDEN", name: "Plan de rodaje", url: "../modules/ORDEN/dist/app.html" },
];
const EMBEDDED_PARAM = "incrustada";

const store = createProjectStore();
const $ = (id) => document.getElementById(id);
const handles = new Map(); // id de proyecto → archivo abierto (Chrome y Edge), para guardar encima
let current = null;
let section = null;
const savedAt = new Map(); // id de proyecto → updatedAt del almacén la última vez que se guardó o abrió el archivo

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
  setStatus(handles.has(id) ? handles.get(id).name : "En este navegador");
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

function setStatus(text) {
  $("status").textContent = text;
}

async function importProject(text, handle = null) {
  const { project, readOnly } = readProjectFile(text);
  // N3: si este navegador ya tiene ese proyecto con cambios posteriores al archivo, preguntar.
  const local = await store.getProject(project.id);
  if (local && String(local.updatedAt) > String(project.updatedAt)
    && !confirm(`En este navegador hay una versión de «${titleOf(local)}» más reciente que la del archivo (${dateOf(local)}). Si sigues, se sustituye por la del archivo. ¿Seguir?`)) {
    return showProject(local.id);
  }
  const saved = await store.saveProject(project);
  savedAt.set(saved.id, saved.updatedAt);
  if (handle && !readOnly) handles.set(saved.id, handle);
  await showProject(saved.id);
  if (readOnly) setStatus("Proyecto de una versión más nueva: se guardará como copia");
}

$("new-project").onclick = async () => {
  const project = await store.createProject({ title: "" });
  await showProject(project.id);
  $("title").focus();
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
async function saveFile({ asCopy = false } = {}) {
  try {
    await flushSection();
    // Lo que vale es el almacén: ahí guarda cada sección lo suyo.
    const project = await store.getProject(current.id);
    const text = writeProjectFile(project, { app: "STUDIO" });
    let handle = asCopy ? null : handles.get(project.id);
    if (!handle && window.showSaveFilePicker) {
      handle = await window.showSaveFilePicker({ suggestedName: projectFileName(project), types: PROJECT_FILE_TYPES });
    }
    if (handle) {
      // B7: leer antes de escribir. Otro proyecto, o el mismo con cambios hechos fuera después
      // de abrirlo aquí: preguntar antes de sustituirlo.
      const target = inspectTarget(await (await handle.getFile()).text(), project.id);
      if (target.exists && target.otherProject
        && !confirm(`Ese archivo es otro proyecto${target.project ? ` («${titleOf(target.project)}»)` : ""}. ¿Sustituirlo por «${titleOf(project)}»?`)) return;
      if (target.project && !target.otherProject && String(target.project.updatedAt) > String(savedAt.get(project.id) ?? "")
        && !confirm("El archivo tiene cambios hechos fuera de la aplicación después de abrirlo aquí. Si sigues, se sustituyen por los de la aplicación. ¿Seguir?")) return;
      const writable = await handle.createWritable();
      await writable.write(text);
      await writable.close();
      handles.set(project.id, handle);
      savedAt.set(project.id, project.updatedAt);
      setStatus(`${handle.name} · guardado ${hourOf(Date.now())}`);
      return;
    }
    const link = element("a", { href: URL.createObjectURL(new Blob([text], { type: "application/json" })), download: projectFileName(project) });
    link.click();
    URL.revokeObjectURL(link.href);
    savedAt.set(project.id, project.updatedAt);
    setStatus(`${link.download} · descargado ${hourOf(Date.now())}`);
  } catch (error) {
    if (error?.name !== "AbortError") setStatus(error.message);
  }
}

$("save-file").onclick = () => saveFile();
$("save-as").onclick = () => saveFile({ asCopy: true });
window.addEventListener("keydown", (event) => {
  if (!current || !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "s") return;
  event.preventDefault();
  saveFile({ asCopy: event.shiftKey });
});

$("delete").onclick = async () => {
  if (!confirm(`¿Borrar «${titleOf(current)}» de este navegador? No se puede deshacer. Si no lo has guardado en un archivo, guárdalo antes.`)) return;
  await store.deleteProject(current.id);
  handles.delete(current.id);
  await showHome();
};

// Al recargar se vuelve al mismo proyecto y sección.
const params = new URLSearchParams(location.search);
if (params.get(PROJECT_PARAM)) showProject(params.get(PROJECT_PARAM), params.get("seccion"));
else showHome();

// Aviso al cerrar si el proyecto abierto tiene cambios que no están en un archivo.
window.addEventListener("beforeunload", (event) => {
  if (!current) return;
  const last = savedAt.get(current.id);
  if (!last || String(current.updatedAt) > String(last)) event.preventDefault();
});
// Las secciones guardan en el almacén por su cuenta: la carcasa refresca su copia para que el
// aviso anterior sepa si hay cambios.
setInterval(async () => {
  if (current) current = (await store.getProject(current.id)) ?? current;
}, 3000);
