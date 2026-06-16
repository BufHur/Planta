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
import { spatialHandles } from "./timeline";
import lightActivePng from "./assets/planta-iluminacion-foco-activo.png";
import lightDefaultPng from "./assets/planta-iluminacion-foco-defecto.png";
import cameraActivePng from "./assets/planta-camara-activo.png";
import cameraDefaultPng from "./assets/planta-camara-defecto.png";
import personActivePng from "./assets/planta-personaje-activo.png";
import personDefaultPng from "./assets/planta-personaje-defecto.png";
import chairPng from "./assets/atrezo-silla.png";
import squareTablePng from "./assets/atrezo-mesa-cuadrada.png";
import rectangularTablePng from "./assets/atrezo-mesa-rectangular.png";
import roundTablePng from "./assets/atrezo-mesa-redonda.png";
import ovalTablePng from "./assets/atrezo-mesa-ovalada.png";
import sofaSvg from "./assets/prop-sofa.svg";
import bedSvg from "./assets/prop-bed.svg";
import wardrobeSvg from "./assets/prop-wardrobe.svg";
import carSvg from "./assets/prop-car.svg";
import bicycleSvg from "./assets/prop-bicycle.svg";
import suitcaseSvg from "./assets/prop-suitcase.svg";
import crateSvg from "./assets/prop-crate.svg";
import laptopSvg from "./assets/prop-laptop.svg";
import phoneSvg from "./assets/prop-phone.svg";
import bookSvg from "./assets/prop-book.svg";
import cupSvg from "./assets/prop-cup.svg";
import bottleSvg from "./assets/prop-bottle.svg";
import clapperboardSvg from "./assets/prop-clapperboard.svg";
import radioSvg from "./assets/prop-radio.svg";
import monitorSvg from "./assets/prop-monitor.svg";
import floorLampSvg from "./assets/prop-floor-lamp.svg";
import coatRackSvg from "./assets/prop-coat-rack.svg";
import mirrorSvg from "./assets/prop-mirror.svg";
import directorChairSvg from "./assets/prop-director-chair.svg";
import boomMicSvg from "./assets/prop-boom-mic.svg";
import plantSvg from "./assets/prop-plant.svg";

const GRID_SIZE = 20;
// Centro de la flecha direccional medido en el PNG y escalado a los 68 px del icono.
const CAMERA_OPTICAL_Y = 6.6;

function CameraShape({ object, active = false }) {
  const distance = object.fieldOfViewDistance ?? 220;
  const width = Math.tan(((object.fieldOfViewAngle ?? 54) * Math.PI) / 360) * distance;
  return (
    <>
      {object.fieldOfViewVisible && <path className="camera-cone" d={`M -31 ${CAMERA_OPTICAL_Y} L ${-distance} ${CAMERA_OPTICAL_Y - width} L ${-distance} ${CAMERA_OPTICAL_Y + width} Z`} />}
      <image className="camera-png-icon" href={active ? cameraActivePng : cameraDefaultPng} x="-34" y="-34" width="68" height="68" preserveAspectRatio="xMidYMid meet" />
    </>
  );
}

function PersonShape({ object, active = false }) {
  const words = object.name.trim().split(/\s+/).filter(Boolean);
  const fallbackNumber = object.name.match(/\d+/)?.[0];
  const initials = words.length > 1 && !fallbackNumber
    ? `${words[0][0]}${words[1][0]}`.toUpperCase()
    : fallbackNumber
      ? `P${fallbackNumber}`
      : (words[0]?.slice(0, 2) || "P").toUpperCase();
  return (
    <>
      <image className="person-png-icon" href={active ? personActivePng : personDefaultPng} x="-25" y="-25" width="50" height="50" preserveAspectRatio="xMidYMid meet" />
      <g className="person-identity" pointerEvents="none">
        <circle r="9" fill={object.color || "#36586B"} />
        <text x="0" y="0" dy=".34em" textAnchor="middle">{initials}</text>
      </g>
      {object.movementArrowVisible && <path d="M 0 24 V74 M 0 74 L -7 64 M 0 74 L 7 64" className="movement-guide" />}
    </>
  );
}

function LightShape({ object, active = false }) {
  const distance = object.lightBeamDistance ?? 190;
  const width = Math.tan(((object.lightBeamAngle ?? 45) * Math.PI) / 360) * distance;
  return (
    <>
      {object.lightBeamVisible && <path className="light-beam" d={`M 0 31 L ${-width} ${distance} L ${width} ${distance} Z`} />}
      <image
        className="light-png-icon"
        href={active ? lightActivePng : lightDefaultPng}
        x="-31"
        y="-31"
        width="62"
        height="62"
        preserveAspectRatio="xMidYMid meet"
      />
    </>
  );
}

const PROP_IMAGES = {
  chair: chairPng,
  "table-square": squareTablePng,
  "table-rectangular": rectangularTablePng,
  "table-round": roundTablePng,
  "table-oval": ovalTablePng,
  sofa: sofaSvg,
  bed: bedSvg,
  wardrobe: wardrobeSvg,
  car: carSvg,
  bicycle: bicycleSvg,
  suitcase: suitcaseSvg,
  crate: crateSvg,
  laptop: laptopSvg,
  phone: phoneSvg,
  book: bookSvg,
  cup: cupSvg,
  bottle: bottleSvg,
  clapperboard: clapperboardSvg,
  radio: radioSvg,
  monitor: monitorSvg,
  "floor-lamp": floorLampSvg,
  "coat-rack": coatRackSvg,
  mirror: mirrorSvg,
  "director-chair": directorChairSvg,
  "boom-mic": boomMicSvg,
  plant: plantSvg,
};

function PropShape({ object }) {
  return <image className="prop-png-icon" href={PROP_IMAGES[object.propKind] ?? chairPng} x={-object.width / 2} y={-object.height / 2} width={object.width} height={object.height} preserveAspectRatio="xMidYMid meet" />;
}

function VectorShape({ object }) {
  const common = { fill: object.fill, stroke: object.strokeColor, strokeWidth: object.strokeWidth, opacity: object.opacity, vectorEffect: "non-scaling-stroke" };
  if (object.shapeKind === "ellipse") return <ellipse rx={object.width / 2} ry={object.height / 2} {...common} />;
  if (object.shapeKind === "triangle") return <path d={`M 0 ${-object.height / 2} L ${object.width / 2} ${object.height / 2} L ${-object.width / 2} ${object.height / 2} Z`} {...common} />;
  return <rect x={-object.width / 2} y={-object.height / 2} width={object.width} height={object.height} {...common} />;
}

function DrawingShape({ object }) {
  const path = (object.points ?? []).map((point, index) => `${index ? "L" : "M"} ${point.x * object.width} ${point.y * object.height}`).join(" ");
  return (
    <path
      className="freehand-stroke"
      d={path}
      style={{
        fill: "none",
        stroke: object.strokeColor,
        strokeWidth: object.strokeWidth,
        opacity: object.opacity,
      }}
      strokeLinecap="round"
      strokeLinejoin="round"
      vectorEffect="non-scaling-stroke"
    />
  );
}

function TextShape({ object }) {
  return <>
    <rect className="text-hit-area" x={-object.width / 2} y={-object.height / 2} width={object.width} height={object.height} />
    <foreignObject x={-object.width / 2} y={-object.height / 2} width={object.width} height={object.height} pointerEvents="none">
      <div xmlns="http://www.w3.org/1999/xhtml" className="canvas-text-content" style={{ color: object.fill, fontFamily: object.fontFamily, fontSize: `${object.fontSize}px`, textAlign: object.textAlign, opacity: object.opacity }}>{object.text}</div>
    </foreignObject>
  </>;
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
  const frameWidth = Math.min(10, Math.max(6, openingDepth * 0.28));
  const frames = <>
    <rect className="door-frame" x={-halfWidth - frameWidth / 2} y={-openingDepth / 2 - 2} width={frameWidth} height={openingDepth + 4} />
    <rect className="door-frame" x={halfWidth - frameWidth / 2} y={-openingDepth / 2 - 2} width={frameWidth} height={openingDepth + 4} />
  </>;
  if (object.doorKind === "sliding") {
    const railY = openingDepth / 2 + 5;
    return (
      <>
        <rect className="door-opening" x={-halfWidth - 3} y={-openingDepth / 2} width={width + 6} height={openingDepth} />
        {frames}
        <path className="door-leaf" d={`M ${-halfWidth} -3 H 8 M -8 3 H ${halfWidth}`} />
        <path className="door-swing" d={`M ${-halfWidth} ${railY} H ${halfWidth} M ${halfWidth - 10} ${railY - 4} L ${halfWidth} ${railY} L ${halfWidth - 10} ${railY + 4}`} />
      </>
    );
  }
  if (object.doorKind === "double") {
    const leaf = halfWidth;
    return (
      <>
        <rect className="door-opening" x={-halfWidth - 3} y={-openingDepth / 2} width={width + 6} height={openingDepth} />
        {frames}
        <path className="door-swing" d={`M 0 0 Q ${-halfWidth} ${openY / 2} ${-halfWidth} ${swingSign * leaf} M 0 0 Q ${halfWidth} ${openY / 2} ${halfWidth} ${swingSign * leaf}`} />
        <path className="door-leaf" d={`M ${-halfWidth} 0 V ${swingSign * leaf} M ${halfWidth} 0 V ${swingSign * leaf}`} />
        <text className="door-direction-label" x="0" y={swingSign * (leaf + 16)}>{object.swingDirection === "out" ? "AFUERA" : "ADENTRO"}</text>
      </>
    );
  }
  return (
    <>
      <rect className="door-opening" x={-halfWidth - 3} y={-openingDepth / 2} width={width + 6} height={openingDepth} />
      {frames}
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

function ObjectShape({ object, selected = false }) {
  if (object.type === "camera") return <CameraShape object={object} active={selected} />;
  if (object.type === "person") return <PersonShape object={object} active={selected} />;
  if (object.type === "door") return <DoorShape object={object} />;
  if (object.type === "window") return <WindowShape object={object} />;
  if (object.type === "prop") return <PropShape object={object} />;
  if (object.type === "shape") return <VectorShape object={object} />;
  if (object.type === "drawing") return <DrawingShape object={object} />;
  if (object.type === "text") return <TextShape object={object} />;
  return <LightShape object={object} active={selected} />;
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
      <ObjectShape object={object} selected={selected} />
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
  if (["prop", "shape", "drawing", "text"].includes(object.type)) return object.visible !== false;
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
    } else if (["prop", "shape", "drawing", "text"].includes(object.type)) {
      onUpdate(object.id, { visible: object.visible === false });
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

function StandardControls({ object, onHandleDown, rotationOnly = false }) {
  if (object.locked) return null;
  const angle = (object.rotation || 0) * Math.PI / 180;
  const rotationRadius = 68;
  const rotateX = object.x + Math.cos(angle - Math.PI / 2) * rotationRadius;
  const rotateY = object.y + Math.sin(angle - Math.PI / 2) * rotationRadius;
  const direction = object.type === "camera" ? angle + Math.PI : angle + Math.PI / 2;
  const beamOrigin = object.type === "camera"
    ? rotatePoint({ x: object.x, y: object.y + CAMERA_OPTICAL_Y }, { x: object.x, y: object.y }, object.rotation || 0)
    : { x: object.x, y: object.y };
  const distance = object.type === "camera" ? object.fieldOfViewDistance : object.lightBeamDistance;
  const beamX = beamOrigin.x + Math.cos(direction) * distance;
  const beamY = beamOrigin.y + Math.sin(direction) * distance;
  const beamAngle = object.type === "camera" ? object.fieldOfViewAngle : object.lightBeamAngle;
  const sideDirection = direction - beamAngle * Math.PI / 360;
  const angleX = beamOrigin.x + Math.cos(sideDirection) * distance;
  const angleY = beamOrigin.y + Math.sin(sideDirection) * distance;
  const beamVisible = object.type === "camera"
    ? object.fieldOfViewVisible
    : object.type === "light"
      ? object.lightBeamVisible
      : false;
  const doorLeft = object.type === "door"
    ? rotatePoint({ x: object.x - object.width / 2, y: object.y }, { x: object.x, y: object.y }, object.rotation || 0)
    : null;
  const doorRight = object.type === "door"
    ? rotatePoint({ x: object.x + object.width / 2, y: object.y }, { x: object.x, y: object.y }, object.rotation || 0)
    : null;

  return (
    <g className="object-handles">
      {!(object.type === "camera" && object.trackingTargetId) && (
        <>
          <path className="control-guide" d={`M ${object.x} ${object.y} L ${rotateX} ${rotateY}`} />
          <circle cx={rotateX} cy={rotateY} r="7" onPointerDown={(event) => onHandleDown(event, object, "rotate")} />
          <RotateCw x={rotateX - 4} y={rotateY - 4} size={8} pointerEvents="none" />
        </>
      )}
      {!rotationOnly && (object.type === "camera" || object.type === "light") && beamVisible && (
        <>
          <circle cx={beamX} cy={beamY} r="7" onPointerDown={(event) => onHandleDown(event, object, "beam-distance")} />
          <circle cx={angleX} cy={angleY} r="6" className="secondary-handle" onPointerDown={(event) => onHandleDown(event, object, "beam-angle")} />
        </>
      )}
      {!rotationOnly && ["shape", "drawing", "text"].includes(object.type) && (
        <circle cx={object.x + object.width / 2 + 11} cy={object.y + object.height / 2 + 11} r="7" className="resize-handle" onPointerDown={(event) => onHandleDown(event, object, "resize")} />
      )}
      {!rotationOnly && object.type === "door" && (
        <>
          <circle cx={doorLeft.x} cy={doorLeft.y} r="7" className="door-resize-handle" onPointerDown={(event) => onHandleDown(event, object, "door-resize")} />
          <circle cx={doorRight.x} cy={doorRight.y} r="7" className="door-resize-handle" onPointerDown={(event) => onHandleDown(event, object, "door-resize")} />
        </>
      )}
    </g>
  );
}

function AnimationPaths({ objects, timeline, selectedId, selectedKeyframe, onNodeDown, onHandleDown }) {
  return <g className="animation-paths">{Object.entries(timeline?.tracks ?? {}).map(([objectId, frames]) => {
    const object = objects.find((item) => item.id === objectId);
    const points = frames.filter((frame) => Number.isFinite(frame.values?.x) && Number.isFinite(frame.values?.y));
    if (!object || !points.length) return null;
    const selected = objectId === selectedId;
    const path = points.slice(1).reduce((value, frame, index) => {
      const previous = points[index];
      const a = spatialHandles(points, index);
      const b = spatialHandles(points, index + 1);
      return `${value} C ${a.outX} ${a.outY}, ${b.inX} ${b.inY}, ${frame.values.x} ${frame.values.y}`;
    }, `M ${points[0].values.x} ${points[0].values.y}`);
    return <g key={objectId} className={`animation-path ${selected ? "is-selected" : ""}`}>
      {points.length > 1 && <path className="animation-curve" d={path} />}
      {selected && points.map((frame, index) => {
        const handles = spatialHandles(points, index);
        const active = selectedKeyframe?.objectId === objectId
          && selectedKeyframe?.keyframeId === frame.id
          && (!selectedKeyframe.channel || selectedKeyframe.channel === "position");
        return <React.Fragment key={frame.id}>
          {active && <g className="animation-bezier-handles">
            <path d={`M ${handles.inX} ${handles.inY} L ${frame.values.x} ${frame.values.y} L ${handles.outX} ${handles.outY}`} />
            <circle className="animation-hit-area" cx={handles.inX} cy={handles.inY} r="12" onPointerDown={(event) => onHandleDown(event, objectId, frame, "in", handles)} />
            <circle cx={handles.inX} cy={handles.inY} r="6" pointerEvents="none" />
            <circle className="animation-hit-area" cx={handles.outX} cy={handles.outY} r="12" onPointerDown={(event) => onHandleDown(event, objectId, frame, "out", handles)} />
            <circle cx={handles.outX} cy={handles.outY} r="6" pointerEvents="none" />
          </g>}
          <g className={`animation-keyframe-node ${active ? "selected" : ""}`} transform={`translate(${frame.values.x} ${frame.values.y})`} onPointerDown={(event) => onNodeDown(event, objectId, frame, handles)}>
            <circle className="animation-hit-area" r="14" />
            <circle r="8" /><text y="3">{index + 1}</text>
          </g>
        </React.Fragment>;
      })}
    </g>;
  })}</g>;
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
  timeline,
  selectedKeyframe,
  onSelectTimelineKeyframe,
  onUpdateTimelineKeyframe,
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
  const [draftGraphic, setDraftGraphic] = useState(null);
  const selected = objects.find((object) => object.id === selectedId);
  const multiSelection = selectedIds.length > 1;
  const animationEditing = Boolean(
    selectedKeyframe
    && selectedKeyframe.objectId === selectedId
    && (!selectedKeyframe.channel || selectedKeyframe.channel === "position")
    && timeline?.tracks?.[selectedId]?.some((frame) => frame.id === selectedKeyframe.keyframeId),
  );
  const isWallDrawingTool = tool === "wall-fixed" || tool === "wall-mobile";
  const isGraphicTool = tool.startsWith("shape-") || tool === "freehand" || tool === "text";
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

  const startTimelineNode = (event, objectId, keyframe, handles) => {
    event.preventDefault();
    event.stopPropagation();
    onSelectionChange([objectId]);
    onSelectTimelineKeyframe(objectId, keyframe, { channel: "position" });
    onInteractionStart();
    dragRef.current = { kind: "timeline-keyframe", objectId, keyframeId: keyframe.id, values: keyframe.values, spatial: handles };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const startTimelineHandle = (event, objectId, keyframe, side, handles) => {
    event.preventDefault();
    event.stopPropagation();
    onSelectTimelineKeyframe(objectId, keyframe, { channel: "position" });
    onInteractionStart();
    dragRef.current = { kind: "timeline-bezier", objectId, keyframeId: keyframe.id, side, values: keyframe.values, spatial: handles };
    event.currentTarget.setPointerCapture?.(event.pointerId);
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
    if (tool.startsWith("shape-")) {
      const start = pointFromClient(event.clientX, event.clientY);
      dragRef.current = { kind: "draw-shape", start, shapeKind: tool.replace("shape-", "") };
      setDraftGraphic({ type: "shape", shapeKind: tool.replace("shape-", ""), x: start.x, y: start.y, width: 1, height: 1, fill: "#f3efe8", strokeColor: "#111111", strokeWidth: 2, opacity: 1 });
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }
    if (tool === "freehand") {
      const start = pointFromClient(event.clientX, event.clientY);
      dragRef.current = { kind: "freehand", points: [start] };
      setDraftGraphic({ type: "drawing", points: [start] });
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }
    if (tool === "text") {
      const point = pointFromClient(event.clientX, event.clientY);
      onAddObject("text", point, { text: "Texto" });
      onTool("select");
      return;
    }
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
    if (drag.kind === "draw-shape") {
      let width = Math.max(1, Math.abs(point.x - drag.start.x));
      let height = Math.max(1, Math.abs(point.y - drag.start.y));
      if (event.shiftKey) width = height = Math.max(width, height);
      setDraftGraphic({ type: "shape", shapeKind: drag.shapeKind, x: (drag.start.x + point.x) / 2, y: (drag.start.y + point.y) / 2, width, height, fill: "#f3efe8", strokeColor: "#111111", strokeWidth: 2, opacity: 1 });
      return;
    }
    if (drag.kind === "freehand") {
      drag.points.push(point);
      setDraftGraphic({ type: "drawing", points: [...drag.points] });
      return;
    }
    if (drag.kind === "timeline-keyframe") {
      const dx = point.x - drag.values.x;
      const dy = point.y - drag.values.y;
      onUpdateTimelineKeyframe(drag.objectId, drag.keyframeId, {
        values: { ...drag.values, x: point.x, y: point.y },
        spatial: { ...drag.spatial, inX: drag.spatial.inX + dx, inY: drag.spatial.inY + dy, outX: drag.spatial.outX + dx, outY: drag.spatial.outY + dy },
      });
      return;
    }
    if (drag.kind === "timeline-bezier") {
      const spatial = { ...drag.spatial, [`${drag.side}X`]: point.x, [`${drag.side}Y`]: point.y };
      if (spatial.linked) {
        const opposite = drag.side === "in" ? "out" : "in";
        spatial[`${opposite}X`] = drag.values.x * 2 - point.x;
        spatial[`${opposite}Y`] = drag.values.y * 2 - point.y;
      }
      onUpdateTimelineKeyframe(drag.objectId, drag.keyframeId, { spatial });
      return;
    }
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
          patch: ["door", "window"].includes(item.type)
            ? { ...moved, wallId: null, wallT: null }
            : { x: moved.x, y: moved.y },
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

    const directionOffset = original.type === "camera" ? 180 : 90;
    const directionAngle = (original.rotation + directionOffset) * Math.PI / 180;
    const beamCenter = original.type === "camera"
      ? rotatePoint({ x: original.x, y: original.y + CAMERA_OPTICAL_Y }, center, original.rotation || 0)
      : center;
    if (drag.kind === "beam-distance") {
      const distance = Math.max(40, (point.x - beamCenter.x) * Math.cos(directionAngle) + (point.y - beamCenter.y) * Math.sin(directionAngle));
      onUpdate(original.id, original.type === "camera" ? { fieldOfViewDistance: Math.round(distance) } : { lightBeamDistance: Math.round(distance) });
      return;
    }

    if (drag.kind === "beam-angle") {
      const beamPointerAngle = Math.atan2(point.y - beamCenter.y, point.x - beamCenter.x) * 180 / Math.PI;
      let difference = Math.abs(beamPointerAngle - (original.rotation + directionOffset));
      difference = Math.min(difference, 360 - difference);
      const angle = clamp(Math.round(difference * 2), 10, 140);
      onUpdate(original.id, original.type === "camera" ? { fieldOfViewAngle: angle } : { lightBeamAngle: angle });
      return;
    }
    if (drag.kind === "door-resize") {
      const local = rotatePoint(point, center, -(original.rotation || 0));
      onUpdate(original.id, { width: Math.max(40, Math.round(Math.abs(local.x - center.x) * 2)) });
      return;
    }
    if (drag.kind === "resize") {
      const local = rotatePoint(point, center, -(original.rotation || 0));
      onUpdate(original.id, { width: Math.max(10, Math.abs(local.x - center.x) * 2), height: Math.max(10, Math.abs(local.y - center.y) * 2) });
    }
  };

  const handlePointerUp = (event) => {
    const drag = dragRef.current;
    if (drag?.kind === "draw-shape" && draftGraphic?.width >= 5 && draftGraphic?.height >= 5) {
      onAddObject("shape", { x: draftGraphic.x, y: draftGraphic.y }, draftGraphic);
      setDraftGraphic(null);
      onTool("select");
    }
    if (drag?.kind === "freehand" && drag.points.length > 1) {
      const xs = drag.points.map((point) => point.x);
      const ys = drag.points.map((point) => point.y);
      const minX = Math.min(...xs); const maxX = Math.max(...xs); const minY = Math.min(...ys); const maxY = Math.max(...ys);
      const width = Math.max(10, maxX - minX); const height = Math.max(10, maxY - minY);
      const x = (minX + maxX) / 2; const y = (minY + maxY) / 2;
      onAddObject("drawing", { x, y }, { width, height, points: drag.points.map((point) => ({ x: (point.x - x) / width, y: (point.y - y) / height })) });
      setDraftGraphic(null);
      onTool("select");
    }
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
    if (drag && !["pan", "marquee", "draw-shape", "freehand"].includes(drag.kind)) onInteractionEnd();
  };

  const handleDrop = (event) => {
    event.preventDefault();
    const payload = event.dataTransfer.getData("application/x-planta-object") || event.dataTransfer.getData("text/plain");
    const [type, variant] = payload.split(":");
    if (!["camera", "person", "light", "door", "window", "prop"].includes(type)) return;
    const point = adjustedPoint(pointFromClient(event.clientX, event.clientY));
    onAddObject(type, point, type === "window"
      ? { windowKind: variant || "sliding" }
      : type === "door"
        ? { doorKind: variant || "swing", width: variant === "double" ? 160 : variant === "sliding" ? 120 : 90 }
      : type === "prop"
        ? {
          propKind: variant || "chair",
          width: variant === "table-rectangular" ? 140 : variant === "table-oval" ? 140 : variant === "chair" ? 55 : 100,
          height: variant === "table-rectangular" ? 80 : variant === "table-oval" ? 90 : variant === "chair" ? 70 : 100,
        }
        : {});
  };

  const cursorMode = dragRef.current?.kind === "pan" || tool === "pan" || spacePressed
    ? "is-panning"
    : tool === "wall-split"
      ? "is-splitting"
      : isWallDrawingTool || isGraphicTool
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
            {draftGraphic?.type === "shape" && <g className="graphic-draft" transform={`translate(${draftGraphic.x} ${draftGraphic.y})`}><VectorShape object={draftGraphic} /></g>}
            {draftGraphic?.type === "drawing" && <path className="graphic-draft-line" d={draftGraphic.points.map((point, index) => `${index ? "L" : "M"} ${point.x} ${point.y}`).join(" ")} />}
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
              <StandardObject
                key={object.id}
                object={object}
                selected={selectedIds.includes(object.id) && !(animationEditing && object.id === selectedId)}
                onPointerDown={startObjectInteraction}
              />
            ))}
            {objects.filter((object) => object.type !== "wall" && object.type !== "text").map((object) => (
              <React.Fragment key={`name-${object.id}`}>
                <text className="export-object-name" x={object.x} y={object.y + object.height / 2 + 27}>{object.name}</text>
                {!(animationEditing && object.id === selectedId) && <EditableName object={object} onUpdate={onUpdate} />}
              </React.Fragment>
            ))}
            <AnimationPaths objects={objects} timeline={timeline} selectedId={selectedId} selectedKeyframe={selectedKeyframe} onNodeDown={startTimelineNode} onHandleDown={startTimelineHandle} />
            {selected && !multiSelection && selected.type !== "wall" && (
              <>
                <StandardControls object={selected} onHandleDown={startHandleInteraction} rotationOnly={animationEditing} />
                {!animationEditing && selected.type === "camera" && (
                  <CameraTrackingControl
                    camera={selected}
                    target={objects.find((object) => object.id === selected.trackingTargetId && object.type === "person")}
                    previewPoint={linkPreview?.cameraId === selected.id ? linkPreview.point : null}
                    onHandleDown={startHandleInteraction}
                  />
                )}
                {!animationEditing && (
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
                )}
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
