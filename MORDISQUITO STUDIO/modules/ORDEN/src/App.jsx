import React, { useEffect, useMemo, useRef, useState } from "react";
import { createStudioProject, normalizeStudioProject, sceneNumbering, setModuleData } from "../../../core/shared-data/studioProject.js";
import { createProjectStore, projectIdFromUrl, PROJECT_PARAM } from "../../../core/shared-data/projectStore.js";
import { PROJECT_EXTENSION, PROJECT_FILE_TYPES, PROJECT_MIME, ProjectFileError, inspectTarget, projectFileName, readProjectFile, writeProjectFile } from "../../../core/shared-data/projectFile.js";
import { contentSignature } from "../../../core/shared-data/fileMerge.js";
import { canWrite, forgetHandle, rememberHandle, rememberedHandle } from "./fileHandles.js";
import {
  MODULE, castCalendar, createDay, dayLocations, dayPages, emptyPlan, formatEighths, moveDay, moveScene, normalizePlan,
  numberedCast, parseEighths, shortIntExt, allDayWarnings, sortDayScenes, BREAK_KINDS, ITEM_KINDS, addBanner, budgetText, locationKind, sheetNumber, daySchedule, dayBudget, dayEnd, dayHoursOf, itemMinutes, itemPages, itemPart, moveItem, sceneParts, splitItem, updateItem, addBreak, autoDates, breakDates, dayMinutes, dayWarnings, formatDuration, parseDuration, removeBreak, sceneMinutes, sceneWarnings, setSceneMinutes, updateSchedule, proposeByLocation, removeDay, sceneInfo, stripTone, unscheduledIds, updateDay,
} from "./plan.js";
import { exportPlanPdf } from "./pdf.js";
import { exportScheduleListPdf } from "./scheduleListPdf.js";
import { exportCastCalendarPdf } from "./castCalendarPdf.js";
import { ScheduleTable } from "./horizontal.jsx";
import { extrasCount } from "./desglose.js";
import { HoursPicker } from "./widgets.jsx";
import { browserCopyIsNewer, newerCopyQuestion, otherProjectQuestion, writePlan } from "./fileOpen.js";
import { exportCallSheetPdf } from "./callsheetPdf.js";
import { CallSheetView } from "./callsheet.jsx";
import { ProductionView } from "./production.jsx";
import { BudgetView } from "./budget.jsx";
import Ribbon from "./Ribbon.jsx";
import { budgetOf, updateBudgetSettings } from "./budget.js";
import { applyScriptBreakdown } from "./fromScript.js";
import { exportBudgetCsv, exportBudgetPdf } from "./budgetExport.js";
import { BreakdownView } from "./breakdown.jsx";
import { exportBreakdownPdf } from "./breakdownPdf.js";
import { sceneShots, suggestedMinutes, setLocationFields, actorOf, canEditPages, mergeOwn, migrateToContract, scenePages, setScenePages } from "./contract.js";
import mordisco from "../../../design-system/icons/mordisquito-slashes-red.png";
import { INT_EXT, TIMES_OF_DAY, addScene, canEditScene, parseSceneLabel, removeScene, sceneForm, toggleCharacter, updateScene } from "./scenes.js";

const store = createProjectStore();

// Modo incrustado (docs/APLICACION-UNICA.md): dentro de la carcasa de MORDISQUITO STUDIO, con
// ?proyecto=<id>&incrustada=1. La carcasa pone la marca, el título, los proyectos y el archivo;
// ORDEN solo trabaja sobre el proyecto del almacén y guarda ahí lo suyo.
const EMBEDDED = new URLSearchParams(globalThis.location?.search ?? "").get("incrustada") === "1";

export default function App() {
  const [project, setProject] = useState(null);
  const [source, setSource] = useState(null); // "store" | "file"
  const [error, setError] = useState("");
  const [projects, setProjects] = useState([]);

  useEffect(() => {
    const id = projectIdFromUrl();
    if (id) {
      store.getProject(id)
        .then((found) => (found ? open(found, "store") : setError(`No se encuentra el proyecto ${id}.`)))
        .catch((reason) => setError(reason.message));
    } else {
      store.listProjects().then(setProjects).catch(() => setProjects([]));
    }
  }, []);

  function open(found, from) {
    // Datos que versiones anteriores de ORDEN guardaban aparte pasan al contrato.
    const { project: migratedProject, changed: migratedChanged } = migrateToContract(normalizeStudioProject(found));
    // Lo que TRAMA etiquetó en el guion llega solo a la hoja de desglose de cada escena (se aplica al
    // abrir y, en la aplicación única, al volver a esta sección, que recarga ORDEN).
    const { project: migrated, changed: scriptChanged } = applyScriptBreakdown(migratedProject);
    const changed = migratedChanged || scriptChanged;
    if (changed && from === "store") store.getProject(migrated.id).then((stored) => store.saveProject(mergeOwn(stored, migrated))).catch(() => {});
    setProject(migrated);
    setSource(from);
    if (from === "store") {
      const url = new URL(location.href);
      url.searchParams.set(PROJECT_PARAM, found.id);
      history.replaceState(null, "", url);
      // Recordar el archivo del proyecto tras recargar (B7): «Guardar» vuelve a escribir en él,
      // leyéndolo antes. Dentro de la carcasa no: el archivo es suyo.
      if (!EMBEDDED) relinkFile(found.id);
    }
  }

  // Archivo de proyecto («La cena.mordi», ver docs/ARCHIVO-DE-PROYECTO.md): el archivo
  // manda y el almacén del navegador es la copia de trabajo. `handle` (Chrome/Edge) permite
  // guardar luego encima del mismo archivo.
  const [file, setFile] = useState(null); // { handle, name, readOnly }

  // Tras recargar: recuperar el archivo recordado y comparar su contenido con la copia del
  // navegador (X11). Sin permiso de lectura todavía, se enlaza «sin comprobar»; si el archivo ya
  // no está donde estaba, se olvida el enlace (X10).
  async function relinkFile(projectId) {
    const handle = await rememberedHandle(projectId);
    if (!handle) return;
    let sig = null;
    let readOnly = false;
    try {
      const { project: onDisk, readOnly: newer } = readProjectFile(await (await handle.getFile()).text());
      sig = contentSignature(onDisk);
      readOnly = newer;
    } catch (reason) {
      if (reason?.name === "NotFoundError") {
        forgetHandle(projectId);
        return;
      }
    }
    setFile((current) => current ?? { handle, name: handle.name, readOnly, sig });
  }

  async function openFile(picked, handle = null) {
    try {
      const { project: read, readOnly } = readProjectFile(await picked.text());
      // B8: si este navegador tiene el mismo proyecto con cambios posteriores al archivo, se
      // pregunta. Si no se quiere sustituir, se abre la copia del navegador y el archivo queda
      // enlazado: al guardar se fusiona con él (B7), así que no se pierde nada de ninguno.
      const local = await store.getProject(read.id).catch(() => null);
      if (browserCopyIsNewer(local, read) && !window.confirm(newerCopyQuestion(local))) {
        setFile({ handle, name: picked.name, readOnly, sig: contentSignature(read) });
        open(local, "store");
        return;
      }
      let from = "file";
      try {
        await store.saveProject(read);
        from = "store";
      } catch {
        // Sin almacén (p. ej. navegador sin IndexedDB): se trabaja solo con el archivo.
      }
      setFile({ handle, name: picked.name, readOnly, sig: contentSignature(read) });
      open(read, from);
    } catch (reason) {
      setError(reason instanceof ProjectFileError ? reason.message : "El archivo no es un proyecto de MORDISQUITO STUDIO válido.");
    }
  }

  // Chrome y Edge: selector del sistema, que permite guardar encima. Los demás: <input type="file">.
  async function pickFile(fallback) {
    if (!window.showOpenFilePicker) return fallback();
    try {
      const [handle] = await window.showOpenFilePicker({ types: PROJECT_FILE_TYPES, multiple: false });
      await openFile(await handle.getFile(), handle);
      const { project: opened } = readProjectFile(await (await handle.getFile()).text());
      rememberHandle(opened.id, handle);
    } catch (reason) {
      if (reason?.name !== "AbortError") setError("No se pudo abrir el archivo.");
    }
  }

  async function create(title) {
    try {
      open(await store.createProject({ title }), "store");
    } catch {
      open(createStudioProject({ title }), "file");
    }
  }

  if (!project && EMBEDDED) return <div className="ms-vacio">{error ? <><h2>No se puede abrir el plan de rodaje</h2><p>{error}</p></> : <p>Cargando el plan de rodaje…</p>}</div>;
  if (!project) return <Welcome projects={projects} error={error} onPick={(item) => open(item, "store")} onFile={openFile} onPickFile={pickFile} onCreate={create} />;
  return <Planner project={project} source={source} file={file} onFile={setFile} onChange={setProject} />;
}

function Welcome({ projects, error, onPick, onFile, onPickFile, onCreate }) {
  const [title, setTitle] = useState("");
  const input = useRef(null);
  return (
    <main className="welcome">
      <p className="ms-rotulo">MORDISQUITO STUDIO</p>
      <Brand />
      <p className="lede">Plan de rodaje, orden del día y desglose. Empieza desde cero o a partir del guion escrito en TRAMA.</p>
      {error && <p className="error">{error}</p>}
      <form className="new-project" onSubmit={(event) => { event.preventDefault(); onCreate(title.trim()); }}>
        <input placeholder="Título de la película" value={title} onChange={(event) => setTitle(event.target.value)} />
        <button className="ms-boton-principal" type="submit">Nuevo plan de rodaje</button>
      </form>
      {projects.length > 0 && (
        <section>
          <h2>Proyectos del estudio</h2>
          <ul className="project-list">
            {projects.map((item) => (
              <li key={item.id}>
                <button onClick={() => onPick(item)}>
                  <strong>{item.work?.title || "Sin título"}</strong>
                  <span>{(item.scenes ?? []).length} escenas</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <button className="file-button" onClick={() => onPickFile(() => input.current?.click())}>Abrir proyecto ({PROJECT_EXTENSION})</button>
      <input ref={input} type="file" hidden accept={OPEN_ACCEPT} onChange={(event) => event.target.files[0] && onFile(event.target.files[0])} />
      {projects.length === 0 && <p className="hint">Si ya tienes el proyecto en otra app del estudio, abre su archivo {PROJECT_EXTENSION} (también valen los .mordisquito y .json de antes).</p>}
    </main>
  );
}

function Planner({ project, source, file, onFile, onChange }) {
  const plan = useMemo(() => normalizePlan(project.modules[MODULE] ?? emptyPlan()), [project]);
  const [view, setView] = useState("plan"); // plan | call | production | breakdown
  const [layout, setLayout] = useState(() => { try { return localStorage.getItem("orden.layout") || "vertical"; } catch { return "vertical"; } }); // vertical | horizontal
  const chooseLayout = (next) => { setLayout(next); try { localStorage.setItem("orden.layout", next); } catch { /* sin almacenamiento */ } };
  // Paneles del plan (izquierdo y Propiedades): se pliegan desde la barra de estado o desde Ver.
  const [panels, setPanels] = useState(() => { try { return { left: localStorage.getItem("orden.panel-izquierdo") !== "0", props: localStorage.getItem("orden.panel-propiedades") !== "0" }; } catch { return { left: true, props: true }; } });
  const togglePanel = (key) => setPanels((current) => {
    const next = { ...current, [key]: !current[key] };
    try { localStorage.setItem(key === "left" ? "orden.panel-izquierdo" : "orden.panel-propiedades", next[key] ? "1" : "0"); } catch { /* sin almacenamiento */ }
    return next;
  });
  const [breakdownSceneId, setBreakdownSceneId] = useState(null);
  const [selected, setSelected] = useState(null); // { kind: "scene" | "day", id }
  const [callDayId, setCallDayId] = useState(null);
  const [saved, setSaved] = useState(""); // hora del último guardado en el almacén; vacío hasta que se guarda
  const dirty = useRef(false);
  const sharedDirty = useRef(false);
  // La obra (work) tal como estaba al abrir o al guardar por última vez, una para el almacén y
  // otra para el archivo: al guardar solo van los campos que ORDEN ha cambiado desde entonces
  // (work no tiene dueño; ver mergeOwn).
  const baseWork = useRef({ store: project.work, file: project.work });
  // Deshacer / rehacer: estados anteriores del proyecto. Los cambios seguidos (escribir en un
  // campo) se agrupan en un solo paso si llegan con menos de 0,8 s entre ellos.
  const history = useRef({ past: [], future: [], last: 0 });
  const [, setHistoryVersion] = useState(0);

  function record() {
    const steps = history.current;
    const now = Date.now();
    if (now - steps.last > 800) {
      steps.past.push(project);
      if (steps.past.length > 100) steps.past.shift();
    }
    steps.future = [];
    steps.last = now;
    setHistoryVersion((version) => version + 1);
  }

  function change(next) {
    record();
    dirty.current = true;
    setSaved(source === "store" ? "guardando…" : "sin guardar");
    onChange(setModuleData(project, MODULE, next));
  }

  // Cambios en escenas, personajes, localizaciones o datos de la obra (no solo en el plan).
  function changeProject(next) {
    record();
    dirty.current = true;
    sharedDirty.current = true;
    setSaved(source === "store" ? "guardando…" : "sin guardar");
    onChange(next);
  }

  // Vuelve a un estado guardado en el historial (deshacer o rehacer). Puede tocar datos
  // compartidos, así que se guarda el proyecto completo.
  function travel(from, to) {
    const steps = history.current;
    if (!steps[from].length) return;
    steps[to].push(project);
    const target = steps[from].pop();
    steps.last = 0;
    dirty.current = true;
    sharedDirty.current = true;
    setSaved(source === "store" ? "guardando…" : "sin guardar");
    setHistoryVersion((version) => version + 1);
    onChange(target);
  }
  const undo = () => travel("past", "future");
  const redo = () => travel("future", "past");

  // Ctrl+Z / Ctrl+Y (o Ctrl+Mayús+Z). Dentro de un campo de texto manda el deshacer del propio campo.
  useEffect(() => {
    const onKey = (event) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      // Ctrl+S guarda y Ctrl+Mayús+S guarda como, también dentro de un campo (no en modo incrustado).
      if (key === "s" && !EMBEDDED) { event.preventDefault(); saveFile(event.shiftKey); return; }
      if (event.target.closest?.("input, textarea, select, [contenteditable]")) return;
      if (key === "z" && !event.shiftKey) { event.preventDefault(); undo(); }
      else if (key === "y" || (key === "z" && event.shiftKey)) { event.preventDefault(); redo(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function addNewScene() {
    const day = selected?.kind === "day" ? selected.id : null;
    const { project: next, sceneId } = addScene(project, {});
    const nextPlan = day ? moveScene(plan, sceneId, day) : plan;
    changeProject(setModuleData(next, MODULE, nextPlan));
    setSelected({ kind: "scene", id: sceneId });
  }

  // Guardado en el almacén: poco después del último cambio (medio segundo; una décima dentro de
  // la carcasa, que puede cambiar de sección en cualquier momento), o al momento si ORDEN se va
  // (otra sección, cerrar la pestaña, pulsar fuera del marco). Siempre se relee el almacén y se
  // aplica solo lo de ORDEN (mergeOwnModule): otra sección o la carcasa pueden haber escrito
  // entre medias. Los guardados van en fila para que uno no pise a otro.
  const latest = useRef(project);
  latest.current = project;
  const savePending = useRef(false);
  const saving = useRef(Promise.resolve());
  const saveNow = useRef(null);
  saveNow.current = () => {
    if (!savePending.current || source !== "store") return saving.current;
    savePending.current = false;
    const current = latest.current;
    saving.current = saving.current
      .then(() => store.getProject(current.id))
      .then((stored) => store.saveProject(mergeOwn(stored, current, baseWork.current.store)))
      .then(() => { sharedDirty.current = false; baseWork.current.store = current.work; setSaved(clock()); })
      .catch(() => { savePending.current = true; setSaved("error al guardar"); });
    return saving.current;
  };

  useEffect(() => {
    if (!dirty.current || source !== "store") return undefined;
    savePending.current = true;
    const timer = setTimeout(() => saveNow.current(), EMBEDDED ? 100 : 500);
    return () => clearTimeout(timer);
  }, [project, source]);

  useEffect(() => {
    const flush = () => saveNow.current();
    const onVisibility = () => { if (document.visibilityState === "hidden") flush(); };
    // La carcasa puede pedir «guarda ahora» antes de cambiar de sección o de guardar el archivo,
    // y esperar la respuesta: { type: "mordisquito:guardar" } → { type: "mordisquito:guardado" }.
    const onMessage = (event) => {
      if (event.source !== window.parent || event.origin !== window.location.origin || event.data?.type !== "mordisquito:guardar") return;
      saveNow.current().then(() => window.parent.postMessage({ type: "mordisquito:guardado", app: MODULE, id: event.data.id ?? null }, window.location.origin === "null" ? "*" : window.location.origin));
    };
    window.addEventListener("pagehide", flush);
    window.addEventListener("blur", flush);
    window.addEventListener("message", onMessage);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("blur", flush);
      window.removeEventListener("message", onMessage);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  // Guardar el archivo de proyecto (PROJECT_EXTENSION):
  // - abierto en Chrome/Edge: encima del mismo archivo, releyéndolo antes y cambiando solo lo de
  //   ORDEN (así no se pisa lo que otra app haya guardado entretanto);
  // - si no, Chrome/Edge preguntan dónde guardarlo; Safari/Firefox descargan una copia.
  // El estado del archivo se calcula comparando el contenido (X11): «cambios sin guardar» si la
  // copia de trabajo es distinta de lo que hay en el archivo, también tras recargar. Si no se pudo
  // leer el archivo (sin permiso aún), se dice que no está comprobado. `fileNote` es un aviso
  // puntual (un error, una descarga) que desaparece con el siguiente cambio.
  const [fileNote, setFileNote] = useState("");
  const currentSig = useMemo(() => (file ? contentSignature(project) : null), [file, project]);
  const unsaved = Boolean(file && file.sig && file.sig !== currentSig);
  const unchecked = Boolean(file && !file.sig);
  const firstRender = useRef(true);
  useEffect(() => { if (firstRender.current) { firstRender.current = false; return; } setFileNote(""); }, [project]);

  // Aviso del navegador al cerrar o recargar con cambios que aún no están en el archivo (la
  // copia del navegador sí se guarda sola, pero lo que vale es el archivo).
  const unsavedFile = Boolean(!EMBEDDED && file && !file.readOnly && unsaved);
  useEffect(() => {
    if (!unsavedFile) return undefined;
    const warn = (event) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsavedFile]);

  // `asNew` = «Guardar como…»: siempre pregunta dónde (o descarga una copia) y, tras guardar, el
  // proyecto queda enlazado al archivo nuevo. Sin `asNew` escribe en el archivo enlazado.
  async function saveFile(asNew = false) {
    if (EMBEDDED) return;
    if (file?.readOnly) {
      setFileNote("Solo lectura: el archivo se guardó con una versión más nueva.");
      return;
    }
    try {
      // Safari y Firefox: solo se puede descargar una copia nueva; no sobrescribe nada.
      if ((asNew || !file?.handle) && !window.showSaveFilePicker) {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(new Blob([writeProjectFile(project, { app: MODULE })], { type: PROJECT_MIME }));
        link.download = projectFileName(project);
        link.click();
        URL.revokeObjectURL(link.href);
        setFileNote(`Archivo descargado ${clock()}`);
        return;
      }
      // Regla al escribir en un archivo (B7, docs/ARCHIVO-DE-PROYECTO.md): leer siempre lo que
      // hay antes de escribir. Mismo proyecto → fusionar (solo cambia lo de ORDEN, aunque esta
      // copia sea vieja); otro proyecto → preguntar; archivo nuevo o vacío → la copia tal cual.
      let handle = asNew ? null : file?.handle ?? null;
      if (handle && !(await canWrite(handle))) {
        setFileNote("Sin permiso para escribir en el archivo.");
        return;
      }
      if (!handle) handle = await window.showSaveFilePicker({ suggestedName: projectFileName(project), types: PROJECT_FILE_TYPES });
      const target = inspectTarget(await (await handle.getFile()).text(), project.id);
      const action = writePlan(target);
      if (action === "readOnly") throw new ProjectFileError("El archivo se guardó con una versión más nueva: actualiza la app para guardar en él.");
      if (action === "ask" && !window.confirm(otherProjectQuestion(target, project))) {
        setFileNote("No se ha guardado.");
        return;
      }
      const text = action === "merge"
        ? writeProjectFile(mergeOwn(target.project, project, baseWork.current.file), { app: MODULE })
        : writeProjectFile(project, { app: MODULE });
      await writeHandle(handle, text);
      baseWork.current.file = project.work;
      rememberHandle(project.id, handle);
      // Tras guardar, el archivo contiene esta copia: de ahí en adelante «cambios» es lo que se cambie después.
      onFile({ handle, name: handle.name, readOnly: false, sig: contentSignature(project), savedAt: clock() });
      if (asNew) setFileNote(`Guardado como ${handle.name} ${clock()}`);
      if (source !== "store") setSaved(clock());
    } catch (reason) {
      if (reason?.name === "AbortError") return;
      // X10: el archivo recordado se movió o se borró → olvidar el enlace y explicarlo.
      if (reason?.name === "NotFoundError") {
        forgetHandle(project.id);
        onFile(null);
        setFileNote("El archivo ya no está donde estaba. Usa «Guardar como…».");
        return;
      }
      setFileNote(reason instanceof ProjectFileError ? reason.message : "No se pudo guardar el archivo.");
    }
  }

  function addDay() {
    const day = createDay();
    change({ ...plan, days: [...plan.days, day] });
    setSelected({ kind: "day", id: day.id });
  }

  const pending = unscheduledIds(project, plan);
  // Datos de la barra de estado: las mismas cuentas que el plan (páginas y tiempo de las escenas activas).
  const totals = useMemo(() => {
    const scenes = project.scenes.filter((scene) => scene.status !== "missing");
    return {
      scenes: scenes.length,
      pages: scenes.reduce((sum, scene) => sum + (scenePages(project, scene.id) || 0), 0),
      minutes: plan.days.reduce((sum, day) => sum + dayMinutes(plan, day), 0),
    };
  }, [project, plan]);
  const callDay = plan.days.find((day) => day.id === callDayId) ?? plan.days[0];
  // Un solo botón principal por pantalla: exportar el PDF de lo que se está viendo.
  const exportPdf = {
    plan: () => (layout === "horizontal" ? exportScheduleListPdf(project, plan) : exportPlanPdf(project, plan)),
    call: callDay && (() => exportCallSheetPdf(project, plan, callDay.id)),
    breakdown: project.scenes.length > 0 && (() => exportBreakdownPdf(project, plan)),
    production: plan.days.length > 0 && (() => exportCastCalendarPdf(project, plan)),
    budget: () => exportBudgetPdf(project, plan),
  }[view];

  // Cinta plegada: Archivo · Edición · Ver | Plan · Desglose · Presupuesto | Ayuda. Solo lo que existe.
  const canSave = !EMBEDDED;
  const ribbonTabs = [
    {
      key: "archivo", label: "Archivo", common: true,
      groups: [
        ...(canSave ? [{ name: "Proyecto", items: [
          { label: "Guardar", onClick: () => saveFile(), disabled: file?.readOnly, title: file?.handle ? `Guarda en ${file.name} (solo cambia lo de ORDEN) · Ctrl+S` : `Guarda el proyecto en un archivo ${PROJECT_EXTENSION} · Ctrl+S` },
          { label: "Guardar como…", onClick: () => saveFile(true), disabled: file?.readOnly, title: "Guarda una copia en otro archivo (pregunta dónde) y sigue trabajando en él · Ctrl+Mayús+S" },
        ] }] : []),
        { name: "Exportar", items: [
          { label: "Exportar PDF", onClick: exportPdf || undefined, disabled: !exportPdf, title: "PDF de lo que se está viendo" },
          { label: "Hoja de cálculo", onClick: () => exportBudgetCsv(project, plan), disabled: view !== "budget", title: "Presupuesto en CSV, para seguir en Excel u otra herramienta (solo en Presupuesto)" },
        ] },
      ],
    },
    {
      key: "edicion", label: "Edición", common: true,
      groups: [{ name: "Historial", items: [
        { label: "Deshacer", onClick: undo, disabled: !history.current.past.length, title: "Deshacer (Ctrl+Z)" },
        { label: "Rehacer", onClick: redo, disabled: !history.current.future.length, title: "Rehacer (Ctrl+Y)" },
      ] }],
    },
    {
      key: "ver", label: "Ver", common: true,
      groups: [
        { name: "Plan de rodaje", items: view === "plan" ? [
          { label: "Vertical", active: layout === "vertical", onClick: () => chooseLayout("vertical"), title: "Tiras en vertical (stripboard)" },
          { label: "Horizontal", active: layout === "horizontal", onClick: () => chooseLayout("horizontal"), title: "Una fila por escena, con su hora" },
        ] : [{ type: "note", label: "La disposición vertical u horizontal se elige en la vista Plan." }] },
        { name: "Paneles", items: view === "plan" ? [
          { label: "Panel izquierdo", active: panels.left, onClick: () => togglePanel("left") },
          { label: "Propiedades", active: panels.props, onClick: () => togglePanel("props") },
        ] : [{ type: "note", label: "Los paneles laterales son de la vista Plan." }] },
      ],
    },
    null,
    {
      key: "plan", label: "Plan",
      groups: [{ name: "Escenas y jornadas", items: [
        { label: "+ Escena", onClick: () => { setView("plan"); addNewScene(); }, title: "Si hay una jornada seleccionada, la escena entra en ella" },
        { label: "+ Jornada", onClick: () => { setView("plan"); addDay(); } },
        { label: "Una jornada por localización", onClick: () => { setView("plan"); change(proposeByLocation(project, plan)); }, disabled: pending.length === 0, title: "Crea una jornada por cada localización con las escenas que aún no tienen jornada" },
      ] }],
    },
    {
      key: "desglose", label: "Desglose",
      groups: [{ name: "Hoja de desglose", items: [
        { label: "Ver el desglose", active: view === "breakdown", onClick: () => setView("breakdown") },
        { label: "PDF del desglose", onClick: () => exportBreakdownPdf(project, plan), disabled: project.scenes.length === 0 },
      ] }],
    },
    {
      key: "presupuesto", label: "Presupuesto",
      groups: [
        { name: "Presupuesto", items: [
          { label: "Ver el presupuesto", active: view === "budget", onClick: () => setView("budget") },
          { label: "Ver como modelo ICAA", active: Boolean(budgetOf(plan).icaaView), onClick: () => { setView("budget"); change(updateBudgetSettings(plan, { icaaView: !budgetOf(plan).icaaView })); }, title: "Reordena las mismas líneas en las cuentas del modelo oficial del ICAA, sin duplicar datos" },
        ] },
        { name: "Exportar", items: [
          { label: "Hoja de cálculo", onClick: () => exportBudgetCsv(project, plan), title: "Presupuesto en CSV, para seguir en Excel u otra herramienta" },
          { label: "PDF del presupuesto", onClick: () => exportBudgetPdf(project, plan) },
        ] },
      ],
    },
    null,
    {
      key: "ayuda", label: "Ayuda", common: true,
      groups: [{ name: "Teclas", items: [{ type: "note", label: "Ctrl+Z deshacer · Ctrl+Y rehacer · Ctrl+S guardar · Ctrl+Mayús+S guardar como" }] }],
    },
  ];

  return (
    <div className={`app ${EMBEDDED ? "incrustada" : ""}`}>
      <Ribbon tabs={ribbonTabs} />
      <header className="ms-cabecera">
        {!EMBEDDED && <Brand />}
        <div className="ms-contexto">
          <nav className="ms-vistas" aria-label="Vistas">
            {VIEWS.map(([key, label]) => <button key={key} className={view === key ? "activa" : ""} aria-current={view === key ? "page" : undefined} onClick={() => setView(key)}>{label}</button>)}
          </nav>
          <div className="ms-estado-guardado">
            {!EMBEDDED && <><b className="nombre-proyecto">{project.work.title || "Sin título"}</b> · </>}
            {EMBEDDED ? (saved === "error al guardar" ? "No se pudo guardar en el proyecto" : /^\d/.test(saved) ? "Guardado en el proyecto" : "") : file ? `${file.name}${file.readOnly ? " (solo lectura)" : ""} · ${fileNote || (unsaved ? "cambios sin guardar" : unchecked ? "sin comprobar con el archivo" : file.savedAt ? `guardado ${file.savedAt}` : "sin cambios")}` : source === "store" ? `En este navegador · ${saved || "sin cambios"}${fileNote ? ` · ${fileNote}` : ""}` : `Sin guardar${saved ? ` · ${saved}` : ""}${fileNote ? ` · ${fileNote}` : ""}`}
          </div>
        </div>
        <div className="ms-acciones">
          {!EMBEDDED && (
            <button className="ms-boton" onClick={() => saveFile()} disabled={file?.readOnly}
              title={file?.handle ? `Guarda en ${file.name} (solo cambia lo de ORDEN) · Ctrl+S` : `Guarda el proyecto en un archivo ${PROJECT_EXTENSION} · Ctrl+S`}>Guardar</button>
          )}
          {exportPdf && <button className="ms-boton-principal" onClick={exportPdf}>Exportar PDF</button>}
        </div>
      </header>

      {view === "plan" && (
        <div className={`area area-plan${panels.left ? "" : " sin-lateral"}${panels.props ? "" : " sin-propiedades"}`}>
          {panels.left && <PlanSidebar project={project} plan={plan} pending={pending} selected={selected} onSelect={setSelected} />}
          <main className="lienzo">
            {project.scenes.length === 0
              ? <div className="ms-vacio"><h2>Aún no hay escenas</h2><p>Créalas con «+ Escena» o escribe el guion en TRAMA.</p></div>
              : layout === "horizontal"
                ? <ScheduleTable project={project} plan={plan} pending={pending} selected={selected} onSelect={setSelected} onChange={change} />
                : <Stripboard project={project} plan={plan} pending={pending} selected={selected} onSelect={setSelected} onChange={change} onChangeProject={changeProject} />}
          </main>
          {panels.props && <aside className="ms-panel propiedades">
            <div className="ms-panel-titulo">Propiedades <span className="ms-panel-indice">02</span></div>
            <Inspector project={project} plan={plan} selected={selected} onSelect={setSelected} onChange={change} onChangeProject={changeProject} onClear={() => setSelected(null)} />
          </aside>}
        </div>
      )}
      {view === "call" && <main className="area"><CallSheetView project={project} plan={plan} dayId={callDay?.id} onSelectDay={setCallDayId} onChange={change} onChangeProject={changeProject} /></main>}
      {view === "budget" && <main className="area"><BudgetView project={project} plan={plan} onChange={change} /></main>}
      {view === "production" && <main className="area"><ProductionView project={project} plan={plan} onChange={change} onChangeProject={changeProject} /></main>}
      {view === "breakdown" && <main className="area"><BreakdownView project={project} plan={plan} sceneId={breakdownSceneId} onSelectScene={setBreakdownSceneId} onChange={change} onChangeProject={changeProject} /></main>}
      <footer className="ms-estado">
        <div className="ms-estado-datos">
          <span><b>{plan.days.length}</b> {plan.days.length === 1 ? "jornada" : "jornadas"}</span>
          <span><b>{totals.scenes}</b> {totals.scenes === 1 ? "escena" : "escenas"}</span>
          <span><b>{formatEighths(totals.pages) || "0"}</b> págs.</span>
          <span><b>{formatDuration(totals.minutes) || "0m"}</b> en total</span>
          <span className={pending.length ? "warn-text" : ""}><b>{pending.length}</b> sin jornada</span>
        </div>
        <div className="ms-estado-teclas">Ctrl+Z deshacer · Ctrl+Y rehacer · Ctrl+S guardar</div>
        <div className="ms-estado-interruptores">
          {view === "plan" && <>
            <button className={panels.left ? "on" : ""} aria-pressed={panels.left} onClick={() => togglePanel("left")} title="Mostrar u ocultar el panel izquierdo">Panel izquierdo</button>
            <button className={panels.props ? "on" : ""} aria-pressed={panels.props} onClick={() => togglePanel("props")} title="Mostrar u ocultar Propiedades">Propiedades</button>
          </>}
        </div>
      </footer>
    </div>
  );
}

// Extensiones que se pueden abrir: la actual y las anteriores (.mordisquito, .json).
const OPEN_ACCEPT = [...PROJECT_FILE_TYPES.flatMap((type) => Object.entries(type.accept).flatMap(([mime, extensions]) => [mime, ...extensions])), "application/json"].join(",");

// Escribe un archivo con el permiso del navegador (Chrome/Edge lo piden la primera vez).
async function writeHandle(handle, text) {
  const writable = await handle.createWritable();
  await writable.write(text);
  await writable.close();
}

// Hora de guardado, como en SET: «En este navegador · 11:36».
const clock = () => new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });

const VIEWS = [["plan", "Plan"], ["call", "Orden del día"], ["breakdown", "Desglose"], ["production", "Producción"], ["budget", "Presupuesto"]];

// Marca común de las apps (design-system): nombre, mordisco y «EDITOR DE …».
function Brand() {
  return (
    <div className="ms-marca">
      <div className="ms-marca-nombre">ORDEN<img className="ms-marca-mordisco" src={mordisco} alt="" /></div>
      <div className="ms-marca-sub"><span>Editor de plan de rodaje</span><small>por El Mordisquito Films</small></div>
    </div>
  );
}

// Panel izquierdo del plan: escenas sin jornada (para arrastrar), jornadas y reparto.
function PlanSidebar({ project, plan, pending, selected, onSelect }) {
  const [tab, setTab] = useState("escenas");
  const [query, setQuery] = useState("");
  const match = (text) => !query.trim() || String(text).toLowerCase().includes(query.trim().toLowerCase());
  const calendar = new Map(castCalendar(project, plan).map((row) => [row.character.id, row.days]));
  return (
    <aside className="ms-panel lateral">
      <div className="ms-pestanas">
        {[["escenas", "Escenas"], ["jornadas", "Jornadas"], ["reparto", "Reparto"]].map(([key, label]) => (
          <button key={key} className={tab === key ? "activa" : ""} onClick={() => setTab(key)}>{label}</button>
        ))}
      </div>
      {tab === "escenas" && (
        <>
          <div className="ms-panel-titulo">Sin jornada <span className="ms-panel-indice">{String(pending.length).padStart(2, "0")}</span></div>
          <input className="ms-buscador" placeholder="Buscar escena o localización" value={query} onChange={(event) => setQuery(event.target.value)} />
          <ul className="lista">
            {pending.map((id) => sceneInfo(project, id)).filter((info) => match(`${info.code} ${info.location} ${info.heading} ${info.summary ?? ""}`)).map((info) => (
              <li key={info.id} draggable onDragStart={(event) => event.dataTransfer.setData("text/scene", info.id)}
                className={selected?.kind === "scene" && selected.id === info.id ? "activa" : ""} onClick={() => onSelect({ kind: "scene", id: info.id, itemId: null })}>
                <i className={`muestra tone-${stripTone(info)}`} /><b>{info.code}</b> {info.location || info.heading || "Sin localización"}
                <small>{[shortIntExt(info.intExt), info.timeOfDay, formatEighths(scenePages(project, info.id)) && `${formatEighths(scenePages(project, info.id))} págs.`].filter(Boolean).join(" · ")}</small>
              </li>
            ))}
          </ul>
          {!pending.length && <p className="ms-ayuda">Todas las escenas tienen jornada.</p>}
          <p className="ms-ayuda">Arrastra una escena al plan: sobre una tira la coloca delante; sobre un «Fin de jornada», al final de esa jornada.</p>
        </>
      )}
      {tab === "jornadas" && (
        <ul className="lista">
          {plan.days.map((day, index) => (
            <li key={day.id} className={selected?.kind === "day" && selected.id === day.id ? "activa" : ""} onClick={() => onSelect({ kind: "day", id: day.id })}>
              <b>Jornada {index + 1}</b> {day.date ? formatDay(day.date) : "sin fecha"}
              <small className={allDayWarnings(project, plan, day).length ? "warn-text" : ""}>{day.sceneIds.length} esc. · {formatEighths(dayPages(project, plan, day)) || "0"} págs. · {budgetText(plan, day)}</small>
            </li>
          ))}
          {!plan.days.length && <p className="ms-ayuda">Crea jornadas con «+ Jornada» o «Una jornada por localización».</p>}
        </ul>
      )}
      {tab === "reparto" && (
        <ul className="lista">
          {numberedCast(project).map(({ character, number }) => (
            <li key={character.id}>
              <b>{number}. {character.name}</b> {actorOf(project, character.id)}
              <small>{calendar.get(character.id)?.length ? `Jornadas ${calendar.get(character.id).join(", ")}` : "sin jornadas"}</small>
            </li>
          ))}
          <p className="ms-ayuda">El actor o actriz de cada personaje se escribe en Producción.</p>
        </ul>
      )}
    </aside>
  );
}

const allowDrop = (event) => event.preventDefault();
const dragged = (event) => event.dataTransfer.getData("text/scene");
const HINT = "Arrastra las tiras para ordenarlas: suéltalas sobre otra tira, sobre un «Fin de jornada» o sobre «Sin jornada». Las casillas de cada tira se editan con un clic.";

function formatDay(value) {
  return value ? new Date(`${value}T12:00:00`).toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" }) : "";
}

// Formulario de una escena creada en ORDEN. Los textos se guardan al salir del campo para no
// crear personajes o localizaciones a medio escribir.
function SceneEditor({ project, plan, sceneId, selected, onChange, onChangeProject, onClear }) {
  const scene = project.scenes.find((item) => item.id === sceneId);
  const [form, setForm] = useState(() => sceneForm(project, scene));
  useEffect(() => setForm(sceneForm(project, scene)), [scene]);
  const [label, setLabel] = useState(null);
  const shownLabel = sceneInfo(project, sceneId).code.replace("—", "");
  const planned = plan.days.some((day) => day.sceneIds.includes(sceneId));
  const commit = (fields) => onChangeProject(updateScene(project, sceneId, fields));
  const text = (key, props) => (
    <input {...props} value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })}
      onBlur={() => commit({ [key]: form[key] })} onKeyDown={(event) => event.key === "Enter" && event.target.blur()} />
  );
  const choice = (key, options) => (
    <select value={form[key]} onChange={(event) => { setForm({ ...form, [key]: event.target.value }); commit({ [key]: event.target.value }); }}>
      {[...new Set([...options, form[key]])].filter(Boolean).map((option) => <option key={option}>{option}</option>)}
    </select>
  );
  return (
    <div className="inspector scene-editor">
      <strong>Escena {sceneInfo(project, sceneId).code}</strong>
      <div className="pareja">
        {sceneNumbering(project) === "sequences" ? (
          <>
            <label>Secuencia {text("number", { className: "num", placeholder: "1" })}</label>
            <label>Escena {text("letter", { className: "letter", placeholder: "A" })}</label>
          </>
        ) : (
          <label>Número <input className="num" placeholder="3" value={label ?? shownLabel} title="Como se ve en el plan: 3, 3A…"
            onChange={(event) => setLabel(event.target.value)}
            onBlur={() => { const parsed = parseSceneLabel(project, label ?? shownLabel); if (parsed) commit(parsed); setLabel(null); }}
            onKeyDown={(event) => event.key === "Enter" && event.target.blur()} /></label>
        )}
      </div>
      <div className="pareja">
        <label>Int / Ext {choice("intExt", INT_EXT)}</label>
        <label>Día / Noche {choice("timeOfDay", TIMES_OF_DAY)}</label>
      </div>
      <label>Localización {text("location", { placeholder: "Cocina, calle…", list: "orden-locations" })}</label>
      <label>Personajes {text("characters", { className: "wide", placeholder: "Separados por comas", list: "orden-characters" })}</label>
      <label>Páginas <PagesInput value={scenePages(project, sceneId)} onCommit={(pages) => onChangeProject(setScenePages(project, sceneId, pages))} /></label>
      <label>Sinopsis {text("summary", { className: "wide", placeholder: "Qué ocurre" })}</label>
      <datalist id="orden-locations">{project.locations.map((item) => <option key={item.id} value={item.name} />)}</datalist>
      <datalist id="orden-characters">{project.characters.map((item) => <option key={item.id} value={item.name} />)}</datalist>
      <span className="spacer" />
      <TimeSuggestion project={project} plan={plan} sceneId={sceneId} onChange={onChange} />
      <PartButtons plan={plan} selected={selected} onChange={onChange} />
      {planned && <button onClick={() => onChange(moveScene(plan, sceneId, null))}>Quitar de la jornada</button>}
      <button onClick={() => { onChangeProject(setModuleData(removeScene(project, sceneId), MODULE, moveScene(plan, sceneId, null))); onClear(); }}>Borrar escena</button>
      <button onClick={onClear}>Cerrar</button>
    </div>
  );
}

// Partir una escena en dos (p. ej. una INT/EXT que se rueda en dos sitios) o volver a unirla.
// Las partes son la misma escena: nunca se crean escenas nuevas.
// Tiempo sugerido por los planos de SET, para aceptarlo con un clic (no se usa hasta entonces).
function TimeSuggestion({ project, plan, sceneId, onChange }) {
  const suggestion = suggestedMinutes(project, sceneId);
  const { shots } = sceneShots(project, sceneId);
  if (!suggestion) {
    // Planos en SET pero sin cronometrar: se dice, para que no parezca que no hay guion técnico.
    return shots.length ? <p className="sugerencia">SET tiene {shots.length} {shots.length === 1 ? "plano" : "planos"} de esta escena, aún sin tiempos.</p> : null;
  }
  const current = sceneMinutes(plan, sceneId);
  if (current === suggestion.minutes && suggestion.timed === suggestion.shots) return null;
  const partial = suggestion.timed < suggestion.shots;
  return (
    <p className="sugerencia">
      Los planos de SET suman <b>{formatDuration(suggestion.minutes)}</b>{" "}
      ({partial ? `${suggestion.timed} de ${suggestion.shots} planos con tiempo: faltan por cronometrar` : `${suggestion.shots} planos`}).{" "}
      {current !== suggestion.minutes && <button className="link" onClick={() => onChange(setSceneMinutes(plan, sceneId, suggestion.minutes))}>{current ? "Usar este tiempo" : "Aceptar"}</button>}
    </p>
  );
}

function PartButtons({ plan, selected, onChange }) {
  const parts = sceneParts(plan, selected.id);
  const join = () => {
    let next = plan;
    parts.slice(1).forEach((part) => { next = moveItem(next, part.item.id, null); });
    onChange(updateItem(next, parts[0].item.id, { eighths: null, minutes: null }));
  };
  return (
    <>
      {selected.itemId && <button onClick={() => onChange(splitItem(plan, selected.itemId))} title="Añade otra parte de esta escena para rodarla en otro momento o jornada">Partir escena</button>}
      {parts.length > 1 && <button onClick={join} title="Junta todas las partes en la primera">Unir partes</button>}
    </>
  );
}

// Barra de edición de lo seleccionado: una escena, una barra de la jornada o una jornada.
function Inspector({ project, plan, selected, onSelect, onChange, onChangeProject, onClear }) {
  if (selected?.kind === "item") {
    const item = plan.days.flatMap((day) => day.items).find((entry) => entry.id === selected.id);
    if (!item) return <div className="inspector hint">{HINT}</div>;
    return (
      <div className="inspector">
        <strong>{ITEM_KINDS[item.type]}</strong>
        <input className="notes" placeholder="Texto de la barra" value={item.label} onChange={(event) => onChange(updateItem(plan, item.id, { label: event.target.value }))} />
        <label className="muted">Duración <DurationInput value={item.minutes} onCommit={(minutes) => onChange(updateItem(plan, item.id, { minutes }))} /></label>
        <span className="spacer" />
        <button onClick={() => { onChange(moveItem(plan, item.id, null)); onClear(); }}>Quitar</button>
        <button onClick={onClear}>Cerrar</button>
      </div>
    );
  }
  if (selected?.kind === "scene" && canEditScene(project, selected.id)) {
    return <SceneEditor key={selected.id} project={project} plan={plan} sceneId={selected.id} selected={selected} onChange={onChange} onChangeProject={onChangeProject} onClear={onClear} />;
  }
  if (selected?.kind === "scene") {
    const info = sceneInfo(project, selected.id);
    const planned = plan.days.some((day) => day.sceneIds.includes(selected.id));
    return (
      <div className="inspector">
        <strong>ESC. {info.code}</strong>
        <span>{[info.intExt, info.location || info.heading, info.timeOfDay].filter(Boolean).join(" · ")}</span>
        {info.scene && <p className="ms-ayuda">{info.scene.provisional ? `Escena creada en ${info.scene.origin?.module ?? "otra app"}: se edita allí.` : "Escena del guion: se edita en TRAMA."} Aquí puedes poner páginas (si faltan), tiempo, jornada y partes.</p>}
        <label>Págs. {canEditPages(project, selected.id)
          ? <PagesInput value={scenePages(project, selected.id)} onCommit={(pages) => onChangeProject(setScenePages(project, selected.id, pages))} />
          : <b title="Las páginas de esta escena vienen del guion: se corrigen en TRAMA">{formatEighths(scenePages(project, selected.id))}</b>}</label>
        {info.summary && <span className="muted clip">{info.summary}</span>}
        <span className="spacer" />
        <TimeSuggestion project={project} plan={plan} sceneId={selected.id} onChange={onChange} />
      <PartButtons plan={plan} selected={selected} onChange={onChange} />
        {planned && <button onClick={() => onChange(moveScene(plan, selected.id, null))}>Quitar de la jornada</button>}
        <button onClick={onClear}>Cerrar</button>
      </div>
    );
  }
  const index = plan.days.findIndex((item) => selected?.kind === "day" && item.id === selected.id);
  const day = plan.days[index];
  if (!day) {
    const incomplete = project.scenes.filter((scene) => scene.status !== "missing" && sceneWarnings(project, plan, scene.id).length).length;
    const undated = plan.days.filter((item) => !item.date).length;
    const summary = [
      incomplete && `${incomplete} ${incomplete > 1 ? "escenas incompletas" : "escena incompleta"}`,
      undated && `${undated} ${undated > 1 ? "jornadas" : "jornada"} sin fecha`,
    ].filter(Boolean);
    return (
      <div className="ms-vacio">
        <h2>Ninguna tira seleccionada</h2>
        <p>Selecciona una escena, una barra o un «Fin de jornada» para editarlo aquí.</p>
        {summary.length > 0 && <p className="warn-text">⚠ {summary.join(" · ")}</p>}
        <p className="ms-ayuda">{HINT}</p>
      </div>
    );
  }
  return (
    <div className="inspector">
      <strong>Jornada {index + 1}</strong>
      <input type="date" value={day.date} onChange={(event) => onChange(updateDay(plan, day.id, { date: event.target.value }))} />
      <label className="muted" title="Con hora de inicio, cada escena y barra recibe su hora y la jornada su hora de fin">Empieza <input type="time" value={day.start} onChange={(event) => onChange(updateDay(plan, day.id, { start: event.target.value }))} /></label>
      <span className="muted" title="Duración de esta jornada; la comida y los traslados cuentan dentro">Jornada</span>
      <HoursPicker value={day.hours} fallback={plan.schedule.dayHours} onChange={(hours) => onChange(updateDay(plan, day.id, { hours }))} />
      {day.start && <span className="muted">fin {dayEnd(plan, day)}</span>}
      <span className={dayBudget(plan, day).left < 0 ? "warn-text" : "muted"}>{budgetText(plan, day)}</span>
      <span className="muted">{day.sceneIds.length} esc. · {formatEighths(dayPages(project, plan, day)) || "0"} págs. · {dayLocations(project, day).join(" / ") || "sin localización"}</span>
      {allDayWarnings(project, plan, day).length > 0 && <span className="warn-text">⚠ {allDayWarnings(project, plan, day).join(" · ")}</span>}
      <input className="notes" placeholder="Notas de la jornada" value={day.notes} onChange={(event) => onChange(updateDay(plan, day.id, { notes: event.target.value }))} />
      <button disabled={index === 0} onClick={() => onChange(moveDay(plan, day.id, -1))} title="Antes">←</button>
      <button disabled={index === plan.days.length - 1} onClick={() => onChange(moveDay(plan, day.id, 1))} title="Después">→</button>
      {Object.entries(ITEM_KINDS).map(([type, label]) => (
        <button key={type} onClick={() => { const added = addBanner(plan, day.id, type); onChange(added.plan); onSelect({ kind: "item", id: added.itemId }); }}
          title="Barra dentro de la jornada; arrástrala a su sitio">+ {label}</button>
      ))}
      <button onClick={() => onChange(addBreak(plan, day.id, "rest"))} title="Día sin rodaje después de esta jornada">+ Descanso</button>
      <button onClick={() => onChange(addBreak(plan, day.id, "travel"))} title="Día de viaje después de esta jornada">+ Viaje</button>
      <button onClick={() => onChange(addBreak(plan, day.id, "rehearsal"))} title="Día de ensayo después de esta jornada">+ Ensayo</button>
      <button onClick={() => onChange(sortDayScenes(project, plan, day.id, "location"))} disabled={day.sceneIds.length < 2} title="Agrupa las escenas por localización para no ir y volver; las barras se quedan en su sitio">Ordenar por localización</button>
      <button onClick={() => onChange(sortDayScenes(project, plan, day.id, "light"))} disabled={day.sceneIds.length < 2} title="Amanecer, día, atardecer y noche; dentro de cada una, por localización">Ordenar por luz</button>
      <button onClick={() => onChange(autoDates(plan))} disabled={!plan.days.some((item) => item.date)} title="Pone fechas seguidas a todas las jornadas a partir de la primera que tenga fecha, contando descansos y viajes">Fechas seguidas</button>
      <label className="muted" title="Para «Fechas seguidas»; se cambia también en Producción"><input type="checkbox" checked={plan.schedule.skipWeekends} onChange={(event) => onChange(updateSchedule(plan, { skipWeekends: event.target.checked }))} /> sin fines de semana</label>
      <button onClick={() => { onChange(removeDay(plan, day.id)); onClear(); }} title="Sus escenas vuelven a «Sin jornada»">Borrar jornada</button>
      <button onClick={onClear}>Cerrar</button>
    </div>
  );
}

// Barra de ocupación de la jornada, dentro del «Fin de jornada».
function DayGauge({ budget }) {
  const fill = budget.total ? Math.min(100, (budget.used / budget.total) * 100) : 0;
  return <i className={`gauge ${budget.left < 0 ? "over" : ""}`} aria-hidden="true"><b style={{ height: `${fill}%` }} /></i>;
}

function DurationInput({ value, onCommit }) {
  const [draft, setDraft] = useState(formatDuration(value));
  useEffect(() => setDraft(formatDuration(value)), [value]);
  const commit = () => onCommit(parseDuration(draft));
  return <input className="pages" placeholder="1h" value={draft} onChange={(event) => setDraft(event.target.value)} onBlur={commit} onKeyDown={(event) => event.key === "Enter" && commit()} />;
}

function PagesInput({ value, onCommit }) {
  const [draft, setDraft] = useState(formatEighths(value));
  useEffect(() => setDraft(formatEighths(value)), [value]);
  const commit = () => onCommit(parseEighths(draft));
  return <input className="pages" placeholder="1 2/8" value={draft} onChange={(event) => setDraft(event.target.value)} onBlur={commit} onKeyDown={(event) => event.key === "Enter" && commit()} />;
}

// Plan en tiras verticales, como el stripboard clásico: cada jornada termina en su barra negra
// «Fin de jornada» y al final quedan las escenas sin jornada.
function Stripboard({ project, plan, pending, selected, onSelect, onChange, onChangeProject }) {
  const cast = numberedCast(project);
  const workdays = new Map(castCalendar(project, plan).map((row) => [row.character.id, row.days.length]));
  // Se arrastran escenas sin jornada («text/scene», su id) o elementos del plan («text/item»).
  const drop = (dayId, index) => (event) => {
    event.preventDefault();
    event.stopPropagation();
    const itemId = event.dataTransfer.getData("text/item");
    const sceneId = dragged(event);
    if (itemId) onChange(moveItem(plan, itemId, dayId, index));
    else if (sceneId) onChange(moveScene(plan, sceneId, dayId, index));
  };
  // Una tira es una escena entera o una parte (item); las escenas sin jornada no tienen item.
  const strip = (id, dayId, index, item = null) => {
    const part = item && itemPart(plan, item);
    return (
      <StripColumn key={item?.id ?? id} info={sceneInfo(project, id)} cast={cast} part={part}
        pages={item ? itemPages(project, plan, item) : scenePages(project, id)}
        minutes={item ? itemMinutes(plan, item) : sceneMinutes(plan, id)}
        suggestion={!part && !sceneMinutes(plan, id) ? suggestedMinutes(project, id) : null}
        selected={selected?.kind === "scene" && selected.id === id && (selected.itemId ?? null) === (item?.id ?? null)}
        onSelect={() => onSelect({ kind: "scene", id, itemId: item?.id ?? null })} onDrop={drop(dayId, index)}
        dragData={item ? ["text/item", item.id] : ["text/scene", id]}
        onToggle={canEditScene(project, id) ? (characterId) => onChangeProject(toggleCharacter(project, id, characterId)) : null}
        edit={canEditScene(project, id) ? (fields) => onChangeProject(updateScene(project, id, fields)) : null}
        onPages={part ? (pages) => onChange(updateItem(plan, item.id, { eighths: pages || null }))
          : canEditPages(project, id) ? (pages) => onChangeProject(setScenePages(project, id, pages)) : null}
        onMinutes={part ? (minutes) => onChange(updateItem(plan, item.id, { minutes: minutes || null })) : (minutes) => onChange(setSceneMinutes(plan, id, minutes))}
        project={project} warnings={sceneWarnings(project, plan, id)} extras={extrasCount(plan, id)}
        onLocationKind={(locationId, kind) => onChangeProject(setLocationFields(project, locationId, { kind }))} />
    );
  };
  const banner = (item, dayId, index) => (
    <div key={item.id} className={`bannerbar ${item.type} ${selected?.kind === "item" && selected.id === item.id ? "selected" : ""}`} draggable
      onDragStart={(event) => event.dataTransfer.setData("text/item", item.id)} onDragOver={allowDrop} onDrop={drop(dayId, index)}
      onClick={() => onSelect({ kind: "item", id: item.id })} title="Arrastra para colocarla; clic para editarla">
      <span>{item.label || ITEM_KINDS[item.type]}{item.minutes ? ` · ${formatDuration(item.minutes)}` : ""}</span>
    </div>
  );

  return (
    <div className="stripboard">
      <div className="legend">
        <div className="cell">Escena</div>
        <div className="cell">Int/Ext</div>
        <div className="cell">Día/Noche</div>
        <div className="cell" title="Localización natural o estudio (plató)">Loc./Est.</div>
        <div className="cell">Págs.</div>
        <div className="cell" title="Tiempo estimado de rodaje">Tiempo</div>
        <div className="cell" title="Nº de hoja de desglose">Hoja</div>
        <ProductionHeader project={project} plan={plan} />
        <div className="cell group">Personajes <b>Nº</b></div>
        {cast.map(({ character, number }) => (
          <div key={character.id} className="cell name">
            <span>{character.name}</span><small title="Jornadas de trabajo">{workdays.get(character.id) ?? 0} d</small><b>{number}</b>
          </div>
        ))}
        <div className="cell" title="Según la hoja de desglose de cada escena">Figuración</div>
        <div className="desc">Descripción</div>
      </div>
      <div className="lanes">
        {plan.days.map((day, index) => (
          <React.Fragment key={day.id}>
            {day.items.map((item, at) => (item.type === "scene" ? strip(item.sceneId, day.id, at, item) : banner(item, day.id, at)))}
            <div className={`endbar ${selected?.kind === "day" && selected.id === day.id ? "selected" : ""} ${allDayWarnings(project, plan, day).length ? "warn" : ""}`}
              title={allDayWarnings(project, plan, day).join(" · ") || undefined}
              onClick={() => onSelect({ kind: "day", id: day.id })} onDragOver={allowDrop} onDrop={drop(day.id, Infinity)}>
              <span>Fin de jornada {index + 1}{day.date ? ` · ${formatDay(day.date)}` : ""} · {formatEighths(dayPages(project, plan, day)) || "0"} págs. · {budgetText(plan, day)}{day.start ? ` · ${day.start}–${dayEnd(plan, day)}` : ""}</span>
              <DayGauge budget={dayBudget(plan, day)} />
            </div>
            {day.breaksAfter.map((item, at) => (
              <div key={at} className={`breakbar ${item.kind}`}>
                <span>{BREAK_KINDS[item.kind]}{breakDates(plan, day)[at] ? ` · ${formatDay(breakDates(plan, day)[at])}` : ""}</span>
                <button className="x" title="Quitar" onClick={() => onChange(removeBreak(plan, day.id, at))}>×</button>
              </div>
            ))}
          </React.Fragment>
        ))}
        <div className="poolbar" onDragOver={allowDrop} onDrop={drop(null)}>
          <span>Sin jornada · {pending.length} esc.</span>
        </div>
        {pending.map((id) => strip(id, null))}
      </div>
    </div>
  );
}

// Cabecera de producción en la columna izquierda, como en la plantilla clásica: documento, obra,
// logo de la productora, dirección, productora y totales del rodaje.
function ProductionHeader({ project, plan }) {
  const { work } = project;
  const pages = plan.days.reduce((sum, day) => sum + dayPages(project, plan, day), 0);
  const scenes = new Set(plan.days.flatMap((day) => day.sceneIds)).size;
  return (
    <div className="set produccion">
      <span className="ms-rotulo">Plan de rodaje</span>
      <strong className="obra">{work.title || "Sin título"}</strong>
      {work.logo && <img className="logo" src={work.logo} alt={work.production || "Productora"} />}
      {work.direction && <span>Dirección: {work.direction}</span>}
      {work.production && <span>{work.production}</span>}
      <small>{plan.days.length} jornadas · {scenes} esc. · {formatEighths(pages) || "0"} págs.</small>
      <span className="ms-rotulo pie">Localización</span>
    </div>
  );
}

// D, N, AT (atardecer), AM (amanecer); lo demás, su inicial.
const shortTime = (value = "") => (/^atard/i.test(value) ? "AT" : /^amanec/i.test(value) ? "AM" : value.slice(0, 1));

// Campo flotante para editar una casilla de la tira sin ir a la barra de arriba.
// `initial` (opcional) es lo que aparece escrito al abrir, p. ej. una sugerencia: Intro la acepta.
function CellEditor({ value, initial, placeholder, list, onCommit, onClose }) {
  const [draft, setDraft] = useState(initial ?? value);
  const done = useRef(false);
  const finish = (save) => {
    if (done.current) return;
    done.current = true;
    if (save && draft !== value) onCommit(draft);
    onClose();
  };
  return (
    <input className="cell-editor" autoFocus value={draft} placeholder={placeholder} list={list}
      onClick={(event) => event.stopPropagation()} onChange={(event) => setDraft(event.target.value)}
      onBlur={() => finish(true)} onKeyDown={(event) => { if (event.key === "Enter") finish(true); if (event.key === "Escape") finish(false); }} />
  );
}

// Lista desplegada para elegir una opción de la casilla (INT/EXT, día/noche).
function CellChoice({ value, options, labels = {}, onCommit, onClose }) {
  return (
    <select className="cell-editor" size={options.length} autoFocus value={value}
      onClick={(event) => event.stopPropagation()}
      onChange={(event) => { onCommit(event.target.value); onClose(); }}
      onBlur={onClose} onKeyDown={(event) => event.key === "Escape" && onClose()}>
      {options.map((option) => <option key={option} value={option}>{labels[option] ?? option}</option>)}
    </select>
  );
}

// `edit` llega solo en escenas creadas en ORDEN; las páginas se editan siempre.
function StripColumn({ info, pages, cast, part, selected, onSelect, onDrop, dragData, onToggle, edit, onPages, project, minutes, onMinutes, suggestion, warnings, extras, onLocationKind }) {
  const present = new Set(info.characters.map((character) => character.id));
  const [editing, setEditing] = useState(null); // "code" | "pages" | "location"
  const open = (field) => (event) => { onSelect(); event.stopPropagation(); setEditing(field); };
  const close = () => setEditing(null);
  return (
    <div className={`strip tone-${stripTone(info)} ${selected ? "selected" : ""}`} draggable={!editing}
      onDragStart={(event) => event.dataTransfer.setData(...dragData)}
      onDragOver={allowDrop} onDrop={onDrop} onClick={onSelect}
      title={[part ? `${info.code} (parte ${part.n} de ${part.of})` : info.code, info.heading, info.summary, warnings.length && `Falta: ${warnings.join(", ")}`].filter(Boolean).join(" — ")}>
      {warnings.length > 0 && <span className="warn-dot" />}
      <div className={`cell code ${edit ? "toggle" : ""}`} title={edit ? "Cambiar el número de la escena" : undefined} onClick={edit && open("code")}>{info.code}{part && <sup>{part.n}/{part.of}</sup>}</div>
      <div className={`cell ${edit ? "toggle" : ""}`} title={edit ? "Interior / exterior" : undefined} onClick={edit && open("intExt")}>{shortIntExt(info.intExt)}</div>
      <div className={`cell ${edit ? "toggle" : ""}`} title={edit ? "Día / noche" : undefined} onClick={edit && open("timeOfDay")}>{shortTime(info.timeOfDay)}</div>
      <div className={`cell ${info.scene?.locationId ? "toggle" : ""}`} title="Localización natural o estudio" onClick={info.scene?.locationId ? open("kind") : undefined}>{locationKind(project, info.id)}</div>
      <div className={`cell ${onPages ? "toggle" : ""}`} title={onPages ? "Páginas (1 2/8)" : "Páginas del guion: se corrigen en TRAMA"} onClick={onPages && open("pages")}>{formatEighths(pages) || <span className="empty">+</span>}</div>
      <div className={`cell toggle ${!minutes && suggestion ? "sugerido" : ""}`} onClick={open("minutes")}
        title={!minutes && suggestion ? `Sugerido por los planos de SET (${suggestion.timed === suggestion.shots ? `${suggestion.shots} planos` : `solo ${suggestion.timed} de ${suggestion.shots} planos tienen tiempo`}): clic para revisarlo y aceptarlo` : "Tiempo estimado (1h30, 45m)"}>
        {formatDuration(minutes) || (suggestion ? `≈${formatDuration(suggestion.minutes)}` : <span className="empty">+</span>)}
      </div>
      <div className="cell sheet-no" title="Nº de hoja de desglose">{sheetNumber(project, info.id)}</div>
      {editing === "kind" && <CellChoice value={project.locations.find((item) => item.id === info.scene.locationId)?.kind || ""} options={["natural", "estudio"]} labels={{ natural: "Localización", estudio: "Estudio" }} onClose={close}
        onCommit={(value) => onLocationKind(info.scene.locationId, value)} />}
      {editing === "minutes" && <CellEditor value={formatDuration(minutes)} initial={!minutes && suggestion ? formatDuration(suggestion.minutes) : undefined} placeholder="1h30" onClose={close} onCommit={(value) => onMinutes(parseDuration(value))} />}
      {editing === "code" && <CellEditor value={info.code === "—" ? "" : info.code} placeholder="3" onClose={close}
        onCommit={(value) => { const parsed = parseSceneLabel(project, value); if (parsed) edit(parsed); }} />}
      {editing === "intExt" && <CellChoice value={info.intExt} options={INT_EXT} onClose={close} onCommit={(value) => edit({ intExt: value })} />}
      {editing === "timeOfDay" && <CellChoice value={info.timeOfDay} options={TIMES_OF_DAY} onClose={close} onCommit={(value) => edit({ timeOfDay: value })} />}
      {editing === "pages" && <CellEditor value={formatEighths(pages)} placeholder="1 2/8" onClose={close} onCommit={(value) => onPages(parseEighths(value))} />}
      {editing === "location" && <CellEditor value={info.location} placeholder="Localización" list="strip-locations" onClose={close} onCommit={(value) => edit({ location: value })} />}
      {editing === "location" && <datalist id="strip-locations">{project.locations.map((item) => <option key={item.id} value={item.name} />)}</datalist>}
      <div className={`set ${edit ? "toggle" : ""}`} onClick={edit && open("location")} title={edit ? "Cambiar localización" : undefined}>
        <span><b>{info.location || (info.scene?.provisional ? "Sin localización" : info.heading) || "Sin encabezado"}</b>{info.missing ? " · ya no está en el guion" : ""}</span>
      </div>
      <div className="cell group" />
      {cast.map(({ character, number }) => (
        <div key={character.id} className={`cell ${onToggle ? "toggle" : ""}`}
          title={onToggle ? `${present.has(character.id) ? "Quitar a" : "Añadir a"} ${character.name}` : undefined}
          onClick={onToggle && ((event) => { event.stopPropagation(); onToggle(character.id); })}>
          {present.has(character.id) ? number : ""}
        </div>
      ))}
      <div className="cell" title={extras.present ? `Figuración: ${extras.total || "sí"}` : undefined}>{extras.present ? extras.total || "X" : ""}</div>
      <div className="desc"><span>{info.summary}</span></div>
    </div>
  );
}
