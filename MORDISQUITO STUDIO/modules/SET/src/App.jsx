import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  BrickWall,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Copy,
  DoorOpen,
  Diamond,
  Eye,
  EyeOff,
  FileImage,
  FileJson,
  FilePlus2,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  Info,
  Group,
  GripVertical,
  Hand,
  ImageDown,
  Layers3,
  ListOrdered,
  Lock,
  Magnet,
  Menu,
  MessageSquare,
  Move,
  MousePointer2,
  NotebookPen,
  PanelTop,
  Pause,
  Play,
  Plus,
  RotateCw,
  RotateCcw,
  Save,
  SaveAll,
  Settings2,
  SlidersHorizontal,
  Scissors,
  Circle,
  Pencil,
  Square as SquareIcon,
  Type,
  Triangle,
  X,
  Search,
  Square,
  Trash2,
  Undo2,
  Ungroup,
  Unlock,
  Redo2,
  ZoomIn,
  ZoomOut,
  PanelsTopLeft,
} from "lucide-react";
import EditorCanvas, { viewportForContent } from "./EditorCanvas";
import { alignAttachedOpenings, canRotate, contentBounds, normalizeRotation, trajectoryPoints, doorPlacementOnWall, orientTrackedCameras, splitWallAndOpenings, translatePositionPath, wallCenter, wallLength } from "./geometry";
import mordisquitoSlashes from "./assets/mordisquito-slashes-red.png";
import {
  EMPTY_VIEWPORT,
  createObject,
  createProject,
  nextAutomaticName,
  nextPersonColor,
  normalizeProject,
  normalizeViewport,
  projectsEquivalent,
  reorderObjects,
  selectionWithGroups,
} from "./projectModel";
import { interpolateTimelineObjects, moveKeyframeChannel, removeKeyframes, reversePositionPath as reversePositionPathData, setPositionPathBoundaryKeyframes, updateKeyframe, updateKeyframeValues, upsertKeyframe, upsertKeyframeValues } from "./timeline";
import { prepareImportedImage, isImportableImageFile } from "./imageImport";
import { prepareSvgForExport } from "./exportSvg";
import { buildPlanPdf } from "./pdfExport";
import { buildLegend, legendRows } from "./legend";
import { createExampleProject } from "./exampleProject";
import { activatePlan, addPlan, applyMetadata, commitWorkspace, duplicatePlan, groupPlans, metadataForPlan, planLabel, removePlan, sceneInfoLocks } from "./workspace";
import { sceneLabel } from "../../../core/shared-data/studioProject.js";
import { INT_EXT_OPTIONS, TIME_OF_DAY_OPTIONS, sceneCode, sceneHeading, sceneTimeLabel, sequenceLabel } from "./sceneInfo";
import { isCurvedTrajectory, nextPositionPoint, positionChain } from "./positions";
import { axesReport, charactersInFrame, framingLabel, normalizeActionAxes } from "./framing";
import { axisLabelPoints } from "./axisLabels";
import { PROJECT_FILE_TYPES, PROJECT_MIME, ProjectFileError } from "../../../core/shared-data/projectFile.js";
import { PLACED_TYPES, freeSpot } from "./placement";
import ContinuityPanel from "./ContinuityPanel";
import Ribbon from "./Ribbon";
import { Maximize2, PanelLeft, PanelRight, PenTool, Video } from "lucide-react";
import { continuitySheet, scenesOfStoryDay } from "./continuity";
import { buildContinuityPdf } from "./continuityPdf";
import { decodePhoto } from "./continuityPhoto";
import { mergeIntoStore, newProjectText, openProjectText, openStudioProject, projectFilenameFor, writePlan } from "./mordiFile";
import { createProjectStore, projectIdFromUrl } from "../../../core/shared-data/projectStore.js";

// Modo incrustado (docs/APLICACION-UNICA.md): dentro de la carcasa de MORDISQUITO STUDIO, con
// ?proyecto=<id>&incrustada=1. La carcasa pone la marca, el título, los proyectos y el archivo;
// SET trabaja sobre las escenas de ese proyecto y guarda en el almacén común solo lo suyo.
const EMBEDDED = new URLSearchParams(globalThis.location?.search ?? "").get("incrustada") === "1";
const commonStore = createProjectStore();

// Permiso de escritura del archivo enlazado (tras recargar hay que pedirlo otra vez; el clic en
// Guardar lo permite).
async function ensureReadWrite(handle) {
  if (!handle.queryPermission) return true;
  if ((await handle.queryPermission({ mode: "readwrite" })) === "granted") return true;
  return (await handle.requestPermission({ mode: "readwrite" })) === "granted";
}
import {
  LIGHT_VARIANTS,
  PROP_CATALOG,
  SENSOR_FORMATS,
  SHOT_ANGLES,
  SHOT_HEIGHTS,
  HEIGHT_ANGLE_STYLES,
  LENS_TYPES,
  LIGHT_ROLES,
  SHOT_MOVEMENTS,
  SHOT_SIZES,
  lensFieldOfView,
  lensTypeOf,
  fieldOfViewFromFocal,
  focalFromFieldOfView,
  fullFrameEquivalent,
  SHOT_FPS,
  SHOT_SOUNDS,
  SHOT_SUPPORTS,
  durationLabel,
  heightAngleStrokes,
  shotListRows,
  shotListTotals,
  variantOverrides,
} from "./equipment";

const PROP_ITEMS = PROP_CATALOG.flatMap((group) => group.items);
import {
  STORED_BACKUP_KEY,
  STORED_RECENTS_KEY,
  deleteStoredValue,
  projectContentKey,
  migrateLegacyWorkspace,
  readStoredValue,
  saveProjectLocally,
  writeStoredValue,
} from "./storage";

const STORAGE_KEY = "set:project:v8";
const BACKUP_STORAGE_KEY = "set:project:backup:v8";
const RECENT_PROJECTS_KEY = "set:recent-projects:v1";
const EXPORT_SETTINGS_KEY = "set:export-settings:v1";
const PANEL_LAYOUT_KEY = "set:panel-layout:v1";
const PREVIOUS_STORAGE_KEYS = ["planta:project:v7", "planta:project:v6", "planta:project:v5", "planta:project:v4", "planta:project:v3", "planta:project:v2"];
const LEGACY_KEY = "planta:objects";
const SET_VERSION = "0.2.0-beta.1";
const FEEDBACK_EMAIL = "elmordisquitofilms@gmail.com";

function detectBrowserLabel() {
  const userAgent = navigator.userAgent || "";
  const browser = userAgent.match(/Edg\/(\d+)/i)
    ? `Edge ${userAgent.match(/Edg\/(\d+)/i)[1]}`
    : userAgent.match(/OPR\/(\d+)/i)
      ? `Opera ${userAgent.match(/OPR\/(\d+)/i)[1]}`
      : userAgent.match(/Firefox\/(\d+)/i)
        ? `Firefox ${userAgent.match(/Firefox\/(\d+)/i)[1]}`
        : userAgent.match(/Chrome\/(\d+)/i)
          ? `Chrome ${userAgent.match(/Chrome\/(\d+)/i)[1]}`
          : userAgent.match(/Version\/(\d+).*Safari/i)
            ? `Safari ${userAgent.match(/Version\/(\d+).*Safari/i)[1]}`
            : "Navegador no identificado";
  const platform = /Android/i.test(userAgent)
    ? "Android"
    : /iPhone|iPad|iPod/i.test(userAgent)
      ? "iOS"
      : /Mac OS X/i.test(userAgent)
        ? "macOS"
        : /Windows/i.test(userAgent)
          ? "Windows"
          : /Linux/i.test(userAgent)
            ? "Linux"
            : "Sistema no identificado";
  return `${browser} · ${platform}`;
}
const constrainObjects = (objects) => alignAttachedOpenings(orientTrackedCameras(objects));
// Los atajos de teclado de la planta no deben actuar mientras se usa un control de formulario.
const isEditableElement = (element) => Boolean(element && (["INPUT", "TEXTAREA", "SELECT"].includes(element.tagName) || element.isContentEditable));
// Campos cuya edición continua (teclear, arrastrar un selector de color) forma un único paso de deshacer.
const isGroupedEditField = (element) => Boolean(element && (
  element.tagName === "TEXTAREA"
  || (element.tagName === "INPUT" && !["checkbox", "radio", "file", "button", "submit"].includes(element.type))
));
const ANIMATED_FIELDS = new Set([
  "x", "y", "rotation",
  "fieldOfViewDistance", "fieldOfViewAngle", "fieldOfViewOpacity", "trackingTargetId",
  "lightBeamDistance", "lightBeamAngle", "lightIntensity",
  "lookDirectionVisible", "movementArrowVisible",
  "width", "height", "fill", "strokeColor", "strokeWidth", "opacity", "fontSize",
  "imageContentWidth", "imageContentHeight", "imageOffsetX", "imageOffsetY", "imageScale",
]);
const containsAnimatedField = (patch) => Object.keys(patch).some((key) => ANIMATED_FIELDS.has(key));
const animationChannelForKey = (key) => ["x", "y"].includes(key) ? "position" : key === "rotation" ? "rotation" : "properties";
const splitAnimatedPatch = (patch) => Object.entries(patch).reduce(
  (parts, [key, value]) => {
    parts[ANIMATED_FIELDS.has(key) ? "animated" : "base"][key] = value;
    return parts;
  },
  { animated: {}, base: {} },
);
const animatedValuesByChannel = (patch) => Object.entries(patch).reduce((channels, [key, value]) => {
  if (!ANIMATED_FIELDS.has(key)) return channels;
  const channel = animationChannelForKey(key);
  channels[channel] = { ...(channels[channel] ?? {}), [key]: value };
  return channels;
}, {});
const patchWithTranslatedPositionPath = (object, patch) => {
  if (!object?.positionPath || patch.positionPath !== undefined) return patch;
  const dx = Number.isFinite(patch.x) ? patch.x - object.x : 0;
  const dy = Number.isFinite(patch.y) ? patch.y - object.y : 0;
  if (!dx && !dy) return patch;
  return { ...patch, positionPath: translatePositionPath(object.positionPath, dx, dy) };
};
const cleanPositionPathPoint = (point) => ({
  x: Number(point.x),
  y: Number(point.y),
  ...(Number.isFinite(Number(point.inX)) && Number.isFinite(Number(point.inY)) ? { inX: Number(point.inX), inY: Number(point.inY) } : {}),
  ...(Number.isFinite(Number(point.outX)) && Number.isFinite(Number(point.outY)) ? { outX: Number(point.outX), outY: Number(point.outY) } : {}),
});
const positionFramesFor = (timeline, objectId) => (timeline?.tracks?.[objectId] ?? [])
  .filter((frame) => Number.isFinite(frame.values?.x) && Number.isFinite(frame.values?.y))
  .sort((left, right) => left.time - right.time);
const movePathPoint = (positionPath, index, nextPoint) => {
  const points = positionPath?.points ?? [];
  if (!points.length || index < 0 || index >= points.length) return positionPath ?? null;
  const source = points[index];
  const dx = nextPoint.x - source.x;
  const dy = nextPoint.y - source.y;
  const moveOne = (point) => ({
    ...point,
    x: point.x + dx,
    y: point.y + dy,
    inX: Number.isFinite(point.inX) ? point.inX + dx : point.inX,
    inY: Number.isFinite(point.inY) ? point.inY + dy : point.inY,
    outX: Number.isFinite(point.outX) ? point.outX + dx : point.outX,
    outY: Number.isFinite(point.outY) ? point.outY + dy : point.outY,
  });
  const closedDuplicate = positionPath.closed && points.length > 2 && Math.hypot(points[0].x - points.at(-1).x, points[0].y - points.at(-1).y) < 0.001;
  return {
    ...positionPath,
    points: points.map((point, pointIndex) => {
      if (pointIndex === index) return moveOne(point);
      if (closedDuplicate && index === 0 && pointIndex === points.length - 1) return moveOne(point);
      if (closedDuplicate && index === points.length - 1 && pointIndex === 0) return moveOne(point);
      return point;
    }),
  };
};
const syncTimelineToPositionPath = (timeline, objectId, positionPath) => {
  const frames = positionFramesFor(timeline, objectId);
  if (frames.length < 2 || !positionPath?.points?.length) return setPositionPathBoundaryKeyframes(timeline, objectId, positionPath?.points ?? [], positionPath?.closed, "linear");
  const start = positionPath.points[0];
  const end = positionPath.closed ? start : positionPath.points.at(-1);
  let nextTimeline = updateKeyframe(timeline, objectId, frames[0].id, { values: { x: start.x, y: start.y }, spatial: null });
  nextTimeline = updateKeyframe(nextTimeline, objectId, frames.at(-1).id, { values: { x: end.x, y: end.y }, spatial: null });
  return nextTimeline;
};
const patchForMovedPositionPath = (patch) => {
  const start = patch.positionPath?.points?.[0];
  return start ? { ...patch, x: start.x, y: start.y } : patch;
};
const removeTimelineTracks = (timeline, ids) => {
  const tracks = { ...timeline.tracks };
  ids.forEach((id) => delete tracks[id]);
  return { ...timeline, tracks };
};
function CameraPlanIcon({ size = 24 }) {
  return (
    <svg className="plan-icon" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <path d="M5 16 L14 21 V27 L5 32 Z M14 19 H20 V29 H14" />
      <rect x="20" y="12" width="21" height="24" rx="3" />
      <path d="M27 12 V9 H34 V12 M41 19 H45 V29 H41" />
      <path className="direction-fill" d="M25 24 L31 20 V28 Z" />
    </svg>
  );
}

function PersonPlanIcon({ size = 24 }) {
  return (
    <svg className="plan-icon" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="23" cy="24" r="18" />
      <circle cx="23" cy="20" r="6.5" />
      <path d="M14 31 V27 Q14 25 17 25 H18 M28 25 H29 Q32 25 32 27 V31 Q32 35 23 35 Q14 35 14 31 Z" />
      <path className="direction-fill" d="M41 24 L36 20 V28 Z" />
    </svg>
  );
}

function LightPlanIcon({ size = 24 }) {
  return (
    <svg className="plan-icon" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="20" cy="24" r="13" />
      <path d="M16 11 V7 H24 V11 M7 20 H4 V28 H7 M33 18 L44 13 V35 L33 30 Z" />
      <path className="direction-fill" d="M27 24 L23 20 V28 Z" />
    </svg>
  );
}

function BrandMark() {
  return <img className="bite-mark" src={mordisquitoSlashes} alt="" aria-hidden="true" />;
}

const APP_VIEWS = [["planta", "Planta"], ["guion", "Guion técnico"], ["continuidad", "Continuidad"]];

// Cabecera de tres zonas (design-system): marca · vistas con «escenario · estado» debajo · Guardar y
// un solo botón rojo «Exportar» (PNG o PDF a elegir). Lo demás está en la cinta.
function Header({
  onSave, onExport, onExportPdf, onProjectInfo, savedAt, fileStatus, scene, onScene, sceneTitle,
  view, onView, embedded = false,
}) {
  const [exportOpen, setExportOpen] = useState(false);
  const exportRef = useRef(null);
  useEffect(() => {
    if (!exportOpen) return undefined;
    const closeOutside = (event) => { if (!exportRef.current?.contains(event.target)) setExportOpen(false); };
    const closeWithEscape = (event) => { if (event.key === "Escape") setExportOpen(false); };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeWithEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeWithEscape);
    };
  }, [exportOpen]);
  const runExport = (action) => { setExportOpen(false); action(); };

  return (
    <header className="topbar">
      <div className="brand-area">
        {!embedded && <div className="brand">
          <div className="brand-title"><span>SET</span><BrandMark /></div>
          <div className="brand-subtitle">
            <span>Editor de plantas de cámara</span>
            <small>por El Mordisquito Films</small>
          </div>
        </div>}
      </div>
      <div className="project-meta header-center">
        <div className="ms-vistas" role="tablist" aria-label="Vistas">
          {APP_VIEWS.map(([key, label]) => (
            <button key={key} type="button" role="tab" aria-selected={view === key} className={view === key ? "activa" : ""} onClick={() => onView(key)}>{label}</button>
          ))}
        </div>
        <div className="header-context">
          {/* Con datos de escena, la cabecera identifica la escena (ESC. 3B · Comisaría · INT. DÍA). */}
          {sceneTitle
            ? <button className="scene-heading" title="Editar obra y escena" onClick={onProjectInfo}>{sceneTitle}</button>
            : <input className="project-name" value={scene} onChange={(event) => onScene(event.target.value)} aria-label="Nombre de la planta" />}
          {/* Guardado en el navegador siempre; la copia en archivo es la que se puede llevar a otro ordenador. */}
          {embedded
            ? <span className="save-state is-file" title="Se guarda sola en el proyecto"><Save size={13} /> Guardado · {savedAt}</span>
            : fileStatus?.readOnly
            ? <span className="save-state" title={`${fileStatus.name}: se guardó con una versión más nueva de SET`}><Save size={13} /> Solo lectura · versión más nueva</span>
            : fileStatus?.current
            ? <span className="save-state is-file" title={`Copia en archivo: ${fileStatus.name}`}><Save size={13} /> Guardado en archivo · {fileStatus.time}</span>
            : <span className="save-state"><Save size={13} /> {fileStatus ? "Cambios sin guardar en el archivo" : "En este navegador"} · {savedAt}</span>}
        </div>
      </div>
      <div className="header-actions" ref={exportRef}>
        {!embedded && <button type="button" className="ms-boton header-save" title="Guarda el proyecto en un archivo .mordi (Ctrl+S)" onClick={onSave}><Save size={15} /> Guardar</button>}
        <div className="export-wrap">
          <button type="button" className="export-button" aria-haspopup="menu" aria-expanded={exportOpen} onClick={() => setExportOpen((open) => !open)}><ImageDown size={16} /> Exportar <ChevronDown size={13} /></button>
          {exportOpen && (
            <div className="export-menu" role="menu">
              <button type="button" role="menuitem" onClick={() => runExport(() => onExport())}><FileImage size={15} /><span>Imagen PNG</span></button>
              <button type="button" role="menuitem" onClick={() => runExport(onExportPdf)}><FileText size={15} /><span>Documento PDF</span></button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

function ProjectInfoDialog({ scene, metadata, sceneNumber, locks = {}, sceneCount = 1, onScene, onMetadata, onClose }) {
  // Lo que viene del guion de TRAMA es de TRAMA: aquí solo se muestra.
  const lockedKeys = new Set([
    ...(locks.scene ? ["sequenceNumber", "sceneLetter", "intExt", "timeOfDay"] : []),
    ...(locks.sequence ? ["sequenceTitle"] : []),
    ...(locks.location ? ["setName"] : []),
  ]);
  const field = (key) => ({ value: metadata[key] ?? "", disabled: lockedKeys.has(key), onChange: (event) => onMetadata({ [key]: event.target.value }) });
  const heading = sceneHeading(metadata, sceneNumber);
  return (
    <div className="sheet-dialog-backdrop" role="presentation" onPointerDown={onClose}>
      <section className="sheet-dialog" role="dialog" aria-modal="true" aria-labelledby="project-info-title" onPointerDown={(event) => event.stopPropagation()}>
        <header>
          <div><small>Archivo</small><h2 id="project-info-title">Obra y escena</h2></div>
          <button className="sheet-dialog-close" aria-label="Cerrar" onClick={onClose}><X size={17} /></button>
        </header>
        <p className="sheet-dialog-intro">Estos datos encabezan la planta exportada y cada hoja de la lista de planos, siempre en el mismo sitio.</p>
        <div className="sheet-form-grid">
          <h3 className="sheet-form-heading">Obra</h3>
          <label className="sheet-field sheet-field-wide"><span>Título de la obra</span><input {...field("workTitle")} placeholder="La noche del robo" /></label>
          <label className="sheet-field"><span>Producción</span><input {...field("production")} placeholder="Nombre de la producción" /></label>
          <label className="sheet-field"><span>Dirección</span><input {...field("author")} placeholder="Nombre de quien dirige" /></label>

          <h3 className="sheet-form-heading">Escena</h3>
          <label className="sheet-field sheet-field-narrow"><span>Secuencia n.º</span><input {...field("sequenceNumber")} placeholder="3" /></label>
          <label className="sheet-field"><span>Título de la secuencia</span><input {...field("sequenceTitle")} placeholder="El robo" /></label>
          <label className="sheet-field sheet-field-narrow"><span>Escena</span><input {...field("sceneLetter")} placeholder="B" maxLength={3} /></label>
          <div className="sheet-field scene-code-preview" aria-live="polite"><span>Código</span><strong>{sceneCode(metadata, sceneNumber) || "ESC. —"}</strong></div>
          <label className="sheet-field sheet-field-wide"><span>Escenario</span><input {...field("setName")} placeholder="Comisaría" />
            {sceneCount > 1 && <small className="sheet-field-hint">Cambiar el nombre renombra el escenario en sus {sceneCount} escenas. Para otro escenario, usa Escenas › Nuevo escenario.</small>}
          </label>
          {lockedKeys.size > 0 && <p className="sheet-field-hint sheet-field-wide">Los datos atenuados vienen del guion de TRAMA y se cambian allí.</p>}
          <label className="sheet-field"><span>Interior / exterior</span><select {...field("intExt")}><option value="">—</option>{INT_EXT_OPTIONS.map((option) => <option key={option}>{option}</option>)}</select></label>
          <label className="sheet-field"><span>Momento</span><select {...field("timeOfDay")}><option value="">—</option>{TIME_OF_DAY_OPTIONS.map((option) => <option key={option}>{option}</option>)}</select></label>
          <label className="sheet-field"><span>Fecha de rodaje</span><input type="date" {...field("shootingDate")} /></label>
          <label className="sheet-field"><span>Nombre del archivo</span><input value={scene} onChange={(event) => onScene(event.target.value)} /></label>
          <label className="sheet-field sheet-field-wide"><span>Notas</span><textarea rows="4" {...field("notes")} placeholder="Indicaciones generales, versión del plan…" /></label>
        </div>
        <footer><span>{heading || "Los cambios se guardan automáticamente."}</span><button onClick={onClose}>Cerrar</button></footer>
      </section>
    </div>
  );
}

function ExportSettingsDialog({ settings, onSettings, onClose }) {
  const choice = (key, value) => onSettings({ ...settings, [key]: value });
  return (
    <div className="sheet-dialog-backdrop" role="presentation" onPointerDown={onClose}>
      <section className="sheet-dialog export-settings-dialog" role="dialog" aria-modal="true" aria-labelledby="export-settings-title" onPointerDown={(event) => event.stopPropagation()}>
        <header>
          <div><small>Salida</small><h2 id="export-settings-title">Configurar exportación</h2></div>
          <button className="sheet-dialog-close" aria-label="Cerrar" onClick={onClose}><X size={17} /></button>
        </header>
        <p className="sheet-dialog-intro">Define cómo se encuadra y presenta la planta en PNG, JPG y PDF.</p>
        <div className="export-setting-block">
          <span>Resolución</span>
          <div className="sheet-choice-row">{[1, 2, 3].map((scale) => <button key={scale} className={settings.scale === scale ? "active" : ""} onClick={() => choice("scale", scale)}>{scale}×</button>)}</div>
        </div>
        <div className="export-setting-block">
          <span>Fondo</span>
          <div className="sheet-choice-row">
            {[{ value: "ivory", label: "Marfil" }, { value: "white", label: "Blanco" }, { value: "transparent", label: "Transparente" }].map((option) => (
              <button key={option.value} className={settings.background === option.value ? "active" : ""} onClick={() => choice("background", option.value)}>{option.label}</button>
            ))}
          </div>
        </div>
        <label className="sheet-field"><span>Margen alrededor del contenido</span><div className="sheet-number"><input type="number" min="20" max="240" step="10" value={settings.margin} onChange={(event) => choice("margin", Math.max(20, Math.min(240, Number(event.target.value) || 20)))} /><em>cm</em></div></label>
        <div className="sheet-checks">
          <label><input type="checkbox" checked={settings.showNames} onChange={(event) => choice("showNames", event.target.checked)} /><span>Mostrar nombres de personajes y cámaras</span></label>
          <label><input type="checkbox" checked={settings.showGrid} onChange={(event) => choice("showGrid", event.target.checked)} /><span>Mostrar cuadrícula</span></label>
          <label><input type="checkbox" checked={settings.includeShotList} onChange={(event) => choice("includeShotList", event.target.checked)} /><span>Incluir el guion técnico en el PDF</span></label>
          <label><input type="checkbox" checked={settings.includeLegend} onChange={(event) => choice("includeLegend", event.target.checked)} /><span>Añadir leyenda a PNG y JPG como franja aparte (el PDF la lleva siempre en su columna)</span></label>
        </div>
        <label className="sheet-field"><span>Altura y angulación en la planta</span><select value={settings.heightAngleStyle} onChange={(event) => choice("heightAngleStyle", event.target.value)}>{HEIGHT_ANGLE_STYLES.map((style) => <option key={style.id} value={style.id}>{style.label}</option>)}</select><small className="sheet-field-hint">No hay una norma única: elige la de tu equipo y la leyenda la explicará. El dato está siempre en la lista de planos.</small></label>
        <footer><span>La transparencia solo se conserva en PNG.</span><button onClick={onClose}>Aplicar</button></footer>
      </section>
    </div>
  );
}

// Guion técnico de la escena (antes «Lista de planos»): una fila por cámara, con lo que pide
// la plantilla de rodaje. Lo que se cambia aquí se guarda en cada cámara. Los tiempos son de la
// persona: SET propone unos orientativos (en gris) y solo suma los que se han escrito.
function ShotListDialog({ objects, actionAxes, notes, onNotes, onUpdate, onUpdateMany, onSelect, onExportPdf, onClose, inline = false }) {
  const rows = shotListRows(objects, actionAxes);
  const totals = shotListTotals(rows);
  const minutes = (value) => (value === "" ? null : Math.max(0, Math.round(Number(value))));
  // Un solo paso de deshacer para todos los planos.
  const fillSuggested = () => onUpdateMany(rows.filter((row) => row.setupMinutes === null || row.shootMinutes === null).map((row) => ({
    id: row.id,
    patch: {
      ...(row.setupMinutes === null ? { shotSetupMinutes: row.suggested.setup } : {}),
      ...(row.shootMinutes === null ? { shotShootMinutes: row.suggested.shoot } : {}),
    },
  })));
  const section = (
      <section className={`sheet-dialog shot-list-dialog${inline ? " is-inline" : ""}`} role={inline ? undefined : "dialog"} aria-modal={inline ? undefined : "true"} aria-labelledby="shot-list-title" onPointerDown={inline ? undefined : (event) => event.stopPropagation()}>
        <header>
          <div><small>Escena</small><h2 id="shot-list-title">Guion técnico</h2></div>
          {!inline && <button className="sheet-dialog-close" aria-label="Cerrar" onClick={onClose}><X size={17} /></button>}
        </header>
        <p className="sheet-dialog-intro">Una fila por cámara. La óptica se toma del inspector; los cambios aquí se guardan en cada cámara. Los tiempos en gris son una sugerencia: escribe los tuyos o pulsa «Usar la sugerencia».</p>
        {rows.length ? (
          <div className="shot-list-table-wrap">
            <datalist id="shot-supports">{SHOT_SUPPORTS.map((value) => <option key={value} value={value} />)}</datalist>
            <datalist id="shot-fps">{SHOT_FPS.map((value) => <option key={value} value={value} />)}</datalist>
            <table className="shot-list-table">
              <thead>
                <tr><th>Nº</th><th>Cámara y equipo</th><th>Plano</th><th>Ángulo</th><th>Movimiento</th><th>Óptica</th><th>Fps</th><th>Sonido</th><th>Prep.</th><th>Rodaje</th><th>Descripción</th></tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td><input className="shot-number-input" value={row.number} placeholder="—" aria-label={`Número de plano de ${row.name}`} onChange={(event) => onUpdate(row.id, { shotNumber: event.target.value })} /></td>
                    <td><div className="shot-camera-cell">
                      <button className="shot-camera-link" title="Seleccionar en la planta" onClick={() => onSelect(row.id)}><strong>{row.name}</strong></button>
                      <input list="shot-supports" value={row.equipment} placeholder="Trípode, dolly…" aria-label={`Equipo de ${row.name}`} onChange={(event) => onUpdate(row.id, { cameraEquipment: event.target.value })} />
                      <small>En cuadro: {row.inFrame}</small>
                      {row.axisWarning && <small className="shot-warning">{row.axisWarning}</small>}
                    </div></td>
                    <td><select className="shot-size-select" value={row.size} aria-label={`Tamaño de plano de ${row.name}`} onChange={(event) => onUpdate(row.id, { shotSize: event.target.value })}><option value="">—</option>{SHOT_SIZES.map((size) => <option key={size}>{size}</option>)}</select></td>
                    <td><div className="shot-angle-cell"><select value={row.cameraAngle} aria-label={`Angulación de ${row.name}`} onChange={(event) => onUpdate(row.id, { shotAngle: event.target.value })}><option value="">—</option>{SHOT_ANGLES.map((angle) => <option key={angle}>{angle}</option>)}</select><select value={row.height} aria-label={`Altura de ${row.name}`} onChange={(event) => onUpdate(row.id, { shotHeight: event.target.value })}><option value="">Altura —</option>{SHOT_HEIGHTS.map((height) => <option key={height} value={height}>Altura {height.toLowerCase()}</option>)}</select><HeightAngleIcon height={row.height} angle={row.cameraAngle} /></div></td>
                    <td><select className="shot-movement-select" value={row.movement} aria-label={`Movimiento de ${row.name}`} onChange={(event) => onUpdate(row.id, { shotMovement: event.target.value })}>{movementOptions(row.movement).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></td>
                    <td><div className="shot-optics"><strong>{row.focal} mm</strong><small>{row.angle}° · {row.sensor}</small></div></td>
                    <td><input className="shot-short-input" list="shot-fps" value={row.fps} placeholder="—" aria-label={`Fotogramas por segundo de ${row.name}`} onChange={(event) => onUpdate(row.id, { shotFps: event.target.value })} /></td>
                    <td><select className="shot-sound-select" value={row.sound} aria-label={`Sonido de ${row.name}`} onChange={(event) => onUpdate(row.id, { shotSound: event.target.value })}><option value="">—</option>{SHOT_SOUNDS.map((sound) => <option key={sound}>{sound}</option>)}</select></td>
                    <td><label className="shot-minutes"><input type="number" min="0" step="5" value={row.setupMinutes ?? ""} placeholder={String(row.suggested.setup)} aria-label={`Minutos de preparación de ${row.name}`} onChange={(event) => onUpdate(row.id, { shotSetupMinutes: minutes(event.target.value) })} /><span>min</span></label></td>
                    <td><label className="shot-minutes"><input type="number" min="0" step="5" value={row.shootMinutes ?? ""} placeholder={String(row.suggested.shoot)} aria-label={`Minutos de rodaje de ${row.name}`} onChange={(event) => onUpdate(row.id, { shotShootMinutes: minutes(event.target.value) })} /><span>min</span></label></td>
                    <td><textarea rows="2" value={row.description} placeholder="Acción, diálogo, intención…" aria-label={`Descripción de ${row.name}`} onChange={(event) => onUpdate(row.id, { shotDescription: event.target.value })} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="shot-list-empty">Aún no hay cámaras en la planta. Añade una desde la biblioteca.</p>}
        <label className="field full shot-scene-notes"><span>Notas de la escena</span><div><textarea rows="2" value={notes ?? ""} placeholder="Atrezo, vestuario, efectos, avisos para el equipo…" onChange={(event) => onNotes(event.target.value)} /></div></label>
        <footer>
          <span>
            {rows.length} {rows.length === 1 ? "plano" : "planos"} · preparación {durationLabel(totals.setup)} · rodaje {durationLabel(totals.shoot)} · <strong>total {durationLabel(totals.total)}</strong>
            {totals.pending > 0 && <small> · {totals.pending === 1 ? "1 plano sin tiempo" : `${totals.pending} planos sin tiempo`}</small>}
          </span>
          <div className="shot-list-actions">
            {totals.pending > 0 && <button className="secondary" title="Rellena con la sugerencia solo los tiempos vacíos" onClick={fillSuggested}>Usar la sugerencia</button>}
            <button className="secondary" onClick={onExportPdf} disabled={!rows.length}>Exportar PDF</button>
            <button onClick={onClose}>{inline ? "Ver la planta" : "Cerrar"}</button>
          </div>
        </footer>
      </section>
  );
  return inline
    ? <div className="view-page">{section}</div>
    : <div className="sheet-dialog-backdrop" role="presentation" onPointerDown={onClose}>{section}</div>;
}

function FeedbackDialog({ onSubmit, onClose }) {
  const [kind, setKind] = useState("problem");
  const [message, setMessage] = useState("");
  const [intent, setIntent] = useState("");
  const [capture, setCapture] = useState(null);
  const [includeProject, setIncludeProject] = useState(false);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const hasAttachments = Boolean(capture || includeProject);
  const browserInfo = `${detectBrowserLabel()} · ${navigator.language}`;

  const submit = (event) => {
    event.preventDefault();
    if (!message.trim() || !intent.trim()) {
      setError("Describe el comentario y qué estabas intentando hacer.");
      return;
    }
    if (hasAttachments && !consent) {
      setError("Confirma el consentimiento para preparar los archivos adjuntos.");
      return;
    }
    onSubmit({ kind, message: message.trim(), intent: intent.trim(), capture, includeProject, consent, browserInfo });
  };

  return (
    <div className="sheet-dialog-backdrop" role="presentation" onPointerDown={onClose}>
      <section className="sheet-dialog feedback-dialog" role="dialog" aria-modal="true" aria-labelledby="feedback-title" onPointerDown={(event) => event.stopPropagation()}>
        <header>
          <div><small>SET Beta</small><h2 id="feedback-title">Enviar comentarios</h2></div>
          <button className="sheet-dialog-close" aria-label="Cerrar" onClick={onClose}><X size={17} /></button>
        </header>
        <p className="sheet-dialog-intro">Tu experiencia nos ayuda a decidir qué mejorar. SET preparará un correo dirigido a {FEEDBACK_EMAIL}.</p>
        <form className="feedback-form" onSubmit={submit}>
          <div className="sheet-choice-row feedback-kind" aria-label="Tipo de comentario">
            <button type="button" className={kind === "problem" ? "active" : ""} onClick={() => setKind("problem")}>Problema</button>
            <button type="button" className={kind === "suggestion" ? "active" : ""} onClick={() => setKind("suggestion")}>Sugerencia</button>
          </div>
          <label className="sheet-field"><span>Problema o sugerencia</span><textarea rows="4" value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Cuéntanos qué ocurrió o qué mejorarías..." /></label>
          <label className="sheet-field"><span>¿Qué estabas intentando hacer?</span><textarea rows="3" value={intent} onChange={(event) => setIntent(event.target.value)} placeholder="Por ejemplo: colocar una puerta y exportar la planta..." /></label>
          <div className="feedback-context">
            <span>Versión</span><strong>SET {SET_VERSION}</strong>
            <span>Navegador</span><small>{browserInfo}</small>
          </div>
          <div className="feedback-attachments">
            <label className="feedback-file"><FileImage size={16} /><span>{capture ? capture.name : "Añadir captura opcional"}</span><input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => setCapture(event.target.files?.[0] ?? null)} /></label>
            <label><input type="checkbox" checked={includeProject} onChange={(event) => setIncludeProject(event.target.checked)} /><span>Preparar una copia del proyecto actual</span></label>
          </div>
          {hasAttachments && <label className="feedback-consent"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} /><span>Autorizo a preparar estos archivos para enviarlos voluntariamente a El Mordisquito Films.</span></label>}
          <p className="feedback-privacy">La aplicación no envía nada automáticamente. Los archivos opcionales se descargarán en tu dispositivo para que decidas si los adjuntas al correo.</p>
          {error && <p className="feedback-error" role="alert">{error}</p>}
          <footer><button type="button" className="secondary" onClick={onClose}>Cancelar</button><button type="submit">Preparar correo</button></footer>
        </form>
      </section>
    </div>
  );
}

const CATALOG = [
  { title: "Cámara", type: "camera", label: "Cámara", Icon: CameraPlanIcon },
  { title: "Luz", type: "light", label: "Luz", Icon: LightPlanIcon },
  { title: "Personajes", type: "person", label: "Personaje", Icon: PersonPlanIcon },
  { title: "Imagen", type: "image", label: "Añadir imagen", Icon: FileImage },
];

function SidebarTabs({ activePanel, onPanel }) {
  return (
    <div className="sidebar-tabs" role="tablist" aria-label="Panel lateral">
      <button className={activePanel === "scenes" ? "active" : ""} onClick={() => onPanel("scenes")} role="tab">Escenas</button>
      <button className={activePanel === "library" ? "active" : ""} onClick={() => onPanel("library")} role="tab">Biblioteca</button>
      <button className={activePanel === "layers" ? "active" : ""} onClick={() => onPanel("layers")} role="tab">Capas</button>
    </div>
  );
}

// Escenas del proyecto agrupadas por escenario (para rodar seguido en cada sitio) o por
// secuencia (la unidad dramática). Cada escena es una planta; la arquitectura de su
// escenario es común a todas las escenas que ocurren en él.
function ScenesPanel({ workspace, activePanel, onPanel, onOpen, onAdd, onDuplicate, onRemove, onExport }) {
  const [groupBy, setGroupBy] = useState("location");
  const groups = groupPlans(workspace, groupBy);
  return (
    <aside className="library scenes-panel">
      <SidebarTabs activePanel={activePanel} onPanel={onPanel} />
      <div className="panel-heading sidebar-heading"><span>Escenas</span><span className="panel-index">01</span></div>
      <div className="segmented-control scenes-group-toggle">
        <button className={groupBy === "location" ? "active" : ""} onClick={() => setGroupBy("location")}>Por escenario</button>
        <button className={groupBy === "sequence" ? "active" : ""} onClick={() => setGroupBy("sequence")}>Por secuencia</button>
      </div>
      <div className="scene-groups">
        {groups.map((group) => (
          <section key={group.id} className="scene-group">
            <header>
              <strong title={group.title}>{group.title}</strong>
              {group.plans.length > 0 && (
                <button className="scene-group-export" title={`Exportar ${groupBy === "location" ? "el escenario" : "la secuencia"} en PDF`} aria-label={`Exportar ${group.title} en PDF`} onClick={() => onExport(group)}><FileText size={14} /></button>
              )}
            </header>
            <ul>
              {group.plans.map((plan) => {
                const info = metadataForPlan(workspace, plan);
                const active = plan.id === workspace.activePlanId;
                const detail = [groupBy === "sequence" ? info.setName : "", sceneTimeLabel(info)].filter(Boolean).join(" · ");
                return (
                  <li key={plan.id} className={active ? "active" : ""}>
                    <button className="scene-row" aria-current={active ? "true" : undefined} onClick={() => onOpen(plan.id)}>
                      <strong>{planLabel(workspace, plan)}</strong>
                      {detail && <span>{detail}</span>}
                    </button>
                    <button className="scene-row-action" title="Duplicar escena" aria-label="Duplicar escena" onClick={() => onDuplicate(plan.id)}><Copy size={13} /></button>
                    <button className="scene-row-action" title="Quitar escena" aria-label="Quitar escena" disabled={workspace.plans.length < 2} onClick={() => onRemove(plan.id)}><Trash2 size={13} /></button>
                  </li>
                );
              })}
            </ul>
            {groupBy === "location" && (
              <button className="scene-add" onClick={() => onAdd({ locationId: group.id })}><Plus size={13} /> Escena en {group.title}</button>
            )}
          </section>
        ))}
      </div>
      <button className="secondary-action scene-add-set" onClick={() => onAdd({})}><Plus size={15} /> Nuevo escenario</button>
      <p className="property-hint">Muros, puertas, ventanas, rótulos y muebles son del escenario: todas sus escenas los comparten. Personajes, cámaras y luces son de cada escena.</p>
    </aside>
  );
}

function PanelDivider({ side, width, collapsed, onWidth, onCollapse, onExpand }) {
  const dragRef = useRef(null);
  const isLeft = side === "left";
  const minWidth = isLeft ? 200 : 240;
  const direction = isLeft ? 1 : -1;
  const isAtMinimum = !collapsed && width <= minWidth + 2;
  const showsToggle = collapsed || isAtMinimum;
  const ToggleIcon = isLeft
    ? collapsed ? ChevronRight : ChevronLeft
    : collapsed ? ChevronLeft : ChevronRight;

  const beginResize = (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startWidth: width,
      startedCollapsed: collapsed,
      expandedDuringDrag: false,
      expansionDelta: 0,
      collapsedDuringDrag: false,
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const resize = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const delta = (event.clientX - drag.startX) * direction;
    if (Math.abs(event.clientX - drag.startX) > 3) drag.moved = true;

    if (drag.startedCollapsed) {
      if (!drag.expandedDuringDrag && delta > 28) {
        drag.expandedDuringDrag = true;
        drag.expansionDelta = delta;
        onWidth(minWidth);
        onExpand();
      } else if (drag.expandedDuringDrag) {
        onWidth(minWidth + Math.max(0, delta - drag.expansionDelta));
      }
      return;
    }

    const rawWidth = drag.startWidth + delta;
    if (!drag.collapsedDuringDrag && rawWidth <= minWidth - 36) {
      drag.collapsedDuringDrag = true;
      onCollapse();
      return;
    }
    if (drag.collapsedDuringDrag) {
      if (rawWidth > minWidth - 18) {
        drag.collapsedDuringDrag = false;
        onWidth(minWidth);
        onExpand();
      }
      return;
    }
    onWidth(rawWidth);
  };
  const finishResize = (event) => {
    const drag = dragRef.current;
    if (drag?.pointerId !== event.pointerId) return;
    if (!drag.moved && showsToggle) {
      if (collapsed) {
        onWidth(minWidth);
        onExpand();
      } else {
        onCollapse();
      }
    }
    dragRef.current = null;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
  };
  const resizeWithKeyboard = (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      if (collapsed) {
        onWidth(minWidth);
        onExpand();
      } else if (isAtMinimum) {
        onCollapse();
      } else {
        onWidth(minWidth);
      }
      return;
    }
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    if (collapsed) {
      onWidth(minWidth);
      onExpand();
      return;
    }
    const screenDelta = event.key === "ArrowRight" ? 10 : -10;
    const nextWidth = width + screenDelta * direction;
    if (nextWidth <= minWidth - 36) onCollapse();
    else onWidth(nextWidth);
  };

  return (
    <div
      className={`panel-divider ${side} ${collapsed ? "collapsed" : ""} ${isAtMinimum ? "at-minimum" : ""} ${showsToggle ? "toggle-ready" : ""}`}
      role="separator"
      aria-orientation="vertical"
      aria-valuemin={collapsed ? 0 : minWidth}
      aria-valuemax={isLeft ? 420 : 460}
      aria-valuenow={collapsed ? 0 : Math.round(width)}
      tabIndex="0"
      aria-label={`Cambiar tamaño del panel de ${isLeft ? "biblioteca" : "propiedades"}`}
      title={collapsed ? "Arrastra hacia el lienzo para desplegar" : "Arrastra hasta el borde para plegar · Doble clic restaura"}
      onPointerDown={beginResize}
      onPointerMove={resize}
      onPointerUp={finishResize}
      onPointerCancel={finishResize}
      onDoubleClick={() => {
        if (collapsed) onExpand();
        else onWidth(isLeft ? 248 : 286);
      }}
      onKeyDown={resizeWithKeyboard}
    >
      {showsToggle ? <ToggleIcon size={13} aria-hidden="true" /> : <GripVertical size={13} aria-hidden="true" />}
    </div>
  );
}

function CompactLibraryRail({ onAdd, onImportImage, onTool, onLayers }) {
  const [openPalette, setOpenPalette] = useState(null);
  const railRef = useRef(null);

  useEffect(() => {
    if (!openPalette) return undefined;
    const closeOutside = (event) => {
      if (!railRef.current?.contains(event.target)) setOpenPalette(null);
    };
    const closeEscape = (event) => {
      if (event.key === "Escape") setOpenPalette(null);
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeEscape);
    };
  }, [openPalette]);

  const choose = (action) => {
    action();
    setOpenPalette(null);
  };
  const paletteButton = (id, label, icon, content) => (
    <div className="compact-rail-slot" key={id}>
      <button className={openPalette === id ? "active" : ""} title={label} aria-label={label} aria-expanded={openPalette === id} onClick={() => setOpenPalette((current) => current === id ? null : id)}>{icon}</button>
      {openPalette === id && content}
    </div>
  );

  return (
    <nav className="compact-tool-rail" aria-label="Biblioteca compacta" ref={railRef}>
      {paletteButton("architecture", "Arquitectura", <BrickWall size={18} />, (
        <div className="compact-palette architecture-palette">
          <header><strong>Arquitectura</strong><small>Muros, ventanas y puertas</small></header>
          <div className="compact-palette-section"><span>Muros</span>
            <button onClick={() => choose(() => onTool("wall-fixed"))}>Muro fijo</button>
            <button onClick={() => choose(() => onTool("wall-mobile"))}>Muro móvil</button>
            <button onClick={() => choose(() => onTool("wall-split"))}>Dividir muro</button>
          </div>
          <div className="compact-palette-section"><span>Ventanas</span>
            <button onClick={() => choose(() => onAdd("window", undefined, { windowKind: "sliding" }))}>Corredera</button>
            <button onClick={() => choose(() => onAdd("window", undefined, { windowKind: "fixed" }))}>Paño fijo</button>
            <button onClick={() => choose(() => onAdd("window", undefined, { windowKind: "casement" }))}>Abatible</button>
          </div>
          <div className="compact-palette-section"><span>Puertas</span>
            <button onClick={() => choose(() => onAdd("door", undefined, { doorKind: "swing", width: 90 }))}>Normal</button>
            <button onClick={() => choose(() => onAdd("door", undefined, { doorKind: "double", width: 160 }))}>Doble</button>
            <button onClick={() => choose(() => onAdd("door", undefined, { doorKind: "sliding", width: 120 }))}>Corredera</button>
          </div>
        </div>
      ))}
      <div className="compact-rail-slot" key="camera">
        <button title="Cámara" aria-label="Cámara" onClick={() => choose(() => onAdd("camera"))}><CameraPlanIcon size={20} /></button>
      </div>
      {paletteButton("lights", "Iluminación", <LightPlanIcon size={20} />, (
        <div className="compact-palette list-palette">
          <header><strong>Iluminación</strong><small>Elige el tipo de luz</small></header>
          {LIGHT_VARIANTS.map((variant) => <button key={variant.id} onClick={() => choose(() => onAdd("light", undefined, variantOverrides("light", variant.id)))}>{variant.label}</button>)}
        </div>
      ))}
      <div className="compact-rail-slot"><button title="Añadir personaje" aria-label="Añadir personaje" onClick={() => choose(() => onAdd("person"))}><PersonPlanIcon size={20} /></button></div>
      <div className="compact-rail-slot"><button title="Añadir imagen" aria-label="Añadir imagen" onClick={() => choose(() => onImportImage())}><FileImage size={18} /></button></div>
      {paletteButton("props", "Atrezzo", <Box size={18} />, (
        <div className="compact-palette list-palette props-palette">
          <header><strong>Atrezzo</strong><small>Mobiliario, objetos y rodaje</small></header>
          {PROP_ITEMS.map(([kind, label]) => <button key={kind} onClick={() => choose(() => onAdd("prop", undefined, variantOverrides("prop", kind)))}>{label}</button>)}
          <button onClick={() => choose(() => onImportImage())}>Añadir imagen</button>
        </div>
      ))}
      <div className="compact-rail-spacer" />
      <div className="compact-rail-slot compact-layers"><button title="Abrir capas" aria-label="Abrir capas" onClick={() => choose(onLayers)}><Layers3 size={18} /></button></div>
    </nav>
  );
}

function CompactInspectorRail({ object, onExpandSection }) {
  return (
    <nav className="compact-tool-rail inspector-compact-rail" aria-label="Propiedades compactas">
      <div className="compact-rail-slot compact-object-symbol">
        <button title={object ? `Propiedades de ${object.name}` : "Selecciona un elemento"} aria-label={object ? `Abrir propiedades de ${object.name}` : "Selecciona un elemento"} onClick={() => object && onExpandSection(null)} disabled={!object}>
          {object ? <LayerIcon object={object} /> : <MousePointer2 size={18} />}
        </button>
      </div>
      <div className="compact-rail-slot"><button title="Identificación" aria-label="Abrir identificación" disabled={!object} onClick={() => onExpandSection("Identificación")}><Info size={18} /></button></div>
      <div className="compact-rail-slot"><button title="Transformación" aria-label="Abrir transformación" disabled={!object} onClick={() => onExpandSection("Transformación")}><Move size={18} /></button></div>
      <div className="compact-rail-slot"><button title="Propiedades específicas" aria-label="Abrir propiedades específicas" disabled={!object} onClick={() => onExpandSection("__specific__")}><SlidersHorizontal size={18} /></button></div>
      <div className="compact-rail-slot"><button title="Notas" aria-label="Abrir notas" disabled={!object} onClick={() => onExpandSection("Notas")}><NotebookPen size={18} /></button></div>
    </nav>
  );
}

function Library({ onAdd, onCreateAxis, onImportImage, tool, onTool, activePanel, onPanel, scriptCharacters = [], onAddNamedPerson }) {
  const [query, setQuery] = useState("");
  const [openFamilies, setOpenFamilies] = useState({ cameras: true, lights: false, architecture: false, windows: false, walls: false, doors: false, props: false, people: false, drawing: false, shapes: false });
  const beginDrag = (event, type) => {
    event.dataTransfer.setData("application/x-planta-object", type);
    event.dataTransfer.setData("text/plain", type);
    event.dataTransfer.effectAllowed = "copy";
  };
  const matches = (label) => label.toLowerCase().includes(query.trim().toLowerCase());
  const familyOpen = (id, labels) => openFamilies[id] || (Boolean(query.trim()) && labels.some(matches));
  const toggleFamily = (id) => setOpenFamilies((current) => ({ ...current, [id]: !current[id] }));

  const Family = ({ id, icon, title, summary, labels, children }) => {
    const open = familyOpen(id, labels);
    return (
      <div className={`library-family ${open ? "open" : ""}`}>
        <button className="library-family-toggle" onClick={() => toggleFamily(id)} aria-expanded={open}>
          <span className="tool-icon">{icon}</span>
          <span className="library-family-copy"><strong>{title}</strong><small>{summary}</small></span>
          {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
        {open && <div className="library-family-options">{children}</div>}
      </div>
    );
  };

  return (
    <aside className="library">
      <SidebarTabs activePanel={activePanel} onPanel={onPanel} />
      <div className="panel-heading sidebar-heading"><span>Objetos</span><span className="panel-index">01</span></div>
      <label className="search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar objeto" /></label>
      <div className="catalog">
        <h2 className="catalog-section-title scene-title">Escena</h2>
        <section className="catalog-group catalog-group-direct scene-equipment">
          <div className="tool-list">
            {matches("Cámara") && (
              <button className="tool-item" draggable onDragStart={(event) => beginDrag(event, "camera")} onClick={() => onAdd("camera")}>
                <span className="tool-icon"><CameraPlanIcon size={20} /></span><span>Cámara</span><b>+</b>
              </button>
            )}
            {(matches("Iluminación") || matches("Luz") || LIGHT_VARIANTS.some((variant) => matches(variant.label))) && (
              <Family id="lights" icon={<LightPlanIcon size={19} />} title="Iluminación" summary="Focos, LED, softbox y rebotes" labels={["Iluminación", "Luz", ...LIGHT_VARIANTS.map((variant) => variant.label)]}>
                {LIGHT_VARIANTS.filter((variant) => matches(variant.label) || matches("Iluminación") || matches("Luz")).map((variant) => (
                  <button key={variant.id} draggable onDragStart={(event) => beginDrag(event, `light:${variant.id}`)} onClick={() => onAdd("light", undefined, variantOverrides("light", variant.id))}><span>{variant.label}</span><b>+</b></button>
                ))}
              </Family>
            )}
          </div>
        </section>
        {CATALOG.filter((item) => item.type === "image" && matches(item.label)).map(({ title, type, label, Icon }) => (
          <section className={`catalog-group catalog-group-direct scene-${type}`} key={type}>
            <div className="tool-list">
              <button
                className="tool-item"
                draggable={type !== "image"}
                onDragStart={type === "image" ? undefined : (event) => beginDrag(event, type)}
                onClick={() => (type === "image" ? onImportImage() : onAdd(type))}
              >
                <span className="tool-icon"><Icon size={20} /></span><span>{label}</span><b>+</b>
              </button>
            </div>
          </section>
        ))}
        <section className="catalog-group catalog-group-direct scene-architecture">
          <div className="tool-list">
            <Family id="architecture" icon={<BrickWall size={19} />} title="Arquitectura" summary="Muros, ventanas y puertas" labels={["Arquitectura", "Ventanas", "Puertas", "Puerta normal", "Puerta doble", "Puerta corredera", "Muros", "Ventana corredera", "Ventana fija", "Ventana abatible", "Muro fijo", "Muro móvil", "Dividir muro", "Nombre de estancia", "Estancia"]}>
              <div className="library-nested-families">
                <Family id="walls" icon={<BrickWall size={18} />} title="Muros" summary="Fijo, móvil o dividir" labels={["Muros", "Paredes", "Muro fijo", "Muro móvil", "Dividir muro"]}>
                  {matches("Muro fijo") && <button className={tool === "wall-fixed" ? "active" : ""} onClick={() => onTool("wall-fixed")}><span>Muro fijo</span><b>↗</b></button>}
                  {matches("Muro móvil") && <button className={tool === "wall-mobile" ? "active" : ""} onClick={() => onTool("wall-mobile")}><span>Muro móvil</span><b>↗</b></button>}
                  {matches("Dividir muro") && <button className={tool === "wall-split" ? "active" : ""} onClick={() => onTool("wall-split")}><span>Dividir muro</span><b>⌁</b></button>}
                </Family>
                <Family id="windows" icon={<PanelsTopLeft size={18} />} title="Ventanas" summary="Corredera, fija o abatible" labels={["Ventanas", "Ventana corredera", "Ventana fija", "Ventana abatible"]}>
                  {matches("Ventana corredera") && <button draggable onDragStart={(event) => beginDrag(event, "window:sliding")} onClick={() => onAdd("window", undefined, { windowKind: "sliding" })}><span>Corredera</span><b>+</b></button>}
                  {matches("Ventana fija") && <button draggable onDragStart={(event) => beginDrag(event, "window:fixed")} onClick={() => onAdd("window", undefined, { windowKind: "fixed" })}><span>Paño fijo</span><b>+</b></button>}
                  {matches("Ventana abatible") && <button draggable onDragStart={(event) => beginDrag(event, "window:casement")} onClick={() => onAdd("window", undefined, { windowKind: "casement" })}><span>Abatible</span><b>+</b></button>}
                </Family>
                <Family id="doors" icon={<DoorOpen size={18} />} title="Puertas" summary="Normal, doble o corredera" labels={["Puertas", "Puerta normal", "Puerta doble", "Puerta corredera"]}>
                  {matches("Puerta normal") && <button draggable onDragStart={(event) => beginDrag(event, "door:swing")} onClick={() => onAdd("door", undefined, { doorKind: "swing", width: 90 })}><span>Normal</span><b>+</b></button>}
                  {matches("Puerta doble") && <button draggable onDragStart={(event) => beginDrag(event, "door:double")} onClick={() => onAdd("door", undefined, { doorKind: "double", width: 160 })}><span>Doble</span><b>+</b></button>}
                  {matches("Puerta corredera") && <button draggable onDragStart={(event) => beginDrag(event, "door:sliding")} onClick={() => onAdd("door", undefined, { doorKind: "sliding", width: 120 })}><span>Corredera</span><b>+</b></button>}
                </Family>
                {(matches("Nombre de estancia") || matches("Estancia")) && (
                  <button className="library-direct-item" title="Rótulo para nombrar una estancia: Dormitorio, Balcón, Plató…" onClick={() => onAdd("text", undefined, ROOM_NAME_DEFAULTS)}><span>Nombre de estancia</span><b>+</b></button>
                )}
              </div>
            </Family>
          </div>
        </section>
        <section className="catalog-group scene-people-props">
          <div className="tool-list">
            {(matches("Personajes") || matches("Personaje") || matches("Eje de acción")) && (
              <Family id="people" icon={<PersonPlanIcon size={19} />} title="Personajes" summary="Personas, figuración y eje" labels={["Personajes", "Personaje", "Eje de acción"]}>
                {matches("Personaje") && <button draggable onDragStart={(event) => beginDrag(event, "person")} onClick={() => onAdd("person")}><span>Personaje</span><b>+</b></button>}
                {matches("Personaje") && scriptCharacters.length > 0 && (
                  <>
                    <small className="property-hint">Del guion de esta escena</small>
                    {scriptCharacters.map((name) => (
                      <button key={name} title={`Añadir a ${name} a la planta`} onClick={() => onAddNamedPerson(name)}><span>{name}</span><b>+</b></button>
                    ))}
                  </>
                )}
                {(matches("Eje de acción") || matches("Personajes")) && <button title="Entre los dos personajes seleccionados o los dos primeros" onClick={onCreateAxis}><span>Eje de acción (180°)</span><b>↔</b></button>}
              </Family>
            )}
            {(matches("Atrezzo") || matches("Añadir imagen") || PROP_ITEMS.some(([, label]) => matches(label))) && (
              <Family id="props" icon={<Box size={18} />} title="Atrezzo" summary="Mobiliario, objetos y rodaje" labels={["Atrezzo", "Imagen", "Añadir imagen", ...PROP_ITEMS.map(([, label]) => label)]}>
                {PROP_CATALOG.map((group) => {
                  const items = group.items.filter(([, label]) => matches(label) || matches("Atrezzo") || matches(group.group));
                  if (!items.length) return null;
                  return (
                    <React.Fragment key={group.group}>
                      <span className="library-subheading">{group.group}</span>
                      {items.map(([kind, label]) => (
                        <button key={kind} draggable onDragStart={(event) => beginDrag(event, `prop:${kind}`)} onClick={() => onAdd("prop", undefined, variantOverrides("prop", kind))}><span>{label}</span><b>+</b></button>
                      ))}
                    </React.Fragment>
                  );
                })}
                <span className="library-subheading">Propio</span>
                <button onClick={onImportImage}><span>Añadir imagen</span><b>+</b></button>
              </Family>
            )}
          </div>
        </section>
      </div>
      <p className="library-note">Muros: cada clic fija un nodo; Enter termina; Escape cancela el tramo actual; Shift restringe a ángulos de 45°.</p>
    </aside>
  );
}

const LAYER_FILTERS = [
  { id: "all", label: "Todos" },
  { id: "camera", label: "Cámaras" },
  { id: "person", label: "Personas" },
  { id: "light", label: "Luces" },
  { id: "door", label: "Puertas" },
  { id: "image", label: "Imágenes" },
  { id: "window", label: "Ventanas" },
  { id: "wall", label: "Muros" },
  { id: "prop", label: "Atrezzo" },
  { id: "shape", label: "Formas" },
  { id: "drawing", label: "Dibujos" },
  { id: "text", label: "Textos" },
];

function LayerIcon({ object }) {
  if (object.type === "camera") return <CameraPlanIcon size={18} />;
  if (object.type === "person") return <PersonPlanIcon size={18} />;
  if (object.type === "image") return <FileImage size={17} />;
  if (object.type === "light") return <LightPlanIcon size={18} />;
  if (object.type === "door") return <DoorOpen size={17} />;
  if (object.type === "window") return <PanelsTopLeft size={17} />;
  if (object.type === "prop") return <Box size={17} />;
  if (object.type === "shape") return object.shapeKind === "ellipse" ? <Circle size={17} /> : object.shapeKind === "triangle" ? <Triangle size={17} /> : <SquareIcon size={17} />;
  if (object.type === "drawing") return <Pencil size={17} />;
  if (object.type === "text") return <Type size={17} />;
  return object.wallKind === "mobile" ? <PanelTop size={17} /> : <BrickWall size={17} />;
}

function layerTypeName(object) {
  if (object.type === "camera") return "Cámara";
  if (object.type === "person") return "Personaje";
  if (object.type === "image") return "Imagen";
  if (object.type === "light") return "Luz";
  if (object.type === "door") return "Puerta";
  if (object.type === "window") {
    if (object.windowKind === "fixed") return "Ventana fija";
    if (object.windowKind === "casement") return "Ventana abatible";
    return "Ventana corredera";
  }
  if (object.type === "prop") return object.name;
  if (object.type === "shape") return "Forma";
  if (object.type === "drawing") return "Dibujo libre";
  if (object.type === "text") return "Texto";
  return object.wallKind === "mobile" ? "Muro móvil" : "Muro fijo";
}

function LayersPanel({
  objects,
  layerFolders,
  selectedIds,
  activePanel,
  onPanel,
  onSelect,
  onRename,
  onToggleVisibility,
  onToggleLock,
  onReorder,
  onGroup,
  onUngroup,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onToggleFolder,
  onAssignSelectionToFolder,
  onMoveObjectToFolder,
  onMoveObjectsToFolder,
  onToggleFolderVisibility,
  onToggleFolderLock,
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [dragLayerIds, setDragLayerIds] = useState([]);
  const [dropTarget, setDropTarget] = useState(null);
  const groups = useMemo(() => {
    const ids = [...new Set(objects.map((object) => object.groupId).filter(Boolean))];
    return new Map(ids.map((id, index) => [id, index + 1]));
  }, [objects]);
  const filtered = objects
    .map((object, index) => ({ object, index }))
    .filter(({ object }) => filter === "all" || object.type === filter)
    .filter(({ object }) => object.name.toLowerCase().includes(query.trim().toLowerCase()))
    .reverse();
  const groupedSelection = selectedIds.some((id) => objects.find((object) => object.id === id)?.groupId);
  const folderIds = new Set(layerFolders.map((folder) => folder.id));
  const folderSections = layerFolders.map((folder) => ({
    folder,
    items: filtered.filter(({ object }) => object.folderId === folder.id),
  }));
  const looseItems = filtered.filter(({ object }) => !folderIds.has(object.folderId));
  const draggedIdsFor = (id) => selectedIds.includes(id) ? selectedIds : [id];
  const dragType = "application/x-set-layer-ids";
  const acceptsLayerDrop = (event) => dragLayerIds.length > 0 || Array.from(event.dataTransfer.types).includes(dragType);
  const dropLayerIds = (event) => {
    if (dragLayerIds.length) return dragLayerIds;
    try {
      return JSON.parse(event.dataTransfer.getData(dragType));
    } catch {
      return [];
    }
  };
  const makeDropHandlers = (targetId, folderId) => ({
    onDragOver: (event) => {
      if (!acceptsLayerDrop(event)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      setDropTarget(targetId);
    },
    onDragLeave: (event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setDropTarget(null);
    },
    onDrop: (event) => {
      if (!acceptsLayerDrop(event)) return;
      event.preventDefault();
      const ids = dropLayerIds(event);
      if (ids.length) onMoveObjectsToFolder(ids, folderId);
      setDropTarget(null);
      setDragLayerIds([]);
    },
  });

  const renderLayerRow = ({ object, index }) => {
    const selected = selectedIds.includes(object.id);
    const groupNumber = object.groupId ? groups.get(object.groupId) : null;
    const dragging = dragLayerIds.includes(object.id);
    return (
      <div
        key={object.id}
        className={`layer-row ${selected ? "selected" : ""} ${dragging ? "dragging" : ""} ${object.visible === false ? "hidden-layer" : ""} ${groupNumber ? "grouped-layer" : ""}`}
        draggable
        onClick={(event) => onSelect(object.id, event.shiftKey)}
        onDragStart={(event) => {
          const ids = draggedIdsFor(object.id);
          setDragLayerIds(ids);
          event.dataTransfer.effectAllowed = "move";
          event.dataTransfer.setData(dragType, JSON.stringify(ids));
        }}
        onDragEnd={() => {
          setDragLayerIds([]);
          setDropTarget(null);
        }}
      >
        <span className="layer-symbol"><LayerIcon object={object} /></span>
        <div className="layer-copy">
          <input
            value={object.name}
            aria-label={`Nombre de ${object.name}`}
            draggable={false}
            onClick={(event) => event.stopPropagation()}
            onChange={(event) => onRename(object.id, event.target.value)}
            onFocus={() => onSelect(object.id, false)}
          />
          <small>{layerTypeName(object)}{groupNumber ? ` · Grupo ${groupNumber}` : ""}</small>
        </div>
        <div className="layer-primary-actions">
          <button title={object.visible === false ? "Mostrar" : "Ocultar"} onClick={(event) => { event.stopPropagation(); onToggleVisibility(object.id); }}>
            {object.visible === false ? <EyeOff size={14} /> : <Eye size={14} />}
          </button>
          <button title={object.locked ? "Desbloquear" : "Bloquear"} onClick={(event) => { event.stopPropagation(); onToggleLock(object.id); }}>
            {object.locked ? <Lock size={14} /> : <Unlock size={14} />}
          </button>
          {object.folderId && (
            <button title="Sacar de carpeta" onClick={(event) => { event.stopPropagation(); onMoveObjectToFolder(object.id, null); }}>
              <FolderOpen size={13} />
            </button>
          )}
        </div>
        <div className="layer-order-actions">
          <button title="Traer hacia delante" disabled={index === objects.length - 1} onClick={(event) => { event.stopPropagation(); onReorder(object.id, 1); }}><ChevronUp size={13} /></button>
          <button title="Enviar hacia atrás" disabled={index === 0} onClick={(event) => { event.stopPropagation(); onReorder(object.id, -1); }}><ChevronDown size={13} /></button>
        </div>
      </div>
    );
  };

  return (
    <aside className="library layers-panel">
      <SidebarTabs activePanel={activePanel} onPanel={onPanel} />
      <div className="panel-heading sidebar-heading"><span>Orden visual</span><span className="panel-index">01</span></div>
      <label className="search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar en capas" /></label>
      <div className="layer-filters" aria-label="Filtrar capas">
        {LAYER_FILTERS.map((item) => (
          <button key={item.id} className={filter === item.id ? "active" : ""} onClick={() => setFilter(item.id)}>{item.label}</button>
        ))}
      </div>
      <div className="layer-batch-actions">
        <button onClick={onGroup} disabled={selectedIds.length < 2}><Group size={14} /> Agrupar</button>
        <button onClick={onUngroup} disabled={!groupedSelection}><Ungroup size={14} /> Desagrupar</button>
        <button onClick={onCreateFolder}><FolderPlus size={14} /> Carpeta</button>
      </div>
      <div className="layer-list">
        {folderSections.map(({ folder, items }) => (
          <section
            key={folder.id}
            className={`layer-folder ${dropTarget === folder.id ? "drop-target" : ""}`}
            {...makeDropHandlers(folder.id, folder.id)}
          >
            <div className="layer-folder-header">
              <button title={folder.collapsed ? "Desplegar carpeta" : "Plegar carpeta"} onClick={() => onToggleFolder(folder.id, { collapsed: !folder.collapsed })}>
                {folder.collapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
              </button>
              <Folder size={15} />
              <input value={folder.name} aria-label={`Nombre de ${folder.name}`} draggable={false} onChange={(event) => onRenameFolder(folder.id, event.target.value)} />
              <button title="Meter selección aquí" disabled={!selectedIds.length} onClick={() => onAssignSelectionToFolder(folder.id)}><Plus size={13} /></button>
              <button title="Mostrar u ocultar carpeta" disabled={!items.length} onClick={() => onToggleFolderVisibility(folder.id)}><Eye size={13} /></button>
              <button title="Bloquear o desbloquear carpeta" disabled={!items.length} onClick={() => onToggleFolderLock(folder.id)}><Lock size={13} /></button>
              <button title="Eliminar carpeta" onClick={() => onDeleteFolder(folder.id)}><X size={13} /></button>
            </div>
            {!folder.collapsed && items.map(renderLayerRow)}
          </section>
        ))}
        {folderSections.length > 0 && (
          <div
            className={`layer-folder-loose ${dropTarget === "loose" ? "drop-target" : ""}`}
            {...makeDropHandlers("loose", null)}
          >
            <span>Sin carpeta</span>
          </div>
        )}
        {looseItems.map(renderLayerRow)}
        {false && filtered.map(({ object, index }) => {
          const selected = selectedIds.includes(object.id);
          const groupNumber = object.groupId ? groups.get(object.groupId) : null;
          return (
            <div
              key={object.id}
              className={`layer-row ${selected ? "selected" : ""} ${object.visible === false ? "hidden-layer" : ""} ${groupNumber ? "grouped-layer" : ""}`}
              onClick={(event) => onSelect(object.id, event.shiftKey)}
            >
              <span className="layer-symbol"><LayerIcon object={object} /></span>
              <div className="layer-copy">
                <input
                  value={object.name}
                  aria-label={`Nombre de ${object.name}`}
                  onClick={(event) => event.stopPropagation()}
                  onChange={(event) => onRename(object.id, event.target.value)}
                  onFocus={() => onSelect(object.id, false)}
                />
                <small>{layerTypeName(object)}{groupNumber ? ` · Grupo ${groupNumber}` : ""}</small>
              </div>
              <div className="layer-primary-actions">
                <button title={object.visible === false ? "Mostrar" : "Ocultar"} onClick={(event) => { event.stopPropagation(); onToggleVisibility(object.id); }}>
                  {object.visible === false ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
                <button title={object.locked ? "Desbloquear" : "Bloquear"} onClick={(event) => { event.stopPropagation(); onToggleLock(object.id); }}>
                  {object.locked ? <Lock size={14} /> : <Unlock size={14} />}
                </button>
              </div>
              <div className="layer-order-actions">
                <button title="Traer hacia delante" disabled={index === objects.length - 1} onClick={(event) => { event.stopPropagation(); onReorder(object.id, 1); }}><ChevronUp size={13} /></button>
                <button title="Enviar hacia atrás" disabled={index === 0} onClick={(event) => { event.stopPropagation(); onReorder(object.id, -1); }}><ChevronDown size={13} /></button>
              </div>
            </div>
          );
        })}
        {!filtered.length && <p className="empty-layer-list">No hay capas que coincidan con este filtro.</p>}
      </div>
      <p className="library-note">La primera capa de la lista queda por delante en el plano. Usa Mayús para ampliar la selección.</p>
    </aside>
  );
}

function NumberField({ label, value, suffix, step = 1, min, max, onChange }) {
  return (
    <label className="field">
      <span>{label}</span>
      <div>
        <input type="number" value={Number.isFinite(value) ? value : 0} step={step} min={min} max={max} onChange={(event) => onChange(Number(event.target.value))} />
        {suffix && <em>{suffix}</em>}
      </div>
    </label>
  );
}

// Símbolo de altura y angulación (la «I» con el ojo de la cámara).
function HeightAngleIcon({ height, angle, size = 22 }) {
  const strokes = heightAngleStrokes(height, angle);
  if (!strokes.length) return null;
  return (
    <svg className="height-angle-icon" width={size * 0.8} height={size} viewBox="-0.05 -0.05 0.85 1.1" aria-label={`Altura ${height || "normal"}, angulación ${angle || "normal"}`}>
      <path d={strokes.map(([x1, y1, x2, y2]) => `M ${x1} ${y1} L ${x2} ${y2}`).join(" ")} />
    </svg>
  );
}

// Medida de texto en Helvetica para el PDF, con el lienzo del navegador.
let pdfMeasureContext = null;
function measurePdfText(value, size, bold) {
  pdfMeasureContext ??= document.createElement("canvas").getContext("2d");
  pdfMeasureContext.font = `${bold ? "bold " : ""}${size}px Helvetica, Arial, sans-serif`;
  return pdfMeasureContext.measureText(String(value ?? "")).width;
}

// El logo de la productora (work.logo, un data URL) en JPEG sobre fondo blanco, que es lo que
// incrusta el PDF. Si no hay logo o no se puede leer, el PDF sale sin él.
function logoForPdf(dataUrl) {
  if (!dataUrl) return Promise.resolve(null);
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      try {
        const scale = Math.min(1, 480 / image.naturalWidth, 200 / image.naturalHeight);
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const context = canvas.getContext("2d");
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        resolve({ jpeg: atob(canvas.toDataURL("image/jpeg", 0.92).split(",")[1]), pixelWidth: canvas.width, pixelHeight: canvas.height });
      } catch {
        resolve(null);
      }
    };
    image.onerror = () => resolve(null);
    image.src = dataUrl;
  });
}

const safeFileName = (value) => String(value || "set").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "set";

// Rótulo de estancia (Dormitorio, Balcón…): un texto con estilo propio, como en las plantas a mano.
const ROOM_NAME_DEFAULTS = { name: "Estancia", text: "Estancia", textRole: "room", fontFamily: "Cormorant Garamond", fontSize: 30, fill: "#6f6f6f", width: 280, height: 50 };

// Movimientos de cámara para un desplegable; conserva un valor antiguo que ya no esté en la lista.
function movementOptions(current) {
  return [["", "—"], ...SHOT_MOVEMENTS.map((movement) => [movement, movement]), ...(current && !SHOT_MOVEMENTS.includes(current) ? [[current, current]] : [])];
}

function SelectField({ label, value, options, onChange }) {
  return (
    <label className="field full">
      <span>{label}</span>
      <div>
        <select value={value} onChange={(event) => onChange(event.target.value)}>
          {options.map(([optionValue, optionLabel]) => <option key={optionValue} value={optionValue}>{optionLabel}</option>)}
        </select>
      </div>
    </label>
  );
}

// La focal se deriva del ángulo; mientras se escribe se conserva el texto tecleado
// para que el valor recalculado no interfiera con la edición.
function FocalField({ value, onChange }) {
  const [draft, setDraft] = useState(null);
  const shown = draft ?? String(Math.round(value));
  return (
    <label className="field">
      <span>Focal</span>
      <div>
        <input
          type="number"
          min="1"
          max="1200"
          value={shown}
          onChange={(event) => {
            setDraft(event.target.value);
            const focal = Number(event.target.value);
            if (Number.isFinite(focal) && focal >= 1) onChange(Math.min(1200, focal));
          }}
          onBlur={() => setDraft(null)}
        />
        <em>mm</em>
      </div>
    </label>
  );
}

// Textos: pocas opciones y todas se incrustan igual en el PDF (van en el propio archivo).
const TEXT_FONTS = [["Manrope", "Manrope · interfaz"], ["Cormorant Garamond", "Cormorant Garamond · títulos"], ["Caveat", "Caveat · notas a mano"]];
const TEXT_COLORS = [["#111111", "Tinta"], ["#6f6f6f", "Piedra"], ["#8b2e23", "Mordisco"]];

function ToggleField({ label, checked, onChange }) {
  return <label className="toggle-field"><span>{label}</span><input type="checkbox" checked={Boolean(checked)} onChange={(event) => onChange(event.target.checked)} /></label>;
}

function Inspector({ object, objects = [], sceneObjects = objects, actionAxes = [], onActionAxes, selectionCount, onUpdate, onDelete, onDuplicate, onImportImage, positionPathTool, onPositionPathTool, onReversePositionPath }) {
  const axes = axesReport(actionAxes, sceneObjects);
  const cameraChecks = object?.type === "camera" ? axes.cameras.get(object.id) ?? [] : [];
  const sideName = (side) => side === 1 ? 1 : 2;
  const framed = object?.type === "camera" ? charactersInFrame(object, sceneObjects) : [];
  const otherPeople = object?.type === "person" ? objects.filter((item) => item.type === "person" && item.id !== object.id) : [];
  const personAxes = object?.type === "person"
    ? actionAxes.filter((axis) => axis.personAId === object.id || axis.personBId === object.id)
    : [];
  const pairedIds = new Set(personAxes.map((axis) => axis.personAId === object?.id ? axis.personBId : axis.personAId));
  const availablePartners = otherPeople.filter((person) => !pairedIds.has(person.id));
  const typeName = object?.type === "camera" ? "Cámara" : object?.type === "person" ? "Personaje" : object?.type === "light" ? "Luz" : object?.type === "door" ? "Puerta" : object?.type === "window" ? "Ventana" : object?.type === "prop" ? "Atrezzo" : object?.type === "shape" ? "Forma" : object?.type === "drawing" ? "Dibujo" : object?.type === "image" ? "Imagen" : object?.type === "text" ? "Texto" : object?.wallKind === "mobile" ? "Muro móvil" : "Muro fijo";
  const wallMidpoint = object?.type === "wall" ? wallCenter(object) : null;
  const canUseTrajectory = ["camera", "person"].includes(object?.type);
  const movementMode = object?.movementMode ?? (object?.positionPath ? "path" : "fixed");
  const positions = canUseTrajectory ? positionChain(object) : [];
  const cameraTargets = object?.type === "camera"
    ? objects.filter((target) => target.id !== object.id && target.type !== "wall" && (target.visible !== false || target.id === object.trackingTargetId))
    : [];
  const linkedTarget = object?.type === "camera"
    ? cameraTargets.find((target) => target.id === object.trackingTargetId)
    : null;

  return (
    <aside className="inspector">
      <div className="panel-heading"><span>Propiedades</span><span className="panel-index">02</span></div>
      {selectionCount > 1 ? (
        <div className="empty-inspector multi-inspector">
          <MousePointer2 size={24} strokeWidth={1.3} />
          <h2>{selectionCount} elementos seleccionados</h2>
          <p>Muévelos, duplícalos, bloquéalos o elimínalos como un conjunto.</p>
        </div>
      ) : !object ? (
        <div className="empty-inspector">
          <MousePointer2 size={24} strokeWidth={1.3} />
          <h2>Ningún objeto seleccionado</h2>
          <p>Selecciona un elemento para editarlo aquí o directamente sobre el lienzo.</p>
        </div>
      ) : (
        <div className="properties">
          <section className="object-summary">
            <span className="object-number">{typeName.slice(0, 2).toUpperCase()}</span>
            <div><p>{typeName}</p><h2>{object.name}</h2></div>
          </section>
          <section className="property-section">
            <h3>Identificación</h3>
            <label className="field full"><span>Nombre</span><div><input value={object.name} onChange={(event) => onUpdate({ name: event.target.value, label: event.target.value })} /></div></label>
            {object.type === "person" && (
              <label className="color-field"><span>Color</span><input type="color" value={object.color} onChange={(event) => onUpdate({ color: event.target.value })} /><code>{object.color}</code></label>
            )}
          </section>

          {object.type === "wall" && (
            <section className="property-section">
              <h3>Muro</h3>
                <div className="metric-readout"><span>Longitud aproximada</span><strong>{(wallLength(object) / 100).toFixed(2)} m</strong></div>
              <div className="field-grid">
                  <NumberField label="Grosor" value={object.thickness} suffix="cm" min={1} onChange={(thickness) => onUpdate({ thickness: Math.max(1, thickness) })} />
              </div>
                <div className="segmented-control">
                  <button className={object.wallKind === "fixed" ? "active" : ""} onClick={() => onUpdate({ wallKind: "fixed" })}>Fijo</button>
                  <button className={object.wallKind === "mobile" ? "active" : ""} onClick={() => onUpdate({ wallKind: "mobile" })}>Móvil</button>
                </div>
            </section>
          )}

          {object.type === "camera" && (
            <section className="property-section">
              <h3>Plano</h3>
                <label className="field full"><span>Número de plano</span><div><input value={object.shotNumber ?? ""} placeholder="p. ej. 12A" onChange={(event) => onUpdate({ shotNumber: event.target.value })} /></div></label>
                <SelectField label="Tamaño de plano" value={object.shotSize ?? ""} options={[["", "Sin definir"], ...SHOT_SIZES.map((size) => [size, size])]} onChange={(shotSize) => onUpdate({ shotSize })} />
              <span className="property-label">Objetivo</span>
              <div className="segmented-control property-segment lens-control">
                {LENS_TYPES.map((lens) => (
                  <button key={lens.id} type="button" className={lensTypeOf(object)?.id === lens.id ? "active" : ""} onClick={() => onUpdate({ fieldOfViewAngle: lensFieldOfView(lens.id, object.cameraSensorWidth) })}>{lens.label}</button>
                ))}
              </div>
              <p className="property-hint">{Math.round(focalFromFieldOfView(object.fieldOfViewAngle, object.cameraSensorWidth))} mm · la focal exacta se ajusta en Más detalles.</p>
              <SelectField label="Movimiento" value={object.shotMovement ?? ""} options={movementOptions(object.shotMovement)} onChange={(shotMovement) => onUpdate({ shotMovement })} />
                <label className="field full"><span>Descripción</span><div><textarea rows="3" value={object.shotDescription ?? ""} placeholder="Qué se ve, acción, diálogo…" onChange={(event) => onUpdate({ shotDescription: event.target.value })} /></div></label>
                <div className="framing-readout"><span>En cuadro</span><strong>{framingLabel(framed)}</strong></div>
              {cameraChecks.some((check) => check.jumps) && (
                <div className="framing-readout axis-help">
                  <span>{cameraChecks.filter((check) => check.jumps).map((check) => `${check.label} · ${check.names}`).join(" · ")}</span>
                  <strong>Esta cámara salta el eje.</strong>
                  <small>En este plano los personajes se verán con las posiciones cambiadas respecto a las cámaras del otro lado. A veces se busca (un cambio de punto de vista, un giro de la escena); si es tu caso, márcalo.</small>
                  <ToggleField label="Salto intencionado" checked={object.axisCrossingIntended} onChange={(axisCrossingIntended) => onUpdate({ axisCrossingIntended }, { baseOnly: true })} />
                </div>
              )}
            </section>
          )}
          {canUseTrajectory && (
            <section className="property-section">
              <h3>Posiciones</h3>
              {positions.length > 0 ? (
                <ol className="position-list">
                  {positions.map((position, index) => (
                    <li key={position.id ?? "base"}>
                      <span className="position-badge" style={{ "--object-color": object.color || "#111111" }}>{index + 1}</span>
                      <span>{index === 0 ? "Posición inicial" : `Posición ${index + 1}`}</span>
                      {isCurvedTrajectory(object) && index > 0 && index < positions.length - 1 && (
                        <button
                          type="button"
                          className={`position-corner-toggle ${position.corner ? "active" : ""}`}
                          aria-pressed={position.corner}
                          title={position.corner ? "Gira en seco en esta posición. Pulsa para pasar en curva." : "Pasa en curva por esta posición. Pulsa para girar en seco (esquina)."}
                          onClick={() => onUpdate({ positions: object.positions.map((item) => item.id === position.id ? { ...item, corner: !item.corner } : item) })}
                        >{position.corner ? "Esquina" : "Curva"}</button>
                      )}
                      {index > 0 && object.positions.find((item) => item.id === position.id)?.rotation != null && (
                        <button type="button" title="Vuelve a mirar hacia donde llega el recorrido" onClick={() => onUpdate({ positions: object.positions.map((item) => item.id === position.id ? { ...item, rotation: null } : item) })}>Mirada auto</button>
                      )}
                      {index > 0 && <button type="button" onClick={() => onUpdate({ positions: object.positions.filter((item) => item.id !== position.id) })}>Quitar</button>}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="property-hint">{object.type === "person"
                  ? "Si el personaje se desplaza, añade sus posiciones: se numeran y se unen con su trayectoria."
                  : "Para un travelling, añade la posición final de la cámara: se une con una línea continua."}</p>
              )}
              <button type="button" className="secondary-action add-position" onClick={() => onUpdate({ positions: [...(object.positions ?? []), { id: crypto.randomUUID(), ...nextPositionPoint(object), rotation: null }] })}>
                <Plus size={15} /> Añadir posición
              </button>
              {positions.length > 0 && <p className="property-hint">{isCurvedTrajectory(object)
                ? "Arrastra cada figura atenuada para colocarla y su punto rojo para orientarla; doble clic en una para que el recorrido gire en seco (esquina). Animar recorre las posiciones en orden."
                : "Arrastra cada figura atenuada para colocarla y su punto rojo para orientarla. Animar recorre las posiciones en orden."}</p>}
            </section>
          )}
          {object.type === "light" && (
            <section className="property-section">
              <h3>Luz</h3>
              <SelectField
                label="Tipo de luz"
                value={object.lightType}
                options={[
                  ...LIGHT_VARIANTS.map((variant) => [variant.id, variant.label]),
                  ...(LIGHT_VARIANTS.some((variant) => variant.id === object.lightType) ? [] : [[object.lightType, object.lightType]]),
                ]}
                onChange={(lightType) => {
                  // El tamaño depende del tipo de luz, no de la animación: nunca crea fotogramas.
                  const { width, height } = variantOverrides("light", lightType);
                  onUpdate({ lightType, width, height }, { baseOnly: true });
                }}
              />
              <SelectField label="Función" value={object.lightRole ?? ""} options={[["", "Sin indicar"], ...LIGHT_ROLES.map((role) => [role, role]), ...(object.lightRole && !LIGHT_ROLES.includes(object.lightRole) ? [[object.lightRole, object.lightRole]] : [])]} onChange={(lightRole) => onUpdate({ lightRole }, { baseOnly: true })} />
            </section>
          )}
          {object.type === "door" && (
            <section className="property-section">
              <h3>Apertura de puerta</h3>
              <span className="property-label">Tipo de puerta</span>
              <div className="window-kind-control">
                <button className={object.doorKind === "swing" ? "active" : ""} onClick={() => onUpdate({ doorKind: "swing" })}>Normal</button>
                <button className={object.doorKind === "double" ? "active" : ""} onClick={() => onUpdate({ doorKind: "double" })}>Doble</button>
                <button className={object.doorKind === "sliding" ? "active" : ""} onClick={() => onUpdate({ doorKind: "sliding" })}>Corredera</button>
              </div>
              <div className="metric-readout"><span>Anchura de paso</span><strong>{Math.round(object.width)} cm</strong></div>
              <NumberField label="Anchura" value={Math.round(object.width)} suffix="cm" min={40} max={300} onChange={(width) => onUpdate({ width: Math.max(40, width) })} />
              {object.doorKind !== "sliding" && <>
                <span className="property-label">Sentido de apertura</span>
                <div className="segmented-control property-segment">
                  <button className={object.swingDirection === "in" ? "active" : ""} onClick={() => onUpdate({ swingDirection: "in" })}>Adentro</button>
                  <button className={object.swingDirection === "out" ? "active" : ""} onClick={() => onUpdate({ swingDirection: "out" })}>Afuera</button>
                </div>
              </>}
              {object.doorKind === "swing" && <>
                <span className="property-label">Lado de bisagra</span>
                <div className="segmented-control property-segment">
                  <button className={object.hingeSide === "left" ? "active" : ""} onClick={() => onUpdate({ hingeSide: "left" })}>Izquierda</button>
                  <button className={object.hingeSide === "right" ? "active" : ""} onClick={() => onUpdate({ hingeSide: "right" })}>Derecha</button>
                </div>
              </>}
            </section>
          )}
          {object.type === "window" && (
            <section className="property-section">
              <h3>Tipo de ventana</h3>
              <div className="metric-readout"><span>Anchura del hueco</span><strong>{Math.round(object.width)} cm</strong></div>
              <NumberField label="Anchura" value={Math.round(object.width)} suffix="cm" min={40} max={500} onChange={(width) => onUpdate({ width: Math.max(40, width) })} />
              <div className="window-kind-control">
                <button className={object.windowKind === "sliding" ? "active" : ""} onClick={() => onUpdate({ windowKind: "sliding" })}>Corredera</button>
                <button className={object.windowKind === "fixed" ? "active" : ""} onClick={() => onUpdate({ windowKind: "fixed" })}>Paño fijo</button>
                <button className={object.windowKind === "casement" ? "active" : ""} onClick={() => onUpdate({ windowKind: "casement" })}>Abatible</button>
              </div>
            </section>
          )}
          {object.type === "shape" && (
            <section className="property-section">
              <h3>Apariencia de forma</h3>
              <label className="field full"><span>Uso</span><div><input value={object.semanticUse ?? ""} placeholder="Ej. Columna" onChange={(event) => onUpdate({ semanticUse: event.target.value })} /></div></label>
              <label className="color-field"><span>Relleno</span><input type="color" value={object.fill} onChange={(event) => onUpdate({ fill: event.target.value })} /><code>{object.fill}</code></label>
              <label className="color-field"><span>Contorno</span><input type="color" value={object.strokeColor} onChange={(event) => onUpdate({ strokeColor: event.target.value })} /><code>{object.strokeColor}</code></label>
              <NumberField label="Grosor" value={object.strokeWidth} suffix="px" min={0} max={20} onChange={(strokeWidth) => onUpdate({ strokeWidth })} />
              <NumberField label="Opacidad" value={Math.round(object.opacity * 100)} suffix="%" min={0} max={100} onChange={(opacity) => onUpdate({ opacity: opacity / 100 })} />
            </section>
          )}
          {object.type === "prop" && (
            <section className="property-section">
              <h3>Atrezzo</h3>
              <ToggleField label="Solo en esta escena" checked={object.scope === "plan"} onChange={(only) => onUpdate({ scope: only ? "plan" : null }, { baseOnly: true })} />
              <p className="property-hint">{object.scope === "plan" ? "Este objeto solo aparece en esta escena." : "Forma parte del escenario: aparece en todas sus escenas."}</p>
              <NumberField label="Opacidad" value={Math.round((object.opacity ?? 1) * 100)} suffix="%" min={0} max={100} onChange={(opacity) => onUpdate({ opacity: Math.max(0, Math.min(1, opacity / 100)) })} />
            </section>
          )}
          {object.type === "drawing" && (
            <section className="property-section">
              <h3>Trazo</h3>
              <label className="field full"><span>Tipo</span><div><input value={object.drawingKind === "vector" ? "Línea por puntos" : "A mano alzada"} readOnly /></div></label>
              {object.drawingKind !== "vector" && <label className="field full"><span>Suavizado</span><div><select value={object.smoothing ?? "medium"} onChange={(event) => onUpdate({ smoothing: event.target.value })}><option value="low">Bajo</option><option value="medium">Medio</option><option value="high">Alto</option></select></div></label>}
              {object.drawingKind === "vector" && <ToggleField label="Trazado cerrado" checked={Boolean(object.closed)} onChange={(closed) => onUpdate({ closed })} />}
              <label className="color-field"><span>Color</span><input type="color" value={object.strokeColor} onChange={(event) => onUpdate({ strokeColor: event.target.value })} /><code>{object.strokeColor}</code></label>
              <NumberField label="Grosor" value={object.strokeWidth} suffix="px" min={1} max={30} onChange={(strokeWidth) => onUpdate({ strokeWidth })} />
              <NumberField label="Opacidad" value={Math.round((object.opacity ?? 1) * 100)} suffix="%" min={0} max={100} onChange={(opacity) => onUpdate({ opacity: Math.max(0, Math.min(1, opacity / 100)) })} />
            </section>
          )}
          {object.type === "image" && (
            <section className="property-section">
              <h3>Imagen</h3>
              <div className="object-actions image-actions">
                <button className="secondary-action" onClick={() => onImportImage?.(object.id)}><FileImage size={15} /> Cambiar archivo</button>
              </div>
              <div className="field-grid">
                <NumberField label="Ancho" value={Math.round(object.width)} suffix="cm" min={10} onChange={(width) => onUpdate({ width: Math.max(10, width) })} />
                <NumberField label="Alto" value={Math.round(object.height)} suffix="cm" min={10} onChange={(height) => onUpdate({ height: Math.max(10, height) })} />
                <NumberField label="Opacidad" value={Math.round((object.opacity ?? 1) * 100)} suffix="%" min={0} max={100} onChange={(opacity) => onUpdate({ opacity: Math.max(0, Math.min(1, opacity / 100)) })} />
              </div>
            </section>
          )}
          {object.type === "text" && (
            <section className="property-section">
              <h3>Texto</h3>
              <label className="field full text-content-field"><span>Contenido</span><div><textarea value={object.text} onChange={(event) => onUpdate({ text: event.target.value })} /></div></label>
              <label className="field full font-family-field"><span>Tipografía</span><div><select style={{ fontFamily: object.fontFamily }} value={object.fontFamily} onChange={(event) => onUpdate({ fontFamily: event.target.value })}>{TEXT_FONTS.map(([family, label]) => <option key={family} value={family} style={{ fontFamily: family }}>{label}</option>)}</select></div></label>
              <div className="field-grid">
                <NumberField label="Tamaño" value={object.fontSize} suffix="px" min={8} max={120} onChange={(fontSize) => onUpdate({ fontSize })} />
                <ToggleField label="Negrita" checked={(object.fontWeight ?? 400) >= 600} onChange={(bold) => onUpdate({ fontWeight: bold ? 700 : 400 })} />
              </div>
              <span className="property-label">Color</span>
              <div className="segmented-control property-segment text-color-control">
                {TEXT_COLORS.map(([color, label]) => (
                  <button key={color} type="button" className={object.fill?.toLowerCase() === color ? "active" : ""} onClick={() => onUpdate({ fill: color })}><i style={{ background: color }} />{label}</button>
                ))}
              </div>
              <p className="property-hint">Doble clic en el texto para escribir. Arrastra los tiradores para cambiar el tamaño de la caja y el de arriba para girarlo.</p>
              <NumberField label="Opacidad" value={Math.round((object.opacity ?? 1) * 100)} suffix="%" min={0} max={100} onChange={(opacity) => onUpdate({ opacity: Math.max(0, Math.min(1, opacity / 100)) })} />
            </section>
          )}

          {canRotate(object) && (
            <section className="property-section rotation-section">
              <h3>Giro</h3>
              <div className="rotation-control">
                <button type="button" title="Girar 90° a la izquierda (Mayús+R)" onClick={() => onUpdate({ rotation: normalizeRotation((object.rotation || 0) - 90) })}>−90°</button>
                <NumberField label="Rotación" value={normalizeRotation(object.rotation || 0)} suffix="°" onChange={(rotation) => onUpdate({ rotation: normalizeRotation(rotation) })} />
                <button type="button" title="Girar 90° a la derecha (R)" onClick={() => onUpdate({ rotation: normalizeRotation((object.rotation || 0) + 90) })}>+90°</button>
              </div>
              <p className="property-hint">En la planta, arrastra el tirador de giro{["camera", "light", "person"].includes(object.type) ? " (el punto rojo)" : ""}; con Mayús va de 15 en 15°.</p>
            </section>
          )}

          <details className="more-details">
            <summary>Más detalles</summary>
            <section className="property-section">
              <h3>Elemento</h3>
              {!["wall", "person"].includes(object.type) && (
                <label className="color-field"><span>Color</span><input type="color" value={object.color} onChange={(event) => onUpdate({ color: event.target.value })} /><code>{object.color}</code></label>
              )}
            <ToggleField label="Bloquear elemento" checked={object.locked} onChange={(locked) => onUpdate({ locked })} />
            </section>
            {object.type === "wall" ? (
              <section className="property-section">
                <h3>Geometría métrica</h3>
                <div className="field-grid">
                  <NumberField label="Centro X" value={Math.round(wallMidpoint.x)} suffix="cm" onChange={(x) => {
                    const dx = x - wallMidpoint.x;
                    onUpdate({ x1: object.x1 + dx, x2: object.x2 + dx, controlX: object.controlX + dx });
                  }} />
                  <NumberField label="Inicio X" value={Math.round(object.x1)} suffix="cm" onChange={(x1) => onUpdate({ x1 })} />
                  <NumberField label="Inicio Y" value={Math.round(object.y1)} suffix="cm" onChange={(y1) => onUpdate({ y1 })} />
                  <NumberField label="Final X" value={Math.round(object.x2)} suffix="cm" onChange={(x2) => onUpdate({ x2 })} />
                  <NumberField label="Final Y" value={Math.round(object.y2)} suffix="cm" onChange={(y2) => onUpdate({ y2 })} />
                  <NumberField label="Curva X" value={Math.round(object.controlX)} suffix="cm" onChange={(controlX) => onUpdate({ controlX })} />
                  <NumberField label="Curva Y" value={Math.round(object.controlY)} suffix="cm" onChange={(controlY) => onUpdate({ controlY })} />
                </div>
              </section>
            ) : (
            <section className="property-section">
              <h3>Transformación</h3>
              <div className="field-grid">
                <NumberField label="Posición X" value={Math.round(object.x)} suffix="cm" onChange={(x) => onUpdate({ x })} />
                <NumberField label="Posición Y" value={Math.round(object.y)} suffix="cm" onChange={(y) => onUpdate({ y })} />
                {["shape", "drawing", "text"].includes(object.type) && <>
                  <NumberField label="Ancho" value={Math.round(object.width)} suffix="cm" min={10} onChange={(width) => onUpdate({ width: Math.max(10, width) })} />
                  <NumberField label="Alto" value={Math.round(object.height)} suffix="cm" min={10} onChange={(height) => onUpdate({ height: Math.max(10, height) })} />
                </>}
              </div>
            </section>
            )}
            {object.type === "camera" && (
              <>
                <section className="property-section">
                  <h3>Equipo y óptica</h3>
                <label className="field full"><span>Equipo</span><div><textarea rows="2" value={object.cameraEquipment ?? ""} placeholder="Modelo, soporte, accesorios… (opcional)" onChange={(event) => onUpdate({ cameraEquipment: event.target.value })} /></div></label>
                <SelectField
                  label="Sensor"
                  value={String(object.cameraSensorWidth ?? 36)}
                  options={[
                    ...SENSOR_FORMATS.map((format) => [String(format.width), format.label]),
                    ...(SENSOR_FORMATS.some((format) => format.width === object.cameraSensorWidth) ? [] : [[String(object.cameraSensorWidth ?? 36), `${object.cameraSensorWidth} mm`]]),
                  ]}
                  onChange={(value) => {
                    // Cambiar de sensor conserva la focal, por lo que el ángulo de visión cambia.
                    const focal = focalFromFieldOfView(object.fieldOfViewAngle, object.cameraSensorWidth);
                    const cameraSensorWidth = Number(value);
                    onUpdate({ cameraSensorWidth, fieldOfViewAngle: fieldOfViewFromFocal(focal, cameraSensorWidth) });
                  }}
                />
                  <div className="field-grid">
                  <FocalField
                    value={focalFromFieldOfView(object.fieldOfViewAngle, object.cameraSensorWidth)}
                    onChange={(focal) => onUpdate({ fieldOfViewAngle: fieldOfViewFromFocal(focal, object.cameraSensorWidth) })}
                  />
                  <NumberField label="Ángulo" value={Math.round((object.fieldOfViewAngle ?? 54) * 10) / 10} suffix="°" step={0.1} min={1} max={170} onChange={(fieldOfViewAngle) => onUpdate({ fieldOfViewAngle: Math.min(170, Math.max(1, fieldOfViewAngle)) })} />
                  </div>
                <div className="metric-readout">
                  <span>Equivalente Full Frame</span>
                  <strong>{Math.round(fullFrameEquivalent(focalFromFieldOfView(object.fieldOfViewAngle, object.cameraSensorWidth), object.cameraSensorWidth))} mm</strong>
                </div>
                </section>
              <section className="property-section">
                <h3>Cono de visión</h3>
                <ToggleField label="Mostrar cono" checked={object.fieldOfViewVisible} onChange={(fieldOfViewVisible) => onUpdate({ fieldOfViewVisible })} />
                <NumberField label="Distancia" value={object.fieldOfViewDistance} suffix="cm" min={40} onChange={(fieldOfViewDistance) => onUpdate({ fieldOfViewDistance })} />
              </section>
                <section className="property-section">
                  <h3>Altura y angulación</h3>
                <div className="field-grid">
                  <SelectField label="Angulación" value={object.shotAngle ?? ""} options={[["", "—"], ...SHOT_ANGLES.map((angle) => [angle, angle])]} onChange={(shotAngle) => onUpdate({ shotAngle })} />
                  <SelectField label="Altura" value={object.shotHeight ?? ""} options={[["", "—"], ...SHOT_HEIGHTS.map((height) => [height, height])]} onChange={(shotHeight) => onUpdate({ shotHeight })} />
                </div>
                {(object.shotHeight || object.shotAngle) && <div className="height-angle-readout"><HeightAngleIcon height={object.shotHeight} angle={object.shotAngle} size={30} /><span>Símbolo de altura y angulación. Aparece en el guion técnico y el PDF; en la planta, si lo activas en Configurar exportación.</span></div>}
                </section>
                {!!axes.axes.length && (
                  <section className="property-section">
                    <h3>Eje de acción</h3>
                {!!axes.axes.length && (
                  <SelectField
                    label="Eje de referencia"
                    value={axes.axes.some((axis) => axis.id === object.axisId) || object.axisId === "none" ? object.axisId : ""}
                    options={[["", "Automático (según quién está en cuadro)"], ...axes.axes.map((axis) => [axis.id, `${axis.label} · ${axis.geometry.nameA} — ${axis.geometry.nameB}`]), ["none", "No comprobar"]]}
                    onChange={(value) => onUpdate({ axisId: value || null })}
                  />
                )}
                {cameraChecks.map((check) => (
                  <div key={check.axisId} className={`framing-readout ${check.jumps ? "is-warning" : ""}`}>
                    <span>{check.label} · {check.names}</span>
                    {check.tie && <span>Empate de cámaras: el lado de este eje es provisional</span>}
                    <strong>{check.side === 0 ? "Sobre el eje" : check.jumps ? `Salta el eje: está en el lado ${sideName(check.side)}; el lado de cámara es el ${sideName(check.axisSide)}` : `Respeta el eje (lado ${sideName(check.axisSide)})`}</strong>
                  </div>
                ))}
                {!!axes.axes.length && !cameraChecks.length && (
                  <p className="property-hint">{object.axisId === "none" ? "Esta cámara no se compara con ningún eje." : "No tiene en cuadro a personajes con eje, así que no se comprueba."}</p>
                )}
                  </section>
                )}
              <section className="property-section">
                <h3>Encuadre</h3>
                <label className="field full">
                  <span>Objetivo vinculado</span>
                  <div>
                    <select value={linkedTarget ? object.trackingTargetId : ""} onChange={(event) => onUpdate({ trackingTargetId: event.target.value || null })}>
                      <option value="">Sin vincular</option>
                      {cameraTargets.map((target) => (
                        <option key={target.id} value={target.id}>{target.name}{target.visible === false ? " (oculto)" : ""}</option>
                      ))}
                    </select>
                  </div>
                </label>
              </section>
              </>
            )}
            {canUseTrajectory && movementMode === "path" && (
            <section className="property-section">
              <h3>Movimiento</h3>
              <label className="field full">
                <span>{object.type === "camera" ? "Movimiento de cámara" : "Movimiento"}</span>
                <div>
                  <select value={movementMode} onChange={(event) => {
                    const next = event.target.value;
                    onUpdate(next === "path"
                      ? { movementMode: "path", showTrajectory: true }
                      : { movementMode: "fixed", showTrajectory: false, positionPath: null });
                  }}>
                    <option value="fixed">Fija</option>
                    <option value="path">Con trayectoria</option>
                  </select>
                </div>
              </label>
              {movementMode === "path" && (
                <>
                  <ToggleField label="Mostrar trayectoria" checked={object.showTrajectory !== false} onChange={(showTrajectory) => onUpdate({ showTrajectory })} />
                  <p className="property-hint">Las trayectorias existentes se conservan. Los nuevos recorridos se crearán desde un trazado vectorial de Dibujo.</p>
                  <button type="button" className="save-copy" title="Borra la línea de recorrido de este elemento" onClick={() => onUpdate({ movementMode: "fixed", showTrajectory: false, positionPath: null })}>Quitar trayectoria</button>
                </>
              )}
            </section>
            )}
            {object.type === "person" && (
            <section className="property-section">
              <h3>Dirección y acción</h3>
              <ToggleField label="Mostrar mirada" checked={object.lookDirectionVisible} onChange={(lookDirectionVisible) => onUpdate({ lookDirectionVisible })} />
              <ToggleField label="Mostrar movimiento" checked={object.movementArrowVisible} onChange={(movementArrowVisible) => onUpdate({ movementArrowVisible })} />
              <ToggleField label="Trayectoria recta" checked={object.straightTrajectory} onChange={(straightTrajectory) => onUpdate({ straightTrajectory })} />
              <label className="field full"><span>Acción</span><div><input value={object.actionText} onChange={(event) => onUpdate({ actionText: event.target.value })} /></div></label>
            </section>
            )}
            {object.type === "person" && (
            <section className="property-section">
              <h3>Ejes de acción</h3>
              {!!personAxes.length && (
                <div className="axis-list">
                  {personAxes.map((axis) => {
                    const report = axes.axes.find((entry) => entry.id === axis.id);
                    const partner = objects.find((person) => person.id === (axis.personAId === object.id ? axis.personBId : axis.personAId));
                    const jumping = report?.cameras.filter((camera) => camera.jumps) ?? [];
                    const update = (patch) => onActionAxes((list) => list.map((item) => item.id === axis.id ? { ...item, ...patch } : item));
                    return (
                      <div key={axis.id} className={`axis-card ${report?.primary ? "is-primary" : ""}`}>
                        <header><strong>{report?.label ?? "Eje"} · con {partner?.name}</strong><small>{report?.primary ? "Principal" : "Secundario"}</small></header>
                        <div className="segmented-control">
                          <button className={axis.side === "auto" ? "active" : ""} title="El lado de cámara es el de la mayoría de las cámaras" onClick={() => update({ side: "auto" })}>Automático</button>
                          <button className={axis.side !== "auto" ? "active" : ""} title="Pasa el lado de cámara al otro lado del eje" onClick={() => update({ side: -(report?.side || 1) })}>Cambiar de lado</button>
                        </div>
                        {report?.tie && <div className="framing-readout is-warning"><span>Empate</span><strong>Hay tantas cámaras a un lado como al otro. Pulsa «Cambiar de lado» hasta que «LADO DE CÁMARA» quede donde quieres.</strong></div>}
                        <p className="property-hint">{!report?.cameras.length
                          ? "Ninguna cámara tiene a estos personajes en cuadro."
                          : jumping.length
                            ? `Saltan el eje: ${jumping.map((camera) => camera.name).join(", ")}.`
                            : `Lo respetan ${report.cameras.length === 1 ? "la cámara" : `las ${report.cameras.length} cámaras`} que lo usan.`}</p>
                        <div className="axis-card-actions">
                          {!report?.primary && <button onClick={() => onActionAxes((list) => [axis, ...list.filter((item) => item.id !== axis.id)])}>Hacer principal</button>}
                          <button onClick={() => update({ visible: axis.visible === false })}>{axis.visible === false ? "Mostrar" : "Ocultar"}</button>
                          <button onClick={() => onActionAxes((list) => list.filter((item) => item.id !== axis.id))}>Quitar</button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              <SelectField
                label={personAxes.length ? "Añadir otro eje con" : "Eje de 180° con"}
                value=""
                options={[["", availablePartners.length ? "Elegir personaje…" : otherPeople.length ? "Ya tiene eje con todos" : "Añade otro personaje"], ...availablePartners.map((person) => [person.id, person.name])]}
                onChange={(partnerId) => partnerId && onActionAxes((list) => [...list, { personAId: object.id, personBId: partnerId, side: "auto", visible: true }])}
              />
              <p className="property-hint">El primer eje de la planta es el principal. Cada cámara se compara con los ejes de los personajes que tiene en cuadro; en automático, el lado de cámara es el de la mayoría de esas cámaras.</p>
            </section>
            )}
            {object.type === "light" && (
              <section className="property-section">
                <h3>Haz de luz</h3>
              <ToggleField label="Mostrar haz" checked={object.lightBeamVisible} onChange={(lightBeamVisible) => onUpdate({ lightBeamVisible })} />
              <div className="field-grid">
                <NumberField label="Distancia" value={object.lightBeamDistance} suffix="cm" min={40} onChange={(lightBeamDistance) => onUpdate({ lightBeamDistance })} />
                <NumberField label="Ángulo" value={object.lightBeamAngle} suffix="°" min={10} max={140} onChange={(lightBeamAngle) => onUpdate({ lightBeamAngle })} />
              </div>
              </section>
            )}
          <section className="property-section">
            <h3>Notas</h3>
            <label className="field full notes"><textarea value={object.notes} onChange={(event) => onUpdate({ notes: event.target.value })} placeholder="Añadir notas opcionales…" /></label>
          </section>
          </details>
          <div className="object-actions">
            <button className="secondary-action" onClick={onDuplicate}><Copy size={15} /> Duplicar</button>
            <button className="delete-button" onClick={onDelete} disabled={object.locked}><Trash2 size={15} /> Eliminar</button>
          </div>
        </div>
      )}
    </aside>
  );
}

function ToolButton({ active, label, children, onClick, disabled }) {
  return <button className={active ? "active" : ""} onClick={onClick} disabled={disabled} aria-pressed={active} title={label}>{children}<span>{label}</span></button>;
}

function StatusBar({ count, selectionCount, viewport, onZoom, tool, onTool, showGrid, onToggleGrid, snapToGrid, onToggleSnap, selected, onDuplicate, onToggleLock, onDelete, layersOpen, onToggleLayers }) {
  return (
    <footer className="statusbar">
      <div className="status-left">
        <button className={`layers-button ${layersOpen ? "active" : ""}`} onClick={onToggleLayers}><Layers3 size={15} /> Capas <ChevronDown size={13} /></button>
        <ToolButton active={showGrid} label="Cuadrícula" onClick={onToggleGrid}><Eye size={15} /></ToolButton>
        <ToolButton active={snapToGrid} label="Imán" onClick={onToggleSnap}><Magnet size={15} /></ToolButton>
      </div>
      <div className="central-tools" aria-label="Herramientas del lienzo">
        <ToolButton active={tool === "wall-fixed"} label="Muro fijo" onClick={() => onTool("wall-fixed")}><BrickWall size={16} /></ToolButton>
        <ToolButton active={tool === "wall-mobile"} label="Muro móvil" onClick={() => onTool("wall-mobile")}><PanelTop size={16} /></ToolButton>
        <ToolButton active={tool === "wall-split"} label="Dividir muro" onClick={() => onTool("wall-split")}><Scissors size={16} /></ToolButton>
        <ToolButton label="Duplicar" onClick={onDuplicate} disabled={!selectionCount}><Copy size={16} /></ToolButton>
        <ToolButton label={selected?.locked && selectionCount === 1 ? "Desbloquear" : "Bloquear"} onClick={onToggleLock} disabled={!selectionCount}>{selected?.locked && selectionCount === 1 ? <Unlock size={16} /> : <Lock size={16} />}</ToolButton>
        <ToolButton label="Eliminar" onClick={onDelete} disabled={!selectionCount}><Trash2 size={16} /></ToolButton>
      </div>
      <div className="status-right">
        <span>{count} elementos</span>
        <span>Cuadrícula 20 cm</span>
        <div className="zoom-control">
          <button onClick={() => onZoom(viewport.zoom / 1.2)}><ZoomOut size={15} /></button>
          <span>{Math.round(viewport.zoom * 100)}%</span>
          <button onClick={() => onZoom(viewport.zoom * 1.2)}><ZoomIn size={15} /></button>
        </div>
        <span className="scale-button">Sistema métrico</span>
      </div>
    </footer>
  );
}

function TimelineKeyframeGlyph({ easing }) {
  if (easing === "linear") {
    return <svg viewBox="0 0 12 12" aria-hidden="true"><rect x="2" y="2" width="8" height="8" fill="currentColor" /></svg>;
  }
  if (easing === "ease-in") {
    return <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M 2 1 L 11 6 L 2 11 Z" fill="currentColor" /></svg>;
  }
  if (easing === "ease-out") {
    return <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M 10 1 L 1 6 L 10 11 Z" fill="currentColor" /></svg>;
  }
  return <Diamond size={11} fill="currentColor" aria-hidden="true" />;
}

function formatTimelineRotation(value) {
  const rotation = Number(value) || 0;
  const turns = Math.trunc(rotation / 360);
  const degrees = Math.round(rotation - turns * 360);
  const sign = degrees > 0 ? "+" : degrees < 0 ? "-" : "+";
  return `${turns}x ${sign} ${Math.abs(degrees)}º`;
}

function TimelinePanel({ open, onToggle, objects, selected, timeline, currentTime, playing, selectedKeyframe, selectedKeyframes, onTime, onPlay, onStop, onAdd, onSelect, onSelectMany, onDelete, onPatch, onMove, onTimeline, onInteractionStart, onInteractionEnd }) {
  const drag = useRef(null);
  const playheadDrag = useRef(null);
  const marqueeDrag = useRef(null);
  const [timelineMarquee, setTimelineMarquee] = useState(null);
  const [expandedTracks, setExpandedTracks] = useState({});
  const trackIds = [...new Set([...Object.keys(timeline.tracks), selected && selected.type !== "wall" ? selected.id : null].filter(Boolean))];
  const tracks = trackIds.flatMap((id) => {
    const object = objects.find((item) => item.id === id);
    if (!object) return [];
    const keyframes = timeline.tracks[id] ?? [];
    if (!["person", "camera"].includes(object.type)) return [{ object, keyframes, channel: null, label: object.name, rowKey: id }];
    const expanded = expandedTracks[id] !== false;
    return [
      { object, keyframes: [], channel: null, label: object.name, rowKey: id, parent: true, expanded },
      ...(expanded ? [
      { object, keyframes: keyframes.filter((frame) => Number.isFinite(frame.values?.x) && Number.isFinite(frame.values?.y)), channel: "position", label: "Posición", rowKey: `${id}-position` },
      { object, keyframes: keyframes.filter((frame) => Number.isFinite(frame.values?.rotation)), channel: "rotation", label: "Rotación", rowKey: `${id}-rotation` },
      ] : []),
    ];
  });
  const active = selectedKeyframes.length === 1 && selectedKeyframe && timeline.tracks[selectedKeyframe.objectId]?.find((item) => item.id === selectedKeyframe.keyframeId);
  const activeRotation = selectedKeyframe?.channel === "rotation" && Number.isFinite(active?.values?.rotation) ? active.values.rotation : null;
  const isSelected = (objectId, keyframeId, channel) => selectedKeyframes.some((item) => item.objectId === objectId && item.keyframeId === keyframeId && item.channel === channel);
  const move = (event) => {
    if (drag.current?.pointerId !== event.pointerId) return;
    const time = Math.max(0, Math.min(timeline.duration, (event.clientX - drag.current.left) / drag.current.width * timeline.duration));
    onMove(drag.current.objectId, drag.current.keyframeId, drag.current.channel, Math.round(time * 20) / 20);
  };
  const finish = (event) => {
    if (drag.current?.pointerId !== event.pointerId) return;
    move(event);
    drag.current = null;
    onInteractionEnd();
  };
  const scrub = (event, bounds) => {
    const time = Math.max(0, Math.min(timeline.duration, (event.clientX - bounds.left) / bounds.width * timeline.duration));
    onTime(time);
    const tolerance = timeline.duration * 6 / Math.max(1, bounds.width);
    const hits = tracks.flatMap(({ object, keyframes, channel }) => keyframes
      .filter((keyframe) => Math.abs(keyframe.time - time) <= tolerance)
      .map((keyframe) => ({ objectId: object.id, keyframeId: keyframe.id, channel })));
    onSelectMany(hits, { moveTime: false });
  };
  const marqueePoint = (event, bounds) => ({
    x: Math.max(0, Math.min(bounds.width, event.clientX - bounds.left)),
    y: Math.max(0, Math.min(bounds.height, event.clientY - bounds.top)),
  });
  const moveMarquee = (event) => {
    if (marqueeDrag.current?.pointerId !== event.pointerId) return;
    const point = marqueePoint(event, marqueeDrag.current.bounds);
    setTimelineMarquee({ ...marqueeDrag.current.start, x2: point.x, y2: point.y });
  };
  const finishMarquee = (event) => {
    if (marqueeDrag.current?.pointerId !== event.pointerId) return;
    const container = event.currentTarget;
    const point = marqueePoint(event, marqueeDrag.current.bounds);
    const area = {
      left: Math.min(marqueeDrag.current.start.x1, point.x),
      right: Math.max(marqueeDrag.current.start.x1, point.x),
      top: Math.min(marqueeDrag.current.start.y1, point.y),
      bottom: Math.max(marqueeDrag.current.start.y1, point.y),
    };
    const bounds = marqueeDrag.current.bounds;
    const selections = Array.from(container.querySelectorAll("[data-keyframe-id]")).flatMap((element) => {
      const rect = element.getBoundingClientRect();
      const x = rect.left + rect.width / 2 - bounds.left;
      const y = rect.top + rect.height / 2 - bounds.top;
      return x >= area.left && x <= area.right && y >= area.top && y <= area.bottom
        ? [{ objectId: element.dataset.objectId, keyframeId: element.dataset.keyframeId, channel: element.dataset.channel || null }]
        : [];
    });
    onSelectMany(selections, { additive: marqueeDrag.current.additive, moveTime: false });
    marqueeDrag.current = null;
    setTimelineMarquee(null);
  };
  return (
    <section className={`timeline-panel ${open ? "open" : "closed"}`} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish}>
      <div className="timeline-heading">
        <button className="timeline-toggle" onClick={onToggle}><Diamond size={12} /> Línea de tiempo {open ? <ChevronDown size={13} /> : <ChevronUp size={13} />}</button>
        <div className="timeline-transport">
          <button title={playing ? "Pausar" : "Reproducir"} onClick={onPlay}>{playing ? <Pause size={14} /> : <Play size={14} />}</button>
          <button title="Detener" onClick={onStop}><Square size={12} /></button>
          <span>{currentTime.toFixed(1)} s</span>
        </div>
        <div className="timeline-options">
          <label>Duración <input type="number" min="1" max="3600" value={timeline.duration} onChange={(event) => onTimeline({ duration: Number(event.target.value) })} /> s</label>
          <label><input type="checkbox" checked={timeline.loop} onChange={(event) => onTimeline({ loop: event.target.checked })} /> Repetir</label>
          <button className="timeline-keyframe-add" disabled={!selected || selected.type === "wall"} onClick={() => onAdd()}><Plus size={13} /> Fotograma</button>
        </div>
      </div>
      {open && <div className="timeline-body">
        <div className="timeline-sidebar">
          <strong>{selected?.type !== "wall" ? selected?.name ?? "Selecciona un elemento" : "Selecciona un elemento"}</strong>
          <span>Arrastra los rombos en el tiempo y los nodos en el lienzo.</span>
          {active && <>
            <label>Tiempo <input type="number" min="0" max={timeline.duration} step=".1" value={active.time} onChange={(event) => onPatch({ time: Number(event.target.value) })} /></label>
            <label>Transición <select value={active.easing} onChange={(event) => onPatch({ easing: event.target.value })}>
              <option value="smooth">Suave</option><option value="linear">Lineal</option><option value="ease-in">Aceleración</option><option value="ease-out">Frenado</option>
            </select></label>
            {activeRotation !== null && (
              <div className="timeline-rotation-control">
                <span>Rotación</span>
                <strong>{formatTimelineRotation(activeRotation)}</strong>
                <button type="button" onClick={() => onPatch({ values: { rotation: activeRotation - 360 } })}>-360º</button>
                <button type="button" onClick={() => onPatch({ values: { rotation: activeRotation + 360 } })}>+360º</button>
              </div>
            )}
            <button className="timeline-delete-keyframe" onClick={onDelete}><Trash2 size={12} /> Eliminar fotograma</button>
          </>}
          {selectedKeyframes.length > 1 && <button className="timeline-delete-keyframe" onClick={onDelete}><Trash2 size={12} /> Eliminar {selectedKeyframes.length} fotogramas</button>}
        </div>
        <div className="timeline-editor">
          <div
            className="timeline-ruler"
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              event.preventDefault();
              const bounds = event.currentTarget.getBoundingClientRect();
              playheadDrag.current = { pointerId: event.pointerId, bounds };
              event.currentTarget.setPointerCapture(event.pointerId);
              scrub(event, bounds);
            }}
            onPointerMove={(event) => {
              if (playheadDrag.current?.pointerId === event.pointerId) scrub(event, playheadDrag.current.bounds);
            }}
            onPointerUp={(event) => {
              if (playheadDrag.current?.pointerId !== event.pointerId) return;
              scrub(event, playheadDrag.current.bounds);
              playheadDrag.current = null;
            }}
            onPointerCancel={() => {
              playheadDrag.current = null;
            }}
          >
            {Array.from({ length: 11 }, (_, index) => <span key={index} style={{ left: `${index * 10}%` }}>{Math.round(timeline.duration * index / 10)}s</span>)}
            <i className="timeline-playhead" style={{ left: `${currentTime / timeline.duration * 100}%` }}>
              <button
                aria-label="Mover cabezal temporal"
                className="timeline-playhead-handle"
              />
            </i>
          </div>
          <div
            className="timeline-tracks"
            onPointerDown={(event) => {
              if (event.button !== 0 || event.target.closest("button")) return;
              event.preventDefault();
              const bounds = event.currentTarget.getBoundingClientRect();
              const point = marqueePoint(event, bounds);
              marqueeDrag.current = {
                pointerId: event.pointerId,
                bounds,
                start: { x1: point.x, y1: point.y },
                additive: event.ctrlKey || event.metaKey || event.shiftKey,
              };
              setTimelineMarquee({ x1: point.x, y1: point.y, x2: point.x, y2: point.y });
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={moveMarquee}
            onPointerUp={finishMarquee}
            onPointerCancel={() => {
              marqueeDrag.current = null;
              setTimelineMarquee(null);
            }}
          >
            {!tracks.length && <div className="timeline-empty">Añade un primer fotograma al elemento seleccionado.</div>}
            {tracks.map(({ object, keyframes, channel, label, rowKey, parent, expanded }) => <div className={`timeline-track ${parent ? "is-parent" : ""} ${selected?.id === object.id ? "active" : ""}`} key={rowKey}>
              <div className={`timeline-track-name ${channel ? "is-channel" : ""}`}>
                {parent ? (
                  <button className="timeline-track-toggle" onClick={() => setExpandedTracks((current) => ({ ...current, [object.id]: !(current[object.id] !== false) }))}>
                    {expanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                    <span>{label}</span>
                  </button>
                ) : channel ? (
                  <>
                    <span>{object.name}</span>
                    <button className="timeline-channel-add" title={`Añadir fotograma de ${label}`} onClick={() => onAdd(channel, object.id)}><Plus size={10} />{label}</button>
                  </>
                ) : label}
              </div><div className="timeline-track-line">
                {keyframes.map((keyframe) => <button
                  key={`${keyframe.id}-${channel ?? "all"}`}
                  data-object-id={object.id}
                  data-keyframe-id={keyframe.id}
                  data-channel={channel ?? ""}
                  aria-label={`${object.name}, ${keyframe.time.toFixed(1)} segundos, ${keyframe.easing}`}
                  className={`timeline-keyframe easing-${keyframe.easing} ${isSelected(object.id, keyframe.id, channel) ? "selected" : ""}`}
                  style={{ left: `${keyframe.time / timeline.duration * 100}%` }}
                  onPointerDown={(event) => {
                  event.preventDefault(); event.stopPropagation();
                  const bounds = event.currentTarget.parentElement.getBoundingClientRect();
                  drag.current = { pointerId: event.pointerId, objectId: object.id, keyframeId: keyframe.id, channel, left: bounds.left, width: bounds.width };
                  event.currentTarget.setPointerCapture(event.pointerId);
                  onSelect(object.id, keyframe, { additive: event.ctrlKey || event.metaKey || event.shiftKey, channel });
                  onInteractionStart();
                }}><TimelineKeyframeGlyph easing={keyframe.easing} /></button>)}
              </div>
            </div>)}
            {timelineMarquee && <div
              className="timeline-marquee"
              style={{
                left: Math.min(timelineMarquee.x1, timelineMarquee.x2),
                top: Math.min(timelineMarquee.y1, timelineMarquee.y2),
                width: Math.abs(timelineMarquee.x2 - timelineMarquee.x1),
                height: Math.abs(timelineMarquee.y2 - timelineMarquee.y1),
              }}
            />}
          </div>
        </div>
      </div>}
    </section>
  );
}

function loadInitialProject() {
  try {
    const current = window.localStorage.getItem(STORAGE_KEY);
    if (current) return normalizeProject(JSON.parse(current));
    for (const key of PREVIOUS_STORAGE_KEYS) {
      const previous = window.localStorage.getItem(key);
      if (previous) return normalizeProject(JSON.parse(previous));
    }
    const legacy = window.localStorage.getItem(LEGACY_KEY);
    if (legacy) return normalizeProject(JSON.parse(legacy), { removeDemo: true });
  } catch {
    // Start with a clean project when browser storage is unavailable or damaged.
  }
  return normalizeProject([]);
}

function formatRecentProjects(entries) {
  if (!Array.isArray(entries)) return [];
  return entries.slice(0, 6).map((entry) => ({
    ...entry,
    project: normalizeProject(entry.project),
    savedLabel: new Date(entry.savedAt).toLocaleString("es-ES", {
      day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
    }),
  }));
}

function loadRecentProjects() {
  try {
    const entries = JSON.parse(window.localStorage.getItem(RECENT_PROJECTS_KEY) ?? "[]");
    return formatRecentProjects(entries);
  } catch {
    return [];
  }
}

function loadLegacyBackup() {
  try {
    const stored = window.localStorage.getItem(BACKUP_STORAGE_KEY);
    return stored ? normalizeProject(JSON.parse(stored)) : null;
  } catch {
    return null;
  }
}

const DEFAULT_EXPORT_SETTINGS = {
  scale: 2,
  background: "ivory",
  margin: 60,
  showNames: true,
  showGrid: false,
  includeShotList: true,
  heightAngleStyle: "none",
  includeLegend: false,
};

function loadExportSettings() {
  try {
    const stored = JSON.parse(window.localStorage.getItem(EXPORT_SETTINGS_KEY) ?? "{}");
    // Antes solo se podía activar el símbolo «I».
    if (!stored.heightAngleStyle && stored.showHeightSymbols) stored.heightAngleStyle = "symbol";
    return { ...DEFAULT_EXPORT_SETTINGS, ...stored };
  } catch {
    return DEFAULT_EXPORT_SETTINGS;
  }
}

function loadPanelLayout() {
  try {
    const stored = JSON.parse(window.localStorage.getItem(PANEL_LAYOUT_KEY) ?? "{}");
    return {
      leftWidth: Math.max(200, Math.min(420, Number(stored.leftWidth) || 248)),
      rightWidth: Math.max(240, Math.min(460, Number(stored.rightWidth) || 286)),
      leftCollapsed: Boolean(stored.leftCollapsed),
      rightCollapsed: Boolean(stored.rightCollapsed),
    };
  } catch {
    return { leftWidth: 248, rightWidth: 286, leftCollapsed: false, rightCollapsed: false };
  }
}

function hasStoredRecovery() {
  try {
    return Boolean(window.localStorage.getItem(BACKUP_STORAGE_KEY));
  } catch {
    return false;
  }
}

// Número de la escena activa de un espacio de trabajo (con los datos de escena ya aplicados).
function sceneNumberOfView(view) {
  if (!view) return null;
  const plan = view.plans.find((item) => item.id === view.activePlanId);
  const scene = view.studio.scenes.find((item) => item.id === plan?.sceneId);
  return scene ? sceneLabel(view.studio, scene, "production") : null;
}

export default function App() {
  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);
  // Archivo abierto: { handle, baseWork, readOnly }.
  const currentFileRef = useRef(null);
  const newProjectActionRef = useRef(() => {});
  const saveProjectActionRef = useRef(() => {});
  const saveAsProjectActionRef = useRef(() => {});
  const openProjectActionRef = useRef(() => {});
  const [project, setProject] = useState(loadInitialProject);
  const [recentProjects, setRecentProjects] = useState(loadRecentProjects);
  const [exportSettings, setExportSettings] = useState(loadExportSettings);
  const [panelLayout, setPanelLayout] = useState(loadPanelLayout);
  const [activeSheet, setActiveSheet] = useState(null);
  const [hasRecovery, setHasRecovery] = useState(hasStoredRecovery);
  const [storageReady, setStorageReady] = useState(false);
  const [storageWritable, setStorageWritable] = useState(false);
  const [storageError, setStorageError] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [leftPanel, setLeftPanel] = useState("library");
  // Vistas de la cabecera: Planta (el lienzo), Guion técnico y Continuidad (páginas sobre el lienzo).
  const [view, setView] = useState("planta");
  const [tool, setTool] = useState("select");
  const [drawingSmoothing, setDrawingSmoothing] = useState("medium");
  const [showGrid, setShowGrid] = useState(true);
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [spacePressed, setSpacePressed] = useState(false);
  const [savedAt, setSavedAt] = useState("ahora");
  const [notice, setNotice] = useState("");
  const [timelineOpen, setTimelineOpen] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [selectedKeyframe, setSelectedKeyframe] = useState(null);
  const [selectedKeyframes, setSelectedKeyframes] = useState([]);
  const [positionPathTool, setPositionPathTool] = useState(null);
  const imageInputRef = useRef(null);
  const pendingImageTargetRef = useRef(null);
  const pendingImagePositionRef = useRef(null);
  const historyPastRef = useRef([]);
  const historyFutureRef = useRef([]);
  const historyTransactionRef = useRef(null);
  const projectRef = useRef(project);
  const persistedProjectRef = useRef(null);
  // Punto "limpio": el proyecto tal como se abrió o se guardó por última vez. Lo que difiera
  // son cambios sin guardar (B3, M17).
  const cleanProjectRef = useRef(project);
  const fileSaveRef = useRef(null);
  // Cada proyecto montado recuerda a qué archivo estaba enlazado: Ctrl+Z tras abrir otro no
  // debe dejar un proyecto enlazado al archivo de otro (B9).
  const linkMapRef = useRef(new WeakMap());
  const restoreFileLinkRef = useRef(() => {});
  const [, setHistoryVersion] = useState(0);
  const { objects, viewport, scene, timeline, metadata, layerFolders = [] } = project;
  // Si se borra uno de los personajes, el eje deja de existir.
  const actionAxes = useMemo(() => normalizeActionAxes(project.actionAxes, objects, project.actionAxis), [project.actionAxes, project.actionAxis, objects]);
  // Espacio de trabajo con los datos de escena que se están editando, para listar las escenas.
  const workspaceView = useMemo(() => (project.workspace ? applyMetadata(project.workspace, project.workspace.activePlanId, metadata) : null), [project.workspace, metadata]);
  // Número de la escena activa según la numeración que eligió TRAMA para el proyecto (sceneLabel
  // «production»: nunca vacío con guion). Sin escena en el proyecto común, SET calcula el suyo.
  const activeSceneNumber = useMemo(() => sceneNumberOfView(workspaceView), [workspaceView]);
  const visibleObjects = useMemo(() => objects.filter((object) => object.visible !== false), [objects]);
  const animatedObjects = useMemo(() => orientTrackedCameras(timelineOpen ? interpolateTimelineObjects(objects, timeline, currentTime) : objects), [objects, timeline, currentTime, timelineOpen]);
  const animatedVisibleObjects = useMemo(() => animatedObjects.filter((object) => object.visible !== false), [animatedObjects]);
  const selected = useMemo(() => objects.find((object) => object.id === selectedId), [objects, selectedId]);
  const selectedObjects = useMemo(() => objects.filter((object) => selectedIds.includes(object.id)), [objects, selectedIds]);
  const canUndo = historyPastRef.current.length > 0;
  const canRedo = historyFutureRef.current.length > 0;

  const toggleAnimationMode = useCallback(() => {
    const nextOpen = !timelineOpen;
    setTimelineOpen(nextOpen);
    setIsPlaying(false);
    setPositionPathTool(null);
    setTool("select");
    if (!nextOpen) {
      setCurrentTime(0);
      setSelectedKeyframe(null);
      setSelectedKeyframes([]);
    }
  }, [timelineOpen]);

  useEffect(() => {
    projectRef.current = project;
  }, [project]);

  // Modo incrustado: se abre el proyecto de la carcasa (no el último trabajo de SET) y se guarda
  // en el almacén común, en fila y solo lo de SET. Nunca abre ni guarda archivos.
  const [embeddedState, setEmbeddedState] = useState(EMBEDDED ? { status: "loading" } : { status: "off" });
  const embeddedIdRef = useRef(null);
  const embeddedBaseWorkRef = useRef(null);
  const embeddedSavedKeyRef = useRef("");
  const embeddedPendingRef = useRef(false);
  const embeddedSavingRef = useRef(Promise.resolve());
  const saveEmbeddedRef = useRef(() => Promise.resolve());
  useEffect(() => {
    if (!EMBEDDED) return;
    const id = projectIdFromUrl();
    embeddedIdRef.current = id;
    if (!id) { setEmbeddedState({ status: "error", message: "Falta el proyecto en la dirección." }); return; }
    commonStore.getProject(id)
      .then((found) => {
        if (!found) { setEmbeddedState({ status: "error", message: `No se encuentra el proyecto ${id}.` }); return; }
        const { project: opened, baseWork } = openStudioProject(found);
        embeddedBaseWorkRef.current = baseWork;
        embeddedSavedKeyRef.current = projectContentKey(opened);
        projectRef.current = opened;
        cleanProjectRef.current = opened;
        setProject(opened);
        setStorageReady(true);
        setEmbeddedState({ status: "ready" });
      })
      .catch((reason) => setEmbeddedState({ status: "error", message: reason.message }));
  }, []);
  saveEmbeddedRef.current = () => {
    if (!EMBEDDED || !embeddedPendingRef.current) return embeddedSavingRef.current;
    embeddedPendingRef.current = false;
    const current = projectRef.current;
    const key = projectContentKey(current);
    if (key === embeddedSavedKeyRef.current) return embeddedSavingRef.current;
    embeddedSavingRef.current = embeddedSavingRef.current
      .then(() => commonStore.getProject(embeddedIdRef.current))
      .then((stored) => commonStore.saveProject(mergeIntoStore(stored, current, embeddedBaseWorkRef.current)))
      .then(() => {
        embeddedSavedKeyRef.current = key;
        embeddedBaseWorkRef.current = current.workspace.studio.work;
        cleanProjectRef.current = current;
        setSavedAt(new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }));
      })
      .catch(() => { embeddedPendingRef.current = true; setSavedAt("error al guardar"); });
    return embeddedSavingRef.current;
  };
  useEffect(() => {
    if (!EMBEDDED || embeddedState.status !== "ready" || project === cleanProjectRef.current) return undefined;
    embeddedPendingRef.current = true;
    const timer = window.setTimeout(() => saveEmbeddedRef.current(), 150);
    return () => window.clearTimeout(timer);
  }, [project, embeddedState.status]);
  useEffect(() => {
    if (!EMBEDDED) return undefined;
    const flush = () => saveEmbeddedRef.current();
    const onVisibility = () => { if (document.visibilityState === "hidden") flush(); };
    // La carcasa pide «guarda ahora» antes de cambiar de sección o de guardar el archivo y espera:
    // { type: "mordisquito:guardar" } → { type: "mordisquito:guardado" }.
    const onMessage = (event) => {
      if (event.source !== window.parent || event.origin !== window.location.origin || event.data?.type !== "mordisquito:guardar") return;
      saveEmbeddedRef.current().then(() => window.parent.postMessage({ type: "mordisquito:guardado", app: "SET", id: event.data.id ?? null }, window.location.origin === "null" ? "*" : window.location.origin));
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

  useEffect(() => {
    if (EMBEDDED) return undefined;
    let active = true;
    const migrate = async () => {
      try {
        const workspace = await migrateLegacyWorkspace({
          project: projectRef.current,
          backup: loadLegacyBackup(),
          recentProjects: loadRecentProjects().map(({ savedLabel, ...entry }) => entry),
        });
        if (!active) return;
        if (workspace.project) {
          const restored = normalizeProject(workspace.project);
          projectRef.current = restored;
          persistedProjectRef.current = restored;
          cleanProjectRef.current = restored;
          setProject(restored);
        }
        setRecentProjects(formatRecentProjects(workspace.recentProjects));
        setHasRecovery(Boolean(workspace.backup));
        setStorageWritable(true);
        setStorageError("");
        [STORAGE_KEY, BACKUP_STORAGE_KEY, RECENT_PROJECTS_KEY, ...PREVIOUS_STORAGE_KEYS, LEGACY_KEY]
          .forEach((key) => window.localStorage.removeItem(key));
      } catch {
        if (active) setStorageError("SET no puede acceder al almacenamiento permanente del navegador. Guarda una copia del proyecto como archivo para no perder cambios.");
      } finally {
        if (active) setStorageReady(true);
      }
    };
    migrate();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!isPlaying) return undefined;
    let frame;
    let start = performance.now() - currentTime * 1000;
    const tick = (now) => {
      let next = (now - start) / 1000;
      if (next >= timeline.duration) {
        if (timeline.loop) { next %= timeline.duration; start = now - next * 1000; }
        else { next = timeline.duration; setIsPlaying(false); }
      }
      setCurrentTime(next);
      if (next < timeline.duration || timeline.loop) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [isPlaying, timeline.duration, timeline.loop]);

  // El proyecto es inmutable: cada edición crea objetos nuevos y comparte los demás.
  // El historial guarda esas mismas referencias en lugar de copias profundas, de modo
  // que las imágenes importadas no se duplican en memoria con cada paso.
  const cloneProject = useCallback((value) => value, []);
  const notifyHistory = useCallback(() => setHistoryVersion((value) => value + 1), []);
  const fieldTransactionRef = useRef(false);

  const changeProject = useCallback((updater, { record = true } = {}) => {
      const current = projectRef.current;
      const next = typeof updater === "function" ? updater(current) : updater;
      if (projectsEquivalent(next, current)) return;
      if (record && !historyTransactionRef.current && isGroupedEditField(document.activeElement)) {
        // Escribir en un campo es un único paso de deshacer hasta que el campo pierde el foco.
        historyTransactionRef.current = current;
        fieldTransactionRef.current = true;
      }
      if (record && !historyTransactionRef.current) {
        historyPastRef.current.push(cloneProject(current));
        if (historyPastRef.current.length > 100) historyPastRef.current.shift();
        historyFutureRef.current = [];
        queueMicrotask(notifyHistory);
      }
      projectRef.current = next;
      setProject(next);
  }, [cloneProject, notifyHistory]);

  const endHistoryInteraction = useCallback(() => {
      const current = projectRef.current;
      const start = historyTransactionRef.current;
      historyTransactionRef.current = null;
      fieldTransactionRef.current = false;
      if (start && !projectsEquivalent(start, current)) {
        historyPastRef.current.push(start);
        if (historyPastRef.current.length > 100) historyPastRef.current.shift();
        historyFutureRef.current = [];
        queueMicrotask(notifyHistory);
      }
  }, [notifyHistory]);

  const beginHistoryInteraction = useCallback(() => {
    // Un arrastre en el lienzo cierra antes la edición de campo pendiente: son pasos distintos.
    if (fieldTransactionRef.current) endHistoryInteraction();
    if (!historyTransactionRef.current) historyTransactionRef.current = cloneProject(projectRef.current);
  }, [cloneProject, endHistoryInteraction]);

  useEffect(() => {
    const closeFieldTransaction = () => {
      if (fieldTransactionRef.current) endHistoryInteraction();
    };
    document.addEventListener("focusout", closeFieldTransaction, true);
    return () => document.removeEventListener("focusout", closeFieldTransaction, true);
  }, [endHistoryInteraction]);

  const undo = useCallback(() => {
    // Ctrl+Z mientras se escribe deshace todo lo escrito en ese campo de una vez.
    if (fieldTransactionRef.current) endHistoryInteraction();
    const previous = historyPastRef.current.pop();
    if (!previous) return;
    historyTransactionRef.current = null;
    historyFutureRef.current.push(cloneProject(projectRef.current));
    projectRef.current = previous;
    setProject(previous);
    restoreFileLinkRef.current(previous);
    setSelectedId(null);
    setSelectedIds([]);
    notifyHistory();
  }, [cloneProject, notifyHistory]);

  const redo = useCallback(() => {
    const next = historyFutureRef.current.pop();
    if (!next) return;
    historyTransactionRef.current = null;
    historyPastRef.current.push(cloneProject(projectRef.current));
    projectRef.current = next;
    setProject(next);
    restoreFileLinkRef.current(next);
    setSelectedId(null);
    setSelectedIds([]);
    notifyHistory();
  }, [cloneProject, notifyHistory]);

  const selectObjects = useCallback((ids, { preserveTimelineSelection = false } = {}) => {
    const unique = selectionWithGroups(projectRef.current.objects, ids);
    setSelectedIds(unique);
    setSelectedId(unique.at(-1) ?? null);
    if (!preserveTimelineSelection) {
      setSelectedKeyframe(null);
      setSelectedKeyframes([]);
    }
  }, []);

  useEffect(() => {
    if (!storageReady || !storageWritable) return undefined;
    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const nextProject = createProject(objects, viewport, scene, timeline, metadata, layerFolders, actionAxes, project.workspace);
        const hasBackup = await saveProjectLocally(nextProject);
        persistedProjectRef.current = project;
        if (!active) return;
        if (hasBackup) setHasRecovery(true);
        setStorageError("");
        setSavedAt(new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }));
      } catch (error) {
        if (!active) return;
        if (error?.code === "STORAGE_CONFLICT") setStorageWritable(false);
        setStorageError(error?.code === "STORAGE_CONFLICT" ? error.message : "No se ha podido guardar el proyecto en este navegador. Guarda una copia como archivo antes de continuar. " + (error?.message ?? ""));
      }
    }, 500);
    return () => { active = false; window.clearTimeout(timer); };
  }, [project, layerFolders, metadata, objects, storageReady, storageWritable, viewport, scene, timeline, actionAxes]);

  useEffect(() => {
    if (EMBEDDED) return undefined; // guarda sola en el almacén; el archivo es de la carcasa
    const warnUnsaved = (event) => {
      if (!storageReady) return;
      const browserPending = persistedProjectRef.current !== projectRef.current;
      // Con un archivo enlazado, también avisa si lo último no está en el archivo (M17): la
      // copia del navegador no es la que se pasa a las otras apps.
      const linked = Boolean(currentFileRef.current?.handle || fileSaveRef.current);
      const clean = cleanProjectRef.current;
      const fileBehind = linked && clean !== projectRef.current && projectContentKey(clean) !== projectContentKey(projectRef.current);
      if (!browserPending && !fileBehind) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnUnsaved);
    return () => window.removeEventListener("beforeunload", warnUnsaved);
  }, [storageReady]);

  useEffect(() => {
    try {
      window.localStorage.setItem(EXPORT_SETTINGS_KEY, JSON.stringify(exportSettings));
    } catch {
      // Export preferences remain available for the current session.
    }
  }, [exportSettings]);

  useEffect(() => {
    try {
      window.localStorage.setItem(PANEL_LAYOUT_KEY, JSON.stringify(panelLayout));
    } catch {
      // The layout remains available for the current session.
    }
  }, [panelLayout]);

  useEffect(() => {
    const keyDown = (event) => {
      if (event.code === "Space" && !isEditableElement(document.activeElement)) {
        event.preventDefault();
        setSpacePressed(true);
      }
      const modifier = event.ctrlKey || event.metaKey;
      // Nuevo, abrir y guardar archivos son de la carcasa en modo incrustado.
      if (EMBEDDED && modifier && !event.altKey && ["n", "o", "s"].includes(event.key.toLowerCase())) {
        event.preventDefault();
        return;
      }
      if (modifier && !event.altKey && event.key.toLowerCase() === "n") {
        event.preventDefault();
        newProjectActionRef.current();
        return;
      }
      if (modifier && !event.altKey && event.key.toLowerCase() === "o") {
        event.preventDefault();
        openProjectActionRef.current();
        return;
      }
      if (modifier && !event.altKey && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (event.shiftKey) saveAsProjectActionRef.current();
        else saveProjectActionRef.current();
        return;
      }
      if (modifier && !event.altKey && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }
      if (modifier && !event.altKey && event.key.toLowerCase() === "y") {
        event.preventDefault();
        redo();
        return;
      }
      if (modifier && !event.altKey && event.key.toLowerCase() === "a" && !isEditableElement(document.activeElement)) {
        event.preventDefault();
        selectObjects(visibleObjects.map((object) => object.id));
        return;
      }
      if (!modifier && !event.altKey && !isEditableElement(document.activeElement)) {
        const key = event.key.toLowerCase();
        const shortcuts = {
          v: "select",
          m: "select",
          h: "pan",
          g: "transform",
          c: "crop",
          u: "shape-rectangle",
          b: "freehand",
          p: "vector-pen",
          t: "text",
        };
        if (shortcuts[key]) {
          event.preventDefault();
          setTool(shortcuts[key]);
          return;
        }
        if (key === "r" && selectedIds.length) {
          event.preventDefault();
          const step = event.shiftKey ? -90 : 90;
          changeProject((current) => ({
            ...current,
            objects: current.objects.map((item) => selectedIds.includes(item.id) && canRotate(item) ? { ...item, rotation: normalizeRotation((item.rotation || 0) + step) } : item),
          }));
          return;
        }
      }
      if ((event.key === "Delete" || event.key === "Backspace") && !isEditableElement(document.activeElement)) {
        if (selectedKeyframes.length) {
          event.preventDefault();
          changeProject((current) => ({ ...current, timeline: removeKeyframes(current.timeline, selectedKeyframes) }));
          setSelectedKeyframe(null);
          setSelectedKeyframes([]);
          return;
        }
        const removableIds = selectedIds.filter((id) => !objects.find((item) => item.id === id)?.locked);
        if (removableIds.length) {
          changeProject((current) => ({
            ...current,
            objects: constrainObjects(current.objects.filter((item) => !removableIds.includes(item.id))),
          }));
          setSelectedId(null);
          setSelectedIds([]);
        }
      }
    };
    const keyUp = (event) => {
      if (event.code === "Space") setSpacePressed(false);
    };
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    return () => {
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
    };
  }, [changeProject, objects, redo, selectObjects, selectedIds, selectedKeyframes, undo, visibleObjects]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(""), 2200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const setViewport = useCallback((next) => {
    const updated = { ...projectRef.current, viewport: normalizeViewport(next) };
    projectRef.current = updated;
    setProject(updated);
  }, []);

  const setActionAxes = useCallback((updater) => {
    changeProject((current) => {
      const list = normalizeActionAxes(current.actionAxes, current.objects, current.actionAxis);
      const next = typeof updater === "function" ? updater(list) : updater;
      const { actionAxis: legacyAxis, ...rest } = current;
      return { ...rest, actionAxes: normalizeActionAxes(next, current.objects) };
    });
  }, [changeProject]);

  // Crea un eje entre los dos personajes seleccionados. Si aún no hay ninguno y no hay
  // dos seleccionados, usa los dos primeros personajes de la planta.
  const createActionAxis = useCallback(() => {
    const people = objects.filter((object) => object.type === "person");
    const selectedPeople = people.filter((person) => selectedIds.includes(person.id));
    const pair = selectedPeople.length === 2 ? selectedPeople : !actionAxes.length ? people.slice(0, 2) : [];
    if (people.length < 2) {
      setNotice("Añade al menos dos personajes para trazar un eje de acción");
      return;
    }
    if (pair.length < 2) {
      setNotice("Selecciona los dos personajes del nuevo eje (Mayús + clic) y vuelve a pulsar");
      return;
    }
    const [first, second] = pair;
    if (actionAxes.some((axis) => [axis.personAId, axis.personBId].sort().join("|") === [first.id, second.id].sort().join("|"))) {
      setNotice(`Ya hay un eje entre ${first.name} y ${second.name}`);
      return;
    }
    setActionAxes((list) => [...list, { personAId: first.id, personBId: second.id, side: "auto", visible: true }]);
    setSelectedId(first.id);
    setSelectedIds([first.id]);
    setNotice(`${actionAxes.length ? "Eje secundario" : "Eje principal"} entre ${first.name} y ${second.name}`);
  }, [actionAxes, objects, selectedIds, setActionAxes]);

  // baseOnly: cambios de configuración (p. ej. el tipo de luz) que nunca crean fotogramas.
  const updateObject = useCallback((id, patch, { baseOnly = false } = {}) => {
    changeProject((current) => {
      const baseObject = current.objects.find((object) => object.id === id);
      const translatedPatch = patchWithTranslatedPositionPath(baseObject, patch);
      if (baseObject?.movementMode === "path" && translatedPatch.positionPath) {
        const pathPatch = patchForMovedPositionPath(translatedPatch);
        return {
          ...current,
          objects: constrainObjects(current.objects.map((object) => object.id === id ? { ...object, ...pathPatch } : object)),
          timeline: syncTimelineToPositionPath(current.timeline, id, pathPatch.positionPath),
        };
      }
      if (!baseOnly && timelineOpen && current.timeline.tracks[id] && baseObject?.type !== "wall" && containsAnimatedField(translatedPatch)) {
        const parts = splitAnimatedPatch(translatedPatch);
        const channels = animatedValuesByChannel(parts.animated);
        let nextTimeline = current.timeline;
        Object.entries(channels).forEach(([channel, values]) => {
          const editsSelectedChannel = selectedKeyframe?.objectId === id
            && selectedKeyframe.channel === channel
            && nextTimeline.tracks[id].some((frame) => frame.id === selectedKeyframe.keyframeId);
          nextTimeline = editsSelectedChannel
            ? updateKeyframeValues(nextTimeline, id, selectedKeyframe.keyframeId, values)
            : upsertKeyframeValues(nextTimeline, id, currentTime, values);
        });
        if (Object.keys(channels).length) {
          const objects = Object.keys(parts.base).length
            ? constrainObjects(current.objects.map((object) => object.id === id ? { ...object, ...parts.base } : object))
            : current.objects;
          return { ...current, objects, timeline: nextTimeline };
        }
      }
      const objects = constrainObjects(current.objects.map((object) => object.id === id ? { ...object, ...translatedPatch } : object));
      return { ...current, objects };
    });
  }, [changeProject, currentTime, selectedKeyframe, timelineOpen]);

  const updateObjects = useCallback((updates) => {
    const patches = new Map(updates.map(({ id, patch }) => [id, patch]));
    changeProject((current) => {
      let timeline = current.timeline;
      const baseUpdates = new Map();
      updates.forEach(({ id, patch }) => {
        const baseObject = current.objects.find((object) => object.id === id);
        const translatedPatch = patchWithTranslatedPositionPath(baseObject, patch);
        if (baseObject?.movementMode === "path" && translatedPatch.positionPath) {
          const pathPatch = patchForMovedPositionPath(translatedPatch);
          timeline = syncTimelineToPositionPath(timeline, id, pathPatch.positionPath);
          baseUpdates.set(id, pathPatch);
          return;
        }
        if (timelineOpen && timeline.tracks[id] && baseObject?.type !== "wall" && containsAnimatedField(translatedPatch)) {
          const parts = splitAnimatedPatch(translatedPatch);
          const channels = animatedValuesByChannel(parts.animated);
          Object.entries(channels).forEach(([channel, values]) => {
            const editsSelectedChannel = selectedKeyframe?.objectId === id
              && selectedKeyframe.channel === channel
              && timeline.tracks[id].some((frame) => frame.id === selectedKeyframe.keyframeId);
            timeline = editsSelectedChannel
              ? updateKeyframeValues(timeline, id, selectedKeyframe.keyframeId, values)
              : upsertKeyframeValues(timeline, id, currentTime, values);
          });
          if (Object.keys(parts.base).length) baseUpdates.set(id, parts.base);
        } else {
          baseUpdates.set(id, translatedPatch);
        }
      });
      const objects = constrainObjects(current.objects.map((object) => baseUpdates.has(object.id) ? { ...object, ...baseUpdates.get(object.id) } : object));
      return { ...current, objects, timeline };
    });
  }, [changeProject, currentTime, selectedKeyframe, timelineOpen]);

  // Personajes del guion de la escena que aún no están en la planta (M6): se ofrecen al añadir
  // un personaje, para no inventar «Personaje 1» y que el nombre llegue ya escrito igual.
  const sceneCharacterNames = useMemo(() => {
    const workspace = project.workspace;
    const studio = workspace?.studio;
    const plan = workspace?.plans?.find((item) => item.id === workspace.activePlanId);
    const scene = studio?.scenes?.find((item) => item.id === plan?.sceneId);
    if (!scene) return [];
    const onPlan = new Set(objects.filter((object) => object.type === "person").map((object) => String(object.name ?? "").trim().toLocaleLowerCase("es-ES")));
    return (scene.characterIds ?? [])
      .map((id) => studio.characters.find((character) => character.id === id))
      .filter((character) => character && character.status !== "missing")
      .map((character) => character.name)
      .filter((name) => !onPlan.has(String(name).trim().toLocaleLowerCase("es-ES")));
  }, [project.workspace, objects]);
  const selectedIdRef = useRef(null);
  selectedIdRef.current = selectedId;
  const addObject = useCallback((type, position, overrides = {}, options = {}) => {
    const { keepToolActive = false, select = !keepToolActive } = options;
    changeProject((current) => {
      const name = nextAutomaticName(current.objects, type, type === "prop" ? overrides.propKind : type === "shape" ? overrides.shapeKind : type === "light" ? overrides.lightType : undefined);
      const identityOverrides = type === "person" && !overrides.color ? { color: nextPersonColor(current.objects) } : {};
      let initialPoint = {
        x: position?.x ?? current.viewport.centerX,
        y: position?.y ?? current.viewport.centerY,
      };
      // Desde la biblioteca (sin arrastrar) un objeto nuevo no tapa a los que ya hay: cae cerca
      // del último seleccionado, o del centro de la vista, en el primer sitio libre.
      if (!position && PLACED_TYPES.has(type)) {
        const anchorObject = current.objects.find((item) => item.id === selectedIdRef.current && Number.isFinite(item.x) && Number.isFinite(item.y));
        initialPoint = freeSpot(current.objects, anchorObject ? { x: anchorObject.x, y: anchorObject.y } : initialPoint);
      }
      const openingPlacement = ["door", "window"].includes(type) ? doorPlacementOnWall(current.objects, initialPoint) : null;
      const object = createObject(type, name, openingPlacement ? {
        x: openingPlacement.x,
        y: openingPlacement.y,
        rotation: openingPlacement.rotation,
        wallId: openingPlacement.wallId,
        wallT: openingPlacement.wallT,
        wallThickness: openingPlacement.wallThickness,
        ...identityOverrides,
        ...overrides,
      } : { ...initialPoint, ...identityOverrides, ...overrides });
      if (select) {
        setSelectedId(object.id);
        setSelectedIds([object.id]);
      }
      if (!keepToolActive) {
        setTool("select");
        setPositionPathTool(null);
      }
      return { ...current, objects: [...current.objects, object] };
    });
  }, [changeProject]);

  // Hoja de continuidad en PDF: de la escena abierta o de todas las del mismo día de ficción.
  const exportContinuityPdf = useCallback(async (scope) => {
    setNotice("Preparando la hoja de continuidad");
    try {
      const current = projectRef.current;
      const workspace = commitWorkspace(current.workspace, current);
      const { studio, continuity } = workspace;
      const activeSceneId = workspace.plans.find((plan) => plan.id === workspace.activePlanId)?.sceneId;
      const scenes = scope === "day" ? scenesOfStoryDay(studio, activeSceneId) : studio.scenes.filter((scene) => scene.id === activeSceneId);
      const sheets = scenes.map((scene) => {
        const plan = workspace.plans.find((item) => item.sceneId === scene.id);
        const set = workspace.sets.find((item) => item.locationId === scene.locationId);
        const rows = plan ? shotListRows([...(set?.objects ?? []), ...plan.objects], plan.actionAxes) : [];
        return continuitySheet(studio, continuity, scene.id, { shotRows: rows, planId: plan?.id });
      });
      const ids = [...new Set(sheets.flatMap((sheet) => [...sheet.characters.flatMap((item) => item.photos), ...sheet.shots.flatMap((item) => item.photos)]))];
      const photos = {};
      for (const id of ids) {
        const decoded = await decodePhoto(continuity.assets[id]);
        if (decoded) photos[id] = decoded;
      }
      const logo = await logoForPdf(studio.work.logo);
      const bytes = buildContinuityPdf({
        sheets,
        photos,
        work: studio.work.title,
        production: studio.work.production,
        direction: studio.work.direction,
        exportedLabel: new Date().toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" }),
        logo,
        measure: measurePdfText,
      });
      const base = safeFileName(studio.work.title || "Sin título");
      const part = scope === "day" ? `dia-${safeFileName(scenes[0]?.storyDay || "ficcion")}` : safeFileName(sheets[0]?.title);
      downloadBlob(new Blob([bytes], { type: "application/pdf" }), `${base}-continuidad-${part}.pdf`);
      setNotice("Hoja de continuidad exportada");
    } catch {
      setNotice("No se pudo generar la hoja de continuidad.");
    }
  }, []);

  // La continuidad vive en el espacio de trabajo (modules.SET.continuity al guardar).
  const changeContinuity = useCallback((updater) => {
    changeProject((current) => (current.workspace
      ? { ...current, workspace: { ...current.workspace, continuity: updater(current.workspace.continuity) } }
      : current));
  }, [changeProject]);

  const addNamedPerson = useCallback((name) => addObject("person", undefined, { name, label: name }), [addObject]);

  const createImageFromFile = useCallback(async (file, targetId = null, position = null) => {
    if (!isImportableImageFile(file)) {
      setNotice("Formato no compatible. Usa PNG, JPG, WEBP o GIF.");
      return;
    }
    try {
      setNotice("Preparando imagen...");
      const prepared = await prepareImportedImage(file);
      const { src, naturalWidth, naturalHeight } = prepared;
      const newId = targetId ?? crypto.randomUUID();
      const maxWidth = 280;
      const width = Math.min(maxWidth, naturalWidth);
      const height = width * naturalHeight / naturalWidth;
      const name = targetId
        ? projectRef.current.objects.find((object) => object.id === targetId)?.name ?? nextAutomaticName(projectRef.current.objects, "image")
        : nextAutomaticName(projectRef.current.objects, "image");
      changeProject((current) => {
        if (targetId && current.objects.some((object) => object.id === targetId)) {
          return {
            ...current,
            objects: current.objects.map((object) => object.id === targetId ? { ...object, src, width, height, imageContentWidth: width, imageContentHeight: height, opacity: object.opacity ?? 1, imageOffsetX: 0, imageOffsetY: 0, imageScale: 1 } : object),
          };
        }
        const object = createObject("image", name, {
          id: newId,
          x: position?.x ?? current.viewport.centerX,
          y: position?.y ?? current.viewport.centerY,
          src,
          width,
          height,
          imageContentWidth: width,
          imageContentHeight: height,
          opacity: 1,
          imageOffsetX: 0,
          imageOffsetY: 0,
          imageScale: 1,
        });
        return { ...current, objects: [...current.objects, object] };
      });
      setSelectedId(newId);
      setSelectedIds([newId]);
      setTool("select");
      const reduction = file.size > prepared.storedBytes ? Math.round((1 - prepared.storedBytes / file.size) * 100) : 0;
      setNotice(prepared.compressed && reduction > 5
        ? `Imagen optimizada · ${reduction}% menos espacio`
        : targetId ? "Imagen actualizada" : "Imagen añadida");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "No se pudo preparar la imagen seleccionada.");
    }
  }, [changeProject]);

  const requestImageImport = useCallback((targetId = null, position = null) => {
    pendingImageTargetRef.current = targetId;
    pendingImagePositionRef.current = position;
    imageInputRef.current?.click();
  }, []);

  const importImageFileAt = useCallback((file, position = null) => {
    createImageFromFile(file, null, position);
  }, [createImageFromFile]);

  useEffect(() => {
    const pasteImage = (event) => {
      const items = [...(event.clipboardData?.items ?? [])];
      const file = items
        .find((item) => item.kind === "file" && item.type.startsWith("image/"))
        ?.getAsFile()
        ?? [...(event.clipboardData?.files ?? [])].find(isImportableImageFile);
      if (!isImportableImageFile(file)) return;
      event.preventDefault();
      const { viewport: currentViewport } = projectRef.current;
      createImageFromFile(file, null, { x: currentViewport.centerX, y: currentViewport.centerY });
    };
    document.addEventListener("paste", pasteImage);
    return () => document.removeEventListener("paste", pasteImage);
  }, [createImageFromFile]);

  const addWall = useCallback((wall) => {
    changeProject((current) => ({ ...current, objects: [...current.objects, wall] }));
    setSelectedId(wall.id);
    setSelectedIds([wall.id]);
  }, [changeProject]);

  const splitWall = useCallback((wallId, point) => {
    const currentObjects = projectRef.current.objects;
    const objects = splitWallAndOpenings(currentObjects, wallId, point, crypto.randomUUID());
    if (!objects) {
      setNotice("El corte está demasiado cerca de un extremo");
      return;
    }
    changeProject((current) => ({ ...current, objects: constrainObjects(objects) }));
    selectObjects([]);
    setTool("select");
    setNotice("Muro dividido");
  }, [changeProject, selectObjects]);

  const removeObject = useCallback((id) => {
    changeProject((current) => {
      const object = current.objects.find((item) => item.id === id);
      if (!object || object.locked) return current;
      return { ...current, objects: constrainObjects(current.objects.filter((item) => item.id !== id)) };
    });
    setSelectedId((current) => current === id ? null : current);
    setSelectedIds((current) => current.filter((selected) => selected !== id));
  }, [changeProject]);

  const duplicateObject = useCallback((id) => {
    changeProject((current) => {
      const source = current.objects.find((object) => object.id === id);
      if (!source) return current;
      const newId = crypto.randomUUID();
      const name = nextAutomaticName(current.objects, source.type, source.wallKind);
      const duplicate = source.type === "wall"
        ? {
          ...source,
          id: newId,
          name,
          label: name,
          x1: source.x1 + 30,
          y1: source.y1 + 30,
          x2: source.x2 + 30,
          y2: source.y2 + 30,
          controlX: source.controlX + 30,
          controlY: source.controlY + 30,
          locked: false,
          groupId: null,
        }
        : {
          ...source,
          id: newId,
          name,
          label: name,
          x: source.x + 30,
          y: source.y + 30,
          positions: source.positions?.map((position) => ({ ...position, id: crypto.randomUUID(), x: position.x + 30, y: position.y + 30 })),
          locked: false,
          groupId: null,
          wallId: ["door", "window"].includes(source.type) ? null : source.wallId,
          wallT: ["door", "window"].includes(source.type) ? null : source.wallT,
        };
      setSelectedId(newId);
      setSelectedIds([newId]);
      return { ...current, objects: [...current.objects, duplicate] };
    });
  }, [changeProject]);

  const removeSelectedObjects = useCallback(() => {
    const ids = selectedObjects.filter((object) => !object.locked).map((object) => object.id);
    if (!ids.length) return;
    changeProject((current) => ({
      ...current,
      objects: constrainObjects(current.objects.filter((object) => !ids.includes(object.id))),
    }));
    selectObjects([]);
  }, [changeProject, selectObjects, selectedObjects]);

  const duplicateSelectedObjects = useCallback(() => {
    if (!selectedObjects.length) return;
    changeProject((current) => {
      const namingObjects = [...current.objects];
      const duplicateGroups = new Map();
      const duplicates = selectedObjects.map((source) => {
        const id = crypto.randomUUID();
        const name = nextAutomaticName(namingObjects, source.type, source.wallKind);
        if (source.groupId && !duplicateGroups.has(source.groupId)) duplicateGroups.set(source.groupId, crypto.randomUUID());
        const groupId = source.groupId ? duplicateGroups.get(source.groupId) : null;
        const duplicate = source.type === "wall"
          ? { ...source, id, name, label: name, x1: source.x1 + 30, y1: source.y1 + 30, x2: source.x2 + 30, y2: source.y2 + 30, controlX: source.controlX + 30, controlY: source.controlY + 30, locked: false, groupId }
          : {
            ...source,
            id,
            name,
            label: name,
            x: source.x + 30,
            y: source.y + 30,
            positions: source.positions?.map((position) => ({ ...position, id: crypto.randomUUID(), x: position.x + 30, y: position.y + 30 })),
            locked: false,
            groupId,
            trackingTargetId: source.type === "camera" ? null : source.trackingTargetId,
            wallId: ["door", "window"].includes(source.type) ? null : source.wallId,
            wallT: ["door", "window"].includes(source.type) ? null : source.wallT,
          };
        namingObjects.push(duplicate);
        return duplicate;
      });
      queueMicrotask(() => selectObjects(duplicates.map((object) => object.id)));
      return { ...current, objects: [...current.objects, ...duplicates] };
    });
  }, [changeProject, selectObjects, selectedObjects]);

  const toggleSelectedLock = useCallback(() => {
    if (!selectedObjects.length) return;
    const shouldLock = !selectedObjects.every((object) => object.locked);
    updateObjects(selectedObjects.map((object) => ({ id: object.id, patch: { locked: shouldLock } })));
  }, [selectedObjects, updateObjects]);

  const selectLayerObject = useCallback((id, additive) => {
    const object = objects.find((item) => item.id === id);
    if (!object) return;
    const relatedIds = object.groupId
      ? objects.filter((item) => item.groupId === object.groupId).map((item) => item.id)
      : [id];
    if (!additive) {
      selectObjects(relatedIds);
      return;
    }
    const allSelected = relatedIds.every((relatedId) => selectedIds.includes(relatedId));
    selectObjects(allSelected
      ? selectedIds.filter((selected) => !relatedIds.includes(selected))
      : [...selectedIds, ...relatedIds]);
  }, [objects, selectObjects, selectedIds]);

  const toggleObjectVisibility = useCallback((id) => {
    const object = objects.find((item) => item.id === id);
    if (!object) return;
    const visible = object.visible === false;
    updateObject(id, { visible });
    if (!visible && selectedIds.includes(id)) selectObjects([]);
  }, [objects, selectObjects, selectedIds, updateObject]);

  const reorderObject = useCallback((id, direction) => {
    changeProject((current) => {
      const next = reorderObjects(current.objects, id, direction);
      if (next === current.objects) return current;
      return { ...current, objects: next };
    });
  }, [changeProject]);

  const groupSelectedObjects = useCallback(() => {
    if (selectedIds.length < 2) return;
    const groupId = crypto.randomUUID();
    updateObjects(selectedIds.map((id) => ({ id, patch: { groupId } })));
    setNotice("Elementos agrupados");
  }, [selectedIds, updateObjects]);

  const ungroupSelectedObjects = useCallback(() => {
    const groupedIds = selectedObjects.filter((object) => object.groupId).map((object) => object.id);
    if (!groupedIds.length) return;
    updateObjects(groupedIds.map((id) => ({ id, patch: { groupId: null } })));
    setNotice("Grupo deshecho");
  }, [selectedObjects, updateObjects]);

  const createLayerFolder = useCallback(() => {
    changeProject((current) => {
      const folder = {
        id: crypto.randomUUID(),
        name: `Carpeta ${(current.layerFolders?.length ?? 0) + 1}`,
        collapsed: false,
      };
      const selected = new Set(selectedIds);
      return {
        ...current,
        layerFolders: [...(current.layerFolders ?? []), folder],
        objects: current.objects.map((object) => selected.has(object.id) ? { ...object, folderId: folder.id } : object),
      };
    });
    setNotice(selectedIds.length ? "Carpeta creada con la selección" : "Carpeta creada");
  }, [changeProject, selectedIds]);

  const updateLayerFolder = useCallback((folderId, patch) => {
    changeProject((current) => ({
      ...current,
      layerFolders: (current.layerFolders ?? []).map((folder) => folder.id === folderId ? { ...folder, ...patch } : folder),
    }));
  }, [changeProject]);

  const deleteLayerFolder = useCallback((folderId) => {
    changeProject((current) => ({
      ...current,
      layerFolders: (current.layerFolders ?? []).filter((folder) => folder.id !== folderId),
      objects: current.objects.map((object) => object.folderId === folderId ? { ...object, folderId: null } : object),
    }));
    setNotice("Carpeta eliminada");
  }, [changeProject]);

  const assignSelectionToFolder = useCallback((folderId) => {
    if (!selectedIds.length) return;
    updateObjects(selectedIds.map((id) => ({ id, patch: { folderId } })));
    setNotice("Selección movida a carpeta");
  }, [selectedIds, updateObjects]);

  const moveObjectToFolder = useCallback((id, folderId) => {
    updateObject(id, { folderId });
  }, [updateObject]);

  const moveObjectsToFolder = useCallback((ids, folderId) => {
    const uniqueIds = [...new Set(ids)].filter((id) => objects.some((object) => object.id === id));
    if (!uniqueIds.length) return;
    updateObjects(uniqueIds.map((id) => ({ id, patch: { folderId } })));
    setNotice(folderId ? "Elementos movidos a carpeta" : "Elementos sacados de carpeta");
  }, [objects, updateObjects]);

  const toggleFolderVisibility = useCallback((folderId) => {
    const folderObjects = objects.filter((object) => object.folderId === folderId);
    if (!folderObjects.length) return;
    const shouldShow = folderObjects.every((object) => object.visible === false);
    updateObjects(folderObjects.map((object) => ({ id: object.id, patch: { visible: shouldShow } })));
  }, [objects, updateObjects]);

  const toggleFolderLock = useCallback((folderId) => {
    const folderObjects = objects.filter((object) => object.folderId === folderId);
    if (!folderObjects.length) return;
    const shouldLock = !folderObjects.every((object) => object.locked);
    updateObjects(folderObjects.map((object) => ({ id: object.id, patch: { locked: shouldLock } })));
  }, [objects, updateObjects]);

  const startPositionPathTool = useCallback((type, objectId) => {
    const object = objects.find((item) => item.id === objectId && item.type !== "wall");
    if (!object) return;
    setIsPlaying(false);
    setTimelineOpen(true);
    setTool("select");
    setPositionPathTool((current) => (
      current?.type === type && current?.objectId === objectId ? null : { type, objectId }
    ));
    setNotice(type === "pen" ? "Pluma de trayectoria activa: Enter termina, Escape cancela" : "Dibuja la trayectoria sobre el lienzo");
  }, [objects]);

  const applyPositionPath = useCallback((objectId, points, options = {}) => {
    if (!points?.length) return;
    const pathPoints = points.map(cleanPositionPathPoint);
    changeProject((current) => ({
      ...current,
      objects: current.objects.map((object) => object.id === objectId
        ? {
          ...object,
          movementMode: "path",
          showTrajectory: true,
          positionPath: {
            type: options.type ?? "pen",
            closed: Boolean(options.closed),
            points: pathPoints,
          },
        }
        : object),
      timeline: setPositionPathBoundaryKeyframes(current.timeline, objectId, pathPoints, Boolean(options.closed), "linear"),
    }));
    setSelectedKeyframe(null);
    setSelectedKeyframes([]);
    setPositionPathTool(null);
    setNotice("Trayectoria de posición aplicada");
  }, [changeProject]);

  const updatePositionPath = useCallback((objectId, positionPath) => {
    if (!positionPath?.points?.length) return;
    const cleanPath = {
      type: ["pen", "circle", "ellipse"].includes(positionPath.type) ? positionPath.type : "pen",
      closed: Boolean(positionPath.closed),
      points: positionPath.points.map(cleanPositionPathPoint),
    };
    changeProject((current) => ({
      ...current,
      objects: current.objects.map((object) => object.id === objectId
        ? {
          ...object,
          movementMode: "path",
          showTrajectory: true,
          positionPath: cleanPath,
        }
        : object),
      timeline: syncTimelineToPositionPath(current.timeline, objectId, cleanPath),
    }));
  }, [changeProject]);

  const reversePositionPath = useCallback((objectId) => {
    changeProject((current) => {
      const object = current.objects.find((item) => item.id === objectId);
      const positionPath = reversePositionPathData(object?.positionPath);
      if (!object || !positionPath) return current;
      return {
        ...current,
        objects: current.objects.map((item) => item.id === objectId ? { ...item, positionPath } : item),
        timeline: setPositionPathBoundaryKeyframes(current.timeline, objectId, positionPath.points, positionPath.closed, "linear"),
      };
    });
    setSelectedKeyframe(null);
    setSelectedKeyframes([]);
    setNotice("Recorrido invertido");
  }, [changeProject]);

  const updateTimeline = useCallback((patch) => {
    changeProject((current) => {
      const duration = patch.duration === undefined ? current.timeline.duration : Math.max(1, Math.min(3600, Number(patch.duration) || 1));
      const tracks = patch.duration === undefined ? current.timeline.tracks : Object.fromEntries(Object.entries(current.timeline.tracks).map(([id, frames]) => [id, frames.map((frame) => ({ ...frame, time: Math.min(duration, frame.time) }))]));
      return { ...current, timeline: { ...current.timeline, ...patch, duration, tracks } };
    });
  }, [changeProject]);

  const addTimelineKeyframe = useCallback(() => {
    if (!selected || selected.type === "wall") return;
    changeProject((current) => {
      const animated = interpolateTimelineObjects(current.objects, current.timeline, currentTime).find((object) => object.id === selected.id) ?? selected;
      if (selected.type === "person") {
        let nextTimeline = current.timeline;
        if (!nextTimeline.tracks[selected.id]?.length && currentTime > 0.01) {
          nextTimeline = upsertKeyframeValues(nextTimeline, selected.id, 0, { x: selected.x, y: selected.y });
          nextTimeline = upsertKeyframeValues(nextTimeline, selected.id, 0, { rotation: selected.rotation });
        }
        nextTimeline = upsertKeyframeValues(nextTimeline, selected.id, currentTime, { x: animated.x, y: animated.y });
        nextTimeline = upsertKeyframeValues(nextTimeline, selected.id, currentTime, { rotation: animated.rotation });
        return { ...current, timeline: nextTimeline };
      }
      let nextTimeline = current.timeline;
      if (!nextTimeline.tracks[selected.id]?.length && currentTime > 0.01) {
        nextTimeline = upsertKeyframe(nextTimeline, selected, 0);
      }
      return { ...current, timeline: upsertKeyframe(nextTimeline, animated, currentTime) };
    });
    setNotice(`Fotograma añadido a ${selected.name}`);
  }, [changeProject, currentTime, selected]);

  const addTimelineChannelKeyframe = useCallback((channel = null, objectId = selected?.id) => {
    const target = objects.find((object) => object.id === objectId) ?? selected;
    if (!target || target.type === "wall") return;
    changeProject((current) => {
      const currentTarget = current.objects.find((object) => object.id === target.id) ?? target;
      const animated = interpolateTimelineObjects(current.objects, current.timeline, currentTime).find((object) => object.id === target.id) ?? currentTarget;
      const requestedChannel = channel
        ?? (selectedKeyframe?.objectId === target.id ? selectedKeyframe.channel : null)
        ?? (["person", "camera"].includes(target.type) ? "position" : null);
      if (["person", "camera"].includes(target.type) && ["position", "rotation"].includes(requestedChannel)) {
        const existingFrames = current.timeline.tracks[target.id] ?? [];
        const hasChannelFrames = requestedChannel === "position"
          ? existingFrames.some((frame) => Number.isFinite(frame.values?.x) && Number.isFinite(frame.values?.y))
          : existingFrames.some((frame) => Number.isFinite(frame.values?.rotation));
        let nextTimeline = current.timeline;
        if (!hasChannelFrames && currentTime > 0.01) {
          nextTimeline = requestedChannel === "position"
            ? upsertKeyframeValues(nextTimeline, target.id, 0, { x: currentTarget.x, y: currentTarget.y })
            : upsertKeyframeValues(nextTimeline, target.id, 0, { rotation: currentTarget.rotation });
        }
        nextTimeline = requestedChannel === "position"
          ? upsertKeyframeValues(nextTimeline, target.id, currentTime, { x: animated.x, y: animated.y })
          : upsertKeyframeValues(nextTimeline, target.id, currentTime, { rotation: animated.rotation });
        return { ...current, timeline: nextTimeline };
      }
      let nextTimeline = current.timeline;
      if (!nextTimeline.tracks[target.id]?.length && currentTime > 0.01) {
        nextTimeline = upsertKeyframe(nextTimeline, currentTarget, 0);
      }
      return { ...current, timeline: upsertKeyframe(nextTimeline, animated, currentTime) };
    });
    setNotice(`Fotograma añadido a ${target.name}`);
  }, [changeProject, currentTime, objects, selected, selectedKeyframe]);

  const selectTimelineKeyframe = useCallback((objectId, keyframe, { additive = false, channel = null } = {}) => {
    const selection = { objectId, keyframeId: keyframe.id, channel };
    selectObjects([objectId], { preserveTimelineSelection: true });
    setSelectedKeyframes((current) => {
      if (!additive) return [selection];
      const exists = current.some((item) => item.objectId === objectId && item.keyframeId === keyframe.id && item.channel === channel);
      return exists ? current : [...current, selection];
    });
    setSelectedKeyframe(selection);
    setCurrentTime(keyframe.time);
    setIsPlaying(false);
  }, [selectObjects]);

  const selectTimelineKeyframes = useCallback((selections, { additive = false, moveTime = true } = {}) => {
    const unique = selections.filter((selection, index, all) => (
      all.findIndex((item) => item.objectId === selection.objectId && item.keyframeId === selection.keyframeId && item.channel === selection.channel) === index
      && timeline.tracks[selection.objectId]?.some((keyframe) => keyframe.id === selection.keyframeId)
    ));
    if (!unique.length) {
      if (!additive) {
        setSelectedKeyframes([]);
        setSelectedKeyframe(null);
      }
      return;
    }
    setSelectedKeyframes((current) => {
      if (!additive) return unique;
      return [...current, ...unique.filter((selection) => !current.some((item) => (
        item.objectId === selection.objectId && item.keyframeId === selection.keyframeId && item.channel === selection.channel
      )))];
    });
    const primary = unique.at(-1);
    setSelectedKeyframe(primary);
    selectObjects([...new Set(unique.map((selection) => selection.objectId))], { preserveTimelineSelection: true });
    if (moveTime) {
      const keyframe = timeline.tracks[primary.objectId]?.find((item) => item.id === primary.keyframeId);
      if (keyframe) setCurrentTime(keyframe.time);
    }
    setIsPlaying(false);
  }, [selectObjects, timeline.tracks]);

  const patchSelectedKeyframe = useCallback((patch) => {
    if (!selectedKeyframe) return;
    changeProject((current) => ({
      ...current,
      timeline: patch.time === undefined
        ? updateKeyframe(current.timeline, selectedKeyframe.objectId, selectedKeyframe.keyframeId, patch)
        : moveKeyframeChannel(current.timeline, selectedKeyframe.objectId, selectedKeyframe.keyframeId, selectedKeyframe.channel, patch.time),
    }));
    if (patch.time !== undefined) setCurrentTime(Math.max(0, Math.min(timeline.duration, Number(patch.time) || 0)));
  }, [changeProject, selectedKeyframe, timeline.duration]);

  const removeSelectedKeyframe = useCallback(() => {
    if (!selectedKeyframes.length) return;
    changeProject((current) => ({ ...current, timeline: removeKeyframes(current.timeline, selectedKeyframes) }));
    setSelectedKeyframe(null);
    setSelectedKeyframes([]);
  }, [changeProject, selectedKeyframes]);

  const updateTimelineKeyframe = useCallback((objectId, keyframeId, patch) => {
    changeProject((current) => {
      const frame = current.timeline.tracks?.[objectId]?.find((item) => item.id === keyframeId);
      const object = current.objects.find((item) => item.id === objectId);
      const frames = positionFramesFor(current.timeline, objectId);
      const shouldMovePathPoint = object?.movementMode === "path"
        && object.positionPath
        && Number.isFinite(patch.values?.x)
        && Number.isFinite(patch.values?.y)
        && frames.some((positionFrame) => positionFrame.id === keyframeId);
      if (shouldMovePathPoint) {
        const pointIndex = keyframeId === frames[0].id ? 0 : object.positionPath.closed ? 0 : object.positionPath.points.length - 1;
        const positionPath = movePathPoint(object.positionPath, pointIndex, { x: patch.values.x, y: patch.values.y });
        return {
          ...current,
          objects: current.objects.map((item) => item.id === objectId ? { ...item, positionPath } : item),
          timeline: syncTimelineToPositionPath(current.timeline, objectId, positionPath),
        };
      }
      return {
        ...current,
        objects: current.objects,
        timeline: updateKeyframe(current.timeline, objectId, keyframeId, patch),
      };
    }, { record: false });
  }, [changeProject]);

  const moveTimelineKeyframe = useCallback((objectId, keyframeId, channel, time) => {
    changeProject((current) => ({ ...current, timeline: moveKeyframeChannel(current.timeline, objectId, keyframeId, channel, time) }), { record: false });
    setSelectedKeyframe({ objectId, keyframeId, channel });
    setSelectedKeyframes((current) => current.some((item) => item.objectId === objectId && item.keyframeId === keyframeId && item.channel === channel)
      ? current
      : [{ objectId, keyframeId, channel }]);
    setCurrentTime(time);
  }, [changeProject]);

  const fitContent = useCallback(() => {
    const bounds = canvasRef.current?.getBoundingClientRect();
    if (!bounds) return;
    setViewport(viewportForContent(visibleObjects, { width: bounds.width, height: bounds.height }));
  }, [setViewport, visibleObjects]);

  const downloadBlob = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const projectSnapshot = useCallback(() => {
    const current = projectRef.current;
    return createProject(current.objects, current.viewport, current.scene, current.timeline, current.metadata, current.layerFolders, normalizeActionAxes(current.actionAxes, current.objects, current.actionAxis), current.workspace);
  }, []);

  const projectFilename = useCallback(() => {
    const cleanName = (projectRef.current.scene || "nueva-planta")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .toLowerCase();
    return `${cleanName || "nueva-planta"}.set.json`;
  }, []);

  const submitFeedback = useCallback(({ kind, message, intent, capture, includeProject, consent, browserInfo }) => {
    const attachments = [];
    if (capture && consent) {
      const extension = capture.name.split(".").at(-1)?.toLowerCase() || "png";
      const filename = `captura-set-${Date.now()}.${extension}`;
      downloadBlob(capture, filename);
      attachments.push(filename);
    }
    if (includeProject && consent) {
      const filename = projectFilename();
      downloadBlob(new Blob([JSON.stringify(projectSnapshot(), null, 2)], { type: "application/json" }), filename);
      attachments.push(filename);
    }
    const subject = `[SET ${SET_VERSION}] ${kind === "problem" ? "Problema" : "Sugerencia"}`;
    const body = [
      `Tipo: ${kind === "problem" ? "Problema" : "Sugerencia"}`,
      `Versión: SET ${SET_VERSION}`,
      `Proyecto: ${projectRef.current.scene}`,
      "",
      "Comentario:", message,
      "",
      "Qué estaba intentando hacer:", intent,
      "",
      `Navegador: ${browserInfo}`,
      attachments.length ? `Archivos preparados para adjuntar: ${attachments.join(", ")}` : "Archivos adjuntos: ninguno",
    ].join("\n");
    setActiveSheet(null);
    setNotice(attachments.length ? "Archivos preparados · adjúntalos al correo" : "Abriendo correo de comentarios");
    window.location.href = `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }, [projectFilename, projectSnapshot]);

  const rememberProject = useCallback((projectData, sourceName = "") => {
    const savedAt = new Date().toISOString();
    const identity = sourceName || projectData.scene || "Nueva planta";
    const entry = {
      id: `${identity.toLocaleLowerCase("es-ES")}:${savedAt}`,
      sourceName,
      scene: projectData.scene || "Nueva planta",
      savedAt,
      savedLabel: new Date(savedAt).toLocaleString("es-ES", {
        day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
      }),
      project: projectData,
    };
    setRecentProjects((current) => {
      const filtered = current.filter((item) => (item.sourceName || item.scene) !== identity);
      const next = [entry, ...filtered].slice(0, 6);
      writeStoredValue(STORED_RECENTS_KEY, next.map(({ savedLabel, ...item }) => item))
        .catch(() => setStorageError("SET no ha podido actualizar los proyectos recientes. Guarda una copia del proyecto como archivo."));
      return next;
    });
  }, []);

  const resetEditorAfterLoad = useCallback(() => {
    setSelectedId(null);
    setSelectedIds([]);
    setSelectedKeyframe(null);
    setSelectedKeyframes([]);
    setCurrentTime(0);
    setIsPlaying(false);
    setTool("select");
  }, []);

  // Último proyecto guardado o abierto desde un archivo; si el proyecto cambia, la copia queda atrás.
  const [fileSave, setFileSaveState] = useState(null);
  const setFileSave = useCallback((value) => {
    fileSaveRef.current = value;
    setFileSaveState(value);
  }, []);
  const markFileSaved = useCallback((name, readOnly = false, saved = projectRef.current) => {
    cleanProjectRef.current = saved;
    setFileSave({ project: saved, name, readOnly, time: new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }) });
  }, [setFileSave]);

  // ¿Hay cambios que no están ni en el archivo abierto ni en el último guardado? Mover el
  // encuadre del lienzo no cuenta.
  const hasUnsavedChanges = useCallback(() => {
    const current = projectRef.current;
    const clean = cleanProjectRef.current;
    if (current === clean) return false;
    return projectContentKey(current) !== projectContentKey(clean);
  }, []);
  const confirmDiscard = useCallback((question) => {
    if (!hasUnsavedChanges()) return true;
    return window.confirm(`Hay cambios sin guardar en «${projectRef.current.scene || "Nueva planta"}». Si sigues, se perderán.\n\n${question}`);
  }, [hasUnsavedChanges]);

  // Guarda a qué archivo estaba enlazado el proyecto que se muestra, para que deshacer y
  // rehacer devuelvan también el enlace (abrir otro archivo y Ctrl+Z no mezcla dos proyectos).
  const rememberFileLink = useCallback(() => {
    linkMapRef.current.set(projectRef.current, { file: currentFileRef.current, save: fileSaveRef.current, clean: cleanProjectRef.current });
  }, []);
  // Cambia el proyecto montado por otro (abrir, nuevo, ejemplo…): `change` hace el cambio y
  // deja puesto el enlace nuevo; lo que queda en pantalla es lo "limpio".
  const swapProject = useCallback((change) => {
    rememberFileLink();
    change();
    cleanProjectRef.current = projectRef.current;
    rememberFileLink();
  }, [rememberFileLink]);
  restoreFileLinkRef.current = (target) => {
    const link = linkMapRef.current.get(target);
    if (!link) return;
    if (link.file?.handle && link.file.handle === currentFileRef.current?.handle) return; // mismo archivo: nada que devolver
    currentFileRef.current = link.file;
    cleanProjectRef.current = link.clean;
    setFileSave(link.save);
  };

  const applyLoadedProject = useCallback((projectData, sourceName = "") => {
    const loaded = normalizeProject(projectData);
    changeProject(loaded);
    resetEditorAfterLoad();
    rememberProject(loaded, sourceName);
    setNotice(`Proyecto abierto · ${loaded.scene}`);
  }, [changeProject, rememberProject, resetEditorAfterLoad]);

  const newProject = useCallback(() => {
    const current = projectSnapshot();
    if (current.objects.length || current.scene !== "Nueva planta") rememberProject(current);
    swapProject(() => {
      currentFileRef.current = null;
      changeProject(normalizeProject({ objects: [], viewport: EMPTY_VIEWPORT, scene: "Nueva planta" }));
      resetEditorAfterLoad();
      setFileSave(null);
    });
    setNotice("Nueva planta creada");
  }, [changeProject, projectSnapshot, rememberProject, resetEditorAfterLoad, setFileSave, swapProject]);

  // El ejemplo se abre como un proyecto más; el que estaba abierto queda en Recientes.
  const openExampleProject = useCallback(() => {
    if (!confirmDiscard("¿Abrir el ejemplo de todos modos?")) return;
    const current = projectSnapshot();
    if (current.objects.length || current.scene !== "Nueva planta") rememberProject(current);
    swapProject(() => {
      currentFileRef.current = null;
      changeProject(createExampleProject());
      resetEditorAfterLoad();
      setFileSave(null);
    });
    setNotice("Ejemplo abierto: prueba a mover una cámara o a exportar el PDF");
  }, [changeProject, confirmDiscard, projectSnapshot, rememberProject, resetEditorAfterLoad, setFileSave, swapProject]);

  const renameProject = useCallback(() => {
    window.requestAnimationFrame(() => {
      const input = document.querySelector('[aria-label="Nombre de la planta"]');
      input?.focus();
      input?.select();
    });
  }, []);

  // Escenas: la planta activa se guarda en su escena y su escenario y se monta otra.
  const switchWorkspace = useCallback((change, options) => {
    changeProject((current) => {
      const committed = commitWorkspace(current.workspace, current);
      const { workspace, planId } = change(committed);
      const { workspace: activated, active } = activatePlan(workspace, planId ?? workspace.activePlanId);
      return {
        ...current,
        workspace: activated,
        objects: active.objects,
        timeline: active.timeline,
        actionAxes: active.actionAxes,
        layerFolders: active.layerFolders,
        viewport: active.viewport ?? current.viewport,
        metadata: { ...current.metadata, ...active.metadata },
      };
    }, options);
    setSelectedId(null);
    setSelectedIds([]);
    setSelectedKeyframe(null);
    setSelectedKeyframes([]);
  }, [changeProject]);

  const openPlan = useCallback((planId) => {
    if (planId === projectRef.current.workspace?.activePlanId) return;
    switchWorkspace((workspace) => ({ workspace, planId }));
  }, [switchWorkspace]);

  const addScene = useCallback((target) => {
    switchWorkspace((workspace) => addPlan(workspace, target));
    setNotice(target?.locationId ? "Escena nueva en el mismo escenario: numérala en Obra y escena" : "Escenario nuevo: ponle nombre en Obra y escena");
  }, [switchWorkspace]);

  const duplicateScene = useCallback((planId) => {
    switchWorkspace((workspace) => duplicatePlan(workspace, planId));
    setNotice("Escena duplicada");
  }, [switchWorkspace]);

  const removeScene = useCallback((planId) => {
    switchWorkspace((workspace) => {
      const next = removePlan(workspace, planId);
      return { workspace: next, planId: next.activePlanId };
    });
    setNotice("Escena quitada. Ctrl+Z la recupera.");
  }, [switchWorkspace]);

  const duplicateProject = useCallback(() => {
    const current = projectSnapshot();
    rememberProject(current);
    const duplicate = normalizeProject({
      ...current,
      scene: `Copia de ${current.scene}`,
      savedAt: new Date().toISOString(),
    });
    swapProject(() => {
      currentFileRef.current = null;
      changeProject(duplicate);
      resetEditorAfterLoad();
      setFileSave(null);
    });
    setNotice("Proyecto duplicado");
  }, [changeProject, projectSnapshot, rememberProject, resetEditorAfterLoad, setFileSave, swapProject]);

  const closeProject = useCallback(() => {
    const current = projectSnapshot();
    if (current.objects.length || current.scene !== "Nueva planta") rememberProject(current);
    swapProject(() => {
      currentFileRef.current = null;
      changeProject(normalizeProject({ objects: [], viewport: EMPTY_VIEWPORT, scene: "Nueva planta" }));
      resetEditorAfterLoad();
      setFileSave(null);
    });
    setNotice("Proyecto cerrado");
  }, [changeProject, projectSnapshot, rememberProject, resetEditorAfterLoad, setFileSave, swapProject]);

  const recoverLastVersion = useCallback(async () => {
    try {
      const stored = await readStoredValue(STORED_BACKUP_KEY);
      if (!stored) {
        setHasRecovery(false);
        setNotice("No hay una versión anterior disponible");
        return;
      }
      const recovered = normalizeProject(stored);
      swapProject(() => {
        currentFileRef.current = null;
        changeProject(recovered);
        resetEditorAfterLoad();
        setFileSave(null);
      });
      const savedTime = Date.parse(stored.savedAt);
      setNotice(Number.isFinite(savedTime)
        ? `Recuperada la versión de las ${new Date(savedTime).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })} · Ctrl+Z la deshace`
        : "Versión anterior recuperada · Ctrl+Z la deshace");
    } catch {
      setNotice("No se pudo recuperar la versión anterior");
    }
  }, [changeProject, resetEditorAfterLoad, setFileSave, swapProject]);

  const writeToHandle = useCallback(async (handle, text) => {
    const writable = await handle.createWritable();
    await writable.write(new Blob([text], { type: PROJECT_MIME }));
    await writable.close();
  }, []);

  const fileError = (error, fallback) => (error instanceof ProjectFileError ? error.message : fallback);
  const READ_ONLY_NOTICE = "Este proyecto es de una versión más nueva: actualiza SET para guardar en él";

  // Regla al escribir en un archivo: leer antes. Mismo proyecto → solo cambia lo de SET; otro
  // proyecto → se pregunta; nuevo o vacío → se escribe la copia. Devuelve si se escribió.
  const writeWithPlan = useCallback(async (handle, baseWork, data) => {
    const disk = await (await handle.getFile()).text();
    const plan = writePlan(disk, data, baseWork, { appVersion: SET_VERSION });
    if (plan.kind === "readonly") {
      setNotice(READ_ONLY_NOTICE);
      return false;
    }
    if (plan.kind === "other") {
      const what = plan.notAProject ? "no es un proyecto de MORDISQUITO STUDIO" : `es otro proyecto${plan.title ? ` («${plan.title}»)` : ""}`;
      if (!window.confirm(`El archivo «${handle.name}» ${what}.\n\n¿Sustituirlo por este proyecto?`)) {
        setNotice("Guardado cancelado: no se ha cambiado el archivo");
        return false;
      }
    }
    await writeToHandle(handle, plan.text);
    return true;
  }, [writeToHandle]);

  // El enlace al archivo se recuerda (Chrome y Edge) junto al id del proyecto, para seguir
  // guardando en él tras recargar la pestaña.
  const persistFileLink = useCallback((data, file) => {
    const id = data.workspace?.studio?.id;
    if (!id || !file?.handle) return;
    writeStoredValue(`file-link:${id}`, { handle: file.handle, baseWork: file.baseWork }).catch(() => {});
  }, []);
  const recallFileLink = useCallback(async () => {
    const id = projectRef.current.workspace?.studio?.id;
    if (!id || currentFileRef.current) return;
    try {
      const link = await readStoredValue(`file-link:${id}`);
      if (link?.handle && !currentFileRef.current && projectRef.current.workspace?.studio?.id === id) {
        currentFileRef.current = { handle: link.handle, baseWork: link.baseWork ?? null, readOnly: false };
        rememberFileLink();
      }
    } catch {
      // Sin enlace recordado se pide el archivo al guardar.
    }
  }, [rememberFileLink]);
  useEffect(() => {
    if (storageReady && !EMBEDDED) recallFileLink();
  }, [storageReady, recallFileLink]);

  const saveProjectAs = useCallback(async () => {
    if (currentFileRef.current?.readOnly) {
      setNotice(READ_ONLY_NOTICE);
      return;
    }
    const saved = projectRef.current;
    const data = projectSnapshot();
    const suggestedName = projectFilenameFor(data);
    try {
      if (window.showSaveFilePicker) {
        const handle = await window.showSaveFilePicker({ suggestedName, types: PROJECT_FILE_TYPES });
        // Regla al escribir: se lee lo que hay en el archivo elegido antes de escribir.
        const baseWork = currentFileRef.current?.baseWork ?? data.workspace.studio.work;
        if (!(await writeWithPlan(handle, baseWork, data))) return;
        currentFileRef.current = { handle, baseWork: data.workspace.studio.work, readOnly: false };
        persistFileLink(data, currentFileRef.current);
        rememberProject(data, handle.name);
        markFileSaved(handle.name, false, saved);
      } else {
        // Sin acceso al archivo (Safari, Firefox) se descarga una copia con el nombre del proyecto.
        downloadBlob(new Blob([newProjectText(data, { appVersion: SET_VERSION })], { type: PROJECT_MIME }), suggestedName);
        rememberProject(data, suggestedName);
        markFileSaved(suggestedName, false, saved);
      }
      setNotice("Proyecto guardado en archivo");
    } catch (error) {
      if (error?.name !== "AbortError") setNotice(fileError(error, "No se pudo guardar el proyecto"));
    }
  }, [markFileSaved, persistFileLink, projectSnapshot, rememberProject, writeWithPlan]);

  const saveProject = useCallback(async () => {
    const file = currentFileRef.current;
    if (!file?.handle) {
      await saveProjectAs();
      return;
    }
    try {
      // Tras recargar el enlace se recuerda, pero el permiso hay que pedirlo otra vez.
      if (!(await ensureReadWrite(file.handle))) {
        await saveProjectAs();
        return;
      }
      const saved = projectRef.current;
      const data = projectSnapshot();
      if (!(await writeWithPlan(file.handle, file.baseWork, data))) return;
      currentFileRef.current = { ...file, baseWork: data.workspace.studio.work };
      persistFileLink(data, currentFileRef.current);
      rememberProject(data, file.handle.name);
      markFileSaved(file.handle.name, false, saved);
      setNotice("Proyecto guardado en archivo");
    } catch (error) {
      if (error?.name === "NotFoundError") {
        // El archivo enlazado ya no existe (movido o borrado): se elige dónde guardar.
        currentFileRef.current = null;
        await saveProjectAs();
      } else if (error?.name !== "AbortError") setNotice(fileError(error, "No se pudo guardar el proyecto"));
    }
  }, [markFileSaved, persistFileLink, projectSnapshot, rememberProject, saveProjectAs, writeWithPlan]);

  // Monta lo leído de un archivo. Un archivo antiguo de SET no se sobrescribe: al guardar se
  // crea un .mordi. Un proyecto de una versión más nueva queda en solo lectura.
  const openFileText = useCallback((text, name, handle = null) => {
    const { project: opened, readOnly, legacy, baseWork } = openProjectText(text);
    swapProject(() => {
      applyLoadedProject(opened, name);
      currentFileRef.current = legacy ? null : { handle, baseWork, readOnly };
      if (!legacy && handle && !readOnly) persistFileLink(projectRef.current, currentFileRef.current);
      if (legacy) setFileSave(null);
      else markFileSaved(name, readOnly);
    });
    if (legacy) setNotice("Archivo antiguo abierto · al guardar se creará un .mordi");
    else if (readOnly) setNotice("Abierto en solo lectura: es de una versión más nueva de SET");
  }, [applyLoadedProject, markFileSaved, persistFileLink, setFileSave, swapProject]);

  const loadProject = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      openFileText(await file.text(), file.name);
    } catch (error) {
      setNotice(fileError(error, "No se pudo cargar el proyecto"));
    }
    event.target.value = "";
  };

  const loadImageFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) {
      pendingImageTargetRef.current = null;
      pendingImagePositionRef.current = null;
      event.target.value = "";
      return;
    }
    createImageFromFile(file, pendingImageTargetRef.current, pendingImagePositionRef.current);
    pendingImageTargetRef.current = null;
    pendingImagePositionRef.current = null;
    event.target.value = "";
  };

  const openProject = useCallback(async () => {
    if (!confirmDiscard("¿Abrir otro proyecto de todos modos?")) return;
    if (!window.showOpenFilePicker) {
      fileInputRef.current?.click();
      return;
    }
    try {
      const [handle] = await window.showOpenFilePicker({ multiple: false, types: PROJECT_FILE_TYPES });
      const file = await handle.getFile();
      openFileText(await file.text(), file.name, handle);
    } catch (error) {
      if (error?.name !== "AbortError") setNotice(fileError(error, "No se pudo abrir el proyecto"));
    }
  }, [confirmDiscard, openFileText]);

  const openRecentProject = useCallback((recent) => {
    if (!confirmDiscard("¿Abrir este proyecto reciente de todos modos?")) return;
    swapProject(() => {
      currentFileRef.current = null;
      applyLoadedProject(recent.project, recent.sourceName);
      setFileSave(null);
    });
    recallFileLink();
  }, [applyLoadedProject, confirmDiscard, recallFileLink, setFileSave, swapProject]);

  const clearRecentProjects = useCallback(() => {
    setRecentProjects([]);
    deleteStoredValue(STORED_RECENTS_KEY)
      .catch(() => setStorageError("SET no ha podido limpiar los proyectos recientes."));
  }, []);

  const deleteRecentProject = useCallback((recentId) => {
    setRecentProjects((current) => {
      const next = current.filter((recent) => recent.id !== recentId);
      writeStoredValue(STORED_RECENTS_KEY, next.map(({ savedLabel, ...item }) => item))
        .catch(() => setStorageError("SET no ha podido actualizar los proyectos recientes."));
      return next;
    });
  }, []);

  const buildExportSvgRef = useRef(null);
  // withLegend: la leyenda como franja aparte a la derecha (solo PNG/JPG; en el PDF va en su columna).
  const buildExportSvg = useCallback(({ withLegend = false } = {}) => {
    const svg = canvasRef.current;
    if (!svg) return null;
    // El encuadre incluye trayectorias y rótulos de eje, que pueden quedar fuera del decorado.
    const planBounds = contentBounds(animatedVisibleObjects, exportSettings.margin, [
      ...trajectoryPoints(animatedVisibleObjects, timeline),
      ...axisLabelPoints(axesReport(actionAxes, animatedVisibleObjects).axes, animatedVisibleObjects),
    ]);
    // La leyenda va a la derecha de la planta, separada por una línea; el encuadre se amplía para que quepa.
    const legend = withLegend
      ? buildLegend(animatedVisibleObjects, { x: planBounds.maxX, y: planBounds.minY + exportSettings.margin, heightAngleStyle: exportSettings.heightAngleStyle, withAxis: axesReport(actionAxes, animatedVisibleObjects).axes.some((axis) => axis.visible) })
      : null;
    const bounds = legend
      ? {
        ...planBounds,
        maxX: planBounds.maxX + legend.width + exportSettings.margin,
        width: planBounds.width + legend.width + exportSettings.margin,
        maxY: Math.max(planBounds.maxY, planBounds.minY + exportSettings.margin * 2 + legend.height),
        height: Math.max(planBounds.height, exportSettings.margin * 2 + legend.height),
      }
      : planBounds;
    const width = Math.max(400, Math.min(6000, Math.round(bounds.width * exportSettings.scale)));
    const height = Math.max(300, Math.min(6000, Math.round(bounds.height * exportSettings.scale)));
    const backgroundColor = exportSettings.background === "white" ? "#ffffff" : exportSettings.background === "transparent" ? "none" : "#faf8f3";
    const clone = svg.cloneNode(true);
    clone.setAttribute("viewBox", `${bounds.minX} ${bounds.minY} ${bounds.width} ${bounds.height}`);
    clone.setAttribute("width", width);
    clone.setAttribute("height", height);
    clone.querySelectorAll(".selection-controls, .object-handles, .camera-tracking-control, .camera-tracking-line, .wall-handles, .wall-local-appearance, .selection-box, .marquee-selection, .object-name-foreign, .animation-paths").forEach((element) => element.remove());
    clone.querySelectorAll(".export-object-name").forEach((element) => {
      if (exportSettings.showNames) element.style.display = "block";
      else element.remove();
    });
    clone.querySelectorAll(".is-selected").forEach((element) => element.classList.remove("is-selected"));
    if (legend) {
      const separatorX = planBounds.maxX - exportSettings.margin / 2;
      const separator = `<path d="M ${separatorX} ${planBounds.minY + exportSettings.margin} V ${bounds.maxY - exportSettings.margin}" stroke="#cccccc" stroke-width="1"/>`;
      const parsed = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg"><g>${separator}${legend.markup}</g></svg>`, "image/svg+xml");
      clone.appendChild(clone.ownerDocument.importNode(parsed.documentElement.firstChild, true));
    }
    prepareSvgForExport(clone);
    const background = clone.querySelector(".canvas-background");
    if (background) {
      background.setAttribute("x", bounds.minX);
      background.setAttribute("y", bounds.minY);
      background.setAttribute("width", bounds.width);
      background.setAttribute("height", bounds.height);
      if (exportSettings.showGrid) {
        const base = document.createElementNS("http://www.w3.org/2000/svg", "rect");
        base.setAttribute("x", bounds.minX);
        base.setAttribute("y", bounds.minY);
        base.setAttribute("width", bounds.width);
        base.setAttribute("height", bounds.height);
        base.setAttribute("fill", backgroundColor);
        background.parentNode.insertBefore(base, background);
        background.setAttribute("fill", "url(#majorGrid)");
      } else {
        background.setAttribute("fill", backgroundColor);
      }
    }
    const styles = document.createElementNS("http://www.w3.org/2000/svg", "style");
    styles.textContent = Array.from(document.styleSheets).flatMap((sheet) => {
      try {
        return Array.from(sheet.cssRules).map((rule) => rule.cssText);
      } catch {
        return [];
      }
    }).join("\n");
    clone.prepend(styles);
    const source = new XMLSerializer().serializeToString(clone);
    return { source, width, height, backgroundColor };
  }, [actionAxes, animatedVisibleObjects, exportSettings, timeline]);
  buildExportSvgRef.current = buildExportSvg;

  const exportPlan = useCallback((format = "png") => {
    const prepared = buildExportSvg({ withLegend: exportSettings.includeLegend });
    if (!prepared) return;
    const { source, width, height, backgroundColor } = prepared;
    const url = URL.createObjectURL(new Blob([source], { type: "image/svg+xml;charset=utf-8" }));
    const image = new Image();
    image.onload = () => {
      try {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      const rasterBackground = format === "jpg" && backgroundColor === "none" ? "#ffffff" : backgroundColor;
      if (rasterBackground !== "none") {
        context.fillStyle = rasterBackground;
        context.fillRect(0, 0, width, height);
      }
      context.drawImage(image, 0, 0, width, height);
      const mime = format === "jpg" ? "image/jpeg" : "image/png";
      canvas.toBlob((blob) => {
        if (!blob) { setNotice("No se pudo generar la imagen"); return; }
        downloadBlob(blob, `set.${format}`);
        setNotice(`Imagen ${format.toUpperCase()} exportada`);
      }, mime, 0.94);
      } catch {
        setNotice("No se pudo exportar la imagen. Revisa las imágenes importadas o guarda una copia en archivo.");
      } finally {
      URL.revokeObjectURL(url);
      }
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      setNotice("No se pudo exportar la imagen");
    };
    image.src = url;
  }, [buildExportSvg, exportSettings.includeLegend]);

  // PDF generado directamente (sin el diálogo de impresión): cajetín, planta y lista de planos.
  // Hoja de la escena activa para el PDF: su planta como imagen y sus datos. Lee siempre el
  // estado más reciente, también mientras se exportan varias escenas seguidas.
  const capturePdfSheet = useCallback(() => new Promise((resolve, reject) => {
    const prepared = buildExportSvgRef.current?.();
    if (!prepared) {
      reject(new Error("No hay planta que exportar"));
      return;
    }
    const current = projectRef.current;
    const info = current.metadata ?? {};
    const url = URL.createObjectURL(new Blob([prepared.source], { type: "image/svg+xml;charset=utf-8" }));
    const image = new Image();
    image.onload = () => {
      try {
        // Resolución suficiente para imprimir en A4 sin que el archivo crezca en exceso.
        const scale = Math.min(1, 3200 / Math.max(prepared.width, prepared.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(prepared.width * scale));
        canvas.height = Math.max(1, Math.round(prepared.height * scale));
        const context = canvas.getContext("2d");
        context.fillStyle = prepared.backgroundColor === "none" ? "#ffffff" : prepared.backgroundColor;
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const jpeg = atob(canvas.toDataURL("image/jpeg", 0.9).split(",")[1]);
        const shootingDate = info.shootingDate ? new Date(`${info.shootingDate}T12:00:00`) : null;
        const visibleObjects = current.objects.filter((object) => object.visible !== false);
        resolve({
          sheet: {
            workTitle: info.workTitle,
            // Dentro de la aplicación única la obra es la del proyecto, no el nombre de la planta.
            fileTitle: EMBEDDED ? "" : current.scene,
            sequence: sequenceLabel(info),
            sceneCode: sceneCode(info, sceneNumberOfView(current.workspace ? applyMetadata(current.workspace, current.workspace.activePlanId, info) : null)),
            setName: info.setName,
            timeLabel: sceneTimeLabel(info),
            heading: [info.workTitle, sequenceLabel(info), sceneHeading(info, sceneNumberOfView(current.workspace ? applyMetadata(current.workspace, current.workspace.activePlanId, info) : null))].filter(Boolean).join(" · "),
            credits: [
              ["Producción", info.production],
              ["Dirección", info.author],
              ["Rodaje", shootingDate && !Number.isNaN(shootingDate.getTime()) ? shootingDate.toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" }) : ""],
            ],
            production: info.production,
            direction: info.author,
            exportedLabel: new Date().toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" }),
            heightAngleSymbols: exportSettings.heightAngleStyle === "symbol",
          },
          legend: legendRows(visibleObjects, {
            heightAngleStyle: exportSettings.heightAngleStyle,
            withAxis: axesReport(normalizeActionAxes(current.actionAxes, current.objects), visibleObjects).axes.some((axis) => axis.visible),
          }),
          plan: { jpeg, pixelWidth: canvas.width, pixelHeight: canvas.height, width: canvas.width, height: canvas.height },
          rows: exportSettings.includeShotList ? shotListRows(current.objects, normalizeActionAxes(current.actionAxes, current.objects)) : [],
          notes: exportSettings.includeShotList ? info.notes ?? "" : "",
        });
      } catch (error) {
        reject(error);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("No se pudo dibujar la planta"));
    };
    image.src = url;
  }), [exportSettings.includeShotList, exportSettings.heightAngleStyle]);

  const exportPdf = useCallback(async () => {
    setNotice("Preparando documento PDF");
    try {
      const sheet = await capturePdfSheet();
      const logo = await logoForPdf(projectRef.current.workspace?.studio?.work?.logo);
      const bytes = buildPlanPdf({ sheets: [sheet], logo, measure: measurePdfText });
      downloadBlob(new Blob([bytes], { type: "application/pdf" }), `${safeFileName(EMBEDDED ? (sheet.workTitle || "Sin título") : scene)}.pdf`);
      setNotice("Documento PDF exportado");
    } catch {
      setNotice("No se pudo generar el PDF. Revisa las imágenes importadas o guarda una copia en archivo.");
    }
  }, [capturePdfSheet, scene]);

  // Un escenario o una secuencia completos en un PDF: se monta cada escena, se captura su
  // hoja y al final se vuelve a la escena en la que se estaba. No deja pasos de deshacer.
  const exportScenesPdf = useCallback(async (group) => {
    const originalPlanId = projectRef.current.workspace?.activePlanId;
    const nextPaint = () => new Promise((resolve) => window.requestAnimationFrame(() => window.requestAnimationFrame(resolve)));
    setNotice(`Preparando ${group.title} (${group.plans.length} ${group.plans.length === 1 ? "escena" : "escenas"})`);
    try {
      const sheets = [];
      for (const plan of group.plans) {
        if (projectRef.current.workspace?.activePlanId !== plan.id) {
          switchWorkspace((workspace) => ({ workspace, planId: plan.id }), { record: false });
          await nextPaint();
        }
        sheets.push(await capturePdfSheet());
      }
      const logo = await logoForPdf(projectRef.current.workspace?.studio?.work?.logo);
      const bytes = buildPlanPdf({ sheets, documentTitle: group.title, logo, measure: measurePdfText });
      downloadBlob(new Blob([bytes], { type: "application/pdf" }), `${safeFileName(group.title)}.pdf`);
      setNotice(`${group.title}: PDF exportado`);
    } catch {
      setNotice("No se pudo generar el PDF. Revisa las imágenes importadas o guarda una copia en archivo.");
    } finally {
      if (projectRef.current.workspace?.activePlanId !== originalPlanId) {
        switchWorkspace((workspace) => ({ workspace, planId: originalPlanId }), { record: false });
      }
    }
  }, [capturePdfSheet, switchWorkspace]);

  const expandInspectorSection = useCallback((sectionName) => {
    setPanelLayout((current) => ({ ...current, rightCollapsed: false }));
    if (!sectionName) return;
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
      const headings = [...document.querySelectorAll(".inspector .property-section h3")];
      const heading = sectionName === "__specific__"
        ? headings.find((item) => !["Identificación", "Transformación", "Notas"].includes(item.textContent.trim()))
        : headings.find((item) => item.textContent.trim() === sectionName);
      // Las secciones secundarias viven dentro de «Más detalles»: se abre antes de desplazarse.
      const details = heading?.closest("details");
      if (details) details.open = true;
      heading?.scrollIntoView({ behavior: "smooth", block: "start" });
    }));
  }, []);

  useEffect(() => {
    newProjectActionRef.current = newProject;
    saveProjectActionRef.current = saveProject;
    saveAsProjectActionRef.current = saveProjectAs;
    openProjectActionRef.current = openProject;
  }, [newProject, openProject, saveProject, saveProjectAs]);

  if (!storageReady) return <main className="fatal-error" role="status">Abriendo tu proyecto de SET...</main>;

  if (embeddedState.status !== "off" && embeddedState.status !== "ready") {
    return (
      <div className="app-shell" style={{ display: "grid", placeItems: "center", padding: 24, textAlign: "center" }}>
        {embeddedState.status === "error"
          ? <div><h2>No se puede abrir la planta</h2><p>{embeddedState.message}</p></div>
          : <p>Cargando la planta…</p>}
      </div>
    );
  }

  // Cinta plegada común (design-system/README.md): Archivo · Edición · Ver | Planta · Cámara · Continuidad | Ayuda.
  // Solo funciones que ya existen. En modo incrustado el archivo es de la carcasa: no hay nuevo, abrir ni guardar.
  const zoomTo = (zoom) => setViewport({ ...viewport, zoom });
  const hasSelection = selectedIds.length > 0;
  const lockedSelection = selected?.locked && selectedIds.length === 1;
  const toolItem = (id, label, icon, title) => ({ label, icon, active: tool === id, title: title ?? label, onClick: () => setTool(id) });
  const ribbonTabs = [
    { key: "archivo", label: "Archivo", common: true, groups: [
      { name: "Proyecto", items: EMBEDDED ? [] : [
        { label: "Nueva planta", icon: <FilePlus2 size={18} />, onClick: newProject, title: "Nueva planta (Ctrl+N)" },
        { label: "Abrir proyecto", icon: <FolderOpen size={18} />, onClick: openProject, title: "Abrir proyecto (Ctrl+O)" },
        { label: "Duplicar", icon: <Copy size={18} />, onClick: duplicateProject, title: "Duplicar proyecto" },
        { label: "Cerrar", icon: <X size={18} />, onClick: closeProject, title: "Cerrar proyecto" },
      ] },
      { name: "Guardar", items: EMBEDDED ? [] : [
        { label: "Guardar copia", icon: <Save size={18} />, onClick: saveProject, title: "Guarda el proyecto completo en un archivo .mordi: el mismo que abren las demás apps (Ctrl+S)" },
        { label: "Guardar como", icon: <SaveAll size={18} />, onClick: saveProjectAs, title: "Guardar como… (Ctrl+Mayús+S)" },
        { label: "Versión anterior", icon: <RotateCcw size={18} />, onClick: recoverLastVersion, disabled: !hasRecovery, title: "Recuperar versión anterior (+5 min)" },
      ] },
      { name: "Recientes", items: EMBEDDED ? [] : [
        ...recentProjects.map((recent) => ({ label: recent.scene, icon: <FileJson size={18} />, onClick: () => openRecentProject(recent), title: `${recent.scene} · ${recent.savedLabel}` })),
        ...(recentProjects.length ? [{ label: "Limpiar", icon: <Trash2 size={18} />, onClick: clearRecentProjects, title: "Vaciar la lista de recientes" }] : []),
      ] },
      { name: "Obra", items: [
        { label: "Obra y escena", icon: <Info size={18} />, onClick: () => setActiveSheet("project-info"), title: "Obra y escena…" },
        { label: "Exportación", icon: <Settings2 size={18} />, onClick: () => setActiveSheet("export-settings"), title: "Configurar exportación…" },
      ] },
      { name: "Importar y exportar", items: [
        { label: "Añadir imagen", icon: <FileImage size={18} />, onClick: () => requestImageImport(), title: "Añadir imagen…" },
        { label: "Imagen PNG", icon: <FileImage size={18} />, onClick: () => exportPlan() },
        { label: "Imagen JPG", icon: <FileImage size={18} />, onClick: () => exportPlan("jpg") },
        { label: "Documento PDF", icon: <FileText size={18} />, onClick: exportPdf },
      ] },
    ] },
    { key: "edicion", label: "Edición", common: true, groups: [
      { name: "Deshacer", items: [
        { label: "Deshacer", icon: <Undo2 size={18} />, onClick: undo, disabled: !canUndo, title: "Deshacer · Ctrl+Z" },
        { label: "Rehacer", icon: <Redo2 size={18} />, onClick: redo, disabled: !canRedo, title: "Rehacer · Ctrl+Y" },
      ] },
      { name: "Selección", items: [
        { label: "Duplicar", icon: <Copy size={18} />, onClick: duplicateSelectedObjects, disabled: !hasSelection },
        { label: lockedSelection ? "Desbloquear" : "Bloquear", icon: lockedSelection ? <Unlock size={18} /> : <Lock size={18} />, onClick: toggleSelectedLock, disabled: !hasSelection },
        { label: "Borrar", icon: <Trash2 size={18} />, onClick: removeSelectedObjects, disabled: !hasSelection, title: "Borrar la selección (Supr)" },
      ] },
    ] },
    { key: "ver", label: "Ver", common: true, groups: [
      { name: "Lienzo", items: [
        { label: "Cuadrícula", icon: <Eye size={18} />, active: showGrid, onClick: () => setShowGrid((value) => !value) },
        { label: "Imán", icon: <Magnet size={18} />, active: snapToGrid, onClick: () => setSnapToGrid((value) => !value), title: "Imán a la cuadrícula" },
        { label: "Capas", icon: <Layers3 size={18} />, active: leftPanel === "layers", onClick: () => setLeftPanel((current) => (current === "layers" ? "library" : "layers")) },
      ] },
      { name: "Paneles", items: [
        { label: "Panel izquierdo", icon: <PanelLeft size={18} />, active: !panelLayout.leftCollapsed, onClick: () => setPanelLayout((current) => ({ ...current, leftCollapsed: !current.leftCollapsed })) },
        { label: "Propiedades", icon: <PanelRight size={18} />, active: !panelLayout.rightCollapsed, onClick: () => setPanelLayout((current) => ({ ...current, rightCollapsed: !current.rightCollapsed })) },
      ] },
      { name: "Zoom", items: [
        { label: "Acercar", icon: <ZoomIn size={18} />, onClick: () => zoomTo(viewport.zoom * 1.2) },
        { label: "Alejar", icon: <ZoomOut size={18} />, onClick: () => zoomTo(viewport.zoom / 1.2) },
        { label: "Encuadrar", icon: <Maximize2 size={18} />, onClick: fitContent, title: "Ver toda la planta" },
      ] },
    ] },
    null,
    { key: "planta", label: "Planta", groups: [
      { name: "Herramientas", items: [
        toolItem("select", "Seleccionar", <MousePointer2 size={18} />, "Seleccionar (V)"),
        toolItem("pan", "Mover lienzo", <Hand size={18} />, "Mover lienzo (H)"),
        toolItem("shape-rectangle", "Forma", <Square size={18} />, "Formas (U)"),
        toolItem("freehand", "A mano alzada", <Pencil size={18} />, "Dibujo a mano alzada (B)"),
        toolItem("vector-pen", "Por puntos", <PenTool size={18} />, "Línea por puntos (P)"),
        toolItem("text", "Texto", <Type size={18} />, "Texto (T)"),
      ] },
      { name: "Muros", items: [
        toolItem("wall-fixed", "Muro fijo", <BrickWall size={18} />),
        toolItem("wall-mobile", "Muro móvil", <PanelTop size={18} />),
        toolItem("wall-split", "Dividir muro", <Scissors size={18} />),
      ] },
      { name: "Animación", items: [
        { label: timelineOpen ? "Cerrar animación" : "Animar", icon: <Diamond size={18} />, active: timelineOpen, onClick: toggleAnimationMode, title: "Animar los movimientos de la escena" },
      ] },
    ] },
    { key: "camara", label: "Cámara", groups: [
      { name: "Cámara", items: [
        { label: "Añadir cámara", icon: <Video size={18} />, onClick: () => addObject("camera") },
        { label: "Eje de acción", icon: <Move size={18} />, onClick: createActionAxis, title: "Eje de acción (180°) entre los dos personajes seleccionados" },
      ] },
      { name: "Planos", items: [
        { label: "Guion técnico", icon: <ListOrdered size={18} />, onClick: () => setView("guion"), title: "Guion técnico de la escena" },
      ] },
    ] },
    { key: "continuidad", label: "Continuidad", groups: [
      { name: "Raccord", items: [
        { label: "Abrir continuidad", icon: <NotebookPen size={18} />, onClick: () => setView("continuidad"), title: "Fichas de personaje, atrezo y notas por plano" },
        { label: "PDF de la escena", icon: <FileText size={18} />, onClick: () => exportContinuityPdf("scene") },
        { label: "PDF del día", icon: <FileText size={18} />, onClick: () => exportContinuityPdf("day"), title: "Hoja de continuidad de todas las escenas del mismo día de ficción" },
      ] },
    ] },
    null,
    { key: "ayuda", label: "Ayuda", common: true, groups: [
      { name: "Ayuda", items: [
        ...(EMBEDDED ? [] : [{ label: "Ejemplo «La cena»", icon: <PanelsTopLeft size={18} />, onClick: openExampleProject, title: "Abre un salón con dos personajes y tres cámaras" }]),
        { label: "Dar mi opinión", icon: <MessageSquare size={18} />, onClick: () => setActiveSheet("feedback"), title: "Enviar comentarios" },
        { type: "note", label: "V seleccionar · H mover lienzo · R gira 90° · Ctrl+Z deshacer · Ctrl+S guardar copia · Espacio + arrastrar: mover el lienzo" },
      ] },
    ] },
  ];

  return (
    <div className={`app-shell ${embeddedState.status === "ready" ? "incrustada" : ""} ${timelineOpen ? "animation-open" : "animation-closed"}`}>
      <aside className="small-screen-notice" role="status">
        <div className="small-screen-mark" aria-hidden="true"><i /><i /></div>
        <strong>SET está optimizado para escritorio</strong>
        <span>Para crear y editar una planta con precisión, abre la aplicación en un ordenador o amplía la ventana.</span>
      </aside>
      <Ribbon tabs={ribbonTabs} />
      <Header
        embedded={EMBEDDED}
        view={view}
        onView={setView}
        fileStatus={fileSave ? { current: fileSave.project === project, name: fileSave.name, time: fileSave.time, readOnly: fileSave.readOnly } : null}
        onSave={saveProject}
        onProjectInfo={() => setActiveSheet("project-info")}
        sceneTitle={sceneHeading(metadata, activeSceneNumber)}
        onExport={exportPlan}
        onExportPdf={exportPdf}
        savedAt={savedAt}
        scene={scene}
        onScene={(value) => changeProject((current) => ({ ...current, scene: value }))}
      />
      {storageError && (
        <div className="storage-warning" role="alert">
          <div><strong>El autoguardado necesita atención</strong><span>{storageError}</span></div>
          <button onClick={saveProjectAs}>Guardar como archivo</button>
        </div>
      )}
      <input ref={fileInputRef} className="visually-hidden" type="file" accept=".mordi,.mordisquito,.json,application/json" onChange={loadProject} />
      <input ref={imageInputRef} className="visually-hidden" type="file" accept="image/*" onChange={loadImageFile} />
      <div
        className="workspace"
        style={{
          "--left-panel-width": `${panelLayout.leftCollapsed ? 52 : panelLayout.leftWidth}px`,
          "--right-panel-width": `${panelLayout.rightCollapsed ? 52 : panelLayout.rightWidth}px`,
        }}
      >
        <div className={`workspace-panel-shell left ${panelLayout.leftCollapsed ? "collapsed" : ""}`}>
          {panelLayout.leftCollapsed ? (
            <CompactLibraryRail
              onAdd={addObject}
              onImportImage={() => requestImageImport()}
              onTool={setTool}
              onLayers={() => {
                setLeftPanel("layers");
                setPanelLayout((current) => ({ ...current, leftCollapsed: false }));
              }}
            />
          ) : leftPanel === "scenes" && workspaceView ? (
            <ScenesPanel
              workspace={workspaceView}
              activePanel={leftPanel}
              onPanel={setLeftPanel}
              onOpen={openPlan}
              onAdd={addScene}
              onDuplicate={duplicateScene}
              onRemove={removeScene}
              onExport={exportScenesPdf}
            />
          ) : leftPanel === "library" ? (
            <Library scriptCharacters={sceneCharacterNames} onAddNamedPerson={addNamedPerson} onAdd={addObject} onCreateAxis={createActionAxis} onImportImage={() => requestImageImport()} tool={tool} onTool={setTool} activePanel={leftPanel} onPanel={setLeftPanel} />
          ) : (
            <LayersPanel
              objects={objects}
              layerFolders={layerFolders}
              selectedIds={selectedIds}
              activePanel={leftPanel}
              onPanel={setLeftPanel}
              onSelect={selectLayerObject}
              onRename={(id, name) => updateObject(id, { name, label: name })}
              onToggleVisibility={toggleObjectVisibility}
              onToggleLock={(id) => {
                const object = objects.find((item) => item.id === id);
                if (object) updateObject(id, { locked: !object.locked });
              }}
              onReorder={reorderObject}
              onGroup={groupSelectedObjects}
              onUngroup={ungroupSelectedObjects}
              onCreateFolder={createLayerFolder}
              onRenameFolder={(id, name) => updateLayerFolder(id, { name })}
              onDeleteFolder={deleteLayerFolder}
              onToggleFolder={updateLayerFolder}
              onAssignSelectionToFolder={assignSelectionToFolder}
              onMoveObjectToFolder={moveObjectToFolder}
              onMoveObjectsToFolder={moveObjectsToFolder}
              onToggleFolderVisibility={toggleFolderVisibility}
              onToggleFolderLock={toggleFolderLock}
            />
          )}
        </div>
        <PanelDivider
          side="left"
          width={panelLayout.leftWidth}
          collapsed={panelLayout.leftCollapsed}
          onWidth={(leftWidth) => setPanelLayout((current) => ({ ...current, leftWidth: Math.max(200, Math.min(420, leftWidth)) }))}
          onCollapse={() => setPanelLayout((current) => ({ ...current, leftCollapsed: true }))}
          onExpand={() => setPanelLayout((current) => ({ ...current, leftCollapsed: false }))}
        />
        <EditorCanvas
          canvasRef={canvasRef}
          onOpenExample={EMBEDDED ? undefined : openExampleProject}
          objects={animatedVisibleObjects}
          selectedId={selectedId}
          selectedIds={selectedIds}
          tool={tool}
          drawingSmoothing={drawingSmoothing}
          onDrawingSmoothing={setDrawingSmoothing}
          viewport={viewport}
          showGrid={showGrid}
          snapToGrid={snapToGrid}
          spacePressed={spacePressed}
          onViewport={setViewport}
          onTool={setTool}
          onSelectionChange={selectObjects}
          onUpdate={updateObject}
          onUpdateMany={updateObjects}
          onAddObject={addObject}
          onImportImage={(point) => requestImageImport(null, point)}
          onImportImageFile={importImageFileAt}
          onAddWall={addWall}
          onSplitWall={splitWall}
          onDuplicate={duplicateObject}
          onDelete={removeObject}
          onFit={fitContent}
          onInteractionStart={beginHistoryInteraction}
          onInteractionEnd={endHistoryInteraction}
          timeline={timeline}
          animationMode={timelineOpen}
          selectedKeyframe={selectedKeyframe}
          positionPathTool={positionPathTool}
          onPositionPathTool={setPositionPathTool}
          onApplyPositionPath={applyPositionPath}
          onUpdatePositionPath={updatePositionPath}
          onSelectTimelineKeyframe={selectTimelineKeyframe}
          onUpdateTimelineKeyframe={updateTimelineKeyframe}
          actionAxes={actionAxes}
          heightAngleStyle={exportSettings.heightAngleStyle}
        />
        <PanelDivider
          side="right"
          width={panelLayout.rightWidth}
          collapsed={panelLayout.rightCollapsed}
          onWidth={(rightWidth) => setPanelLayout((current) => ({ ...current, rightWidth: Math.max(240, Math.min(460, rightWidth)) }))}
          onCollapse={() => setPanelLayout((current) => ({ ...current, rightCollapsed: true }))}
          onExpand={() => setPanelLayout((current) => ({ ...current, rightCollapsed: false }))}
        />
        <div className={`workspace-panel-shell right ${panelLayout.rightCollapsed ? "collapsed" : ""}`}>
          {panelLayout.rightCollapsed ? (
            <CompactInspectorRail object={selected} onExpandSection={expandInspectorSection} />
          ) : (
            <Inspector
              object={animatedObjects.find((object) => object.id === selectedId) ?? selected}
              objects={objects}
              selectionCount={selectedIds.length}
              onUpdate={(patch, options) => selected && updateObject(selected.id, patch, options)}
              onDelete={() => selected && removeObject(selected.id)}
              onDuplicate={() => selected && duplicateObject(selected.id)}
              onImportImage={requestImageImport}
              positionPathTool={positionPathTool}
              onPositionPathTool={startPositionPathTool}
              onReversePositionPath={reversePositionPath}
              sceneObjects={animatedObjects}
              actionAxes={actionAxes}
              onActionAxes={setActionAxes}
            />
          )}
        </div>
      </div>
      {timelineOpen && <TimelinePanel
        open={timelineOpen}
        onToggle={toggleAnimationMode}
        objects={objects}
        selected={selected}
        timeline={timeline}
        currentTime={currentTime}
        playing={isPlaying}
        selectedKeyframe={selectedKeyframe}
        selectedKeyframes={selectedKeyframes}
        onTime={(time) => { setCurrentTime(time); setIsPlaying(false); }}
        onPlay={() => { if (currentTime >= timeline.duration) setCurrentTime(0); setIsPlaying((value) => !value); }}
        onStop={() => { setIsPlaying(false); setCurrentTime(0); }}
        onAdd={addTimelineChannelKeyframe}
        onSelect={selectTimelineKeyframe}
        onSelectMany={selectTimelineKeyframes}
        onDelete={removeSelectedKeyframe}
        onPatch={patchSelectedKeyframe}
        onMove={moveTimelineKeyframe}
        onTimeline={updateTimeline}
        onInteractionStart={beginHistoryInteraction}
        onInteractionEnd={endHistoryInteraction}
      />}
      <StatusBar
        count={objects.length}
        selectionCount={selectedIds.length}
        viewport={viewport}
        onZoom={(zoom) => setViewport({ ...viewport, zoom })}
        tool={tool}
        onTool={setTool}
        showGrid={showGrid}
        onToggleGrid={() => setShowGrid((value) => !value)}
        snapToGrid={snapToGrid}
        onToggleSnap={() => setSnapToGrid((value) => !value)}
        selected={selected}
        onDuplicate={duplicateSelectedObjects}
        onToggleLock={toggleSelectedLock}
        onDelete={removeSelectedObjects}
        layersOpen={leftPanel === "layers"}
        onToggleLayers={() => setLeftPanel((current) => current === "layers" ? "library" : "layers")}
      />
      {activeSheet === "project-info" && (
        <ProjectInfoDialog
          sceneNumber={activeSceneNumber}
          scene={scene}
          metadata={metadata}
          locks={workspaceView ? sceneInfoLocks(workspaceView, workspaceView.plans.find((plan) => plan.id === workspaceView.activePlanId)) : {}}
          sceneCount={workspaceView ? groupPlans(workspaceView, "location").find((group) => group.plans.some((plan) => plan.id === workspaceView.activePlanId))?.plans.length ?? 1 : 1}
          onScene={(value) => changeProject((current) => ({ ...current, scene: value }))}
          onMetadata={(patch) => changeProject((current) => ({ ...current, metadata: { ...current.metadata, ...patch } }))}
          onClose={() => setActiveSheet(null)}
        />
      )}
      {activeSheet === "export-settings" && (
        <ExportSettingsDialog settings={exportSettings} onSettings={setExportSettings} onClose={() => setActiveSheet(null)} />
      )}
      {view === "guion" && (
        <ShotListDialog
          inline
          objects={objects}
          actionAxes={actionAxes}
          notes={project.metadata.notes}
          onNotes={(notes) => changeProject((current) => ({ ...current, metadata: { ...current.metadata, notes } }))}
          onUpdate={updateObject}
          onUpdateMany={updateObjects}
          onSelect={(id) => {
            setSelectedId(id);
            setSelectedIds([id]);
            setView("planta");
          }}
          onExportPdf={exportPdf}
          onClose={() => setView("planta")}
        />
      )}
      {view === "continuidad" && workspaceView && (
        <div className="view-page">
          <div className="continuity-page">
            <ContinuityPanel
              studio={workspaceView.studio}
              continuity={workspaceView.continuity}
              sceneId={workspaceView.plans.find((plan) => plan.id === workspaceView.activePlanId)?.sceneId}
              objects={objects}
              planId={workspaceView.activePlanId}
              onChange={changeContinuity}
              onNotice={setNotice}
              onExportPdf={exportContinuityPdf}
            />
          </div>
        </div>
      )}
      {activeSheet === "shot-list" && (
        <ShotListDialog
          objects={objects}
          actionAxes={actionAxes}
          notes={project.metadata.notes}
          onNotes={(notes) => changeProject((current) => ({ ...current, metadata: { ...current.metadata, notes } }))}
          onUpdate={updateObject}
          onUpdateMany={updateObjects}
          onSelect={(id) => {
            setSelectedId(id);
            setSelectedIds([id]);
            setActiveSheet(null);
          }}
          onExportPdf={exportPdf}
          onClose={() => setActiveSheet(null)}
        />
      )}
      {activeSheet === "feedback" && (
        <FeedbackDialog onSubmit={submitFeedback} onClose={() => setActiveSheet(null)} />
      )}
      {notice && <div className="toast">{notice}</div>}
    </div>
  );
}
