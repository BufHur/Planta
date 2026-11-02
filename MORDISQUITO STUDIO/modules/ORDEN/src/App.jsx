import React, { useEffect, useMemo, useRef, useState } from "react";
import { normalizeStudioProject, setModuleData } from "../../../core/shared-data/studioProject.js";
import { createProjectStore, projectIdFromUrl, PROJECT_PARAM } from "../../../core/shared-data/projectStore.js";
import {
  MODULE, castCalendar, createDay, dayLocations, dayPages, emptyPlan, formatEighths, moveDay, moveScene, normalizePlan,
  numberedCast, parseEighths, proposeByLocation, removeDay, scenePages, sceneInfo, setScenePages, stripTone, unscheduledIds, updateDay,
} from "./plan.js";
import { exportPlanPdf } from "./pdf.js";
import { exportCallSheetPdf } from "./callsheetPdf.js";
import { CallSheetView, ProductionView } from "./callsheet.jsx";
import { BreakdownView } from "./breakdown.jsx";
import { exportBreakdownPdf } from "./breakdownPdf.js";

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
    setProject(normalizeStudioProject(found));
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

  if (!project) return <Welcome projects={projects} error={error} onPick={(item) => open(item, "store")} onFile={openFile} />;
  return <Planner project={project} source={source} onChange={setProject} />;
}

function Welcome({ projects, error, onPick, onFile }) {
  return (
    <main className="welcome">
      <p className="eyebrow">MORDISQUITO STUDIO</p>
      <h1>ORDEN</h1>
      <p className="lede">Plan de rodaje: reparte las escenas del guion en jornadas.</p>
      {error && <p className="error">{error}</p>}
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
      {projects.length === 0 && <p className="hint">Exporta el proyecto desde TRAMA o ábrelo desde el lanzador.</p>}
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

  function change(next) {
    dirty.current = true;
    setSaved(source === "store" ? "guardando…" : "sin guardar");
    onChange(setModuleData(project, MODULE, next));
  }

  useEffect(() => {
    if (!dirty.current || source !== "store") return;
    const timer = setTimeout(() => {
      store.saveModuleData(project.id, MODULE, plan).then(() => setSaved("guardado")).catch(() => setSaved("error al guardar"));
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
          {view === "plan" && <button onClick={addDay}>+ Jornada</button>}
          {view === "plan" && <button className="primary" onClick={() => exportPlanPdf(project, plan)}>PDF plan de rodaje</button>}
          {view === "call" && callDay && <button className="primary" onClick={() => exportCallSheetPdf(project, plan, callDay.id)}>PDF orden de rodaje</button>}
          {view === "breakdown" && project.scenes.length > 0 && <button className="primary" onClick={() => exportBreakdownPdf(project, plan)}>PDF desglose</button>}
          {source === "file" && <button onClick={exportFile} title="Abierto desde archivo: guarda el proyecto con el plan">Guardar proyecto</button>}
        </div>
      </header>

      {view === "plan" && (
        <>
          <Inspector project={project} plan={plan} selected={selected} onChange={change} onClear={() => setSelected(null)} />
          {project.scenes.length === 0
            ? <p className="hint pad">Este proyecto aún no tiene escenas. Escríbelas en TRAMA.</p>
            : <Stripboard project={project} plan={plan} pending={pending} selected={selected} onSelect={setSelected} onChange={change} />}
        </>
      )}
      {view === "call" && <CallSheetView project={project} plan={plan} dayId={callDay?.id} onSelectDay={setCallDayId} onChange={change} />}
      {view === "production" && <ProductionView project={project} plan={plan} onChange={change} />}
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

// Barra de edición de lo seleccionado: una escena (páginas) o una jornada (fecha, notas, orden).
function Inspector({ project, plan, selected, onChange, onClear }) {
  if (selected?.kind === "scene") {
    const info = sceneInfo(project, selected.id);
    const planned = plan.days.some((day) => day.sceneIds.includes(selected.id));
    return (
      <div className="inspector">
        <strong>ESC. {info.code}</strong>
        <span>{[info.intExt, info.location || info.heading, info.timeOfDay].filter(Boolean).join(" · ")}</span>
        <label>Págs. <PagesInput value={scenePages(plan, selected.id)} onCommit={(pages) => onChange(setScenePages(plan, selected.id, pages))} /></label>
        {info.summary && <span className="muted clip">{info.summary}</span>}
        <span className="spacer" />
        {planned && <button onClick={() => onChange(moveScene(plan, selected.id, null))}>Quitar de la jornada</button>}
        <button onClick={onClear}>Cerrar</button>
      </div>
    );
  }
  const index = plan.days.findIndex((item) => selected?.kind === "day" && item.id === selected.id);
  const day = plan.days[index];
  if (!day) return <div className="inspector hint">{HINT}</div>;
  return (
    <div className="inspector">
      <strong>Jornada {index + 1}</strong>
      <input type="date" value={day.date} onChange={(event) => onChange(updateDay(plan, day.id, { date: event.target.value }))} />
      <span className="muted">{day.sceneIds.length} esc. · {formatEighths(dayPages(plan, day)) || "0"} págs. · {dayLocations(project, day).join(" / ") || "sin localización"}</span>
      <input className="notes" placeholder="Notas de la jornada" value={day.notes} onChange={(event) => onChange(updateDay(plan, day.id, { notes: event.target.value }))} />
      <button disabled={index === 0} onClick={() => onChange(moveDay(plan, day.id, -1))} title="Antes">←</button>
      <button disabled={index === plan.days.length - 1} onClick={() => onChange(moveDay(plan, day.id, 1))} title="Después">→</button>
      <button onClick={() => { onChange(removeDay(plan, day.id)); onClear(); }} title="Sus escenas vuelven a «Sin jornada»">Borrar jornada</button>
      <button onClick={onClear}>Cerrar</button>
    </div>
  );
}

function PagesInput({ value, onCommit }) {
  const [draft, setDraft] = useState(formatEighths(value));
  useEffect(() => setDraft(formatEighths(value)), [value]);
  const commit = () => onCommit(parseEighths(draft));
  return <input className="pages" placeholder="1 2/8" value={draft} onChange={(event) => setDraft(event.target.value)} onBlur={commit} onKeyDown={(event) => event.key === "Enter" && commit()} />;
}

// Plan en tiras verticales, como el stripboard clásico: cada jornada termina en su barra negra
// «Fin de jornada» y al final quedan las escenas sin jornada.
function Stripboard({ project, plan, pending, selected, onSelect, onChange }) {
  const cast = numberedCast(project);
  const workdays = new Map(castCalendar(project, plan).map((row) => [row.character.id, row.days.length]));
  const drop = (dayId, index) => (event) => {
    event.preventDefault();
    event.stopPropagation();
    const id = dragged(event);
    if (id) onChange(moveScene(plan, id, dayId, index));
  };
  const strip = (id, dayId, index) => (
    <StripColumn key={id} info={sceneInfo(project, id)} pages={scenePages(plan, id)} cast={cast}
      selected={selected?.kind === "scene" && selected.id === id}
      onSelect={() => onSelect({ kind: "scene", id })} onDrop={drop(dayId, index)} />
  );

  return (
    <div className="stripboard">
      <div className="legend">
        <div className="cell">Escena</div>
        <div className="cell">Int/Ext</div>
        <div className="cell">Día/Noche</div>
        <div className="cell">Págs.</div>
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
            {day.sceneIds.map((id, at) => strip(id, day.id, at))}
            <div className={`endbar ${selected?.kind === "day" && selected.id === day.id ? "selected" : ""}`}
              onClick={() => onSelect({ kind: "day", id: day.id })} onDragOver={allowDrop} onDrop={drop(day.id, Infinity)}>
              <span>Fin de jornada {index + 1}{day.date ? ` · ${formatDay(day.date)}` : ""} · {formatEighths(dayPages(plan, day)) || "0"} págs.</span>
            </div>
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

function StripColumn({ info, pages, cast, selected, onSelect, onDrop }) {
  const present = new Set(info.characters.map((character) => character.id));
  return (
    <div className={`strip tone-${stripTone(info)} ${selected ? "selected" : ""}`} draggable
      onDragStart={(event) => event.dataTransfer.setData("text/scene", info.id)}
      onDragOver={allowDrop} onDrop={onDrop} onClick={onSelect}
      title={[info.code, info.heading, info.summary].filter(Boolean).join(" — ")}>
      <div className="cell code">{info.code}</div>
      <div className="cell">{(info.intExt || "").slice(0, 3)}</div>
      <div className="cell">{(info.timeOfDay || "").slice(0, 1)}</div>
      <div className="cell">{formatEighths(pages)}</div>
      <div className="set">
        <span><b>{info.location || info.heading || "Sin encabezado"}</b>{info.missing ? " · ya no está en el guion" : ""}{info.summary ? ` — ${info.summary}` : ""}</span>
      </div>
      {cast.map(({ character, number }) => <div key={character.id} className="cell">{present.has(character.id) ? number : ""}</div>)}
    </div>
  );
}
