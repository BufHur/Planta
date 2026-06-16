import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  BrickWall,
  ChevronDown,
  ChevronUp,
  Copy,
  DoorOpen,
  Diamond,
  Eye,
  EyeOff,
  FilePlus2,
  FolderOpen,
  Group,
  Hand,
  ImageDown,
  Layers3,
  Lock,
  Magnet,
  Menu,
  MoreVertical,
  MousePointer2,
  PanelTop,
  Pause,
  Play,
  Plus,
  RotateCw,
  Save,
  Scissors,
  Circle,
  Pencil,
  Square as SquareIcon,
  Type,
  Triangle,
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
import { alignAttachedOpenings, contentBounds, doorPlacementOnWall, orientTrackedCameras, splitWallAndOpenings, wallCenter, wallLength } from "./geometry";
import mordisquitoSlashes from "./assets/mordisquito-slashes-red.png";
import {
  EMPTY_VIEWPORT,
  createObject,
  createProject,
  nextAutomaticName,
  nextPersonColor,
  normalizeProject,
  normalizeViewport,
  reorderObjects,
  selectionWithGroups,
} from "./projectModel";
import { interpolateTimelineObjects, moveKeyframeChannel, removeKeyframes, updateKeyframe, updateKeyframeValues, upsertKeyframe, upsertKeyframeValues } from "./timeline";

const STORAGE_KEY = "planta:project:v7";
const PREVIOUS_STORAGE_KEYS = ["planta:project:v6", "planta:project:v5", "planta:project:v4", "planta:project:v3", "planta:project:v2"];
const LEGACY_KEY = "planta:objects";
const constrainObjects = (objects) => alignAttachedOpenings(orientTrackedCameras(objects));
const ANIMATED_FIELDS = new Set([
  "x", "y", "rotation",
  "fieldOfViewDistance", "fieldOfViewAngle", "fieldOfViewOpacity", "trackingTargetId",
  "lightBeamDistance", "lightBeamAngle", "lightIntensity",
  "lookDirectionVisible", "movementArrowVisible",
  "width", "height", "fill", "strokeColor", "strokeWidth", "opacity", "fontSize",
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

function Header({ onNew, onSave, onLoad, onExport, onUndo, onRedo, canUndo, canRedo, savedAt, scene, onScene }) {
  return (
    <header className="topbar">
      <div className="brand-area">
        <button className="icon-button menu-button" aria-label="Abrir menú"><Menu size={19} /></button>
        <div className="brand">
          <div className="brand-title"><span>PLANTA</span><BrandMark /></div>
          <div className="brand-subtitle">
            <span>Editor de plantas de cámara</span>
            <small>por El Mordisquito Films</small>
          </div>
        </div>
      </div>
      <div className="project-meta">
        <input className="project-name" value={scene} onChange={(event) => onScene(event.target.value)} aria-label="Nombre de la planta" />
        <span className="save-state"><Save size={13} /> Guardado local · {savedAt}</span>
      </div>
      <div className="header-actions">
        <button className="icon-button" aria-label="Deshacer" title="Deshacer · Ctrl+Z" onClick={onUndo} disabled={!canUndo}><Undo2 size={17} /></button>
        <button className="icon-button" aria-label="Rehacer" title="Rehacer · Ctrl+Y" onClick={onRedo} disabled={!canRedo}><Redo2 size={17} /></button>
        <button className="icon-button" aria-label="Nueva planta" onClick={onNew}><FilePlus2 size={17} /></button>
        <button className="icon-button" aria-label="Guardar proyecto JSON" onClick={onSave}><Save size={17} /></button>
        <button className="icon-button" aria-label="Cargar proyecto JSON" onClick={onLoad}><FolderOpen size={17} /></button>
        <button className="export-button" onClick={onExport}><ImageDown size={16} /> Exportar PNG</button>
        <button className="icon-button" aria-label="Más opciones"><MoreVertical size={17} /></button>
      </div>
    </header>
  );
}

const CATALOG = [
  { title: "Cámara", type: "camera", label: "Cámara", Icon: CameraPlanIcon },
  { title: "Luz", type: "light", label: "Luz", Icon: LightPlanIcon },
  { title: "Personajes", type: "person", label: "Personaje", Icon: PersonPlanIcon },
];

function SidebarTabs({ activePanel, onPanel }) {
  return (
    <div className="sidebar-tabs" role="tablist" aria-label="Panel lateral">
      <button className={activePanel === "library" ? "active" : ""} onClick={() => onPanel("library")} role="tab">Biblioteca</button>
      <button className={activePanel === "layers" ? "active" : ""} onClick={() => onPanel("layers")} role="tab">Capas</button>
    </div>
  );
}

function Library({ onAdd, tool, onTool, activePanel, onPanel }) {
  const [query, setQuery] = useState("");
  const [openFamilies, setOpenFamilies] = useState({ architecture: false, windows: false, walls: false, doors: false, props: false, people: false, drawing: false, shapes: false });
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
        {CATALOG.filter((item) => item.type !== "person" && matches(item.label)).map(({ title, type, label, Icon }) => (
          <section className={`catalog-group catalog-group-direct scene-${type}`} key={type}>
            <div className="tool-list">
              <button className="tool-item" draggable onDragStart={(event) => beginDrag(event, type)} onClick={() => onAdd(type)}>
                <span className="tool-icon"><Icon size={20} /></span><span>{label}</span><b>+</b>
              </button>
            </div>
          </section>
        ))}
        <section className="catalog-group catalog-group-direct scene-architecture">
          <div className="tool-list">
            <Family id="architecture" icon={<BrickWall size={19} />} title="Arquitectura" summary="Muros, ventanas y puertas" labels={["Arquitectura", "Ventanas", "Puertas", "Puerta normal", "Puerta doble", "Puerta corredera", "Muros", "Ventana corredera", "Ventana fija", "Ventana abatible", "Muro fijo", "Muro móvil", "Dividir muro"]}>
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
              </div>
            </Family>
          </div>
        </section>
        <section className="catalog-group scene-people-props">
          <div className="tool-list">
            {(matches("Personajes") || matches("Personaje")) && (
              <Family id="people" icon={<PersonPlanIcon size={19} />} title="Personajes" summary="Personas y figuración" labels={["Personajes", "Personaje"]}>
                {matches("Personaje") && <button draggable onDragStart={(event) => beginDrag(event, "person")} onClick={() => onAdd("person")}><span>Personaje</span><b>+</b></button>}
              </Family>
            )}
            {(matches("Atrezzo") || matches("Silla") || matches("Mesa") || matches("Sofá") || matches("Cama") || matches("Armario") || matches("Coche") || matches("Bicicleta") || matches("Maleta") || matches("Caja") || matches("Portátil") || matches("Móvil") || matches("Libro") || matches("Taza") || matches("Botella") || matches("Claqueta") || matches("Radio") || matches("Monitor") || matches("Lámpara") || matches("Perchero") || matches("Espejo") || matches("Pértiga") || matches("Planta")) && (
              <Family id="props" icon={<Box size={18} />} title="Atrezzo" summary="Mobiliario, objetos y vehículos" labels={["Atrezzo", "Silla", "Mesa", "Sofá", "Cama", "Armario", "Coche", "Bicicleta", "Maleta", "Caja", "Portátil", "Móvil", "Libro", "Taza", "Botella", "Claqueta", "Radio", "Monitor", "Lámpara", "Perchero", "Espejo", "Pértiga", "Planta"]}>
                {matches("Silla") && <button draggable onDragStart={(event) => beginDrag(event, "prop:chair")} onClick={() => onAdd("prop", undefined, { propKind: "chair", width: 55, height: 70 })}><span>Silla</span><b>+</b></button>}
                {matches("Mesa cuadrada") && <button draggable onDragStart={(event) => beginDrag(event, "prop:table-square")} onClick={() => onAdd("prop", undefined, { propKind: "table-square", width: 100, height: 100 })}><span>Mesa cuadrada</span><b>+</b></button>}
                {matches("Mesa rectangular") && <button draggable onDragStart={(event) => beginDrag(event, "prop:table-rectangular")} onClick={() => onAdd("prop", undefined, { propKind: "table-rectangular", width: 140, height: 80 })}><span>Mesa rectangular</span><b>+</b></button>}
                {matches("Mesa redonda") && <button draggable onDragStart={(event) => beginDrag(event, "prop:table-round")} onClick={() => onAdd("prop", undefined, { propKind: "table-round", width: 110, height: 110 })}><span>Mesa redonda</span><b>+</b></button>}
                {matches("Mesa ovalada") && <button draggable onDragStart={(event) => beginDrag(event, "prop:table-oval")} onClick={() => onAdd("prop", undefined, { propKind: "table-oval", width: 140, height: 90 })}><span>Mesa ovalada</span><b>+</b></button>}
                {[
                  ["Sofá", "sofa", 180, 90], ["Cama", "bed", 100, 200], ["Armario", "wardrobe", 120, 70],
                  ["Coche", "car", 180, 420], ["Bicicleta", "bicycle", 60, 180], ["Maleta", "suitcase", 55, 75],
                  ["Caja", "crate", 80, 80], ["Portátil", "laptop", 35, 25], ["Móvil", "phone", 8, 16],
                  ["Libro", "book", 30, 22], ["Taza", "cup", 12, 10], ["Botella", "bottle", 8, 22],
                  ["Claqueta", "clapperboard", 30, 25], ["Radio", "radio", 35, 22], ["Monitor", "monitor", 55, 35],
                  ["Lámpara de pie", "floor-lamp", 55, 55], ["Perchero", "coat-rack", 50, 50], ["Espejo", "mirror", 55, 35],
                  ["Silla de dirección", "director-chair", 65, 65], ["Pértiga", "boom-mic", 180, 75], ["Planta", "plant", 45, 45],
                ].map(([label, kind, width, height]) => matches(label) && (
                  <button key={kind} draggable onDragStart={(event) => beginDrag(event, `prop:${kind}`)} onClick={() => onAdd("prop", undefined, { propKind: kind, width, height })}>
                    <span>{label}</span><b>+</b>
                  </button>
                ))}
              </Family>
            )}
          </div>
        </section>
        <section className="catalog-group creation-group">
          <h2>Creación</h2>
          <div className="tool-list">
            <Family id="drawing" icon={<Pencil size={18} />} title="Dibujo" summary="Formas y mano alzada" labels={["Dibujo", "Formas", "Rectángulo", "Círculo", "Triángulo", "Mano alzada"]}>
              <div className="library-nested-families">
                <Family id="shapes" icon={<SquareIcon size={17} />} title="Formas" summary="Rectángulo, círculo o triángulo" labels={["Formas", "Rectángulo", "Círculo", "Triángulo"]}>
                  <button className={tool === "shape-rectangle" ? "active" : ""} onClick={() => onTool("shape-rectangle")}><span>Rectángulo</span><b>□</b></button>
                  <button className={tool === "shape-ellipse" ? "active" : ""} onClick={() => onTool("shape-ellipse")}><span>Círculo / elipse</span><b>○</b></button>
                  <button className={tool === "shape-triangle" ? "active" : ""} onClick={() => onTool("shape-triangle")}><span>Triángulo</span><b>△</b></button>
                </Family>
                <button className={`library-nested-item ${tool === "freehand" ? "active" : ""}`} onClick={() => onTool("freehand")}><span className="tool-icon"><Pencil size={17} /></span><span>Mano alzada</span><b>✎</b></button>
              </div>
            </Family>
          </div>
        </section>
        {matches("Texto") && (
          <section className="catalog-group catalog-group-direct standalone-text-tool">
            <div className="tool-list">
              <button className={`tool-item ${tool === "text" ? "active" : ""}`} onClick={() => onTool("text")}><span className="tool-icon"><Type size={18} /></span><span>Texto</span><b>T</b></button>
            </div>
          </section>
        )}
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
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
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
      </div>
      <div className="layer-list">
        {filtered.map(({ object, index }) => {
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

function ToggleField({ label, checked, onChange }) {
  return <label className="toggle-field"><span>{label}</span><input type="checkbox" checked={Boolean(checked)} onChange={(event) => onChange(event.target.checked)} /></label>;
}

function Inspector({ object, selectionCount, onUpdate, onDelete, onDuplicate }) {
  const typeName = object?.type === "camera" ? "Cámara" : object?.type === "person" ? "Personaje" : object?.type === "light" ? "Luz" : object?.type === "door" ? "Puerta" : object?.type === "window" ? "Ventana" : object?.type === "prop" ? "Atrezzo" : object?.type === "shape" ? "Forma" : object?.type === "drawing" ? "Dibujo" : object?.type === "text" ? "Texto" : object?.wallKind === "mobile" ? "Muro móvil" : "Muro fijo";
  const wallMidpoint = object?.type === "wall" ? wallCenter(object) : null;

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
            {object.type !== "wall" && (
              <label className="color-field"><span>Color</span><input type="color" value={object.color} onChange={(event) => onUpdate({ color: event.target.value })} /><code>{object.color}</code></label>
            )}
            <ToggleField label="Bloquear elemento" checked={object.locked} onChange={(locked) => onUpdate({ locked })} />
          </section>

          {object.type === "wall" ? (
            <>
              <section className="property-section">
                <h3>Geometría métrica</h3>
                <div className="metric-readout"><span>Longitud aproximada</span><strong>{(wallLength(object) / 100).toFixed(2)} m</strong></div>
                <div className="field-grid">
                  <NumberField label="Grosor" value={object.thickness} suffix="cm" min={1} onChange={(thickness) => onUpdate({ thickness: Math.max(1, thickness) })} />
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
              <section className="property-section">
                <h3>Tipo de muro</h3>
                <div className="segmented-control">
                  <button className={object.wallKind === "fixed" ? "active" : ""} onClick={() => onUpdate({ wallKind: "fixed" })}>Fijo</button>
                  <button className={object.wallKind === "mobile" ? "active" : ""} onClick={() => onUpdate({ wallKind: "mobile" })}>Móvil</button>
                </div>
              </section>
            </>
          ) : (
            <section className="property-section">
              <h3>Transformación</h3>
              <div className="field-grid">
                <NumberField label="Posición X" value={Math.round(object.x)} suffix="cm" onChange={(x) => onUpdate({ x })} />
                <NumberField label="Posición Y" value={Math.round(object.y)} suffix="cm" onChange={(y) => onUpdate({ y })} />
                <NumberField label="Rotación" value={Math.round(object.rotation)} suffix="°" onChange={(rotation) => onUpdate({ rotation })} />
                {["shape", "drawing", "text"].includes(object.type) && <>
                  <NumberField label="Ancho" value={Math.round(object.width)} suffix="cm" min={10} onChange={(width) => onUpdate({ width: Math.max(10, width) })} />
                  <NumberField label="Alto" value={Math.round(object.height)} suffix="cm" min={10} onChange={(height) => onUpdate({ height: Math.max(10, height) })} />
                </>}
              </div>
            </section>
          )}

          {object.type === "camera" && (
            <section className="property-section">
              <h3>Cono de visión</h3>
              <ToggleField label="Mostrar cono" checked={object.fieldOfViewVisible} onChange={(fieldOfViewVisible) => onUpdate({ fieldOfViewVisible })} />
              <div className="field-grid">
                <NumberField label="Distancia" value={object.fieldOfViewDistance} suffix="cm" min={40} onChange={(fieldOfViewDistance) => onUpdate({ fieldOfViewDistance })} />
                <NumberField label="Ángulo" value={object.fieldOfViewAngle} suffix="°" min={10} max={140} onChange={(fieldOfViewAngle) => onUpdate({ fieldOfViewAngle })} />
              </div>
            </section>
          )}
          {object.type === "person" && (
            <section className="property-section">
              <h3>Dirección y acción</h3>
              <ToggleField label="Mostrar mirada" checked={object.lookDirectionVisible} onChange={(lookDirectionVisible) => onUpdate({ lookDirectionVisible })} />
              <ToggleField label="Mostrar movimiento" checked={object.movementArrowVisible} onChange={(movementArrowVisible) => onUpdate({ movementArrowVisible })} />
              <label className="field full"><span>Acción</span><div><input value={object.actionText} onChange={(event) => onUpdate({ actionText: event.target.value })} /></div></label>
            </section>
          )}
          {object.type === "light" && (
            <section className="property-section">
              <h3>Haz de luz</h3>
              <label className="field full"><span>Tipo de luz</span><div><input value={object.lightType} onChange={(event) => onUpdate({ lightType: event.target.value })} /></div></label>
              <ToggleField label="Mostrar haz" checked={object.lightBeamVisible} onChange={(lightBeamVisible) => onUpdate({ lightBeamVisible })} />
              <div className="field-grid">
                <NumberField label="Distancia" value={object.lightBeamDistance} suffix="cm" min={40} onChange={(lightBeamDistance) => onUpdate({ lightBeamDistance })} />
                <NumberField label="Ángulo" value={object.lightBeamAngle} suffix="°" min={10} max={140} onChange={(lightBeamAngle) => onUpdate({ lightBeamAngle })} />
              </div>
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
          {object.type === "drawing" && (
            <section className="property-section">
              <h3>Trazo</h3>
              <label className="color-field"><span>Color</span><input type="color" value={object.strokeColor} onChange={(event) => onUpdate({ strokeColor: event.target.value })} /><code>{object.strokeColor}</code></label>
              <NumberField label="Grosor" value={object.strokeWidth} suffix="px" min={1} max={30} onChange={(strokeWidth) => onUpdate({ strokeWidth })} />
            </section>
          )}
          {object.type === "text" && (
            <section className="property-section">
              <h3>Texto</h3>
              <label className="field full text-content-field"><span>Contenido</span><div><textarea value={object.text} onChange={(event) => onUpdate({ text: event.target.value })} /></div></label>
              <label className="field full font-family-field"><span>Tipografía</span><div><select style={{ fontFamily: object.fontFamily }} value={object.fontFamily} onChange={(event) => onUpdate({ fontFamily: event.target.value })}><option style={{ fontFamily: "Montserrat" }}>Montserrat</option><option style={{ fontFamily: "Lora" }}>Lora</option><option style={{ fontFamily: "Cormorant Garamond" }}>Cormorant Garamond</option></select></div></label>
              <NumberField label="Tamaño" value={object.fontSize} suffix="px" min={8} max={120} onChange={(fontSize) => onUpdate({ fontSize })} />
              <label className="color-field"><span>Color</span><input type="color" value={object.fill} onChange={(event) => onUpdate({ fill: event.target.value })} /><code>{object.fill}</code></label>
            </section>
          )}
          <section className="property-section">
            <h3>Notas</h3>
            <label className="field full notes"><textarea value={object.notes} onChange={(event) => onUpdate({ notes: event.target.value })} placeholder="Añadir notas opcionales…" /></label>
          </section>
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
        <ToolButton active={snapToGrid} label="Ajuste" onClick={onToggleSnap}><Magnet size={15} /></ToolButton>
      </div>
      <div className="central-tools" aria-label="Herramientas del lienzo">
        <ToolButton active={tool === "select"} label="Seleccionar" onClick={() => onTool("select")}><MousePointer2 size={16} /></ToolButton>
        <ToolButton active={tool === "pan"} label="Mover" onClick={() => onTool("pan")}><Hand size={16} /></ToolButton>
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

function TimelinePanel({ open, onToggle, objects, selected, timeline, currentTime, playing, selectedKeyframe, selectedKeyframes, onTime, onPlay, onStop, onAdd, onSelect, onSelectMany, onDelete, onPatch, onMove, onTimeline, onInteractionStart, onInteractionEnd }) {
  const drag = useRef(null);
  const playheadDrag = useRef(null);
  const marqueeDrag = useRef(null);
  const [timelineMarquee, setTimelineMarquee] = useState(null);
  const tracks = Object.entries(timeline.tracks).flatMap(([id, keyframes]) => {
    const object = objects.find((item) => item.id === id);
    if (!object) return [];
    if (object.type !== "person") return [{ object, keyframes, channel: null, label: object.name, rowKey: id }];
    return [
      { object, keyframes: keyframes.filter((frame) => Number.isFinite(frame.values?.x) && Number.isFinite(frame.values?.y)), channel: "position", label: "Posición", rowKey: `${id}-position` },
      { object, keyframes: keyframes.filter((frame) => Number.isFinite(frame.values?.rotation)), channel: "rotation", label: "Rotación", rowKey: `${id}-rotation` },
    ];
  });
  const active = selectedKeyframes.length === 1 && selectedKeyframe && timeline.tracks[selectedKeyframe.objectId]?.find((item) => item.id === selectedKeyframe.keyframeId);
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
          <button className="timeline-keyframe-add" disabled={!selected || selected.type === "wall"} onClick={onAdd}><Plus size={13} /> Fotograma</button>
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
            {tracks.map(({ object, keyframes, channel, label, rowKey }) => <div className={`timeline-track ${selected?.id === object.id ? "active" : ""}`} key={rowKey}>
              <div className={`timeline-track-name ${channel ? "is-channel" : ""}`}>{channel ? <><span>{object.name}</span>{label}</> : label}</div><div className="timeline-track-line">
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

export default function App() {
  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);
  const [project, setProject] = useState(loadInitialProject);
  const [selectedId, setSelectedId] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [leftPanel, setLeftPanel] = useState("library");
  const [tool, setTool] = useState("select");
  const [showGrid, setShowGrid] = useState(true);
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [spacePressed, setSpacePressed] = useState(false);
  const [savedAt, setSavedAt] = useState("ahora");
  const [notice, setNotice] = useState("");
  const [timelineOpen, setTimelineOpen] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [selectedKeyframe, setSelectedKeyframe] = useState(null);
  const [selectedKeyframes, setSelectedKeyframes] = useState([]);
  const historyPastRef = useRef([]);
  const historyFutureRef = useRef([]);
  const historyTransactionRef = useRef(null);
  const projectRef = useRef(project);
  const [, setHistoryVersion] = useState(0);
  const { objects, viewport, scene, timeline } = project;
  const visibleObjects = useMemo(() => objects.filter((object) => object.visible !== false), [objects]);
  const animatedObjects = useMemo(() => orientTrackedCameras(interpolateTimelineObjects(objects, timeline, currentTime)), [objects, timeline, currentTime]);
  const animatedVisibleObjects = useMemo(() => animatedObjects.filter((object) => object.visible !== false), [animatedObjects]);
  const selected = useMemo(() => objects.find((object) => object.id === selectedId), [objects, selectedId]);
  const selectedObjects = useMemo(() => objects.filter((object) => selectedIds.includes(object.id)), [objects, selectedIds]);
  const canUndo = historyPastRef.current.length > 0;
  const canRedo = historyFutureRef.current.length > 0;

  useEffect(() => {
    projectRef.current = project;
  }, [project]);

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

  const cloneProject = useCallback((value) => structuredClone(value), []);
  const notifyHistory = useCallback(() => setHistoryVersion((value) => value + 1), []);

  const changeProject = useCallback((updater, { record = true } = {}) => {
    setProject((current) => {
      const next = typeof updater === "function" ? updater(current) : updater;
      if (next === current || JSON.stringify(next) === JSON.stringify(current)) return current;
      if (record && !historyTransactionRef.current) {
        historyPastRef.current.push(cloneProject(current));
        if (historyPastRef.current.length > 100) historyPastRef.current.shift();
        historyFutureRef.current = [];
        queueMicrotask(notifyHistory);
      }
      projectRef.current = next;
      return next;
    });
  }, [cloneProject, notifyHistory]);

  const beginHistoryInteraction = useCallback(() => {
    if (!historyTransactionRef.current) historyTransactionRef.current = cloneProject(projectRef.current);
  }, [cloneProject]);

  const endHistoryInteraction = useCallback(() => {
    setProject((current) => {
      const start = historyTransactionRef.current;
      historyTransactionRef.current = null;
      if (start && JSON.stringify(start) !== JSON.stringify(current)) {
        historyPastRef.current.push(start);
        if (historyPastRef.current.length > 100) historyPastRef.current.shift();
        historyFutureRef.current = [];
        queueMicrotask(notifyHistory);
      }
      return current;
    });
  }, [notifyHistory]);

  const undo = useCallback(() => {
    const previous = historyPastRef.current.pop();
    if (!previous) return;
    historyTransactionRef.current = null;
    historyFutureRef.current.push(cloneProject(projectRef.current));
    projectRef.current = previous;
    setProject(previous);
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
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(createProject(objects, viewport, scene, timeline)));
        PREVIOUS_STORAGE_KEYS.forEach((key) => window.localStorage.removeItem(key));
        window.localStorage.removeItem(LEGACY_KEY);
      } catch {
        // Direct file access can restrict localStorage in some browsers.
      }
      setSavedAt(new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }));
    }, 180);
    return () => window.clearTimeout(timer);
  }, [objects, viewport, scene, timeline]);

  useEffect(() => {
    const keyDown = (event) => {
      if (event.code === "Space" && !["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)) {
        event.preventDefault();
        setSpacePressed(true);
      }
      const modifier = event.ctrlKey || event.metaKey;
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
      if (modifier && !event.altKey && event.key.toLowerCase() === "a" && !["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)) {
        event.preventDefault();
        selectObjects(visibleObjects.map((object) => object.id));
        return;
      }
      if ((event.key === "Delete" || event.key === "Backspace") && !["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)) {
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
    setProject((current) => ({ ...current, viewport: normalizeViewport(next) }));
  }, []);

  const updateObject = useCallback((id, patch) => {
    changeProject((current) => {
      const baseObject = current.objects.find((object) => object.id === id);
      if (current.timeline.tracks[id] && baseObject?.type !== "wall" && containsAnimatedField(patch)) {
        const parts = splitAnimatedPatch(patch);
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
      const objects = constrainObjects(current.objects.map((object) => object.id === id ? { ...object, ...patch } : object));
      return { ...current, objects };
    });
  }, [changeProject, currentTime, selectedKeyframe]);

  const updateObjects = useCallback((updates) => {
    const patches = new Map(updates.map(({ id, patch }) => [id, patch]));
    changeProject((current) => {
      let timeline = current.timeline;
      const baseUpdates = new Map();
      updates.forEach(({ id, patch }) => {
        const baseObject = current.objects.find((object) => object.id === id);
        if (timeline.tracks[id] && baseObject?.type !== "wall" && containsAnimatedField(patch)) {
          const parts = splitAnimatedPatch(patch);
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
          baseUpdates.set(id, patch);
        }
      });
      const objects = constrainObjects(current.objects.map((object) => baseUpdates.has(object.id) ? { ...object, ...baseUpdates.get(object.id) } : object));
      return { ...current, objects, timeline };
    });
  }, [changeProject, currentTime, selectedKeyframe]);

  const addObject = useCallback((type, position, overrides = {}) => {
    changeProject((current) => {
      const name = nextAutomaticName(current.objects, type, type === "prop" ? overrides.propKind : type === "shape" ? overrides.shapeKind : undefined);
      const identityOverrides = type === "person" && !overrides.color ? { color: nextPersonColor(current.objects) } : {};
      const initialPoint = {
        x: position?.x ?? current.viewport.centerX,
        y: position?.y ?? current.viewport.centerY,
      };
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
      setSelectedId(object.id);
      setSelectedIds([object.id]);
      setTool("select");
      return { ...current, objects: [...current.objects, object] };
    });
  }, [changeProject]);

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
    changeProject((current) => ({ ...current, timeline: updateKeyframe(current.timeline, objectId, keyframeId, patch) }), { record: false });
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

  const newProject = () => {
    changeProject(normalizeProject({ objects: [], viewport: EMPTY_VIEWPORT, scene: "Nueva planta" }));
    setSelectedId(null);
    setSelectedIds([]);
    setTool("select");
    setNotice("Nueva planta creada");
  };

  const downloadBlob = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const saveProject = () => {
    downloadBlob(new Blob([JSON.stringify(createProject(objects, viewport, scene, timeline), null, 2)], { type: "application/json" }), "planta-proyecto.json");
    setNotice("Proyecto JSON guardado");
  };

  const loadProject = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const loaded = normalizeProject(JSON.parse(await file.text()));
      changeProject(loaded);
      setSelectedId(null);
      setSelectedIds([]);
      setTool("select");
      setNotice("Proyecto cargado");
    } catch {
      setNotice("No se pudo cargar el proyecto");
    }
    event.target.value = "";
  };

  const exportPlan = () => {
    const svg = canvasRef.current;
    if (!svg) return;
    const bounds = contentBounds(animatedVisibleObjects, 60);
    const width = Math.max(800, Math.min(3200, Math.round(bounds.width * 2)));
    const height = Math.max(600, Math.min(3200, Math.round(bounds.height * 2)));
    const clone = svg.cloneNode(true);
    clone.setAttribute("viewBox", `${bounds.minX} ${bounds.minY} ${bounds.width} ${bounds.height}`);
    clone.setAttribute("width", width);
    clone.setAttribute("height", height);
    clone.querySelectorAll(".selection-controls, .object-handles, .camera-tracking-control, .camera-tracking-line, .wall-handles, .wall-local-appearance, .selection-box, .marquee-selection, .object-name-foreign, .animation-paths").forEach((element) => element.remove());
    clone.querySelectorAll(".export-object-name").forEach((element) => {
      element.style.display = "block";
    });
    clone.querySelectorAll(".is-selected").forEach((element) => element.classList.remove("is-selected"));
    const background = clone.querySelector(".canvas-background");
    if (background) {
      background.setAttribute("x", bounds.minX);
      background.setAttribute("y", bounds.minY);
      background.setAttribute("width", bounds.width);
      background.setAttribute("height", bounds.height);
      background.setAttribute("fill", "#faf8f3");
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
    const url = URL.createObjectURL(new Blob([source], { type: "image/svg+xml;charset=utf-8" }));
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      context.fillStyle = "#faf8f3";
      context.fillRect(0, 0, width, height);
      context.drawImage(image, 0, 0, width, height);
      canvas.toBlob((blob) => blob && downloadBlob(blob, "planta.png"), "image/png");
      URL.revokeObjectURL(url);
      setNotice("Imagen PNG exportada");
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      setNotice("No se pudo exportar la imagen");
    };
    image.src = url;
  };

  return (
    <div className="app-shell">
      <Header
        onNew={newProject}
        onSave={saveProject}
        onLoad={() => fileInputRef.current?.click()}
        onExport={exportPlan}
        onUndo={undo}
        onRedo={redo}
        canUndo={canUndo}
        canRedo={canRedo}
        savedAt={savedAt}
        scene={scene}
        onScene={(value) => changeProject((current) => ({ ...current, scene: value }))}
      />
      <input ref={fileInputRef} className="visually-hidden" type="file" accept=".json,application/json" onChange={loadProject} />
      <div className="workspace">
        {leftPanel === "library" ? (
          <Library onAdd={addObject} tool={tool} onTool={setTool} activePanel={leftPanel} onPanel={setLeftPanel} />
        ) : (
          <LayersPanel
            objects={objects}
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
          />
        )}
        <EditorCanvas
          canvasRef={canvasRef}
          objects={animatedVisibleObjects}
          selectedId={selectedId}
          selectedIds={selectedIds}
          tool={tool}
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
          onAddWall={addWall}
          onSplitWall={splitWall}
          onDuplicate={duplicateObject}
          onDelete={removeObject}
          onFit={fitContent}
          onInteractionStart={beginHistoryInteraction}
          onInteractionEnd={endHistoryInteraction}
          timeline={timeline}
          selectedKeyframe={selectedKeyframe}
          onSelectTimelineKeyframe={selectTimelineKeyframe}
          onUpdateTimelineKeyframe={updateTimelineKeyframe}
        />
        <Inspector
          object={selected}
          selectionCount={selectedIds.length}
          onUpdate={(patch) => selected && updateObject(selected.id, patch)}
          onDelete={() => selected && removeObject(selected.id)}
          onDuplicate={() => selected && duplicateObject(selected.id)}
        />
      </div>
      <TimelinePanel
        open={timelineOpen}
        onToggle={() => setTimelineOpen((value) => !value)}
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
        onAdd={addTimelineKeyframe}
        onSelect={selectTimelineKeyframe}
        onSelectMany={selectTimelineKeyframes}
        onDelete={removeSelectedKeyframe}
        onPatch={patchSelectedKeyframe}
        onMove={moveTimelineKeyframe}
        onTimeline={updateTimeline}
        onInteractionStart={beginHistoryInteraction}
        onInteractionEnd={endHistoryInteraction}
      />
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
      {notice && <div className="toast">{notice}</div>}
    </div>
  );
}
