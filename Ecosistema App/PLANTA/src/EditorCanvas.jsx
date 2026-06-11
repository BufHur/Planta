import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Copy,
  Eye,
  EyeOff,
  Lock,
  Maximize2,
  RotateCw,
  Unlock,
  X,
} from "lucide-react";
import {
  clamp,
  buildWallRuns,
  contentBounds,
  constrainPointToAngles,
  doorPlacementOnWall,
  isFreeWallEndpoint,
  moveObject,
  objectBounds,
  openingPlacementOnNetwork,
  rotatePoint,
  snapPoint,
  snapWallNode,
  wallCenter,
  wallLength,
  wallNetworkIds,
  wallNodeUpdates,
  wallPath,
} from "./geometry";
import { createWall, nextAutomaticName } from "./projectModel";

const GRID_SIZE = 20;

function CameraShape({ object }) {
  const distance = object.fieldOfViewDistance ?? 220;
  const width = Math.tan(((object.fieldOfViewAngle ?? 54) * Math.PI) / 360) * distance;
  return (
    <>
      {object.fieldOfViewVisible && <path className="camera-cone" d={`M -31 0 L ${-distance} ${-width} L ${-distance} ${width} Z`} />}
      <path d="M -31 -12 L -21 -7 V7 L -31 12 Z" />
      <path d="M -21 -9 H -14 V9 H -21" />
      <rect x="-14" y="-17" width="37" height="34" rx="4" />
      <path d="M -2 -17 V-22 H 11 V-17 M 23 -9 H 30 V9 H23" />
      <path d="M -7 0 L 2 -6 V6 Z" className="direction-marker" />
    </>
  );
}

function PersonShape({ object }) {
  return (
    <>
      <circle r="21" />
      <circle cy="-5" r="7" className="shape-detail" />
      <path d="M -11 12 V5 Q-11 2 -7 2 H-6 M6 2 H7 Q11 2 11 5 V12 Q11 16 0 16 Q-11 16 -11 12 Z" className="shape-line" />
      {object.lookDirectionVisible && <path d="M 24 0 L 15 -7 V7 Z" className="direction-marker person-look-indicator" />}
      {object.movementArrowVisible && <path d="M 0 24 V74 M 0 74 L -7 64 M 0 74 L 7 64" className="movement-guide" />}
    </>
  );
}

function LightShape({ object }) {
  const distance = object.lightBeamDistance ?? 190;
  const width = Math.tan(((object.lightBeamAngle ?? 45) * Math.PI) / 360) * distance;
  return (
    <>
      {object.lightBeamVisible && <path className="light-beam" d={`M 31 0 L ${distance} ${-width} L ${distance} ${width} Z`} />}
      <circle cx="-6" r="18" />
      <path d="M -11 -18 V-24 H-1 V-18 M -24 -5 H-29 V5 H-24" />
      <path d="M 12 -9 L 31 -18 V18 L12 9 Z" />
      <path d="M 4 0 L -2 -6 V6 Z" className="direction-marker" />
    </>
  );
}

function DoorShape({ object }) {
  const width = Math.max(40, object.width ?? 90);
  const halfWidth = width / 2;
  const hingeX = object.hingeSide === "right" ? halfWidth : -halfWidth;
  const closedX = -hingeX;
  const swingSign = object.swingDirection === "out" ? -1 : 1;
  const openY = swingSign * width;
  const labelY = swingSign * (width + 16);
  const openingDepth = Math.max(18, object.wallThickness ?? object.height ?? 18) + 6;
  return (
    <>
      <rect className="door-opening" x={-halfWidth - 3} y={-openingDepth / 2} width={width + 6} height={openingDepth} />
      <path className="door-jambs" d={`M ${-halfWidth} ${-openingDepth / 2} V${openingDepth / 2} M ${halfWidth} ${-openingDepth / 2} V${openingDepth / 2}`} />
      <path className="door-swing" d={`M ${closedX} 0 Q ${closedX} ${openY} ${hingeX} ${openY}`} />
      <path className="door-leaf" d={`M ${hingeX} 0 L ${hingeX} ${openY}`} />
      <text className="door-direction-label" x="0" y={labelY}>
        {object.swingDirection === "out" ? "AFUERA" : "ADENTRO"}
      </text>
    </>
  );
}

function WindowShape({ object }) {
  const width = Math.max(40, object.width ?? 120);
  const halfWidth = width / 2;
  const openingDepth = Math.max(18, object.wallThickness ?? object.height ?? 18) + 6;
  const paneOffset = Math.min(4, openingDepth / 5);
  return (
    <>
      <rect className="window-opening" x={-halfWidth - 3} y={-openingDepth / 2} width={width + 6} height={openingDepth} />
      <path className="window-jambs" d={`M ${-halfWidth} ${-openingDepth / 2} V${openingDepth / 2} M ${halfWidth} ${-openingDepth / 2} V${openingDepth / 2}`} />
      {object.windowKind === "sliding" && (
        <path className="window-symbol" d={`M ${-halfWidth} ${-paneOffset} H 8 M -8 ${paneOffset} H ${halfWidth} M 8 ${-paneOffset - 3} V${paneOffset} M -8 ${-paneOffset} V${paneOffset + 3}`} />
      )}
      {object.windowKind === "fixed" && (
        <path className="window-symbol" d={`M ${-halfWidth} ${-paneOffset} H ${halfWidth} M ${-halfWidth} ${paneOffset} H ${halfWidth}`} />
      )}
      {object.windowKind === "casement" && (
        <path className="window-symbol window-casement" d={`M ${-halfWidth} 0 L 0 ${openingDepth} L ${halfWidth} 0`} />
      )}
    </>
  );
}

function ObjectShape({ object }) {
  if (object.type === "camera") return <CameraShape object={object} />;
  if (object.type === "person") return <PersonShape object={object} />;
  if (object.type === "door") return <DoorShape object={object} />;
  if (object.type === "window") return <WindowShape object={object} />;
  return <LightShape object={object} />;
}

function WallEndCap({ point, thickness }) {
  const length = Math.hypot(point.dx, point.dy) || 1;
  const nx = (-point.dy / length) * thickness / 2;
  const ny = (point.dx / length) * thickness / 2;
  return <path className="wall-end-cap" d={`M ${point.x - nx} ${point.y - ny} L ${point.x + nx} ${point.y + ny}`} />;
}

function WallAppearance({ wallKind, thickness, color, d, start, end, selected = false, local = false }) {
  const pattern = selected ? "url(#wallHatchSelected)" : "url(#wallHatch)";
  return (
    <g className={`wall-appearance wall-${wallKind} ${selected ? "is-selected" : ""} ${local ? "wall-local-appearance" : ""}`} style={{ "--wall-color": color || "#4f514f" }}>
      {wallKind === "fixed" ? (
        <>
          <path className="wall-solid-outline" d={d} strokeWidth={thickness} />
          <path className="wall-solid-hatch" d={d} strokeWidth={Math.max(1, thickness - 2)} stroke={pattern} />
        </>
      ) : (
        <>
          <path className="wall-mobile-outer" d={d} strokeWidth={thickness} />
          <path className="wall-mobile-inner" d={d} strokeWidth={Math.max(1, thickness - 3)} />
        </>
      )}
      {start && <WallEndCap point={start} thickness={thickness} />}
      {end && <WallEndCap point={end} thickness={thickness} />}
    </g>
  );
}

function WallGraphic({ wall, selected, showHandles, showBody, draft = false, freeStart = false, freeEnd = false, onPointerDown, onHandleDown, onContinue }) {
  const center = wallCenter(wall);
  const path = wallPath(wall);
  const length = wallLength(wall);
  return (
    <g className={`wall-object wall-${wall.wallKind} ${selected ? "is-selected" : ""} ${draft ? "is-draft" : ""}`}>
      <path
        className="wall-hit"
        d={path}
        strokeWidth={Math.max(28, wall.thickness + 16)}
        onPointerDown={draft ? undefined : (event) => onPointerDown(event, wall)}
      />
      {showBody && <WallAppearance wallKind={wall.wallKind} thickness={wall.thickness} color={wall.color} d={path} selected={selected} local />}
      <text className="wall-length" x={center.x} y={center.y + wall.thickness / 2 + 22}>{(length / 100).toFixed(2)} m</text>
      {draft && <circle className="draft-wall-node" cx={wall.x2} cy={wall.y2} r="6" />}
      {wall.locked && <text className="wall-lock" x={center.x} y={center.y - wall.thickness / 2 - 12}>BLOQUEADO</text>}
      {showHandles && !wall.locked && (
        <g className="wall-handles">
          <path className="control-guide" d={`M ${wall.x1} ${wall.y1} L ${wall.controlX} ${wall.controlY} L ${wall.x2} ${wall.y2}`} />
          <circle
            cx={wall.x1}
            cy={wall.y1}
            r="7"
            className={freeStart ? "free-wall-node" : ""}
            onDoubleClick={freeStart ? (event) => onContinue(event, wall, "start") : undefined}
            onPointerDown={(event) => onHandleDown(event, wall, "wall-start")}
          />
          <circle cx={wall.controlX} cy={wall.controlY} r="7" className="curve-handle" onPointerDown={(event) => onHandleDown(event, wall, "wall-control")} />
          <circle
            cx={wall.x2}
            cy={wall.y2}
            r="7"
            className={freeEnd ? "free-wall-node" : ""}
            onDoubleClick={freeEnd ? (event) => onContinue(event, wall, "end") : undefined}
            onPointerDown={(event) => onHandleDown(event, wall, "wall-end")}
          />
        </g>
      )}
    </g>
  );
}

function StandardObject({ object, selected, onPointerDown }) {
  return (
    <g
      className={`canvas-object ${selected ? "is-selected" : ""} type-${object.type}`}
      style={{ "--object-color": object.color || "#111111" }}
      transform={`translate(${object.x} ${object.y}) rotate(${object.rotation || 0})`}
      onPointerDown={(event) => onPointerDown(event, object)}
    >
      {selected && (object.type === "person"
        ? <circle className="selection-box person-selection-ring" r={Math.max(object.width, object.height) / 2 + 14} />
        : <rect className="selection-box" x={-object.width / 2 - 11} y={-object.height / 2 - 11} width={object.width + 22} height={object.height + 22} rx="9" />)}
      <ObjectShape object={object} />
    </g>
  );
}

function EditableName({ object, onUpdate }) {
  return (
    <foreignObject
      className="object-name-foreign"
      x={object.x - 70}
      y={object.y + object.height / 2 + 14}
      width="140"
      height="30"
    >
      <input
        aria-label={`Nombre de ${object.type}`}
        value={object.name}
        onPointerDown={(event) => event.stopPropagation()}
        onChange={(event) => onUpdate(object.id, { name: event.target.value, label: event.target.value })}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
      />
    </foreignObject>
  );
}

function CornerButton({ point, title, className = "", disabled = false, onClick, children }) {
  return (
    <foreignObject className="selection-control-foreign" x={point.x - 12} y={point.y - 12} width="24" height="24">
      <button
        type="button"
        className={className}
        title={title}
        disabled={disabled}
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.stopPropagation();
          onClick();
        }}
      >
        {children}
      </button>
    </foreignObject>
  );
}

function visibilityIsActive(object) {
  if (object.type === "camera") return object.fieldOfViewVisible;
  if (object.type === "light") return object.lightBeamVisible;
  if (object.type === "door") return true;
  if (object.type === "window") return true;
  return object.lookDirectionVisible || object.movementArrowVisible;
}

function SelectionControls({ object, deleteConfirm, onDeleteConfirm, onUpdate, onDuplicate, onDelete }) {
  const center = { x: object.x, y: object.y };
  const rotation = object.rotation || 0;
  let topLeft;
  let topRight;
  let bottomLeft;
  let bottomRight;
  if (object.type === "person") {
    const radius = Math.max(object.width, object.height) / 2 + 14;
    const pointAt = (degrees) => ({
      x: object.x + Math.cos((degrees + rotation) * Math.PI / 180) * radius,
      y: object.y + Math.sin((degrees + rotation) * Math.PI / 180) * radius,
    });
    topLeft = pointAt(-135);
    topRight = pointAt(-45);
    bottomLeft = pointAt(135);
    bottomRight = pointAt(45);
  } else {
    const halfWidth = object.width / 2 + 11;
    const halfHeight = object.height / 2 + 11;
    topLeft = rotatePoint({ x: object.x - halfWidth, y: object.y - halfHeight }, center, rotation);
    topRight = rotatePoint({ x: object.x + halfWidth, y: object.y - halfHeight }, center, rotation);
    bottomLeft = rotatePoint({ x: object.x - halfWidth, y: object.y + halfHeight }, center, rotation);
    bottomRight = rotatePoint({ x: object.x + halfWidth, y: object.y + halfHeight }, center, rotation);
  }
  const visible = visibilityIsActive(object);

  const toggleVisibility = () => {
    if (object.type === "camera") {
      onUpdate(object.id, { fieldOfViewVisible: !object.fieldOfViewVisible });
    } else if (object.type === "light") {
      onUpdate(object.id, { lightBeamVisible: !object.lightBeamVisible });
    } else if (object.type === "door") {
      onUpdate(object.id, { swingDirection: object.swingDirection === "out" ? "in" : "out" });
    } else if (object.type === "window") {
      const nextKind = object.windowKind === "sliding" ? "fixed" : object.windowKind === "fixed" ? "casement" : "sliding";
      onUpdate(object.id, { windowKind: nextKind });
    } else {
      const next = !visible;
      onUpdate(object.id, { lookDirectionVisible: next, movementArrowVisible: next });
    }
  };

  return (
    <g className="selection-controls">
      <CornerButton point={topLeft} title={object.locked ? "Desbloquear" : "Bloquear"} onClick={() => onUpdate(object.id, { locked: !object.locked })}>
        {object.locked ? <Unlock size={13} /> : <Lock size={13} />}
      </CornerButton>
      <CornerButton point={topRight} title="Eliminar" className="delete-corner" disabled={object.locked} onClick={() => onDeleteConfirm(object.id)}>
        <X size={14} />
      </CornerButton>
      <CornerButton point={bottomLeft} title="Duplicar" onClick={() => onDuplicate(object.id)}>
        <Copy size={13} />
      </CornerButton>
      <CornerButton point={bottomRight} title={object.type === "door" ? "Cambiar apertura dentro / fuera" : object.type === "window" ? "Cambiar tipo de ventana" : visible ? "Ocultar dirección" : "Mostrar dirección"} onClick={toggleVisibility}>
        {object.type === "door" || object.type === "window" ? <RotateCw size={13} /> : visible ? <Eye size={13} /> : <EyeOff size={13} />}
      </CornerButton>
      {deleteConfirm && (
        <foreignObject className="delete-confirm-foreign" x={topRight.x + 10} y={topRight.y - 15} width="128" height="45">
          <div className="delete-confirm" onPointerDown={(event) => event.stopPropagation()}>
            <span>¿Eliminar?</span>
            <button type="button" onClick={() => onDelete(object.id)}>Sí</button>
            <button type="button" onClick={() => onDeleteConfirm(null)}>No</button>
          </div>
        </foreignObject>
      )}
    </g>
  );
}

function cameraLinkPoint(camera) {
  const center = { x: camera.x, y: camera.y };
  return rotatePoint({
    x: camera.x - camera.width / 2 - 18,
    y: camera.y,
  }, center, camera.rotation || 0);
}

function trackingEndpoint(camera, target) {
  const linkPoint = cameraLinkPoint(camera);
  const targetRadius = Math.max(target.width, target.height) / 2;
  const distance = Math.hypot(target.x - linkPoint.x, target.y - linkPoint.y);
  if (distance <= targetRadius) return { linkPoint, targetPoint: target };
  return {
    linkPoint,
    targetPoint: {
      x: target.x - ((target.x - linkPoint.x) / distance) * targetRadius,
      y: target.y - ((target.y - linkPoint.y) / distance) * targetRadius,
    },
  };
}

function CameraTrackingLine({ camera, target, selected }) {
  const { linkPoint, targetPoint } = trackingEndpoint(camera, target);
  return (
    <path
      className={`camera-tracking-line persistent ${selected ? "is-selected" : ""}`}
      d={`M ${linkPoint.x} ${linkPoint.y} L ${targetPoint.x} ${targetPoint.y}`}
    />
  );
}

function CameraTrackingControl({ camera, target, previewPoint, onHandleDown }) {
  const linkPoint = cameraLinkPoint(camera);
  return (
    <g className={`camera-tracking-control ${target ? "is-linked" : ""}`}>
      {previewPoint && (
        <path
          className="camera-tracking-line preview"
          d={`M ${linkPoint.x} ${linkPoint.y} L ${previewPoint.x} ${previewPoint.y}`}
        />
      )}
      <g
        className="camera-link-handle"
        transform={`translate(${linkPoint.x} ${linkPoint.y}) rotate(${camera.rotation || 0})`}
        onPointerDown={(event) => onHandleDown(event, camera, "camera-link")}
      >
        <circle r="12" />
        <path d="M 7 -7 L -8 0 L 7 7 Z" />
      </g>
    </g>
  );
}

function StandardControls({ object, onHandleDown }) {
  if (object.locked) return null;
  const angle = (object.rotation || 0) * Math.PI / 180;
  const rotationRadius = 68;
  const rotateX = object.x + Math.cos(angle - Math.PI / 2) * rotationRadius;
  const rotateY = object.y + Math.sin(angle - Math.PI / 2) * rotationRadius;
  const direction = object.type === "camera" ? angle + Math.PI : angle;
  const distance = object.type === "camera" ? object.fieldOfViewDistance : object.lightBeamDistance;
  const beamX = object.x + Math.cos(direction) * distance;
  const beamY = object.y + Math.sin(direction) * distance;
  const beamAngle = object.type === "camera" ? object.fieldOfViewAngle : object.lightBeamAngle;
  const sideDirection = direction - beamAngle * Math.PI / 360;
  const angleX = object.x + Math.cos(sideDirection) * distance;
  const angleY = object.y + Math.sin(sideDirection) * distance;
  const beamVisible = object.type === "camera"
    ? object.fieldOfViewVisible
    : object.type === "light"
      ? object.lightBeamVisible
      : false;

  return (
    <g className="object-handles">
      {!(object.type === "camera" && object.trackingTargetId) && (
        <>
          <path className="control-guide" d={`M ${object.x} ${object.y} L ${rotateX} ${rotateY}`} />
          <circle cx={rotateX} cy={rotateY} r="7" onPointerDown={(event) => onHandleDown(event, object, "rotate")} />
          <RotateCw x={rotateX - 4} y={rotateY - 4} size={8} pointerEvents="none" />
        </>
      )}
      {(object.type === "camera" || object.type === "light") && beamVisible && (
        <>
          <circle cx={beamX} cy={beamY} r="7" onPointerDown={(event) => onHandleDown(event, object, "beam-distance")} />
          <circle cx={angleX} cy={angleY} r="6" className="secondary-handle" onPointerDown={(event) => onHandleDown(event, object, "beam-angle")} />
        </>
      )}
    </g>
  );
}

export default function EditorCanvas({
  objects,
  selectedId,
  selectedIds,
  tool,
  viewport,
  showGrid,
  snapToGrid,
  spacePressed,
  canvasRef,
  onViewport,
  onTool,
  onSelectionChange,
  onUpdate,
  onUpdateMany,
  onAddObject,
  onAddWall,
  onSplitWall,
  onDuplicate,
  onDelete,
  onFit,
  onInteractionStart,
  onInteractionEnd,
}) {
  const containerRef = useRef(null);
  const dragRef = useRef(null);
  const [size, setSize] = useState({ width: 900, height: 600 });
  const [draftWall, setDraftWall] = useState(null);
  const [chainStart, setChainStart] = useState(null);
  const [drawingPathId, setDrawingPathId] = useState(null);
  const [drawingWallStyle, setDrawingWallStyle] = useState(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  const [linkPreview, setLinkPreview] = useState(null);
  const [marquee, setMarquee] = useState(null);
  const selected = objects.find((object) => object.id === selectedId);
  const multiSelection = selectedIds.length > 1;
  const isWallDrawingTool = tool === "wall-fixed" || tool === "wall-mobile";
  const viewBox = useMemo(() => {
    const width = size.width / viewport.zoom;
    const height = size.height / viewport.zoom;
    return {
      x: viewport.centerX - width / 2,
      y: viewport.centerY - height / 2,
      width,
      height,
    };
  }, [size, viewport]);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    if (containerRef.current) observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isWallDrawingTool) {
      setDraftWall(null);
      setChainStart(null);
      setDrawingPathId(null);
      setDrawingWallStyle(null);
    }
  }, [isWallDrawingTool]);

  useEffect(() => {
    setDeleteConfirmId(null);
    setLinkPreview(null);
  }, [selectedId]);

  useEffect(() => {
    const finishDrawing = (event) => {
      if (event.key === "Escape" && isWallDrawingTool) {
        setDraftWall(null);
        setChainStart(null);
        setDrawingPathId(null);
        setDrawingWallStyle(null);
        dragRef.current = null;
        onTool("select");
      }
      if (event.key === "Enter" && isWallDrawingTool) {
        setDraftWall(null);
        setChainStart(null);
        setDrawingPathId(null);
        setDrawingWallStyle(null);
        dragRef.current = null;
        onTool("select");
      }
    };
    window.addEventListener("keydown", finishDrawing);
    return () => window.removeEventListener("keydown", finishDrawing);
  }, [isWallDrawingTool, onTool]);

  const pointFromClient = (clientX, clientY) => {
    const svg = canvasRef.current;
    const point = svg.createSVGPoint();
    point.x = clientX;
    point.y = clientY;
    return point.matrixTransform(svg.getScreenCTM().inverse());
  };

  const adjustedPoint = (point, excludeId) => snapToGrid ? snapPoint(point, objects, GRID_SIZE, 12 / viewport.zoom, excludeId) : point;
  const joinedWallPoint = (point, excludeIds = []) => (
    snapWallNode(point, objects, 16 / viewport.zoom, excludeIds)
    ?? adjustedPoint(point, excludeIds[0])
  );
  const wallCursorPoint = (event) => {
    const raw = pointFromClient(event.clientX, event.clientY);
    const constrained = event.shiftKey && chainStart ? constrainPointToAngles(chainStart, raw) : raw;
    return joinedWallPoint(constrained);
  };

  const handleWheel = (event) => {
    event.preventDefault();
    const before = pointFromClient(event.clientX, event.clientY);
    const factor = Math.exp(-event.deltaY * 0.0015);
    const zoom = clamp(viewport.zoom * factor, 0.1, 4);
    const bounds = canvasRef.current.getBoundingClientRect();
    const screenX = event.clientX - bounds.left;
    const screenY = event.clientY - bounds.top;
    const width = bounds.width / zoom;
    const height = bounds.height / zoom;
    const centerX = before.x - (screenX / bounds.width - 0.5) * width;
    const centerY = before.y - (screenY / bounds.height - 0.5) * height;
    onViewport({ centerX, centerY, zoom });
  };

  const startObjectInteraction = (event, object) => {
    if (tool === "pan" || spacePressed || event.button === 1) return;
    event.stopPropagation();
    if (tool === "wall-split") {
      if (object.type === "wall" && !object.locked) {
        onSplitWall(object.id, pointFromClient(event.clientX, event.clientY));
      }
      return;
    }
    const relatedIds = object.groupId
      ? objects.filter((item) => item.groupId === object.groupId).map((item) => item.id)
      : [object.id];
    if (event.shiftKey) {
      const allSelected = relatedIds.every((id) => selectedIds.includes(id));
      onSelectionChange(allSelected
        ? selectedIds.filter((id) => !relatedIds.includes(id))
        : [...selectedIds, ...relatedIds]);
      return;
    }
    const activeIds = selectedIds.includes(object.id) ? selectedIds : relatedIds;
    const movementIds = object.type === "wall" && activeIds.length === 1
      ? wallNetworkIds(objects, object.id)
      : activeIds;
    onSelectionChange(activeIds);
    if (object.locked) return;
    onInteractionStart();
    const point = pointFromClient(event.clientX, event.clientY);
    const originals = objects.filter((item) => movementIds.includes(item.id) && !item.locked);
    dragRef.current = { kind: "move-selection", id: object.id, start: point, originals };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const startHandleInteraction = (event, object, kind) => {
    event.stopPropagation();
    onInteractionStart();
    const point = pointFromClient(event.clientX, event.clientY);
    dragRef.current = {
      kind,
      id: object.id,
      start: point,
      original: object,
      wallObjects: kind.startsWith("wall-") ? objects : null,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const continueWallFromEndpoint = (event, wall, side) => {
    event.preventDefault();
    event.stopPropagation();
    dragRef.current = null;
    const point = side === "start" ? { x: wall.x1, y: wall.y1 } : { x: wall.x2, y: wall.y2 };
    setChainStart(point);
    setDrawingPathId(wall.pathId ?? crypto.randomUUID());
    setDrawingWallStyle({ thickness: wall.thickness, color: wall.color });
    setDraftWall(null);
    onSelectionChange([wall.id]);
    onTool(wall.wallKind === "mobile" ? "wall-mobile" : "wall-fixed");
  };

  const handlePointerDown = (event) => {
    if (event.button === 1 || tool === "pan" || (event.button === 0 && spacePressed)) {
      event.preventDefault();
      dragRef.current = {
        kind: "pan",
        clientX: event.clientX,
        clientY: event.clientY,
        viewport,
      };
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }

    if (tool === "wall-fixed" || tool === "wall-mobile") {
      if (event.button !== 0) return;
      event.preventDefault();
      const wallKind = tool === "wall-mobile" ? "mobile" : "fixed";
      const point = wallCursorPoint(event);
      if (!chainStart) {
        setChainStart(point);
        setDrawingPathId(crypto.randomUUID());
        setDrawingWallStyle(null);
        setDraftWall(null);
        return;
      }
      const finalWall = createWall(wallKind, {
        id: "draft",
        name: "",
        pathId: drawingPathId,
        x1: chainStart.x,
        y1: chainStart.y,
        x2: point.x,
        y2: point.y,
        controlX: (chainStart.x + point.x) / 2,
        controlY: (chainStart.y + point.y) / 2,
        ...drawingWallStyle,
      });
      if (Math.hypot(finalWall.x2 - finalWall.x1, finalWall.y2 - finalWall.y1) >= 10) {
        const name = nextAutomaticName(objects, "wall", wallKind);
        onAddWall({ ...finalWall, id: crypto.randomUUID(), name, label: name, pathId: drawingPathId });
        setChainStart({ x: finalWall.x2, y: finalWall.y2 });
      }
      setDraftWall(null);
      return;
    }

    if (event.button !== 0) return;
    setDeleteConfirmId(null);
    if (tool === "select") {
      const point = pointFromClient(event.clientX, event.clientY);
      dragRef.current = { kind: "marquee", start: point, additive: event.shiftKey };
      setMarquee({ x1: point.x, y1: point.y, x2: point.x, y2: point.y });
      event.currentTarget.setPointerCapture(event.pointerId);
      if (!event.shiftKey) onSelectionChange([]);
      return;
    }
    onSelectionChange([]);
  };

  const handlePointerMove = (event) => {
    const drag = dragRef.current;
    if (!drag && isWallDrawingTool && chainStart) {
      const end = wallCursorPoint(event);
      const wallKind = tool === "wall-mobile" ? "mobile" : "fixed";
      setDraftWall(createWall(wallKind, {
        id: "draft",
        name: "",
        pathId: drawingPathId,
        x1: chainStart.x,
        y1: chainStart.y,
        x2: end.x,
        y2: end.y,
        controlX: (chainStart.x + end.x) / 2,
        controlY: (chainStart.y + end.y) / 2,
        ...drawingWallStyle,
      }));
      return;
    }
    if (!drag) return;

    if (drag.kind === "pan") {
      const dx = (event.clientX - drag.clientX) / viewport.zoom;
      const dy = (event.clientY - drag.clientY) / viewport.zoom;
      onViewport({
        ...drag.viewport,
        centerX: drag.viewport.centerX - dx,
        centerY: drag.viewport.centerY - dy,
      });
      return;
    }

    const point = pointFromClient(event.clientX, event.clientY);
    const original = drag.original;
    if (drag.kind === "marquee") {
      setMarquee({ x1: drag.start.x, y1: drag.start.y, x2: point.x, y2: point.y });
      return;
    }
    if (drag.kind === "camera-link") {
      setLinkPreview({ cameraId: original.id, point });
      return;
    }

    if (drag.kind === "move-selection") {
      const dx = point.x - drag.start.x;
      const dy = point.y - drag.start.y;
      onUpdateMany(drag.originals.map((item) => {
        const moved = moveObject(item, dx, dy);
        if (["door", "window"].includes(item.type) && item.wallId && drag.originals.length === 1) {
          const placement = openingPlacementOnNetwork(objects, item.wallId, point, item.width);
          if (placement) return { id: item.id, patch: { ...item, ...placement } };
        }
        return {
          id: item.id,
          patch: ["door", "window"].includes(item.type) ? { ...moved, wallId: null, wallT: null } : moved,
        };
      }));
      return;
    }

    if (drag.kind === "wall-start" || drag.kind === "wall-end") {
      const endpoint = point;
      const isStart = drag.kind === "wall-start";
      onUpdateMany(wallNodeUpdates(drag.wallObjects, original, isStart ? "start" : "end", endpoint));
      return;
    }

    if (drag.kind === "wall-control") {
      onUpdate(original.id, { controlX: point.x, controlY: point.y });
      return;
    }

    const center = { x: original.x, y: original.y };
    const pointerAngle = Math.atan2(point.y - center.y, point.x - center.x) * 180 / Math.PI;
    if (drag.kind === "rotate") {
      onUpdate(original.id, { rotation: pointerAngle + 90 });
      return;
    }

    const directionOffset = original.type === "camera" ? 180 : 0;
    const directionAngle = (original.rotation + directionOffset) * Math.PI / 180;
    if (drag.kind === "beam-distance") {
      const distance = Math.max(40, (point.x - center.x) * Math.cos(directionAngle) + (point.y - center.y) * Math.sin(directionAngle));
      onUpdate(original.id, original.type === "camera" ? { fieldOfViewDistance: Math.round(distance) } : { lightBeamDistance: Math.round(distance) });
      return;
    }

    if (drag.kind === "beam-angle") {
      let difference = Math.abs(pointerAngle - (original.rotation + directionOffset));
      difference = Math.min(difference, 360 - difference);
      const angle = clamp(Math.round(difference * 2), 10, 140);
      onUpdate(original.id, original.type === "camera" ? { fieldOfViewAngle: angle } : { lightBeamAngle: angle });
    }
  };

  const handlePointerUp = (event) => {
    const drag = dragRef.current;
    if (drag?.kind === "marquee") {
      const point = pointFromClient(event.clientX, event.clientY);
      const minX = Math.min(drag.start.x, point.x);
      const minY = Math.min(drag.start.y, point.y);
      const maxX = Math.max(drag.start.x, point.x);
      const maxY = Math.max(drag.start.y, point.y);
      const enclosed = objects.filter((object) => {
        const bounds = object.type === "wall" ? objectBounds(object) : {
          minX: object.x - object.width / 2 - 12,
          minY: object.y - object.height / 2 - 12,
          maxX: object.x + object.width / 2 + 12,
          maxY: object.y + object.height / 2 + 12,
        };
        return bounds.minX >= minX && bounds.maxX <= maxX && bounds.minY >= minY && bounds.maxY <= maxY;
      }).map((object) => object.id);
      onSelectionChange(drag.additive ? [...selectedIds, ...enclosed] : enclosed);
      setMarquee(null);
    }
    if (drag?.kind === "move-selection") {
      const point = pointFromClient(event.clientX, event.clientY);
      const attachedOpening = drag.originals.length === 1
        && ["door", "window"].includes(drag.originals[0].type)
        && drag.originals[0].wallId
        ? drag.originals[0]
        : null;
      if (attachedOpening) {
        const placement = openingPlacementOnNetwork(objects, attachedOpening.wallId, point, attachedOpening.width);
        if (placement) onUpdateMany([{ id: attachedOpening.id, patch: { ...attachedOpening, ...placement } }]);
      } else {
      const movedItems = drag.originals.map((item) => moveObject(item, point.x - drag.start.x, point.y - drag.start.y));
      let snapDx = 0;
      let snapDy = 0;
      if (snapToGrid && movedItems.length) {
        const anchor = movedItems[0];
        const anchorPoint = anchor.type === "wall" ? { x: anchor.x1, y: anchor.y1 } : { x: anchor.x, y: anchor.y };
        const snapped = adjustedPoint(anchorPoint, anchor.id);
        snapDx = snapped.x - anchorPoint.x;
        snapDy = snapped.y - anchorPoint.y;
      }
      onUpdateMany(movedItems.map((item) => {
        const moved = moveObject(item, snapDx, snapDy);
        if (!["door", "window"].includes(moved.type) || movedItems.length !== 1) return { id: item.id, patch: moved };
        const placement = doorPlacementOnWall(objects.filter((object) => object.id !== moved.id), moved, 45 / viewport.zoom);
        return {
          id: item.id,
          patch: placement
            ? { ...moved, x: placement.x, y: placement.y, rotation: placement.rotation, wallId: placement.wallId, wallT: placement.wallT, wallThickness: placement.wallThickness }
            : { ...moved, wallId: null, wallT: null },
        };
      }));
      }
    }
    if (drag?.kind === "wall-start" || drag?.kind === "wall-end") {
      const rawEndpoint = pointFromClient(event.clientX, event.clientY);
      const connectedIds = wallNetworkIds(drag.wallObjects, drag.original.id);
      const endpoint = joinedWallPoint(rawEndpoint, connectedIds);
      const isStart = drag.kind === "wall-start";
      onUpdateMany(wallNodeUpdates(drag.wallObjects, drag.original, isStart ? "start" : "end", endpoint));
    }
    if (drag?.kind === "camera-link") {
      const point = pointFromClient(event.clientX, event.clientY);
      const moved = Math.hypot(point.x - drag.start.x, point.y - drag.start.y);
      if (moved < 8 / viewport.zoom && drag.original.trackingTargetId) {
        onUpdate(drag.original.id, { trackingTargetId: null });
      } else {
        const threshold = 38 / viewport.zoom;
        const target = objects
          .filter((object) => object.type === "person")
          .map((person) => ({ person, distance: Math.hypot(person.x - point.x, person.y - point.y) }))
          .filter(({ distance }) => distance <= threshold)
          .sort((left, right) => left.distance - right.distance)[0]?.person;
        if (target) onUpdate(drag.original.id, { trackingTargetId: target.id });
      }
      setLinkPreview(null);
    }
    dragRef.current = null;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
    if (drag && !["pan", "marquee"].includes(drag.kind)) onInteractionEnd();
  };

  const handleDrop = (event) => {
    event.preventDefault();
    const payload = event.dataTransfer.getData("application/x-planta-object") || event.dataTransfer.getData("text/plain");
    const [type, variant] = payload.split(":");
    if (!["camera", "person", "light", "door", "window"].includes(type)) return;
    const point = adjustedPoint(pointFromClient(event.clientX, event.clientY));
    onAddObject(type, point, type === "window" ? { windowKind: variant || "sliding" } : {});
  };

  const cursorMode = dragRef.current?.kind === "pan" || tool === "pan" || spacePressed
    ? "is-panning"
    : tool === "wall-split"
      ? "is-splitting"
      : isWallDrawingTool
        ? "is-drawing"
        : "";
  const renderObjects = draftWall ? [...objects, draftWall] : objects;
  const wallRuns = useMemo(
    () => buildWallRuns(objects.filter((object) => object.type === "wall")),
    [objects],
  );

  return (
    <main className="canvas-wrap">
      <div className="canvas-tools">
        <button className={tool === "select" ? "active" : ""} onClick={() => onTool("select")}>Selección</button>
        <button className={tool === "pan" ? "active" : ""} onClick={() => onTool("pan")}>Mover lienzo</button>
        <span />
        <button onClick={onFit}><Maximize2 size={15} /> Encuadrar</button>
      </div>
      <div
        ref={containerRef}
        className={`infinite-canvas ${cursorMode}`}
        onContextMenu={(event) => {
          if (tool.startsWith("wall")) event.preventDefault();
        }}
        onDragOver={(event) => event.preventDefault()}
        onDrop={handleDrop}
      >
        {isWallDrawingTool && (
          <div className="wall-drawing-guide">
            <strong>Trazando muro</strong>
            <span>Clic: fijar nodo · Enter: terminar · Escape: cancelar · Shift: 45°</span>
          </div>
        )}
        <svg
          ref={canvasRef}
          className="drawing-canvas"
          viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`}
          onWheel={handleWheel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <defs>
            <pattern id="minorGrid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" className="grid-minor" />
            </pattern>
            <pattern id="majorGrid" width="100" height="100" patternUnits="userSpaceOnUse">
              <rect width="100" height="100" fill="url(#minorGrid)" />
              <path d="M 100 0 L 0 0 0 100" className="grid-major" />
            </pattern>
            <pattern id="wallHatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="9" height="9" className="wall-hatch-background" />
              <path d="M 0 0 V9" className="wall-hatch-line" />
            </pattern>
            <pattern id="wallHatchSelected" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="9" height="9" className="wall-hatch-background" />
              <path d="M 0 0 V9" className="wall-hatch-line-selected" />
            </pattern>
          </defs>
          <rect
            className="canvas-background"
            x={viewBox.x}
            y={viewBox.y}
            width={viewBox.width}
            height={viewBox.height}
            fill={showGrid ? "url(#majorGrid)" : "#faf8f3"}
          />
          <g id="export-world">
            {wallRuns.map((run) => (
              <WallAppearance
                key={`run-${run.id}`}
                wallKind={run.wallKind}
                thickness={run.thickness}
                color={run.color}
                d={run.d}
                start={run.start}
                end={run.end}
              />
            ))}
            {objects.filter((camera) => camera.type === "camera" && camera.trackingTargetId).map((camera) => {
              const target = objects.find((object) => object.id === camera.trackingTargetId && object.type === "person");
              return target ? <CameraTrackingLine key={`tracking-${camera.id}`} camera={camera} target={target} selected={camera.id === selectedId} /> : null;
            })}
            {renderObjects.map((object) => object.type === "wall" ? (
              <WallGraphic
                key={object.id}
                wall={object}
                selected={selectedIds.includes(object.id)}
                showHandles={!multiSelection && object.id === selectedId}
                showBody={object.id === "draft" || selectedIds.includes(object.id)}
                draft={object.id === "draft"}
                freeStart={object.id !== "draft" && isFreeWallEndpoint(objects, object, "start")}
                freeEnd={object.id !== "draft" && isFreeWallEndpoint(objects, object, "end")}
                onPointerDown={startObjectInteraction}
                onHandleDown={startHandleInteraction}
                onContinue={continueWallFromEndpoint}
              />
            ) : (
              <StandardObject key={object.id} object={object} selected={selectedIds.includes(object.id)} onPointerDown={startObjectInteraction} />
            ))}
            {objects.filter((object) => object.type !== "wall").map((object) => (
              <React.Fragment key={`name-${object.id}`}>
                <text className="export-object-name" x={object.x} y={object.y + object.height / 2 + 27}>{object.name}</text>
                <EditableName object={object} onUpdate={onUpdate} />
              </React.Fragment>
            ))}
            {selected && !multiSelection && selected.type !== "wall" && (
              <>
                <StandardControls object={selected} onHandleDown={startHandleInteraction} />
                {selected.type === "camera" && (
                  <CameraTrackingControl
                    camera={selected}
                    target={objects.find((object) => object.id === selected.trackingTargetId && object.type === "person")}
                    previewPoint={linkPreview?.cameraId === selected.id ? linkPreview.point : null}
                    onHandleDown={startHandleInteraction}
                  />
                )}
                <SelectionControls
                  object={selected}
                  deleteConfirm={deleteConfirmId === selected.id}
                  onDeleteConfirm={setDeleteConfirmId}
                  onUpdate={onUpdate}
                  onDuplicate={onDuplicate}
                  onDelete={(id) => {
                    setDeleteConfirmId(null);
                    onDelete(id);
                  }}
                />
              </>
            )}
            {marquee && (
              <rect
                className="marquee-selection"
                x={Math.min(marquee.x1, marquee.x2)}
                y={Math.min(marquee.y1, marquee.y2)}
                width={Math.abs(marquee.x2 - marquee.x1)}
                height={Math.abs(marquee.y2 - marquee.y1)}
              />
            )}
          </g>
        </svg>
        {!objects.length && !draftWall && (
          <div className="empty-canvas-message">
            <strong>Planta vacía</strong>
            <span>Añade elementos desde la biblioteca o dibuja un muro.</span>
          </div>
        )}
      </div>
    </main>
  );
}

export function viewportForContent(objects, size) {
  const bounds = contentBounds(objects);
  const zoom = objects.length
    ? clamp(Math.min(size.width / bounds.width, size.height / bounds.height) * 0.88, 0.1, 2)
    : 1;
  return {
    centerX: (bounds.minX + bounds.maxX) / 2,
    centerY: (bounds.minY + bounds.maxY) / 2,
    zoom,
  };
}
