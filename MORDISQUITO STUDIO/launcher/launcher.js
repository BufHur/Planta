import { createProjectStore, PROJECT_PARAM, usedModules } from "../core/shared-data/projectStore.js";
import { normalizeStudioProject } from "../core/shared-data/studioProject.js";

// Las puertas de la suite. `url` es null mientras la app no exista.
const APPS = [
  { id: "TRAMA", name: "TRAMA", what: "Guion", url: "../modules/TRAMA/dist/app.html" },
  { id: "SET", name: "SET", what: "Plantas de cámara", url: "../modules/SET/dist/app.html" },
  { id: "ORDEN", name: "ORDEN", what: "Plan de rodaje", url: "../modules/ORDEN/dist/app.html" },
  { id: "CORTE", name: "CORTE", what: "Desglose", url: null },
  { id: "RACCORD", name: "RACCORD", what: "Continuidad", url: null },
  { id: "MOTOR", name: "MOTOR", what: "Plan de producción", url: null },
  { id: "FONDO", name: "FONDO", what: "Presupuesto", url: null },
  { id: "ENCUADRE", name: "ENCUADRE", what: "Composición y paletas", url: null },
];

const store = createProjectStore();
const $ = (id) => document.getElementById(id);
let current = null;

const titleOf = (project) => project.work.title || "Sin título";
const dateOf = (project) => new Date(project.updatedAt).toLocaleDateString("es", { day: "numeric", month: "short", year: "numeric" });
const countOf = (project) => {
  const scenes = project.scenes.filter((scene) => scene.status !== "missing").length;
  return `${scenes} ${scenes === 1 ? "escena" : "escenas"} · ${project.locations.length} ${project.locations.length === 1 ? "localización" : "localizaciones"}`;
};

function element(tag, props = {}, children = []) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

async function showProjects() {
  current = null;
  $("project-view").hidden = true;
  $("projects-view").hidden = false;
  const projects = await store.listProjects();
  $("empty").hidden = projects.length > 0;
  $("projects").replaceChildren(...projects.map((project) => {
    const apps = usedModules(project);
    return element("li", {}, [element("button", { className: "card", onclick: () => showProject(project.id) }, [
      element("strong", { textContent: titleOf(project) }),
      element("span", { className: "muted", textContent: `${countOf(project)} · ${dateOf(project)}` }),
      element("span", { className: "tags", textContent: apps.join(" · ") }),
    ])]);
  }));
}

async function showProject(id) {
  current = await store.getProject(id);
  if (!current) return showProjects();
  $("projects-view").hidden = true;
  $("project-view").hidden = false;
  $("title").value = current.work.title;
  $("summary").textContent = countOf(current);
  $("doors").replaceChildren(...APPS.map((app) => {
    const door = app.url
      ? element("a", { className: "door", href: `${app.url}?${PROJECT_PARAM}=${encodeURIComponent(current.id)}` })
      : element("div", { className: "door soon" });
    door.append(
      element("strong", { textContent: app.name }),
      element("span", { textContent: app.what }),
      element("span", { className: "muted", textContent: app.url ? (current.modules[app.id] ? "Con datos" : "Abrir") : "Próximamente" }),
    );
    return element("li", {}, [door]);
  }));
}

$("new-project").onclick = async () => {
  const project = await store.createProject({ title: "" });
  await showProject(project.id);
  $("title").focus();
};

$("title").onchange = async () => {
  current = await store.saveProject({ ...current, work: { ...current.work, title: $("title").value.trim() } });
};

$("back").onclick = showProjects;

$("export").onclick = () => {
  const blob = new Blob([JSON.stringify(current, null, 2)], { type: "application/json" });
  const link = element("a", { href: URL.createObjectURL(blob), download: `${titleOf(current)}.mordisquito.json` });
  link.click();
  URL.revokeObjectURL(link.href);
};

$("delete").onclick = async () => {
  if (!confirm(`¿Borrar «${titleOf(current)}»? No se puede deshacer. Exporta antes un archivo si quieres guardarlo.`)) return;
  await store.deleteProject(current.id);
  await showProjects();
};

$("import-file").onchange = async (event) => {
  const file = event.target.files[0];
  event.target.value = "";
  if (!file) return;
  try {
    const project = await store.saveProject(normalizeStudioProject(JSON.parse(await file.text())));
    await showProject(project.id);
  } catch {
    alert("Ese archivo no parece un proyecto de MORDISQUITO STUDIO.");
  }
};

showProjects();
