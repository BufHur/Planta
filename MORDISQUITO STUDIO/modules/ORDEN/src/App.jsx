import React, { useEffect, useMemo, useRef, useState } from "react";
import { createStudioProject, normalizeStudioProject, setModuleData } from "../../../core/shared-data/studioProject.js";
import { createProjectStore, projectIdFromUrl, PROJECT_PARAM } from "../../../core/shared-data/projectStore.js";
import {
  MODULE, castCalendar, createDay, dayLocations, dayPages, emptyPlan, formatEighths, moveDay, moveScene, normalizePlan,
  numberedCast, parseEighths, shortIntExt, BREAK_KINDS, ITEM_KINDS, addBanner, budgetText, daySchedule, dayBudget, dayEnd, dayHoursOf, itemMinutes, itemPages, itemPart, moveItem, sceneParts, splitItem, updateItem, addBreak, autoDates, breakDates, dayMinutes, dayWarnings, formatDuration, parseDuration, removeBreak, sceneMinutes, sceneWarnings, setSceneMinutes, updateSchedule, proposeByLocation, removeDay, sceneInfo, stripTone, unscheduledIds, updateDay,
} from "./plan.js";
import { exportPlanPdf } from "./pdf.js";
import { HoursPicker } from "./widgets.jsx";
import { exportCallSheetPdf } from "./callsheetPdf.js";
import { CallSheetView, ProductionView } from "./callsheet.jsx";
import { BreakdownView } from "./breakdown.jsx";
import { exportBreakdownPdf } from "./breakdownPdf.js";
import { canEditPages, mergeOwn, migrateToContract, scenePages, setScenePages } from "./contract.js";
import { INT_EXT, TIMES_OF_DAY, addScene, canEditScene, removeScene, sceneForm, toggleCharacter, updateScene } from "./scenes.js";

const store = createProjectStore();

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
    const { project: migrated, changed } = migrateToContract(normalizeStudioProject(found));
    if (changed && from === "store") store.getProject(migrated.id).then((stored) => store.saveProject(mergeOwn(stored, migrated))).catch(() => {});
    setProject(migrated);
    setSource(from);
    if (from === "store") {
      const url = new URL(location.href);
      url.searchParams.set(PROJECT_PARAM, found.id);
      history.replaceState(null, "", url);
    }
  }

  async function openFile(file) {
    try {
      open(JSON.parse(await file.text()), "file");
    } catch {
      setError("El archivo no es un proyecto de MORDISQUITO STUDIO válido.");
    }
  }

  async function create(title) {
    try {
      open(await store.createProject({ title }), "store");
    } catch {
      open(createStudioProject({ title }), "file");
    }
  }

  if (!project) return <Welcome projects={projects} error={error} onPick={(item) => open(item, "store")} onFile={openFile} onCreate={create} />;
  return <Planner project={project} source={source} onChange={setProject} />;
}

function Welcome({ projects, error, onPick, onFile, onCreate }) {
  const [title, setTitle] = useState("");
  return (
    <main className="welcome">
      <p className="eyebrow">MORDISQUITO STUDIO</p>
      <h1>ORDEN</h1>
      <p className="lede">Plan de rodaje, orden del día y desglose. Empieza desde cero o a partir del guion escrito en TRAMA.</p>
      {error && <p className="error">{error}</p>}
      <form className="new-project" onSubmit={(event) => { event.preventDefault(); onCreate(title.trim()); }}>
        <input placeholder="Título de la película" value={title} onChange={(event) => setTitle(event.target.value)} />
        <button className="primary" type="submit">Nuevo plan de rodaje</button>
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
      <label className="file-button">
        Abrir proyecto (.json)
        <input type="file" accept="application/json,.json" onChange={(event) => event.target.files[0] && onFile(event.target.files[0])} />
      </label>
      {projects.length === 0 && <p className="hint">Si ya tienes el guion en TRAMA, ábrelo desde el lanzador o carga su archivo .json.</p>}
    </main>
  );
}

function Planner({ project, source, onChange }) {
  const plan = useMemo(() => normalizePlan(project.modules[MODULE] ?? emptyPlan()), [project]);
  const [view, setView] = useState("plan"); // plan | call | production | breakdown
  const [breakdownSceneId, setBreakdownSceneId] = useState(null);
  const [selected, setSelected] = useState(null); // { kind: "scene" | "day", id }
  const [callDayId, setCallDayId] = useState(null);
  const [saved, setSaved] = useState("guardado");
  const dirty = useRef(false);
  const sharedDirty = useRef(false);

  function change(next) {
    dirty.current = true;
    setSaved(source === "store" ? "guardando…" : "sin guardar");
    onChange(setModuleData(project, MODULE, next));
  }

  // Cambios en escenas, personajes, localizaciones o datos de la obra (no solo en el plan).
  function changeProject(next) {
    dirty.current = true;
    sharedDirty.current = true;
    setSaved(source === "store" ? "guardando…" : "sin guardar");
    onChange(next);
  }

  function addNewScene() {
    const day = selected?.kind === "day" ? selected.id : null;
    const { project: next, sceneId } = addScene(project, {});
    const nextPlan = day ? moveScene(plan, sceneId, day) : plan;
    changeProject(setModuleData(next, MODULE, nextPlan));
    setSelected({ kind: "scene", id: sceneId });
  }

  useEffect(() => {
    if (!dirty.current || source !== "store") return;
    const timer = setTimeout(() => {
      const saving = sharedDirty.current ? store.getProject(project.id).then((stored) => store.saveProject(mergeOwn(stored, project))) : store.saveModuleData(project.id, MODULE, plan);
      saving.then(() => { sharedDirty.current = false; setSaved("guardado"); }).catch(() => setSaved("error al guardar"));
    }, 500);
    return () => clearTimeout(timer);
  }, [project, plan, source]);

  function exportFile() {
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${project.work.title || "proyecto"}.mordisquito.json`;
    link.click();
    URL.revokeObjectURL(link.href);
    setSaved("guardado");
  }

  function addDay() {
    const day = createDay();
    change({ ...plan, days: [...plan.days, day] });
    setSelected({ kind: "day", id: day.id });
  }

  const pending = unscheduledIds(project, plan);
  const callDay = plan.days.find((day) => day.id === callDayId) ?? plan.days[0];

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand"><strong>ORDEN</strong><span>{project.work.title || "Sin título"}</span></div>
        <nav className="tabs">
          <button className={view === "plan" ? "on" : ""} onClick={() => setView("plan")}>Plan de rodaje</button>
          <button className={view === "call" ? "on" : ""} onClick={() => setView("call")}>Orden del día</button>
          <button className={view === "production" ? "on" : ""} onClick={() => setView("production")}>Producción</button>
          <button className={view === "breakdown" ? "on" : ""} onClick={() => setView("breakdown")}>Desglose</button>
        </nav>
        <div className="actions">
          <span className="status">{saved}</span>
          {view === "plan" && pending.length > 0 && <button onClick={() => change(proposeByLocation(project, plan))}>Una jornada por localización</button>}
          {view === "plan" && <button onClick={addNewScene} title="Si hay una jornada seleccionada, la escena entra en ella">+ Escena</button>}
          {view === "plan" && <button onClick={addDay}>+ Jornada</button>}
          {view === "plan" && <button className="primary" onClick={() => exportPlanPdf(project, plan)}>PDF plan de rodaje</button>}
          {view === "call" && callDay && <button className="primary" onClick={() => exportCallSheetPdf(project, plan, callDay.id)}>PDF orden de rodaje</button>}
          {view === "breakdown" && project.scenes.length > 0 && <button className="primary" onClick={() => exportBreakdownPdf(project, plan)}>PDF desglose</button>}
          {source === "file" && <button onClick={exportFile} title="Abierto desde archivo: guarda el proyecto con el plan">Guardar proyecto</button>}
        </div>
      </header>

      {view === "plan" && (
        <>
          <Inspector project={project} plan={plan} selected={selected} onSelect={setSelected} onChange={change} onChangeProject={changeProject} onClear={() => setSelected(null)} />
          {project.scenes.length === 0
            ? <p className="hint pad">Este proyecto aún no tiene escenas. Créalas con «+ Escena» o escribe el guion en TRAMA.</p>
            : <Stripboard project={project} plan={plan} pending={pending} selected={selected} onSelect={setSelected} onChange={change} onChangeProject={changeProject} />}
        </>
      )}
      {view === "call" && <CallSheetView project={project} plan={plan} dayId={callDay?.id} onSelectDay={setCallDayId} onChange={change} onChangeProject={changeProject} />}
      {view === "production" && <ProductionView project={project} plan={plan} onChange={change} onChangeProject={changeProject} />}
      {view === "breakdown" && <BreakdownView project={project} plan={plan} sceneId={breakdownSceneId} onSelectScene={setBreakdownSceneId} onChange={change} />}
    </div>
  );
}

const allowDrop = (event) => event.preventDefault();
const dragged = (event) => event.dataTransfer.getData("text/scene");
const HINT = "Selecciona una tira o un «Fin de jornada» para editarlo. Arrastra las tiras para ordenarlas: suéltalas sobre otra tira, sobre un «Fin de jornada» o sobre «Sin jornada».";

function formatDay(value) {
  return value ? new Date(`${value}T12:00:00`).toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" }) : "";
}

// Formulario de una escena creada en ORDEN. Los textos se guardan al salir del campo para no
// crear personajes o localizaciones a medio escribir.
function SceneEditor({ project, plan, sceneId, selected, onChange, onChangeProject, onClear }) {
  const scene = project.scenes.find((item) => item.id === sceneId);
  const [form, setForm] = useState(() => sceneForm(project, scene));
  useEffect(() => setForm(sceneForm(project, scene)), [scene]);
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
      <strong>ESC.</strong>
      {text("number", { className: "num", title: "Secuencia", placeholder: "1" })}
      {text("letter", { className: "letter", title: "Letra de la escena", placeholder: "A" })}
      {choice("intExt", INT_EXT)}
      {text("location", { placeholder: "Localización", list: "orden-locations" })}
      {choice("timeOfDay", TIMES_OF_DAY)}
      {text("characters", { className: "wide", placeholder: "Personajes, separados por comas", list: "orden-characters" })}
      <label>Págs. <PagesInput value={scenePages(project, sceneId)} onCommit={(pages) => onChangeProject(setScenePages(project, sceneId, pages))} /></label>
      {text("summary", { className: "wide", placeholder: "Sinopsis" })}
      <datalist id="orden-locations">{project.locations.map((item) => <option key={item.id} value={item.name} />)}</datalist>
      <datalist id="orden-characters">{project.characters.map((item) => <option key={item.id} value={item.name} />)}</datalist>
      <span className="spacer" />
      <PartButtons plan={plan} selected={selected} onChange={onChange} />
      {planned && <button onClick={() => onChange(moveScene(plan, sceneId, null))}>Quitar de la jornada</button>}
      <button onClick={() => { onChangeProject(setModuleData(removeScene(project, sceneId), MODULE, moveScene(plan, sceneId, null))); onClear(); }}>Borrar escena</button>
      <button onClick={onClear}>Cerrar</button>
    </div>
  );
}

// Partir una escena en dos (p. ej. una INT/EXT que se rueda en dos sitios) o volver a unirla.
// Las partes son la misma escena: nunca se crean escenas nuevas.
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
        <label>Págs. {canEditPages(project, selected.id)
          ? <PagesInput value={scenePages(project, selected.id)} onCommit={(pages) => onChangeProject(setScenePages(project, selected.id, pages))} />
          : <b title="Las páginas de esta escena vienen del guion: se corrigen en TRAMA">{formatEighths(scenePages(project, selected.id))}</b>}</label>
        {info.summary && <span className="muted clip">{info.summary}</span>}
        <span className="spacer" />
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
    return <div className="inspector hint">{summary.length > 0 && <span className="warn-text">⚠ {summary.join(" · ")}</span>}{HINT}</div>;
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
      {dayWarnings(plan, day).length > 0 && <span className="warn-text">⚠ {dayWarnings(plan, day).join(" · ")}</span>}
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
        selected={selected?.kind === "scene" && selected.id === id && (selected.itemId ?? null) === (item?.id ?? null)}
        onSelect={() => onSelect({ kind: "scene", id, itemId: item?.id ?? null })} onDrop={drop(dayId, index)}
        dragData={item ? ["text/item", item.id] : ["text/scene", id]}
        onToggle={canEditScene(project, id) ? (characterId) => onChangeProject(toggleCharacter(project, id, characterId)) : null}
        edit={canEditScene(project, id) ? (fields) => onChangeProject(updateScene(project, id, fields)) : null}
        onPages={part ? (pages) => onChange(updateItem(plan, item.id, { eighths: pages || null }))
          : canEditPages(project, id) ? (pages) => onChangeProject(setScenePages(project, id, pages)) : null}
        onMinutes={part ? (minutes) => onChange(updateItem(plan, item.id, { minutes: minutes || null })) : (minutes) => onChange(setSceneMinutes(plan, id, minutes))}
        project={project} warnings={sceneWarnings(project, plan, id)} />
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
        <div className="cell">Págs.</div>
        <div className="cell" title="Tiempo estimado de rodaje">Tiempo</div>
        <div className="set">Localización · sinopsis</div>
        {cast.map(({ character, number }) => (
          <div key={character.id} className="cell name">
            <span>{character.name}</span><small title="Jornadas de trabajo">{workdays.get(character.id) ?? 0} d</small><b>{number}</b>
          </div>
        ))}
      </div>
      <div className="lanes">
        {plan.days.map((day, index) => (
          <React.Fragment key={day.id}>
            {day.items.map((item, at) => (item.type === "scene" ? strip(item.sceneId, day.id, at, item) : banner(item, day.id, at)))}
            <div className={`endbar ${selected?.kind === "day" && selected.id === day.id ? "selected" : ""} ${dayWarnings(plan, day).length ? "warn" : ""}`}
              title={dayWarnings(plan, day).join(" · ") || undefined}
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

// D, N, AT (atardecer), AM (amanecer); lo demás, su inicial.
const shortTime = (value = "") => (/^atard/i.test(value) ? "AT" : /^amanec/i.test(value) ? "AM" : value.slice(0, 1));

// Campo flotante para editar una casilla de la tira sin ir a la barra de arriba.
function CellEditor({ value, placeholder, list, onCommit, onClose }) {
  const [draft, setDraft] = useState(value);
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
function CellChoice({ value, options, onCommit, onClose }) {
  return (
    <select className="cell-editor" size={options.length} autoFocus value={value}
      onClick={(event) => event.stopPropagation()}
      onChange={(event) => { onCommit(event.target.value); onClose(); }}
      onBlur={onClose} onKeyDown={(event) => event.key === "Escape" && onClose()}>
      {options.map((option) => <option key={option} value={option}>{option}</option>)}
    </select>
  );
}

// `edit` llega solo en escenas creadas en ORDEN; las páginas se editan siempre.
function StripColumn({ info, pages, cast, part, selected, onSelect, onDrop, dragData, onToggle, edit, onPages, project, minutes, onMinutes, warnings }) {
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
      <div className={`cell code ${edit ? "toggle" : ""}`} title={edit ? "Cambiar número (p. ej. 3B)" : undefined} onClick={edit && open("code")}>{info.code}{part && <sup>{part.n}/{part.of}</sup>}</div>
      <div className={`cell ${edit ? "toggle" : ""}`} title={edit ? "Interior / exterior" : undefined} onClick={edit && open("intExt")}>{shortIntExt(info.intExt)}</div>
      <div className={`cell ${edit ? "toggle" : ""}`} title={edit ? "Día / noche" : undefined} onClick={edit && open("timeOfDay")}>{shortTime(info.timeOfDay)}</div>
      <div className={`cell ${onPages ? "toggle" : ""}`} title={onPages ? "Páginas (1 2/8)" : "Páginas del guion: se corrigen en TRAMA"} onClick={onPages && open("pages")}>{formatEighths(pages) || <span className="empty">+</span>}</div>
      <div className="cell toggle" title="Tiempo estimado (1h30, 45m)" onClick={open("minutes")}>{formatDuration(minutes) || <span className="empty">+</span>}</div>
      {editing === "minutes" && <CellEditor value={formatDuration(minutes)} placeholder="1h30" onClose={close} onCommit={(value) => onMinutes(parseDuration(value))} />}
      {editing === "code" && <CellEditor value={info.code === "—" ? "" : info.code} placeholder="3B" onClose={close}
        onCommit={(value) => { const match = value.trim().match(/^(\d+)\s*([a-z]*)$/i); if (match) edit({ number: match[1], letter: match[2] || "A" }); }} />}
      {editing === "intExt" && <CellChoice value={info.intExt} options={INT_EXT} onClose={close} onCommit={(value) => edit({ intExt: value })} />}
      {editing === "timeOfDay" && <CellChoice value={info.timeOfDay} options={TIMES_OF_DAY} onClose={close} onCommit={(value) => edit({ timeOfDay: value })} />}
      {editing === "pages" && <CellEditor value={formatEighths(pages)} placeholder="1 2/8" onClose={close} onCommit={(value) => onPages(parseEighths(value))} />}
      {editing === "location" && <CellEditor value={info.location} placeholder="Localización" list="strip-locations" onClose={close} onCommit={(value) => edit({ location: value })} />}
      {editing === "location" && <datalist id="strip-locations">{project.locations.map((item) => <option key={item.id} value={item.name} />)}</datalist>}
      <div className={`set ${edit ? "toggle" : ""}`} onClick={edit && open("location")} title={edit ? "Cambiar localización" : undefined}>
        <span><b>{info.location || (info.scene?.provisional ? "Sin localización" : info.heading) || "Sin encabezado"}</b>{info.missing ? " · ya no está en el guion" : ""}{info.summary ? ` — ${info.summary}` : ""}</span>
      </div>
      {cast.map(({ character, number }) => (
        <div key={character.id} className={`cell ${onToggle ? "toggle" : ""}`}
          title={onToggle ? `${present.has(character.id) ? "Quitar a" : "Añadir a"} ${character.name}` : undefined}
          onClick={onToggle && ((event) => { event.stopPropagation(); onToggle(character.id); })}>
          {present.has(character.id) ? number : ""}
        </div>
      ))}
    </div>
  );
}
