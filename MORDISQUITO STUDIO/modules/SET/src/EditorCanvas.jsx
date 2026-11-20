import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  Crop,
  Eye,
  EyeOff,
  FileImage,
  Hand,
  GripHorizontal,
  GripVertical,
  Lock,
  Maximize2,
  MoveDiagonal,
  MousePointer2,
  PenTool,
  Pencil,
  RotateCw,
  Square,
  Type,
  Unlock,
  X,
} from "lucide-react";
import {
  clamp,
  buildWallRuns,
  wallHatchPath,
  contentBounds,
  constrainPointToAngles,
  doorPlacementOnWall,
  isClosingWallChain,
  isFreeWallEndpoint,
  canRotate,
  moveObject,
  normalizeRotation,
  objectBounds,
  openingPlacementOnNetwork,
  rotatePoint,
  snapPoint,
  snapWallNode,
  translatePositionPath,
  wallCenter,
  wallLength,
  wallNetworkIds,
  wallNodeUpdates,
  wallPath,
  wallSegmentMoveUpdates,
  wallStructureSelectionIds,
} from "./geometry";
import { hasPositions, isCurvedTrajectory, positionChain, positionSamples, trajectoryDash } from "./positions";
import { createWall, nextAutomaticName } from "./projectModel";
import { axisLabelLayout, axisLabelText, labelObstacles, placeNear, textWidth } from "./axisLabels";
import { heightAngleStrokes, heightAngleText, lightVariant, movementMark, variantOverrides } from "./equipment";
import { CAMERA_OPTICAL_Y, axesReport, axisJumpLabel } from "./framing";
import { spatialHandles } from "./timeline";
import chairSvg from "./assets/prop-chair.svg?raw";
import squareTableSvg from "./assets/prop-table-square.svg?raw";
import rectangularTableSvg from "./assets/prop-table-rectangular.svg?raw";
import roundTableSvg from "./assets/prop-table-round.svg?raw";
import ovalTableSvg from "./assets/prop-table-oval.svg?raw";
import sofaSvg from "./assets/prop-sofa.svg?raw";
import bedSvg from "./assets/prop-bed.svg?raw";
import wardrobeSvg from "./assets/prop-wardrobe.svg?raw";
import carSvg from "./assets/prop-car.svg?raw";
import bicycleSvg from "./assets/prop-bicycle.svg?raw";
import suitcaseSvg from "./assets/prop-suitcase.svg?raw";
import crateSvg from "./assets/prop-crate.svg?raw";
import laptopSvg from "./assets/prop-laptop.svg?raw";
import phoneSvg from "./assets/prop-phone.svg?raw";
import bookSvg from "./assets/prop-book.svg?raw";
import cupSvg from "./assets/prop-cup.svg?raw";
import bottleSvg from "./assets/prop-bottle.svg?raw";
import clapperboardSvg from "./assets/prop-clapperboard.svg?raw";
import radioSvg from "./assets/prop-radio.svg?raw";
import monitorSvg from "./assets/prop-monitor.svg?raw";
import floorLampSvg from "./assets/prop-floor-lamp.svg?raw";
import coatRackSvg from "./assets/prop-coat-rack.svg?raw";
import mirrorSvg from "./assets/prop-mirror.svg?raw";
import directorChairSvg from "./assets/prop-director-chair.svg?raw";
import boomMicSvg from "./assets/prop-boom-mic.svg?raw";
import plantSvg from "./assets/prop-plant.svg?raw";

const GRID_SIZE = 20;
const CAMERA_ICON_SIZE = 68;
const shortestAngleDelta = (from, to) => ((to - from + 540) % 360) - 180;
const isDroppedImageFile = (file) => Boolean(
  file?.type?.startsWith("image/")
  || /\.(png|jpe?g|webp|gif)$/i.test(file?.name ?? ""),
);

function ellipsePathPoints(start, end, circle = false, segments = 64) {
  const center = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
  const baseRx = Math.max(10, Math.abs(end.x - start.x) / 2);
  const baseRy = Math.max(10, Math.abs(end.y - start.y) / 2);
  const radius = circle ? Math.max(baseRx, baseRy) : null;
  const rx = circle ? radius : baseRx;
  const ry = circle ? radius : baseRy;
  return Array.from({ length: segments + 1 }, (_, index) => {
    const angle = -Math.PI / 2 + Math.PI * 2 * index / segments;
    return {
      x: center.x + Math.cos(angle) * rx,
      y: center.y + Math.sin(angle) * ry,
    };
  });
}

function pathDFromPoints(points, closed = false) {
  const validPoints = (points ?? []).filter((point) => Number.isFinite(point?.x) && Number.isFinite(point?.y));
  if (!validPoints.length) return "";
  const d = validPoints.slice(1).reduce((value, point, index) => {
    const previous = validPoints[index];
    const hasCurve = Number.isFinite(previous.outX) && Number.isFinite(previous.outY)
      || Number.isFinite(point.inX) && Number.isFinite(point.inY);
    return hasCurve
      ? `${value} C ${Number.isFinite(previous.outX) ? previous.outX : previous.x} ${Number.isFinite(previous.outY) ? previous.outY : previous.y}, ${Number.isFinite(point.inX) ? point.inX : point.x} ${Number.isFinite(point.inY) ? point.inY : point.y}, ${point.x} ${point.y}`
      : `${value} L ${point.x} ${point.y}`;
  }, `M ${validPoints[0].x} ${validPoints[0].y}`);
  return closed ? `${d} Z` : d;
}

function smoothFreehandPoints(points, smoothing = "medium") {
  if (!Array.isArray(points) || points.length < 3) return points ?? [];
  const radius = smoothing === "high" ? 3 : smoothing === "low" ? 1 : 2;
  return points.map((point, index) => {
    if (index === 0 || index === points.length - 1) return point;
    const from = Math.max(0, index - radius);
    const to = Math.min(points.length - 1, index + radius);
    const sample = points.slice(from, to + 1);
    return {
      x: sample.reduce((sum, item) => sum + item.x, 0) / sample.length,
      y: sample.reduce((sum, item) => sum + item.y, 0) / sample.length,
    };
  });
}

function drawingBounds(points) {
  const valid = (points ?? []).filter((point) => Number.isFinite(point?.x) && Number.isFinite(point?.y));
  if (!valid.length) return null;
  const minX = Math.min(...valid.map((point) => point.x));
  const maxX = Math.max(...valid.map((point) => point.x));
  const minY = Math.min(...valid.map((point) => point.y));
  const maxY = Math.max(...valid.map((point) => point.y));
  return {
    x: (minX + maxX) / 2,
    y: (minY + maxY) / 2,
    width: Math.max(10, maxX - minX),
    height: Math.max(10, maxY - minY),
  };
}

function normalizeDrawingPoints(points, bounds) {
  return points.map((point) => ({
    x: (point.x - bounds.x) / bounds.width,
    y: (point.y - bounds.y) / bounds.height,
    ...(Number.isFinite(point.inX) && Number.isFinite(point.inY) ? {
      inX: (point.inX - bounds.x) / bounds.width,
      inY: (point.inY - bounds.y) / bounds.height,
    } : {}),
    ...(Number.isFinite(point.outX) && Number.isFinite(point.outY) ? {
      outX: (point.outX - bounds.x) / bounds.width,
      outY: (point.outY - bounds.y) / bounds.height,
    } : {}),
  }));
}

function drawingPointToWorld(drawing, point, prefix = "") {
  const center = { x: drawing.x, y: drawing.y };
  const x = point[`${prefix}X`] ?? point.x;
  const y = point[`${prefix}Y`] ?? point.y;
  return rotatePoint({ x: drawing.x + x * drawing.width, y: drawing.y + y * drawing.height }, center, drawing.rotation || 0);
}

function drawingPointFromWorld(drawing, point) {
  const center = { x: drawing.x, y: drawing.y };
  const local = rotatePoint(point, center, -(drawing.rotation || 0));
  return {
    x: (local.x - drawing.x) / Math.max(1, drawing.width),
    y: (local.y - drawing.y) / Math.max(1, drawing.height),
  };
}

function movePositionPathPoint(positionPath, pointIndex, nextPoint) {
  const points = positionPath?.points ?? [];
  if (pointIndex < 0 || pointIndex >= points.length) return positionPath;
  const source = points[pointIndex];
  const dx = nextPoint.x - source.x;
  const dy = nextPoint.y - source.y;
  return {
    ...positionPath,
    points: points.map((point, index) => index === pointIndex ? {
      ...point,
      x: point.x + dx,
      y: point.y + dy,
      ...(Number.isFinite(point.inX) && Number.isFinite(point.inY) ? { inX: point.inX + dx, inY: point.inY + dy } : {}),
      ...(Number.isFinite(point.outX) && Number.isFinite(point.outY) ? { outX: point.outX + dx, outY: point.outY + dy } : {}),
    } : point),
  };
}

function movePositionPathHandle(positionPath, pointIndex, side, nextPoint) {
  const points = positionPath?.points ?? [];
  if (pointIndex < 0 || pointIndex >= points.length) return positionPath;
  const xKey = side === "in" ? "inX" : "outX";
  const yKey = side === "in" ? "inY" : "outY";
  return {
    ...positionPath,
    points: points.map((point, index) => index === pointIndex ? {
      ...point,
      [xKey]: nextPoint.x,
      [yKey]: nextPoint.y,
    } : point),
  };
}

// Eje de acción de 180°: línea entre dos personajes, prolongada, con el lado de cámara sombreado.
const AXIS_EXTENSION = 800;
const AXIS_SIDE_DEPTH = 600;

function ActionAxisLayer({ report, obstacles }) {
  if (!report) return null;
  const { a, b, length } = report.geometry;
  const ux = (b.x - a.x) / length;
  const uy = (b.y - a.y) / length;
  // Normal hacia el lado 1 (producto vectorial positivo).
  const nx = -uy;
  const ny = ux;
  const start = { x: a.x - ux * AXIS_EXTENSION, y: a.y - uy * AXIS_EXTENSION };
  const end = { x: b.x + ux * AXIS_EXTENSION, y: b.y + uy * AXIS_EXTENSION };
  const sx = nx * report.side * AXIS_SIDE_DEPTH;
  const sy = ny * report.side * AXIS_SIDE_DEPTH;
  // Rótulo y «LADO DE CÁMARA» a lo largo del eje, en el tramo donde no los tapa nada (de
  // preferencia, más allá del personaje B). Una sola marca de lado: los números de lado se
  // confundían con los de plano y los de posición.
  const text = axisLabelText(report);
  const placed = axisLabelLayout(report.geometry, report.side, text, obstacles);
  const angle = Math.atan2(uy, ux) * 180 / Math.PI;
  const readable = angle > 90 || angle < -90 ? angle + 180 : angle;
  return (
    <g className={`action-axis ${report.primary ? "is-primary" : "is-secondary"}`} pointerEvents="none">
      <path className="action-axis-side" d={`M ${start.x} ${start.y} L ${end.x} ${end.y} L ${end.x + sx} ${end.y + sy} L ${start.x + sx} ${start.y + sy} Z`} />
      <path className="action-axis-line" d={`M ${start.x} ${start.y} L ${end.x} ${end.y}`} />
      <text className="action-axis-label" transform={`translate(${placed.label.x} ${placed.label.y}) rotate(${readable})`}>{text}</text>
      {placed.cameraSide && <text className="action-axis-camera-side" transform={`translate(${placed.cameraSide.x} ${placed.cameraSide.y}) rotate(${readable})`}>LADO DE CÁMARA</text>}
    </g>
  );
}

function selectionSize(object) {
  if (object.type === "camera") return { width: CAMERA_ICON_SIZE, height: CAMERA_ICON_SIZE };
  return { width: object.width, height: object.height };
}

// Símbolo único de cámara en planta, como en los apuntes: cuerpo rectangular y objetivo en
// trapecio abierto hacia el encuadre (hacia -X). El modelo de cámara se anota en «Equipo».
const CAMERA_FRONT = 31;

function CameraShape({ object }) {
  const distance = object.fieldOfViewDistance ?? 220;
  const width = Math.tan(((object.fieldOfViewAngle ?? 54) * Math.PI) / 360) * distance;
  return (
    <>
      {object.fieldOfViewVisible && <path className="camera-cone" d={`M ${-CAMERA_FRONT} ${CAMERA_OPTICAL_Y} L ${-distance} ${CAMERA_OPTICAL_Y - width} L ${-distance} ${CAMERA_OPTICAL_Y + width} Z`} />}
      <g className="equipment-body" transform={`translate(0 ${CAMERA_OPTICAL_Y})`}>
        <path d={`M ${-CAMERA_FRONT} -11 L -15 -6 V 6 L ${-CAMERA_FRONT} 11 Z`} />
        <rect x="-15" y="-15" width="42" height="30" rx="3" />
        <path className="shape-line" d="M 27 -5 H 32 V 5 H 27" />
        <path className="direction-marker" d="M -9 0 L -1 -5 V 5 Z" />
      </g>
    </>
  );
}

// Personaje visto desde arriba: hombros, cabeza y nariz hacia donde mira (-Y).
function PersonShape({ object }) {
  const words = object.name.trim().split(/\s+/).filter(Boolean);
  const fallbackNumber = object.name.match(/\d+/)?.[0];
  const initials = words.length > 1 && !fallbackNumber
    ? `${words[0][0]}${words[1][0]}`.toUpperCase()
    : fallbackNumber
      ? `P${fallbackNumber}`
      : (words[0]?.slice(0, 2) || "P").toUpperCase();
  return (
    <>
      <g className="equipment-body">
        <rect x="-22.5" y="-3" width="45" height="15" rx="7.5" />
        <circle cy="4.5" r="15" />
        <path className="direction-marker" d="M 0 -17.5 L -6 -11.5 H 6 Z" />
      </g>
      <g className="person-identity" transform="translate(0 4)" pointerEvents="none">
        <circle r="9" fill={object.color || "#36586B"} />
        <text x="0" y="0" textAnchor="middle">{initials}</text>
      </g>
      {object.movementArrowVisible && <path d="M 0 24 V74 M 0 74 L -7 64 M 0 74 L 7 64" className="movement-guide" />}
    </>
  );
}

// Cuerpos de luz dibujados con el haz hacia +X y girados 90° para emitir hacia +Y. «Foco» es
// el foco genérico: cuerpo, viseras abiertas hacia el haz y asa detrás.
const LIGHT_BODIES = {
  Foco: <>
    <path className="shape-line" d="M -20 -6 H -26 V 6 H -20" />
    <rect x="-20" y="-14" width="28" height="28" rx="3" />
    <path d="M 8 -10 L 30 -18 V 18 L 8 10 Z" />
  </>,
  Fresnel: <>
    <circle cx="-7" r="18" />
    <circle className="shape-detail" cx="-7" r="10" />
    <circle className="shape-detail" cx="-7" r="3.5" />
    <path d="M -12 -18 V-24 H-2 V-18 M -25 -5 H-30 V5 H-25 M 11 -9 L 29 -18 V18 L11 9 Z" />
  </>,
  PAR: <>
    <path d="M -11 4 V-9 Q -11 -20 0 -20 Q 11 -20 11 -9 V4" />
    <path d="M -11 -2 H -15 V4 H -11 M 11 -2 H15 V4 H11" />
    <rect x="-4" y="-27" width="8" height="7" rx="1" />
    <circle cx="4" cy="0" r="14.4" />
    <circle className="shape-detail" cx="4" cy="0" r="8" />
  </>,
  "Panel LED": <>
    <path className="shape-line" d="M -8 -20 H -14 V20 H -8" />
    <rect x="-8" y="-30" width="16" height="60" rx="2" />
    <rect className="shape-detail" x="-4" y="-26" width="9" height="52" rx="1" />
    <path className="shape-line" d="M -4 -13 H5 M -4 0 H5 M -4 13 H5" />
  </>,
  Softbox: <>
    <path d="M -8 -38 L -26 -12 V12 L -8 38 Z" />
    <rect x="-8" y="-38" width="14" height="76" rx="2" />
    <rect className="shape-detail" x="-5" y="-34" width="8" height="68" rx="1" />
    <circle className="shape-detail" cx="-26" cy="0" r="3.5" />
  </>,
  "Tubo LED": <>
    <rect x="-3" y="-58" width="6" height="116" rx="3" />
    <path className="shape-line" d="M 0 -52 V52 M -3 -29 H3 M -3 0 H3 M -3 29 H3" />
  </>,
  Reflector: <>
    <rect x="-4" y="-38" width="8" height="76" rx="2" />
    <rect className="shape-detail" x="-1.5" y="-34" width="5" height="68" />
    <path className="shape-line" d="M -4 -24 L -14 -32 M -4 24 L -14 32 M -14 -32 V32" />
  </>,
};

function LightShape({ object }) {
  const distance = object.lightBeamDistance ?? 190;
  const width = Math.tan(((object.lightBeamAngle ?? 45) * Math.PI) / 360) * distance;
  const variant = lightVariant(object.lightType);
  if (variant && LIGHT_BODIES[variant.id]) {
    const half = (variant.span ?? 0) / 2;
    const spread = Math.max(half, width);
    return (
      <>
        {object.lightBeamVisible && <path className="light-beam" d={`M ${-half} ${variant.front} L ${-spread} ${distance} L ${spread} ${distance} L ${half} ${variant.front} Z`} />}
        <g className="equipment-body" transform="rotate(90)">
          {LIGHT_BODIES[variant.id]}
        </g>
      </>
    );
  }
  return (
    <>
      {object.lightBeamVisible && <path className="light-beam" d={`M 0 31 L ${-width} ${distance} L ${width} ${distance} Z`} />}
      <g className="equipment-body" transform="rotate(90)">
        {LIGHT_BODIES.Foco}
      </g>
    </>
  );
}

const PROP_IMAGES = {
  chair: chairSvg,
  "table-square": squareTableSvg,
  "table-rectangular": rectangularTableSvg,
  "table-round": roundTableSvg,
  "table-oval": ovalTableSvg,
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

// El atrezo se dibuja en planta cenital y dentro del plano (no como imagen) para que su trazo
// tenga el mismo grosor en todo el mobiliario, sea cual sea el tamaño del objeto.
const lineIcons = new Map();
function lineIcon(source) {
  if (!lineIcons.has(source)) {
    lineIcons.set(source, { viewBox: source.match(/viewBox="([^"]+)"/)?.[1], fit: source.match(/preserveAspectRatio="([^"]+)"/)?.[1] ?? "xMidYMid meet", body: source.slice(source.indexOf(">") + 1, source.lastIndexOf("</svg>")) });
  }
  return lineIcons.get(source);
}

function PropShape({ object }) {
  const icon = lineIcon(PROP_IMAGES[object.propKind] ?? chairSvg);
  const box = { x: -object.width / 2, y: -object.height / 2, width: object.width, height: object.height };
  return (
    <g className="prop-line-icon" opacity={object.opacity ?? 1}>
      <rect className="prop-hit" {...box} />
      <svg {...box} viewBox={icon.viewBox} preserveAspectRatio={icon.fit} overflow="visible" dangerouslySetInnerHTML={{ __html: icon.body }} />
    </g>
  );
}

function VectorShape({ object }) {
  const common = { fill: object.fill, stroke: object.strokeColor, strokeWidth: object.strokeWidth, opacity: object.opacity, vectorEffect: "non-scaling-stroke" };
  if (object.shapeKind === "ellipse") return <ellipse rx={object.width / 2} ry={object.height / 2} {...common} />;
  if (object.shapeKind === "triangle") return <path d={`M 0 ${-object.height / 2} L ${object.width / 2} ${object.height / 2} L ${-object.width / 2} ${object.height / 2} Z`} {...common} />;
  return <rect x={-object.width / 2} y={-object.height / 2} width={object.width} height={object.height} {...common} />;
}

function DrawingShape({ object }) {
  const toCanvasPoint = (point) => ({
    x: point.x * object.width,
    y: point.y * object.height,
    ...(Number.isFinite(point.inX) && Number.isFinite(point.inY) ? { inX: point.inX * object.width, inY: point.inY * object.height } : {}),
    ...(Number.isFinite(point.outX) && Number.isFinite(point.outY) ? { outX: point.outX * object.width, outY: point.outY * object.height } : {}),
  });
  const points = (object.points ?? []).map(toCanvasPoint);
  const path = pathDFromPoints(points, Boolean(object.closed));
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

function DrawingPathEditor({ drawing, onNodeDown, onHandleDown }) {
  if (drawing.drawingKind !== "vector" || !drawing.points?.length) return null;
  return (
    <g className="drawing-path-editor">
      {drawing.points.map((point, index) => {
        const node = drawingPointToWorld(drawing, point);
        const inPoint = Number.isFinite(point.inX) && Number.isFinite(point.inY)
          ? drawingPointToWorld(drawing, point, "in")
          : null;
        const outPoint = Number.isFinite(point.outX) && Number.isFinite(point.outY)
          ? drawingPointToWorld(drawing, point, "out")
          : null;
        return <React.Fragment key={`${drawing.id}-node-${index}`}>
          {(inPoint || outPoint) && (
            <g className="drawing-path-bezier-handles">
              {inPoint && <><path d={`M ${inPoint.x} ${inPoint.y} L ${node.x} ${node.y}`} /><circle className="drawing-path-hit" cx={inPoint.x} cy={inPoint.y} r="12" onPointerDown={(event) => onHandleDown(event, drawing, index, "in")} /><circle cx={inPoint.x} cy={inPoint.y} r="4.5" pointerEvents="none" /></>}
              {outPoint && <><path d={`M ${node.x} ${node.y} L ${outPoint.x} ${outPoint.y}`} /><circle className="drawing-path-hit" cx={outPoint.x} cy={outPoint.y} r="12" onPointerDown={(event) => onHandleDown(event, drawing, index, "out")} /><circle cx={outPoint.x} cy={outPoint.y} r="4.5" pointerEvents="none" /></>}
            </g>
          )}
          <g className="drawing-path-node" transform={`translate(${node.x} ${node.y})`} onPointerDown={(event) => onNodeDown(event, drawing, index)}>
            <circle className="drawing-path-hit" r="13" />
            <circle r="6" />
          </g>
        </React.Fragment>;
      })}
    </g>
  );
}

function ImageShape({ object, cropEditing = false }) {
  const width = Math.max(10, object.width ?? 240);
  const height = Math.max(10, object.height ?? 160);
  const imageScale = Math.max(0.1, object.imageScale ?? 1);
  const imageWidth = Math.max(10, object.imageContentWidth ?? width) * imageScale;
  const imageHeight = Math.max(10, object.imageContentHeight ?? height) * imageScale;
  const imageX = -imageWidth / 2 + (object.imageOffsetX ?? 0);
  const imageY = -imageHeight / 2 + (object.imageOffsetY ?? 0);
  const clipId = `image-clip-${String(object.id).replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <>
      {object.src ? (
        <>
          <defs>
            <clipPath id={clipId}>
              <rect x={-width / 2} y={-height / 2} width={width} height={height} />
            </clipPath>
          </defs>
          <image
            href={object.src}
            x={imageX}
            y={imageY}
            width={imageWidth}
            height={imageHeight}
            preserveAspectRatio="none"
            opacity={object.opacity ?? 1}
            clipPath={cropEditing ? undefined : `url(#${clipId})`}
          />
        </>
      ) : (
        <g className="image-placeholder">
          <rect x={-width / 2} y={-height / 2} width={width} height={height} rx="8" />
          <path d={`M ${-width / 2 + 18} ${height / 2 - 18} L ${-width / 2 + 54} ${height / 2 - 56} L ${-width / 2 + 82} ${height / 2 - 28} L ${width / 2 - 18} ${height / 2 - 18}`} />
          <circle cx={-width / 2 + 34} cy={-height / 2 + 34} r="8" />
          <text x="0" y="6" textAnchor="middle">Imagen</text>
        </g>
      )}
    </>
  );
}

function TextShape({ object }) {
  return <>
    <rect className="text-hit-area" x={-object.width / 2} y={-object.height / 2} width={object.width} height={object.height} />
    <foreignObject x={-object.width / 2} y={-object.height / 2} width={object.width} height={object.height} pointerEvents="none">
      <div xmlns="http://www.w3.org/1999/xhtml" className={`canvas-text-content ${object.textRole === "room" ? "is-room-name" : ""}`} style={{ color: object.fill, fontFamily: object.fontFamily, fontSize: `${object.fontSize}px`, fontWeight: object.fontWeight ?? 400, textAlign: object.textAlign, opacity: object.opacity }}>{object.text}</div>
    </foreignObject>
  </>;
}

function DoorShape({ object }) {
  // Sin rótulo ADENTRO/AFUERA: el arco de apertura ya dice hacia dónde abre.
  const width = Math.max(40, object.width ?? 90);
  const halfWidth = width / 2;
  const hingeX = object.hingeSide === "right" ? halfWidth : -halfWidth;
  const closedX = -hingeX;
  const swingSign = object.swingDirection === "out" ? -1 : 1;
  const openY = swingSign * width;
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
      </>
    );
  }
  return (
    <>
      <rect className="door-opening" x={-halfWidth - 3} y={-openingDepth / 2} width={width + 6} height={openingDepth} />
      {frames}
      <path className="door-swing" d={`M ${closedX} 0 Q ${closedX} ${openY} ${hingeX} ${openY}`} />
      <path className="door-leaf" d={`M ${hingeX} 0 L ${hingeX} ${openY}`} />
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

function ObjectShape({ object, cropEditing = false }) {
  if (object.type === "camera") return <CameraShape object={object} />;
  if (object.type === "person") return <PersonShape object={object} />;
  if (object.type === "door") return <DoorShape object={object} />;
  if (object.type === "window") return <WindowShape object={object} />;
  if (object.type === "prop") return <PropShape object={object} />;
  if (object.type === "shape") return <VectorShape object={object} />;
  if (object.type === "drawing") return <DrawingShape object={object} />;
  if (object.type === "image") return <ImageShape object={object} cropEditing={cropEditing} />;
  if (object.type === "text") return <TextShape object={object} />;
  return <LightShape object={object} />;
}

function WallEndCap({ point, thickness }) {
  const length = Math.hypot(point.dx, point.dy) || 1;
  const nx = (-point.dy / length) * thickness / 2;
  const ny = (point.dx / length) * thickness / 2;
  return <path className="wall-end-cap" d={`M ${point.x - nx} ${point.y - ny} L ${point.x + nx} ${point.y + ny}`} />;
}

function WallAppearance({ wallKind, thickness, color, d, walls, start, end, selected = false, local = false }) {
  const hatch = useMemo(() => (wallKind === "fixed" ? wallHatchPath(walls ?? [], thickness) : ""), [wallKind, walls, thickness]);
  return (
    <g className={`wall-appearance wall-${wallKind} ${selected ? "is-selected" : ""} ${local ? "wall-local-appearance" : ""}`} style={{ "--wall-color": color || "#4f514f" }}>
      {wallKind === "fixed" ? (
        <>
          <path className="wall-solid-outline" d={d} strokeWidth={thickness} />
          <path className="wall-solid-fill" d={d} strokeWidth={Math.max(1, thickness - 2)} />
          <path className={selected ? "wall-hatch-line-selected" : "wall-hatch-line"} d={hatch} />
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

function WallGraphic({ wall, selected, showHandles, showBody, draft = false, freeStart = false, freeEnd = false, onPointerDown, onHandleDown, onContinue, onStructureSelect }) {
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
        onDoubleClick={draft ? undefined : (event) => onStructureSelect(event, wall)}
      />
      {showBody && <WallAppearance wallKind={wall.wallKind} thickness={wall.thickness} color={wall.color} d={path} walls={[wall]} selected={selected} local />}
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

function StandardObject({ object, selected, multiSelected = false, cropEditing = false, onPointerDown, onDoubleClick }) {
  const selection = selectionSize(object);
  // Cámaras y luces ya se vuelven rojas al seleccionarlas: basta un halo circular que no gira
  // (con contorno fino solo en la selección múltiple). El resto conserva el recuadro con su tamaño.
  const halo = ["camera", "light"].includes(object.type)
    ? Math.max(selection.width, selection.height) / 2 + 8
    : null;
  return (
    <g
      className={`canvas-object ${selected ? "is-selected" : ""} type-${object.type}`}
      style={{ "--object-color": object.color || "#111111" }}
      transform={`translate(${object.x} ${object.y}) rotate(${object.rotation || 0})`}
      onPointerDown={(event) => onPointerDown(event, object)}
      onDoubleClick={(event) => onDoubleClick(event, object)}
    >
      {selected && (object.type === "person"
        ? <circle className="selection-box person-selection-ring" r={Math.max(object.width, object.height) / 2 + 14} />
        : halo
          ? <circle className={`selection-box selection-halo ${multiSelected ? "is-multiple" : ""}`} r={halo} />
          : <rect className="selection-box" x={-selection.width / 2 - 11} y={-selection.height / 2 - 11} width={selection.width + 22} height={selection.height + 22} rx="9" />)}
      <ObjectShape object={object} selected={selected} cropEditing={cropEditing} />
    </g>
  );
}

// Al exportar con «Mostrar nombres», solo se rotulan personajes y cámaras: el atrezo, las
// puertas o los focos ya se reconocen por su dibujo (y los focos llevan su función). El nombre va
// debajo de la figura o, si ahí pisa algo, en el primer sitio libre alrededor.
const NAMED_IN_EXPORT = new Set(["person", "camera"]);

function ExportName({ object, obstacles }) {
  const size = selectionSize(object);
  const at = placeNear({ center: object, width: textWidth(object.name, 9, 0.06), height: 11, obstacles, distance: size.height / 2 + 12 });
  return <text className="export-object-name" x={at.x} y={at.y + 3}>{object.name}</text>;
}

// Doble clic en un texto: se edita en su caja, con su letra. Intro hace un salto de línea;
// Escape o pulsar fuera termina.
function TextEditor({ object, onUpdate, onDone }) {
  return (
    <g transform={`translate(${object.x} ${object.y}) rotate(${object.rotation || 0})`}>
      <foreignObject className="text-editor-foreign" x={-object.width / 2} y={-object.height / 2} width={object.width} height={object.height}>
        <textarea
          xmlns="http://www.w3.org/1999/xhtml"
          className="canvas-text-editor"
          aria-label="Texto"
          autoFocus
          value={object.text}
          style={{ color: object.fill, fontFamily: object.fontFamily, fontSize: `${object.fontSize}px`, fontWeight: object.fontWeight ?? 400, textAlign: object.textAlign }}
          onFocus={(event) => event.currentTarget.select()}
          onPointerDown={(event) => event.stopPropagation()}
          onChange={(event) => onUpdate(object.id, { text: event.target.value })}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.key === "Escape") event.currentTarget.blur();
          }}
          onBlur={onDone}
        />
      </foreignObject>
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
    const selection = selectionSize(object);
    const halfWidth = selection.width / 2 + 11;
    const halfHeight = selection.height / 2 + 11;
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
  const selection = selectionSize(camera);
  return rotatePoint({
    x: camera.x - selection.width / 2 - 18,
    y: camera.y + CAMERA_OPTICAL_Y,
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

// Tirador para girar directamente con la herramienta de selección: un punto sobre el halo,
// en la dirección hacia la que mira el objeto (objetivo de la cámara, haz de la luz o mirada).
const FACING_OFFSET = { camera: 180, light: 90, person: -90 };

function AimHandle({ object, onHandleDown }) {
  const selection = selectionSize(object);
  const radius = object.type === "person"
    ? Math.max(object.width, object.height) / 2 + 14
    : Math.max(selection.width, selection.height) / 2 + 8;
  const angle = ((object.rotation || 0) + FACING_OFFSET[object.type]) * Math.PI / 180;
  const point = { x: object.x + Math.cos(angle) * radius, y: object.y + Math.sin(angle) * radius };
  return (
    <g className="aim-handle" transform={`translate(${point.x} ${point.y})`} onPointerDown={(event) => onHandleDown(event, object, "rotate")}>
      <title>Arrastra para girar · Mayús: pasos de 15°</title>
      <circle className="transform-hit-area" r="14" />
      <circle className="aim-handle-dot" r="6" />
    </g>
  );
}

// Con la herramienta de selección, el atrezo, las puertas sueltas, los textos y las imágenes
// llevan un tirador de giro encima, unido al objeto por una línea fina.
function SelectRotationHandle({ object, onHandleDown }) {
  const selection = selectionSize(object);
  const edge = rotatePoint({ x: object.x, y: object.y - selection.height / 2 }, { x: object.x, y: object.y }, object.rotation || 0);
  const point = rotatePoint({ x: object.x, y: object.y - selection.height / 2 - 30 }, { x: object.x, y: object.y }, object.rotation || 0);
  return (
    <g className="select-rotation-handle">
      <path className="select-rotation-stem" d={`M ${edge.x} ${edge.y} L ${point.x} ${point.y}`} />
      <title>Arrastra para girar · Mayús: pasos de 15° · R: 90°</title>
      <RotationHandle point={point} rotation={object.rotation || 0} onPointerDown={(event) => onHandleDown(event, object, "rotate")} />
    </g>
  );
}

function RotationHandle({ point, rotation = 0, onPointerDown }) {
  return (
    <g className="rotation-transform-handle" transform={`translate(${point.x} ${point.y}) rotate(${rotation})`} onPointerDown={onPointerDown}>
      <circle className="transform-hit-area" r="15" />
      <path className="rotation-handle-arc" d="M -5 3 A 7 7 0 1 1 5 3" />
      <path className="rotation-handle-arrow" d="M 5 3 L 9 0 L 9 6 Z" />
    </g>
  );
}

const RESIZE_CURSOR_ANGLES = {
  top: 0,
  "top-right": 45,
  right: 90,
  "bottom-right": 135,
  bottom: 180,
  "bottom-left": 225,
  left: 270,
  "top-left": 315,
};

function resizeCursor(handle, rotation = 0) {
  const angle = ((RESIZE_CURSOR_ANGLES[handle] + rotation) % 180 + 180) % 180;
  if (angle < 22.5 || angle >= 157.5) return "ns-resize";
  if (angle < 67.5) return "nesw-resize";
  if (angle < 112.5) return "ew-resize";
  return "nwse-resize";
}

function ResizeHandle({ point, handle, rotation = 0, variant = "transform", onPointerDown }) {
  const isHorizontalEdge = handle === "top" || handle === "bottom";
  const isVerticalEdge = handle === "left" || handle === "right";
  return (
    <g
      className={`resize-transform-handle ${variant} ${isHorizontalEdge || isVerticalEdge ? "edge" : "corner"}`}
      style={{ cursor: resizeCursor(handle, rotation) }}
      transform={`translate(${point.x} ${point.y})`}
      onPointerDown={onPointerDown}
    >
      <rect className="transform-hit-area" x={isVerticalEdge ? -10 : -15} y={isHorizontalEdge ? -10 : -15} width={isVerticalEdge ? 20 : 30} height={isHorizontalEdge ? 20 : 30} />
      <rect
        className="resize-handle-square"
        x={isVerticalEdge ? -3 : isHorizontalEdge ? -7 : -4}
        y={isHorizontalEdge ? -3 : isVerticalEdge ? -7 : -4}
        width={isVerticalEdge ? 6 : isHorizontalEdge ? 14 : 8}
        height={isHorizontalEdge ? 6 : isVerticalEdge ? 14 : 8}
        rx="1"
      />
    </g>
  );
}

function CropHandle({ point, active = false, onPointerDown }) {
  return (
    <g className={`crop-transform-handle ${active ? "active" : ""}`} transform={`translate(${point.x} ${point.y})`} onPointerDown={onPointerDown}>
      <circle className="transform-hit-area" r="15" />
      {active ? <Check x="-6" y="-6" size={12} pointerEvents="none" /> : <Crop x="-6" y="-6" size={12} pointerEvents="none" />}
    </g>
  );
}

function ImageCropOverlay({ object }) {
  const width = Math.max(10, object.width ?? 240);
  const height = Math.max(10, object.height ?? 160);
  const imageScale = Math.max(0.1, object.imageScale ?? 1);
  const imageWidth = Math.max(10, object.imageContentWidth ?? width) * imageScale;
  const imageHeight = Math.max(10, object.imageContentHeight ?? height) * imageScale;
  const imageX = -imageWidth / 2 + (object.imageOffsetX ?? 0);
  const imageY = -imageHeight / 2 + (object.imageOffsetY ?? 0);
  const outside = `M ${imageX} ${imageY} H ${imageX + imageWidth} V ${imageY + imageHeight} H ${imageX} Z M ${-width / 2} ${-height / 2} H ${width / 2} V ${height / 2} H ${-width / 2} Z`;
  return (
    <g
      className="image-crop-overlay"
      transform={`translate(${object.x} ${object.y}) rotate(${object.rotation || 0})`}
      pointerEvents="none"
    >
      <path d={outside} fillRule="evenodd" />
      <rect x={-width / 2} y={-height / 2} width={width} height={height} rx="2" />
    </g>
  );
}

function OpacitySlider({ object, left, right, y, onPointerDown }) {
  const opacity = clamp(object.opacity ?? 1, 0, 1);
  const fillX = left + (right - left) * opacity;
  return (
    <g className="opacity-transform-slider" transform={`rotate(${object.rotation || 0} ${object.x} ${object.y})`} onPointerDown={onPointerDown}>
      <line className="opacity-slider-track" x1={left} y1={y} x2={right} y2={y} />
      <line className="opacity-slider-fill" x1={left} y1={y} x2={fillX} y2={y} />
      <circle className="opacity-slider-thumb" cx={fillX} cy={y} r="4" />
      <rect className="opacity-slider-hit-area" x={left} y={y - 9} width={right - left} height="18" />
    </g>
  );
}

function StandardControls({ object, onHandleDown, rotationOnly = false, cropActive = false, onCropToggle, allowCrop = false }) {
  if (object.locked) return null;
  const angle = (object.rotation || 0) * Math.PI / 180;
  const selection = selectionSize(object);
  const isTransformableArtwork = ["image", "prop", "shape", "drawing", "text"].includes(object.type);
  const handleOffset = 11;
  const cornerPoint = (x, y) => rotatePoint({ x: object.x + x, y: object.y + y }, { x: object.x, y: object.y }, object.rotation || 0);
  const topLeftHandle = cornerPoint(-selection.width / 2, -selection.height / 2);
  const topHandle = cornerPoint(0, -selection.height / 2);
  const topRightHandle = cornerPoint(selection.width / 2, -selection.height / 2);
  const rightHandle = cornerPoint(selection.width / 2, 0);
  const bottomLeftHandle = cornerPoint(-selection.width / 2, selection.height / 2);
  const bottomHandle = cornerPoint(0, selection.height / 2);
  const bottomRightHandle = cornerPoint(selection.width / 2, selection.height / 2);
  const leftHandle = cornerPoint(-selection.width / 2, 0);
  const resizeHandles = [
    ["top-left", topLeftHandle], ["top", topHandle], ["top-right", topRightHandle], ["right", rightHandle],
    ["bottom-right", bottomRightHandle], ["bottom", bottomHandle], ["bottom-left", bottomLeftHandle], ["left", leftHandle],
  ];
  const rotationHandle = cornerPoint(0, -selection.height / 2 - 34);
  const cropTogglePoint = cornerPoint(-selection.width / 2 - 24, -selection.height / 2 - 24);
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
  const opacitySliderLeft = object.x - selection.width / 2;
  const opacitySliderRight = object.x + selection.width / 2;
  const opacitySliderY = object.y + selection.height / 2 + 25;

  return (
    <g className="object-handles">
      {!isTransformableArtwork && !((object.type === "camera" && object.trackingTargetId) || object.type === "door") && (
        <RotationHandle point={rotationHandle} rotation={object.rotation || 0} onPointerDown={(event) => onHandleDown(event, object, "rotate")} />
      )}
      {!rotationOnly && (object.type === "camera" || object.type === "light") && beamVisible && (
        <>
          <circle cx={beamX} cy={beamY} r="7" onPointerDown={(event) => onHandleDown(event, object, "beam-distance")} />
          <circle cx={angleX} cy={angleY} r="6" className="secondary-handle" onPointerDown={(event) => onHandleDown(event, object, "beam-angle")} />
        </>
      )}
      {!rotationOnly && isTransformableArtwork && (
        cropActive ? <>
          <CropHandle point={cropTogglePoint} active onPointerDown={onCropToggle} />
          {resizeHandles.map(([handle, point]) => <ResizeHandle key={handle} point={point} handle={handle} rotation={object.rotation || 0} variant="crop" onPointerDown={(event) => onHandleDown(event, object, `image-crop-${handle}`)} />)}
        </> : <>
          {object.type === "image" && allowCrop && <CropHandle point={cropTogglePoint} onPointerDown={onCropToggle} />}
          {resizeHandles.map(([handle, point]) => <ResizeHandle key={handle} point={point} handle={handle} rotation={object.rotation || 0} onPointerDown={(event) => onHandleDown(event, object, `resize-${handle}`)} />)}
          <RotationHandle point={rotationHandle} rotation={object.rotation || 0} onPointerDown={(event) => onHandleDown(event, object, "rotate")} />
          <OpacitySlider object={object} left={opacitySliderLeft} right={opacitySliderRight} y={opacitySliderY} onPointerDown={(event) => onHandleDown(event, object, "opacity")} />
        </>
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

// Trayectorias de la planta según la convención: cada personaje con su propia línea
// discontinua (en su color) y las cámaras con línea continua, con flecha final y las
// posiciones numeradas. Se dibujan fuera del modo Animar y salen en la exportación.


function trajectoryGeometry(object, frames) {
  if (hasPositions(object)) {
    // Posiciones numeradas: el recorrido (curvo o recto) empieza y acaba en el borde de las figuras.
    const samples = positionSamples(object);
    const total = samples.at(-1).distance;
    // La flecha llega al borde de la figura: el cuerpo de un personaje es su ancho; el de una cámara, algo más.
    const inset = Math.min(total / 3, object.type === "person" ? object.width / 2 + 1 : Math.max(object.width, object.height) / 2 + 4);
    const trimmed = samples.filter((sample) => sample.distance >= inset && sample.distance <= total - inset);
    if (trimmed.length < 2) return null;
    const end = trimmed.at(-1);
    return { d: trimmed.map((point, index) => `${index ? "L" : "M"} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(" "), end, from: trimmed.at(-2), stops: [] };
  }
  const points = (frames ?? []).filter((frame) => Number.isFinite(frame.values?.x) && Number.isFinite(frame.values?.y));
  const motionPath = object.movementMode === "path" && object.positionPath?.points?.length > 1 ? object.positionPath : null;
  if (motionPath) {
    const pathPoints = motionPath.points;
    const stops = motionPath.closed && pathPoints.length > 2 ? pathPoints.slice(0, -1) : pathPoints;
    const end = motionPath.closed ? pathPoints[0] : pathPoints.at(-1);
    const before = pathPoints.at(-2);
    const from = Number.isFinite(end.inX) && Number.isFinite(end.inY) ? { x: end.inX, y: end.inY } : before;
    return { d: pathDFromPoints(pathPoints, motionPath.closed), end, from, stops };
  }
  if (points.length < 2) return null;
  const d = points.slice(1).reduce((value, frame, index) => {
    const a = spatialHandles(points, index);
    const b = spatialHandles(points, index + 1);
    return `${value} C ${a.outX} ${a.outY}, ${b.inX} ${b.inY}, ${frame.values.x} ${frame.values.y}`;
  }, `M ${points[0].values.x} ${points[0].values.y}`);
  const last = points.length - 1;
  const handles = spatialHandles(points, last);
  const end = { x: points[last].values.x, y: points[last].values.y };
  const from = Math.hypot(handles.inX - end.x, handles.inY - end.y) > 0.5 ? { x: handles.inX, y: handles.inY } : points[last - 1].values;
  return { d, end, from, stops: points.map((frame) => frame.values) };
}

function TrajectoryLayer({ objects, timeline, onSelectOwner }) {
  return <g className="trajectory-layer" pointerEvents="none">{objects.map((object) => {
    if (!["person", "camera"].includes(object.type) || object.showTrajectory === false) return null;
    const geometry = trajectoryGeometry(object, timeline?.tracks?.[object.id]);
    if (!geometry) return null;
    const color = object.color || "#111111";
    const dash = trajectoryDash(object, objects);
    const angle = Math.atan2(geometry.end.y - geometry.from.y, geometry.end.x - geometry.from.x);
    const tip = geometry.end;
    const wing = (side) => ({ x: tip.x - Math.cos(angle) * 16 + Math.cos(angle + side * Math.PI / 2) * 7, y: tip.y - Math.sin(angle) * 16 + Math.sin(angle + side * Math.PI / 2) * 7 });
    const left = wing(-1);
    const right = wing(1);
    return (
      <g key={`trajectory-${object.id}`} className={`trajectory trajectory-${object.type}`} style={{ "--trajectory-color": color }}>
        <path className="trajectory-line" d={geometry.d} strokeDasharray={dash} />
        {/* Zona de clic más ancha: pinchar la línea selecciona al elemento al que pertenece. */}
        {onSelectOwner && <path className="trajectory-hit" d={geometry.d} onPointerDown={(event) => { event.stopPropagation(); onSelectOwner(object.id); }}><title>{`Recorrido de ${object.name}: clic para seleccionarlo`}</title></path>}
        <path className="trajectory-arrow" d={`M ${left.x} ${left.y} L ${tip.x} ${tip.y} L ${right.x} ${right.y} Z`} />
        {geometry.stops.length > 1 && geometry.stops.map((stop, index) => (
          <g key={index} className="trajectory-stop" transform={`translate(${stop.x} ${stop.y})`}>
            <circle r="8" />
            <text y="0.5">{index + 1}</text>
          </g>
        ))}
      </g>
    );
  })}</g>;
}

// Cada posición siguiente se dibuja como una figura atenuada en su sitio.
function PositionGhosts({ objects, selectedId, onPositionDown, onPositionDoubleClick }) {
  return <g className="position-ghosts">{objects.filter(hasPositions).map((object) => {
    const chain = positionChain(object);
    return (
      <g key={`positions-${object.id}`} className={`position-set ${object.id === selectedId ? "is-selected" : ""}`} style={{ "--object-color": object.color || "#111111" }}>
        {chain.slice(1).map((point) => (
          <g key={point.id} className={`position-ghost type-${object.type}`} transform={`translate(${point.x} ${point.y}) rotate(${point.rotation})`} onPointerDown={(event) => onPositionDown(event, object, point.id)} onDoubleClick={(event) => onPositionDoubleClick(event, object, point.id)}>
            <title>{isCurvedTrajectory(object)
              ? `${object.name} · arrastra para mover esta posición; doble clic: ${point.corner ? "pasar en curva" : "girar en esquina"}`
              : `${object.name} · arrastra para mover esta posición`}</title>
            <ObjectShape object={{ ...object, fieldOfViewVisible: false, movementArrowVisible: false }} />
          </g>
        ))}
      </g>
    );
  })}</g>;
}

// Los personajes numeran todas sus posiciones (también la 1, la figura real) en una esquina,
// sin tapar las iniciales; en las cámaras manda el número de plano. Va encima de las figuras.
function PositionNumbers({ objects }) {
  return <g className="position-numbers" pointerEvents="none">{objects.filter((object) => object.type === "person" && hasPositions(object)).map((object) => (
    <g key={`numbers-${object.id}`} style={{ "--object-color": object.color || "#111111" }}>
      {positionChain(object).map((point, index) => (
        <g key={point.id ?? "base"} className={`position-number ${point.corner && isCurvedTrajectory(object) ? "is-corner" : ""}`} transform={`translate(${point.x + object.width / 2 + 4} ${point.y - object.height / 2 - 4})`}>
          {point.corner && isCurvedTrajectory(object) ? <rect x="-9" y="-9" width="18" height="18" rx="2" /> : <circle r="9" />}
          <text y="0.5">{index + 1}</text>
        </g>
      ))}
    </g>
  ))}</g>;
}

// Número de plano en un círculo detrás de cada cámara y, a su lado, el símbolo de
// altura y angulación. Van sin rotar para leerse siempre en horizontal.
// Símbolos de movimiento de la convención. La panorámica (arco con flecha delante del objetivo)
// y el travelling in/out (flecha hueca sobre el eje óptico) giran con la cámara; el tilt, la
// grúa y las etiquetas van junto al número de plano, siempre en horizontal.
function CameraMovementMarks({ objects, heightAngleStyle = "none" }) {
  return <g className="camera-movement-marks" pointerEvents="none">{objects.filter((object) => object.type === "camera").map((camera) => {
    const mark = movementMark(camera.shotMovement);
    if (!mark || (mark.kind === "dolly" && hasPositions(camera))) return null;
    const front = CAMERA_FRONT;
    const oy = CAMERA_OPTICAL_Y;
    if (mark.kind === "pan") {
      const radius = front + 20;
      const [startAngle, endAngle] = mark.direction > 0 ? [150, 210] : [210, 150];
      const at = (degrees) => ({ x: radius * Math.cos(degrees * Math.PI / 180), y: oy + radius * Math.sin(degrees * Math.PI / 180) });
      const start = at(startAngle);
      const end = at(endAngle);
      const tangent = (endAngle * Math.PI / 180);
      const tx = -Math.sin(tangent) * mark.direction;
      const ty = Math.cos(tangent) * mark.direction;
      const head = (side) => `${end.x - tx * 8 + ty * 4 * side} ${end.y - ty * 8 - tx * 4 * side}`;
      return (
        <g key={`move-${camera.id}`} className="camera-movement-symbol" transform={`translate(${camera.x} ${camera.y}) rotate(${camera.rotation || 0})`}>
          <path d={`M ${start.x} ${start.y} A ${radius} ${radius} 0 0 ${mark.direction > 0 ? 1 : 0} ${end.x} ${end.y}`} />
          <path className="is-filled" d={`M ${end.x} ${end.y} L ${head(1)} L ${head(-1)} Z`} />
        </g>
      );
    }
    if (mark.kind === "dolly") {
      // Flecha hueca: hacia delante (in) desde el objetivo, o hacia atrás (out) desde la cámara.
      const [from, to] = mark.direction > 0 ? [-front - 8, -front - 72] : [28, 92];
      const sign = Math.sign(to - from);
      const neck = to - sign * 14;
      return (
        <g key={`move-${camera.id}`} className="camera-movement-symbol" transform={`translate(${camera.x} ${camera.y}) rotate(${camera.rotation || 0})`}>
          <path d={`M ${from} ${oy - 4} L ${neck} ${oy - 4} L ${neck} ${oy - 9} L ${to} ${oy} L ${neck} ${oy + 9} L ${neck} ${oy + 4} L ${from} ${oy + 4} Z`} />
        </g>
      );
    }
    const number = String(camera.shotNumber ?? "").trim();
    const badgeWidth = Math.max(22, number.length * 7.5 + 10);
    const x = camera.x + 26 + (number ? badgeWidth + 5 : 0) + heightAngleMarkWidth(camera, heightAngleStyle);
    const y = camera.y - 30;
    if (mark.kind === "tag") {
      return <text key={`move-${camera.id}`} className="camera-movement-tag" x={x} y={y + 0.5}>{mark.label}</text>;
    }
    const d = mark.direction;
    return (
      <g key={`move-${camera.id}`} className="camera-movement-symbol" transform={`translate(${x} ${y})`}>
        {mark.kind === "crane" && <path d="M 0 10 L 6 -1 L 12 10 Z" />}
        <path d={`M ${mark.kind === "crane" ? 19 : 4} ${-10 * d} V ${10 * d}`} />
        <path className="is-filled" d={`M ${mark.kind === "crane" ? 19 : 4} ${10 * d} l -4 ${-7 * d} h 8 Z`} />
      </g>
    );
  })}</g>;
}

// Función de cada luz (Principal, Relleno…) rotulada encima, como en los esquemas de iluminación.
function LightRoleLabels({ objects }) {
  return <g className="light-role-labels" pointerEvents="none">{objects.filter((object) => object.type === "light" && object.lightRole).map((light) => (
    <text key={`role-${light.id}`} className="light-role-label" x={light.x} y={light.y - Math.max(light.width, light.height) / 2 - 10}>{light.lightRole.toUpperCase()}</text>
  ))}</g>;
}

// Ancho que ocupa, junto al número de plano, la altura y angulación según cómo se muestre.
function heightAngleMarkWidth(camera, heightAngleStyle) {
  if (heightAngleStyle === "symbol") return heightAngleStrokes(camera.shotHeight, camera.shotAngle).length ? 24 : 0;
  if (heightAngleStyle === "text") {
    const label = heightAngleText(camera.shotHeight, camera.shotAngle);
    return label ? label.length * 5.6 + 8 : 0;
  }
  return 0;
}

function CameraShotMarks({ objects, heightAngleStyle = "none" }) {
  return <g className="camera-shot-marks" pointerEvents="none">{objects.filter((object) => object.type === "camera").map((camera) => {
    const number = String(camera.shotNumber ?? "").trim();
    const strokes = heightAngleStyle === "symbol" ? heightAngleStrokes(camera.shotHeight, camera.shotAngle) : [];
    const label = heightAngleStyle === "text" ? heightAngleText(camera.shotHeight, camera.shotAngle) : "";
    if (!number && !strokes.length && !label) return null;
    // Pegado a la esquina superior derecha de la cámara y sin girar con ella, para que se lea
    // siempre igual y se identifique de un vistazo a qué cámara pertenece.
    const badgeWidth = Math.max(22, number.length * 7.5 + 10);
    const corner = { x: camera.x + 26, y: camera.y - 30 };
    const badge = { x: corner.x + badgeWidth / 2, y: corner.y };
    const symbolX = number ? corner.x + badgeWidth + 4 : corner.x;
    return (
      <g key={`shot-${camera.id}`}>
        {number && (
          <g className="camera-shot-badge" transform={`translate(${badge.x} ${badge.y})`}>
            <rect x={-badgeWidth / 2} y="-11" width={badgeWidth} height="22" rx="11" />
            <text y="0.5">{number}</text>
          </g>
        )}
        {!!strokes.length && (
          <g className="camera-height-symbol" transform={`translate(${symbolX} ${corner.y - 13}) scale(26)`}>
            <path d={strokes.map(([x1, y1, x2, y2]) => `M ${x1} ${y1} L ${x2} ${y2}`).join(" ")} />
          </g>
        )}
        {label && <text className="camera-height-text" x={symbolX + 4} y={corner.y + 0.5}>{label}</text>}
      </g>
    );
  })}</g>;
}

function AnimationPaths({
  objects,
  timeline,
  selectedId,
  selectedKeyframe,
  selectedPathPoint,
  onPathDown,
  onNodeDown,
  onHandleDown,
  onPathPointDown,
  onPathHandleDown,
}) {
  return <g className="animation-paths">{Object.entries(timeline?.tracks ?? {}).map(([objectId, frames]) => {
    const object = objects.find((item) => item.id === objectId);
    const points = frames.filter((frame) => Number.isFinite(frame.values?.x) && Number.isFinite(frame.values?.y));
    const motionPath = object?.movementMode === "path" ? object.positionPath : null;
    const pathPoints = motionPath?.points?.length > 1
      ? motionPath.points
      : points.map((frame) => ({ x: frame.values.x, y: frame.values.y }));
    if (!object || (!points.length && pathPoints.length < 2)) return null;
    const selected = objectId === selectedId;
    const path = motionPath
      ? pathDFromPoints(pathPoints, motionPath.closed)
      : points.slice(1).reduce((value, frame, index) => {
        const a = spatialHandles(points, index);
        const b = spatialHandles(points, index + 1);
        return `${value} C ${a.outX} ${a.outY}, ${b.inX} ${b.inY}, ${frame.values.x} ${frame.values.y}`;
      }, points.length ? `M ${points[0].values.x} ${points[0].values.y}` : "");
    const showPath = path && (object.showTrajectory !== false || selected);
    const editablePositionPath = selected && motionPath?.type === "pen";
    return <g key={objectId} className={`animation-path ${selected ? "is-selected" : ""}`}>
      {showPath && (
        <>
          <path className="animation-curve" d={path} />
          <path className="animation-hit-area-path" d={path} onPointerDown={(event) => onPathDown(event, objectId)} />
        </>
      )}
      {editablePositionPath && pathPoints.map((point, index) => {
        const active = selectedPathPoint?.objectId === objectId && selectedPathPoint?.index === index;
        return <React.Fragment key={`path-point-${index}`}>
          {active && (
            <g className="animation-bezier-handles position-path-edit-handles">
              {Number.isFinite(point.inX) && Number.isFinite(point.inY) && (
                <>
                  <path d={`M ${point.inX} ${point.inY} L ${point.x} ${point.y}`} />
                  <circle className="animation-hit-area" cx={point.inX} cy={point.inY} r="12" onPointerDown={(event) => onPathHandleDown(event, objectId, index, "in")} />
                  <circle cx={point.inX} cy={point.inY} r="5" pointerEvents="none" />
                </>
              )}
              {Number.isFinite(point.outX) && Number.isFinite(point.outY) && (
                <>
                  <path d={`M ${point.x} ${point.y} L ${point.outX} ${point.outY}`} />
                  <circle className="animation-hit-area" cx={point.outX} cy={point.outY} r="12" onPointerDown={(event) => onPathHandleDown(event, objectId, index, "out")} />
                  <circle cx={point.outX} cy={point.outY} r="5" pointerEvents="none" />
                </>
              )}
            </g>
          )}
          <g className={`animation-keyframe-node position-path-node ${active ? "selected" : ""}`} transform={`translate(${point.x} ${point.y})`} onPointerDown={(event) => onPathPointDown(event, objectId, index)}>
            <circle className="animation-hit-area" r="14" />
            <circle r="7" /><text y="3">{index + 1}</text>
          </g>
        </React.Fragment>;
      })}
      {selected && !editablePositionPath && points.map((frame, index) => {
        const handles = spatialHandles(points, index);
        const active = selectedKeyframe?.objectId === objectId
          && selectedKeyframe?.keyframeId === frame.id
          && (!selectedKeyframe.channel || selectedKeyframe.channel === "position");
        return <React.Fragment key={frame.id}>
          {active && !motionPath && <g className="animation-bezier-handles">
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

function PositionPathDraft({ draft }) {
  if (!draft) return null;
  if (draft.type === "pen") {
    const points = [...(draft.points ?? []), draft.draggingHandle ? null : draft.cursor].filter(Boolean);
    return (
      <g className="position-path-draft">
        {points.length > 1 && <path d={pathDFromPoints(points, false)} />}
        {(draft.points ?? []).map((point, index) => <React.Fragment key={index}>
          {(Number.isFinite(point.inX) || Number.isFinite(point.outX)) && (
            <g className="position-path-draft-handles">
              {Number.isFinite(point.inX) && Number.isFinite(point.inY) && <path d={`M ${point.inX} ${point.inY} L ${point.x} ${point.y}`} />}
              {Number.isFinite(point.outX) && Number.isFinite(point.outY) && <path d={`M ${point.x} ${point.y} L ${point.outX} ${point.outY}`} />}
              {Number.isFinite(point.inX) && Number.isFinite(point.inY) && <circle cx={point.inX} cy={point.inY} r="3.5" />}
              {Number.isFinite(point.outX) && Number.isFinite(point.outY) && <circle cx={point.outX} cy={point.outY} r="3.5" />}
            </g>
          )}
          <circle cx={point.x} cy={point.y} r="6" />
        </React.Fragment>)}
      </g>
    );
  }
  if (!draft.start || !draft.current) return null;
  const points = ellipsePathPoints(draft.start, draft.current, draft.type === "circle");
  return (
    <g className="position-path-draft">
      <path d={pathDFromPoints(points, true)} />
    </g>
  );
}

const TOOLBOX_STORAGE_KEY = "set:toolbox-layout:v1";
const TOOLBOX_WIDTH = 38;
const TOOLBOX_HORIZONTAL_WIDTH = 316;

function readToolboxLayout() {
  try {
    const stored = JSON.parse(window.localStorage.getItem(TOOLBOX_STORAGE_KEY) ?? "{}");
    return {
      x: Number.isFinite(stored.x) ? stored.x : 16,
      y: Number.isFinite(stored.y) ? stored.y : 16,
      orientation: stored.orientation === "horizontal" ? "horizontal" : "vertical",
      edge: ["top", "right", "bottom", "left", "free"].includes(stored.edge) ? stored.edge : "left",
    };
  } catch {
    return { x: 16, y: 16, orientation: "vertical", edge: "left" };
  }
}

function CanvasToolbox({ tool, onTool, onFit, drawingSmoothing, onDrawingSmoothing, hasSelection, selectedIsImage }) {
  const [openMenu, setOpenMenu] = useState(null);
  const [layout, setLayout] = useState(readToolboxLayout);
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef(null);
  const toolboxRef = useRef(null);

  useEffect(() => {
    try { window.localStorage.setItem(TOOLBOX_STORAGE_KEY, JSON.stringify(layout)); } catch { /* Position is retained for this session. */ }
  }, [layout]);

  useEffect(() => {
    if (!dragging) return undefined;
    const move = (event) => {
      const parent = toolboxRef.current?.parentElement;
      if (!parent || !dragRef.current) return;
      const bounds = parent.getBoundingClientRect();
      const pointerX = event.clientX - bounds.left;
      const pointerY = event.clientY - bounds.top;
      const distances = { top: pointerY, right: bounds.width - pointerX, bottom: bounds.height - pointerY, left: pointerX };
      const closestDistance = Math.min(...Object.values(distances));
      const edge = closestDistance <= 46 ? Object.keys(distances).find((key) => distances[key] === closestDistance) : null;
      const orientation = edge === "top" || edge === "bottom" ? "horizontal" : edge === "left" || edge === "right" ? "vertical" : dragRef.current.orientation;
      const width = orientation === "horizontal" ? TOOLBOX_HORIZONTAL_WIDTH : TOOLBOX_WIDTH;
      const height = orientation === "horizontal" ? TOOLBOX_WIDTH : 316;
      let x = edge === "right" ? bounds.width - width - 10 : edge === "left" ? 10 : pointerX - dragRef.current.grabX;
      let y = edge === "bottom" ? bounds.height - height - 10 : edge === "top" ? 10 : pointerY - dragRef.current.grabY;
      x = Math.max(8, Math.min(Math.max(8, bounds.width - width - 8), x));
      y = Math.max(8, Math.min(Math.max(8, bounds.height - height - 8), y));
      setLayout({ x, y, orientation, edge: edge ?? "free" });
    };
    const stop = () => { setDragging(false); dragRef.current = null; };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop, { once: true });
    return () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", stop); };
  }, [dragging]);

  const startDrag = (event) => {
    event.preventDefault();
    event.stopPropagation();
    const rect = toolboxRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragRef.current = { grabX: event.clientX - rect.left, grabY: event.clientY - rect.top, orientation: layout.orientation };
    setDragging(true);
  };
  const choose = (nextTool) => {
    onTool(nextTool);
    setOpenMenu(null);
  };
  const toolButton = (id, label, icon, shortcut, action = () => choose(id), active = tool === id, disabled = false) => (
    <button type="button" className={active ? "active" : ""} title={`${label}${shortcut ? ` (${shortcut})` : ""}`} aria-label={label} onClick={action} disabled={disabled}>
      {icon}<span>{label}</span>{shortcut && <kbd>{shortcut}</kbd>}
    </button>
  );
  const shapeActive = tool.startsWith("shape-");
  return (
    <nav ref={toolboxRef} className={`canvas-toolbox ${layout.orientation} ${dragging ? "is-dragging" : ""}`} style={{ left: layout.x, top: layout.y }} aria-label="Herramientas del lienzo">
      <button type="button" className="toolbox-drag-handle" title="Mover herramientas" aria-label="Mover herramientas" onPointerDown={startDrag}>
        {layout.orientation === "horizontal" ? <GripHorizontal size={14} /> : <GripVertical size={14} />}
      </button>
      {toolButton("select", "Seleccionar", <MousePointer2 size={17} />, "V")}
      {toolButton("pan", "Mover lienzo", <Hand size={17} />, "H")}
      {toolButton("transform", "Ajustar tamaño y cono", <MoveDiagonal size={17} />, "G", undefined, tool === "transform", !hasSelection)}
      {/* Recortar solo tiene sentido con una imagen seleccionada: no ocupa sitio el resto del tiempo. */}
      {(selectedIsImage || tool === "crop") && toolButton("crop", "Recortar imagen", <Crop size={17} />, "C", undefined, tool === "crop", !selectedIsImage)}
      <i />
      <div className="canvas-tool-slot">
        {toolButton("shape", "Formas", <Square size={17} />, "U", () => {
          if (!shapeActive) onTool("shape-rectangle");
          setOpenMenu((value) => value === "shapes" ? null : "shapes");
        }, shapeActive)}
        {openMenu === "shapes" && <div className="canvas-tool-popover shape-popover">
          <button type="button" onClick={() => choose("shape-rectangle")}>Rectángulo</button>
          <button type="button" onClick={() => choose("shape-ellipse")}>Círculo / elipse</button>
          <button type="button" onClick={() => choose("shape-triangle")}>Triángulo</button>
        </div>}
      </div>
      <div className="canvas-tool-slot">
        {toolButton("freehand", "Dibujo a mano alzada", <Pencil size={17} />, "B")}
        {tool === "freehand" && <div className="canvas-tool-popover smoothing-popover">
          <span>Suavizado</span>
          {["low", "medium", "high"].map((value) => <button type="button" key={value} className={drawingSmoothing === value ? "active" : ""} onClick={() => onDrawingSmoothing(value)}>{value === "low" ? "Bajo" : value === "medium" ? "Medio" : "Alto"}</button>)}
        </div>}
      </div>
      {toolButton("vector-pen", "Línea por puntos", <PenTool size={17} />, "P")}
      {toolButton("text", "Texto", <Type size={17} />, "T")}
      <i />
      <button type="button" title="Ver toda la planta" aria-label="Ver toda la planta" onClick={onFit}><Maximize2 size={16} /><span>Encuadrar</span></button>
    </nav>
  );
}

export default function EditorCanvas({
  onOpenExample,
  objects,
  selectedId,
  selectedIds,
  tool,
  drawingSmoothing = "medium",
  onDrawingSmoothing,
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
  onImportImage,
  onImportImageFile,
  onAddWall,
  onSplitWall,
  onDuplicate,
  onDelete,
  onFit,
  onInteractionStart,
  onInteractionEnd,
  timeline,
  animationMode = false,
  selectedKeyframe,
  positionPathTool,
  onPositionPathTool,
  onApplyPositionPath,
  onUpdatePositionPath,
  onSelectTimelineKeyframe,
  onUpdateTimelineKeyframe,
  actionAxes = [],
  heightAngleStyle = "none",
}) {
  const containerRef = useRef(null);
  const dragRef = useRef(null);
  const cropOriginalRef = useRef(null);
  const newTextIdRef = useRef(null);
  const [rotationReadout, setRotationReadout] = useState(null);
  const [size, setSize] = useState({ width: 900, height: 600 });
  const [draftWall, setDraftWall] = useState(null);
  const [chainStart, setChainStart] = useState(null);
  const [chainOrigin, setChainOrigin] = useState(null);
  const [chainSegments, setChainSegments] = useState(0);
  const [drawingPathId, setDrawingPathId] = useState(null);
  const [drawingWallStyle, setDrawingWallStyle] = useState(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  const [linkPreview, setLinkPreview] = useState(null);
  const [marquee, setMarquee] = useState(null);
  const [draftGraphic, setDraftGraphic] = useState(null);
  const [draftPositionPath, setDraftPositionPath] = useState(null);
  const [selectedPathPoint, setSelectedPathPoint] = useState(null);
  const [contextMenu, setContextMenu] = useState(null);
  const [advancedSelectionId, setAdvancedSelectionId] = useState(null);
  const [cropEditingId, setCropEditingId] = useState(null);
  const selected = objects.find((object) => object.id === selectedId);
  const multiSelection = selectedIds.length > 1;
  const animationEditing = Boolean(
    animationMode
    &&
    selectedKeyframe
    && selectedKeyframe.objectId === selectedId
    && (!selectedKeyframe.channel || selectedKeyframe.channel === "position")
    && timeline?.tracks?.[selectedId]?.some((frame) => frame.id === selectedKeyframe.keyframeId),
  );
  const isWallDrawingTool = tool === "wall-fixed" || tool === "wall-mobile";
  const isVectorDrawingTool = tool === "vector-pen";
  const isGraphicTool = tool.startsWith("shape-") || tool === "freehand" || isVectorDrawingTool || tool === "text";
  const isPositionPathTool = Boolean(positionPathTool);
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
      setChainOrigin(null);
      setChainSegments(0);
      setDrawingPathId(null);
      setDrawingWallStyle(null);
    }
  }, [isWallDrawingTool]);

  useEffect(() => {
    if (!draftGraphic) return;
    const keepsDraft = (
      draftGraphic.type === "shape" && tool.startsWith("shape-")
    ) || (
      draftGraphic.type === "drawing" && draftGraphic.drawingKind === "vector" && isVectorDrawingTool
    ) || (
      draftGraphic.type === "drawing" && draftGraphic.drawingKind !== "vector" && tool === "freehand"
    );
    if (!keepsDraft) {
      setDraftGraphic(null);
      dragRef.current = null;
    }
  }, [draftGraphic, isVectorDrawingTool, tool]);

  useEffect(() => {
    if (!contextMenu) return undefined;
    const close = (event) => {
      if (event.key === "Escape") setContextMenu(null);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [contextMenu]);

  useEffect(() => {
    if (!positionPathTool) setDraftPositionPath(null);
  }, [positionPathTool]);

  useEffect(() => {
    setDeleteConfirmId(null);
    setLinkPreview(null);
    setSelectedPathPoint(null);
    // Un texto recién creado llega seleccionado y con su edición abierta.
    setAdvancedSelectionId(newTextIdRef.current && newTextIdRef.current === selectedId ? selectedId : null);
    newTextIdRef.current = null;
    setCropEditingId(null);
    cropOriginalRef.current = null;
  }, [selectedId]);

  useEffect(() => {
    if (tool !== "crop") {
      setCropEditingId(null);
      cropOriginalRef.current = null;
    }
  }, [tool]);

  useEffect(() => {
    if (tool === "crop" && selected?.type === "image") {
      setCropEditingId(selected.id);
      if (cropOriginalRef.current?.id !== selected.id) cropOriginalRef.current = { id: selected.id, object: structuredClone(selected) };
    }
  }, [selected?.id, selected?.type, tool]);

  const finishDraftPositionPath = useCallback(() => {
    if (!positionPathTool || draftPositionPath?.type !== "pen" || draftPositionPath.points.length < 2) return;
    onApplyPositionPath(positionPathTool.objectId, draftPositionPath.points, { type: "pen", closed: false });
    setDraftPositionPath(null);
  }, [draftPositionPath, onApplyPositionPath, positionPathTool]);

  const finishVectorDrawing = useCallback((closed = false) => {
    if (draftGraphic?.type !== "drawing" || draftGraphic.drawingKind !== "vector" || (draftGraphic.points?.length ?? 0) < 2) return;
    const bounds = drawingBounds(draftGraphic.points);
    if (!bounds) return;
    onAddObject("drawing", { x: bounds.x, y: bounds.y }, {
      drawingKind: "vector",
      closed,
      width: bounds.width,
      height: bounds.height,
      points: normalizeDrawingPoints(draftGraphic.points, bounds),
      strokeColor: "#111111",
      strokeWidth: 2,
      smoothing: "none",
    }, { keepToolActive: true, select: false });
    setDraftGraphic(null);
    dragRef.current = null;
  }, [draftGraphic, onAddObject, onTool]);

  useEffect(() => {
    const finishDrawing = (event) => {
      if (cropEditingId && (event.key === "Enter" || event.key === "Escape")) {
        if (event.key === "Escape" && cropOriginalRef.current?.id === cropEditingId) {
          onUpdate(cropEditingId, cropOriginalRef.current.object);
        }
        cropOriginalRef.current = null;
        setCropEditingId(null);
        onTool("select");
        return;
      }
      if (positionPathTool) {
        if (event.key === "Escape") {
          setDraftPositionPath(null);
          onPositionPathTool(null);
        }
        if (event.key === "Enter") finishDraftPositionPath();
      }
      if (isVectorDrawingTool) {
        if (event.key === "Enter") finishVectorDrawing(false);
      }
      if (event.key === "Escape" && isGraphicTool) {
        setDraftGraphic(null);
        dragRef.current = null;
        onTool("select");
      }
      if (event.key === "Escape" && isWallDrawingTool) {
        setDraftWall(null);
        setChainStart(null);
        setChainOrigin(null);
        setChainSegments(0);
        setDrawingPathId(null);
        setDrawingWallStyle(null);
        dragRef.current = null;
        onTool("select");
      }
      if (event.key === "Enter" && isWallDrawingTool) {
        setDraftWall(null);
        setChainStart(null);
        setChainOrigin(null);
        setChainSegments(0);
        setDrawingPathId(null);
        setDrawingWallStyle(null);
        dragRef.current = null;
        onTool("select");
      }
    };
    window.addEventListener("keydown", finishDrawing);
    return () => window.removeEventListener("keydown", finishDrawing);
  }, [cropEditingId, finishDraftPositionPath, finishVectorDrawing, isGraphicTool, isVectorDrawingTool, isWallDrawingTool, onPositionPathTool, onTool, onUpdate, positionPathTool]);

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
  // React registra la rueda como escucha pasiva y no permite cancelar el desplazamiento
  // de la página; se registra a mano como no pasiva y siempre con el manejador vigente.
  const wheelHandlerRef = useRef(handleWheel);
  wheelHandlerRef.current = handleWheel;
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const onWheel = (event) => wheelHandlerRef.current(event);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
  }, [canvasRef]);

  const startObjectInteraction = (event, object) => {
    if (tool === "pan" || spacePressed || event.button === 1) return;
    const textUnderTextTool = tool === "text" && object.type === "text";
    if (isGraphicTool && !textUnderTextTool) return;
    event.stopPropagation();
    if (textUnderTextTool) onTool("select");
    if (advancedSelectionId) setAdvancedSelectionId(null);
    if (isPositionPathTool) {
      setDraftPositionPath(null);
      onPositionPathTool(null);
    }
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
    onSelectionChange(activeIds);
    if (tool === "crop") {
      if (object.type === "image" && !object.locked) {
        const point = pointFromClient(event.clientX, event.clientY);
        if (cropOriginalRef.current?.id !== object.id) cropOriginalRef.current = { id: object.id, object: structuredClone(object) };
        setCropEditingId(object.id);
        onInteractionStart();
        dragRef.current = { kind: "image-crop-content", id: object.id, start: point, original: object };
        event.currentTarget.setPointerCapture?.(event.pointerId);
      }
      return;
    }
    if (tool === "transform") return;
    if (object.locked) return;
    onInteractionStart();
    const point = pointFromClient(event.clientX, event.clientY);
    if (object.type === "wall" && activeIds.length === 1) {
      dragRef.current = { kind: "move-wall-segment", id: object.id, start: point, original: object, wallObjects: objects };
    } else {
      const originals = objects.filter((item) => activeIds.includes(item.id) && !item.locked);
      dragRef.current = { kind: "move-selection", id: object.id, start: point, originals };
    }
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const openAdvancedObjectControls = (event, object) => {
    if (isGraphicTool) return;
    event.preventDefault();
    event.stopPropagation();
    if (object.type === "wall") return;
    onSelectionChange([object.id]);
    setAdvancedSelectionId(object.id);
  };

  const selectWallStructure = (event, wall) => {
    event.preventDefault();
    event.stopPropagation();
    dragRef.current = null;
    onSelectionChange(wallStructureSelectionIds(objects, wall.id));
  };

  const startHandleInteraction = (event, object, kind) => {
    event.preventDefault();
    event.stopPropagation();
    onInteractionStart();
    const point = pointFromClient(event.clientX, event.clientY);
    const center = { x: object.x, y: object.y };
    const startRotationAngle = kind === "rotate"
      ? Math.atan2(point.y - center.y, point.x - center.x) * 180 / Math.PI + 90
      : null;
    dragRef.current = {
      kind,
      id: object.id,
      start: point,
      original: object,
      wallObjects: kind.startsWith("wall-") ? objects : null,
      rotationAngle: startRotationAngle,
      rotationDelta: 0,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const startPositionInteraction = (event, object, positionId) => {
    if (isGraphicTool) return;
    event.preventDefault();
    event.stopPropagation();
    onSelectionChange([object.id]);
    if (tool !== "select" || object.locked) return;
    onInteractionStart();
    dragRef.current = { kind: "position-point", id: object.id, positionId, original: object };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  // Doble clic en una posición intermedia de un personaje: alterna entre pasar en curva y
  // girar en seco (esquina). La primera y la última no tienen giro que marcar.
  const togglePositionCorner = (event, object, positionId) => {
    event.preventDefault();
    event.stopPropagation();
    dragRef.current = null;
    const index = object.positions.findIndex((position) => position.id === positionId);
    if (!isCurvedTrajectory(object) || object.locked || index < 0 || index === object.positions.length - 1) return;
    onUpdate(object.id, { positions: object.positions.map((position) => position.id === positionId ? { ...position, corner: !position.corner } : position) });
  };

  const startPositionRotate = (event, object, point) => {
    event.preventDefault();
    event.stopPropagation();
    onInteractionStart();
    dragRef.current = { kind: "position-rotate", id: object.id, positionId: point.id, original: object, center: { x: point.x, y: point.y } };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const continueWallFromEndpoint = (event, wall, side) => {
    event.preventDefault();
    event.stopPropagation();
    dragRef.current = null;
    const point = side === "start" ? { x: wall.x1, y: wall.y1 } : { x: wall.x2, y: wall.y2 };
    setChainStart(point);
    setChainOrigin(point);
    setChainSegments(0);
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

  const selectAnimationPath = (event, objectId) => {
    event.preventDefault();
    event.stopPropagation();
    const object = objects.find((item) => item.id === objectId);
    if (!object?.positionPath || object.locked) {
      onSelectionChange([objectId]);
      return;
    }
    const point = pointFromClient(event.clientX, event.clientY);
    onSelectionChange([objectId]);
    setSelectedPathPoint(null);
    onInteractionStart();
    dragRef.current = {
      kind: "move-position-path",
      objectId,
      start: point,
      originalPath: object.positionPath,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const startPositionPathPoint = (event, objectId, pointIndex) => {
    event.preventDefault();
    event.stopPropagation();
    const object = objects.find((item) => item.id === objectId);
    if (!object?.positionPath || object.locked) return;
    const point = pointFromClient(event.clientX, event.clientY);
    onSelectionChange([objectId]);
    setSelectedPathPoint({ objectId, index: pointIndex });
    onInteractionStart();
    dragRef.current = {
      kind: "position-path-point",
      objectId,
      pointIndex,
      start: point,
      originalPath: object.positionPath,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const startPositionPathHandle = (event, objectId, pointIndex, side) => {
    event.preventDefault();
    event.stopPropagation();
    const object = objects.find((item) => item.id === objectId);
    if (!object?.positionPath || object.locked) return;
    onSelectionChange([objectId]);
    setSelectedPathPoint({ objectId, index: pointIndex });
    onInteractionStart();
    dragRef.current = {
      kind: "position-path-handle",
      objectId,
      pointIndex,
      side,
      originalPath: object.positionPath,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const startDrawingPathNode = (event, drawing, pointIndex) => {
    event.preventDefault();
    event.stopPropagation();
    if (drawing.locked) return;
    onInteractionStart();
    dragRef.current = { kind: "drawing-path-node", id: drawing.id, pointIndex, original: drawing };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const startDrawingPathHandle = (event, drawing, pointIndex, side) => {
    event.preventDefault();
    event.stopPropagation();
    if (drawing.locked) return;
    onInteractionStart();
    dragRef.current = { kind: "drawing-path-handle", id: drawing.id, pointIndex, side, original: drawing };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const handlePointerDown = (event) => {
    if (contextMenu) setContextMenu(null);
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

    if (positionPathTool) {
      event.preventDefault();
      if (event.button !== 0) return;
      const point = adjustedPoint(pointFromClient(event.clientX, event.clientY), positionPathTool.objectId);
      if (positionPathTool.type === "pen") {
        const currentPoints = draftPositionPath?.type === "pen" ? draftPositionPath.points : [];
        if (event.detail >= 2 && currentPoints.length >= 2) {
          onApplyPositionPath(positionPathTool.objectId, currentPoints, { type: "pen", closed: false });
          setDraftPositionPath(null);
          return;
        }
        const nextPoints = [...currentPoints, point];
        setDraftPositionPath({ type: "pen", points: nextPoints, cursor: point, draggingHandle: false });
        dragRef.current = {
          kind: "position-path-pen-node",
          objectId: positionPathTool.objectId,
          pointIndex: nextPoints.length - 1,
          anchor: point,
          moved: false,
        };
        event.currentTarget.setPointerCapture(event.pointerId);
        return;
      }
      dragRef.current = {
        kind: "position-path-shape",
        pathType: positionPathTool.type,
        objectId: positionPathTool.objectId,
        start: point,
      };
      setDraftPositionPath({ type: positionPathTool.type, start: point, current: point });
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }

    if (isVectorDrawingTool) {
      if (event.button !== 0) return;
      event.preventDefault();
      const point = pointFromClient(event.clientX, event.clientY);
      const currentPoints = draftGraphic?.type === "drawing" && draftGraphic.drawingKind === "vector"
        ? draftGraphic.points
        : [];
      const firstPoint = currentPoints[0];
      if (firstPoint && currentPoints.length >= 3 && Math.hypot(point.x - firstPoint.x, point.y - firstPoint.y) <= 12 / viewport.zoom) {
        finishVectorDrawing(true);
        return;
      }
      if (event.detail >= 2 && currentPoints.length >= 2) {
        finishVectorDrawing(false);
        return;
      }
      const points = [...currentPoints, point];
      setDraftGraphic({ type: "drawing", drawingKind: "vector", points, cursor: point, draggingHandle: false });
      dragRef.current = { kind: "drawing-pen-node", pointIndex: points.length - 1, anchor: point, moved: false };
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
        setChainOrigin(point);
        setChainSegments(0);
        setDrawingPathId(crypto.randomUUID());
        setDrawingWallStyle(null);
        setDraftWall(null);
        return;
      }
      const closesStructure = isClosingWallChain(point, chainOrigin, chainSegments, 18 / viewport.zoom);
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
        if (closesStructure) {
          setChainStart(null);
          setChainOrigin(null);
          setChainSegments(0);
          setDrawingPathId(null);
          setDrawingWallStyle(null);
          onTool("select");
        } else {
          setChainStart({ x: finalWall.x2, y: finalWall.y2 });
          setChainSegments((value) => value + 1);
        }
      }
      setDraftWall(null);
      return;
    }

    if (event.button !== 0) return;
    setDeleteConfirmId(null);
    setAdvancedSelectionId(null);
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
      // Sin esto, el clic devolvería el foco al lienzo y cerraría la edición recién abierta.
      event.preventDefault();
      const id = crypto.randomUUID();
      newTextIdRef.current = id;
      onAddObject("text", point, { id, text: "Texto" });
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
    if (!drag && positionPathTool?.type === "pen" && draftPositionPath?.type === "pen") {
      const point = adjustedPoint(pointFromClient(event.clientX, event.clientY), positionPathTool.objectId);
      setDraftPositionPath((current) => current?.type === "pen" ? { ...current, cursor: point } : current);
      return;
    }
    if (!drag && isVectorDrawingTool && draftGraphic?.type === "drawing" && draftGraphic.drawingKind === "vector") {
      const point = pointFromClient(event.clientX, event.clientY);
      setDraftGraphic((current) => current?.type === "drawing" && current.drawingKind === "vector" ? { ...current, cursor: point } : current);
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
    if (drag.kind === "drawing-pen-node") {
      const distance = Math.hypot(point.x - drag.anchor.x, point.y - drag.anchor.y);
      drag.moved = drag.moved || distance > 2 / viewport.zoom;
      setDraftGraphic((draft) => {
        if (draft?.type !== "drawing" || draft.drawingKind !== "vector") return draft;
        const points = draft.points.map((pathPoint, index) => {
          if (index !== drag.pointIndex) return pathPoint;
          if (!drag.moved) return { x: drag.anchor.x, y: drag.anchor.y };
          return {
            x: drag.anchor.x,
            y: drag.anchor.y,
            outX: point.x,
            outY: point.y,
            inX: drag.anchor.x * 2 - point.x,
            inY: drag.anchor.y * 2 - point.y,
          };
        });
        return { ...draft, points, cursor: drag.anchor, draggingHandle: drag.moved };
      });
      return;
    }
    if (drag.kind === "position-path-shape") {
      const current = adjustedPoint(point, drag.objectId);
      setDraftPositionPath({ type: drag.pathType, start: drag.start, current });
      return;
    }
    if (drag.kind === "position-path-pen-node") {
      const current = adjustedPoint(point, drag.objectId);
      const distance = Math.hypot(current.x - drag.anchor.x, current.y - drag.anchor.y);
      drag.moved = drag.moved || distance > 2 / viewport.zoom;
      setDraftPositionPath((draft) => {
        if (draft?.type !== "pen") return draft;
        const points = draft.points.map((pathPoint, index) => {
          if (index !== drag.pointIndex) return pathPoint;
          if (!drag.moved) return { x: drag.anchor.x, y: drag.anchor.y };
          return {
            x: drag.anchor.x,
            y: drag.anchor.y,
            outX: current.x,
            outY: current.y,
            inX: drag.anchor.x * 2 - current.x,
            inY: drag.anchor.y * 2 - current.y,
          };
        });
        return { ...draft, points, cursor: drag.anchor, draggingHandle: drag.moved };
      });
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
    if (drag.kind === "move-position-path") {
      onUpdatePositionPath(drag.objectId, translatePositionPath(drag.originalPath, point.x - drag.start.x, point.y - drag.start.y));
      return;
    }
    if (drag.kind === "position-path-point") {
      onUpdatePositionPath(drag.objectId, movePositionPathPoint(drag.originalPath, drag.pointIndex, adjustedPoint(point, drag.objectId)));
      return;
    }
    if (drag.kind === "position-path-handle") {
      onUpdatePositionPath(drag.objectId, movePositionPathHandle(drag.originalPath, drag.pointIndex, drag.side, point));
      return;
    }
    const original = drag.original;
    if (drag.kind === "image-crop-content") {
      const rotation = original.rotation || 0;
      const worldDeltaPoint = { x: original.x + point.x - drag.start.x, y: original.y + point.y - drag.start.y };
      const localDeltaPoint = rotatePoint(worldDeltaPoint, { x: original.x, y: original.y }, -rotation);
      onUpdate(original.id, {
        imageOffsetX: (original.imageOffsetX ?? 0) + localDeltaPoint.x - original.x,
        imageOffsetY: (original.imageOffsetY ?? 0) + localDeltaPoint.y - original.y,
      });
      return;
    }
    if (drag.kind === "drawing-path-node") {
      const local = drawingPointFromWorld(original, point);
      const source = original.points[drag.pointIndex];
      const dx = local.x - source.x;
      const dy = local.y - source.y;
      onUpdate(original.id, {
        points: original.points.map((pathPoint, index) => index === drag.pointIndex ? {
          ...pathPoint,
          x: local.x,
          y: local.y,
          ...(Number.isFinite(pathPoint.inX) && Number.isFinite(pathPoint.inY) ? { inX: pathPoint.inX + dx, inY: pathPoint.inY + dy } : {}),
          ...(Number.isFinite(pathPoint.outX) && Number.isFinite(pathPoint.outY) ? { outX: pathPoint.outX + dx, outY: pathPoint.outY + dy } : {}),
        } : pathPoint),
      });
      return;
    }
    if (drag.kind === "drawing-path-handle") {
      const local = drawingPointFromWorld(original, point);
      const xKey = drag.side === "in" ? "inX" : "outX";
      const yKey = drag.side === "in" ? "inY" : "outY";
      onUpdate(original.id, {
        points: original.points.map((pathPoint, index) => index === drag.pointIndex ? { ...pathPoint, [xKey]: local.x, [yKey]: local.y } : pathPoint),
      });
      return;
    }
    if (drag.kind === "marquee") {
      setMarquee({ x1: drag.start.x, y1: drag.start.y, x2: point.x, y2: point.y });
      return;
    }
    if (drag.kind === "camera-link") {
      setLinkPreview({ cameraId: original.id, point });
      return;
    }

    if (drag.kind === "position-rotate") {
      const raw = Math.atan2(point.y - drag.center.y, point.x - drag.center.x) * 180 / Math.PI - FACING_OFFSET[drag.original.type];
      const rotation = ((Math.round(event.shiftKey ? Math.round(raw / 15) * 15 : raw) % 360) + 360) % 360;
      setRotationReadout({ x: point.x, y: point.y, value: rotation });
      onUpdate(drag.id, { positions: drag.original.positions.map((position) => position.id === drag.positionId ? { ...position, rotation } : position) });
      return;
    }

    if (drag.kind === "position-point") {
      const target = adjustedPoint(point, drag.id);
      onUpdate(drag.id, { positions: drag.original.positions.map((position) => position.id === drag.positionId ? { ...position, x: Math.round(target.x), y: Math.round(target.y) } : position) });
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
            ? drag.originals.length === 1 ? { ...moved, wallId: null, wallT: null } : moved
            : item.type === "wall" || moved.positionPath ? moved
              // Al mover varios objetos juntos (la escena entera, por ejemplo) las posiciones los acompañan;
              // al arrastrar solo un personaje o una cámara se mueve su posición 1.
              : drag.originals.length > 1 && hasPositions(item) ? { x: moved.x, y: moved.y, positions: moved.positions } : { x: moved.x, y: moved.y },
        };
      }));
      return;
    }

    if (drag.kind === "move-wall-segment") {
      const dx = point.x - drag.start.x;
      const dy = point.y - drag.start.y;
      onUpdateMany(wallSegmentMoveUpdates(drag.wallObjects, drag.original, dx, dy));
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
      const nextAngle = pointerAngle + 90;
      const delta = shortestAngleDelta(drag.rotationAngle ?? nextAngle, nextAngle);
      drag.rotationDelta = (drag.rotationDelta ?? 0) + delta;
      drag.rotationAngle = nextAngle;
      const rotation = (original.rotation || 0) + drag.rotationDelta;
      // Mayús: pasos de 15°.
      const next = event.shiftKey ? Math.round(rotation / 15) * 15 : Math.round(rotation);
      setRotationReadout({ x: point.x, y: point.y, value: normalizeRotation(next) });
      onUpdate(original.id, { rotation: next });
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
      // Mismos límites que el inspector: la cámara admite de 1° (teleobjetivo) a 170° (ojo de pez).
      const angle = original.type === "camera" ? clamp(Math.round(difference * 2), 1, 170) : clamp(Math.round(difference * 2), 10, 140);
      onUpdate(original.id, original.type === "camera" ? { fieldOfViewAngle: angle } : { lightBeamAngle: angle });
      return;
    }
    if (drag.kind === "door-resize") {
      const local = rotatePoint(point, center, -(original.rotation || 0));
      onUpdate(original.id, { width: Math.max(40, Math.round(Math.abs(local.x - center.x) * 2)) });
      return;
    }
    if (drag.kind === "opacity") {
      const local = rotatePoint(point, center, -(original.rotation || 0));
      const halfWidth = Math.max(1, selectionSize(original).width / 2);
      onUpdate(original.id, { opacity: clamp((local.x - (center.x - halfWidth)) / (halfWidth * 2), 0, 1) });
      return;
    }
    const resizeMatch = drag.kind.match(/^(resize|image-crop)-(top-left|top|top-right|right|bottom-right|bottom|bottom-left|left)$/);
    if (resizeMatch) {
      const [, resizeMode, handle] = resizeMatch;
      const rotation = original.rotation || 0;
      const startLocal = rotatePoint(drag.start, center, -rotation);
      const currentLocal = rotatePoint(point, center, -rotation);
      const deltaX = currentLocal.x - startLocal.x;
      const deltaY = currentLocal.y - startLocal.y;
      const horizontalSign = handle.includes("left") ? -1 : handle.includes("right") ? 1 : 0;
      const verticalSign = handle.includes("top") ? -1 : handle.includes("bottom") ? 1 : 0;
      const minSize = resizeMode === "image-crop" ? 20 : 10;
      let width = horizontalSign ? Math.max(minSize, original.width + horizontalSign * deltaX) : original.width;
      let height = verticalSign ? Math.max(minSize, original.height + verticalSign * deltaY) : original.height;

      if (event.shiftKey) {
        const widthScale = width / Math.max(1, original.width);
        const heightScale = height / Math.max(1, original.height);
        const requestedScale = horizontalSign && verticalSign
          ? (Math.abs(widthScale - 1) >= Math.abs(heightScale - 1) ? widthScale : heightScale)
          : horizontalSign ? widthScale : heightScale;
        const minimumScale = Math.max(minSize / Math.max(1, original.width), minSize / Math.max(1, original.height));
        const scale = Math.max(minimumScale, requestedScale);
        width = original.width * scale;
        height = original.height * scale;
      }

      const localCenter = {
        x: center.x + horizontalSign * (width - original.width) / 2,
        y: center.y + verticalSign * (height - original.height) / 2,
      };
      const nextCenter = rotatePoint(localCenter, center, rotation);
      const update = { x: nextCenter.x, y: nextCenter.y, width, height };

      if (resizeMode === "image-crop") {
        // The image itself stays still while the crop frame changes around it.
        const originalImageCenter = rotatePoint({
          x: center.x + (original.imageOffsetX ?? 0),
          y: center.y + (original.imageOffsetY ?? 0),
        }, center, rotation);
        const nextImageCenterLocal = rotatePoint(originalImageCenter, nextCenter, -rotation);
        update.imageOffsetX = nextImageCenterLocal.x - nextCenter.x;
        update.imageOffsetY = nextImageCenterLocal.y - nextCenter.y;
      } else if (original.type === "image") {
        // Free transform scales the complete image and its existing crop together.
        const widthRatio = width / Math.max(1, original.width);
        const heightRatio = height / Math.max(1, original.height);
        update.imageContentWidth = Math.max(10, (original.imageContentWidth ?? original.width) * widthRatio);
        update.imageContentHeight = Math.max(10, (original.imageContentHeight ?? original.height) * heightRatio);
        update.imageOffsetX = (original.imageOffsetX ?? 0) * widthRatio;
        update.imageOffsetY = (original.imageOffsetY ?? 0) * heightRatio;
      }

      onUpdate(original.id, update);
      return;
    }
  };

  const handlePointerUp = (event) => {
    const drag = dragRef.current;
    if (drag?.kind === "draw-shape" && draftGraphic?.width >= 5 && draftGraphic?.height >= 5) {
      onAddObject("shape", { x: draftGraphic.x, y: draftGraphic.y }, draftGraphic, { keepToolActive: true, select: false });
      setDraftGraphic(null);
    }
    if (drag?.kind === "freehand" && drag.points.length > 1) {
      const points = smoothFreehandPoints(drag.points, drawingSmoothing);
      const bounds = drawingBounds(points);
      if (bounds) {
        onAddObject("drawing", { x: bounds.x, y: bounds.y }, {
          drawingKind: "freehand",
          closed: false,
          width: bounds.width,
          height: bounds.height,
          points: normalizeDrawingPoints(points, bounds),
          smoothing: drawingSmoothing,
        }, { keepToolActive: true, select: false });
      }
      setDraftGraphic(null);
    }
    if (drag?.kind === "drawing-pen-node") {
      setDraftGraphic((draft) => draft?.type === "drawing" && draft.drawingKind === "vector" ? { ...draft, cursor: drag.anchor, draggingHandle: false } : draft);
    }
    if (drag?.kind === "position-path-shape") {
      const current = draftPositionPath?.current ?? pointFromClient(event.clientX, event.clientY);
      const width = Math.abs(current.x - drag.start.x);
      const height = Math.abs(current.y - drag.start.y);
      if (width >= 20 && height >= 20) {
        onApplyPositionPath(drag.objectId, ellipsePathPoints(drag.start, current, drag.pathType === "circle"), { type: drag.pathType, closed: true });
      }
      setDraftPositionPath(null);
    }
    if (drag?.kind === "position-path-pen-node") {
      setDraftPositionPath((draft) => draft?.type === "pen" ? { ...draft, cursor: drag.anchor, draggingHandle: false } : draft);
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
    if (drag?.kind === "move-wall-segment") {
      const point = pointFromClient(event.clientX, event.clientY);
      onUpdateMany(wallSegmentMoveUpdates(drag.wallObjects, drag.original, point.x - drag.start.x, point.y - drag.start.y));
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
        if (!["door", "window"].includes(moved.type) || movedItems.length !== 1) {
          return {
            id: item.id,
            patch: moved.type === "wall" || moved.positionPath ? moved : { x: moved.x, y: moved.y },
          };
        }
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
          .filter((object) => object.id !== drag.original.id && object.type !== "wall" && object.visible !== false)
          .map((object) => ({ object, distance: Math.hypot(object.x - point.x, object.y - point.y) }))
          .filter(({ distance }) => distance <= threshold)
          .sort((left, right) => left.distance - right.distance)[0]?.object;
        if (target) onUpdate(drag.original.id, { trackingTargetId: target.id });
      }
      setLinkPreview(null);
    }
    setRotationReadout(null);
    dragRef.current = null;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
    if (drag && !["pan", "marquee", "draw-shape", "freehand", "position-path-shape", "position-path-pen-node"].includes(drag.kind)) onInteractionEnd();
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setContextMenu(null);
    const point = adjustedPoint(pointFromClient(event.clientX, event.clientY));
    const imageFile = [...(event.dataTransfer.files ?? [])].find(isDroppedImageFile);
    if (imageFile) {
      onImportImageFile?.(imageFile, point);
      return;
    }
    const payload = event.dataTransfer.getData("application/x-planta-object") || event.dataTransfer.getData("text/plain");
    const [type, variant] = payload.split(":");
    if (!["camera", "person", "light", "door", "window", "prop"].includes(type)) return;
    onAddObject(type, point, type === "window"
      ? { windowKind: variant || "sliding" }
      : type === "door"
        ? { doorKind: variant || "swing", width: variant === "double" ? 160 : variant === "sliding" ? 120 : 90 }
        : ["camera", "light", "prop"].includes(type) && variant
          ? variantOverrides(type, variant)
          : {});
  };

  const cursorMode = dragRef.current?.kind === "pan" || tool === "pan" || spacePressed
    ? "is-panning"
    : tool === "wall-split"
      ? "is-splitting"
    : isWallDrawingTool || isGraphicTool || isPositionPathTool
        ? "is-drawing"
        : "";
  const renderObjects = draftWall ? [...objects, draftWall] : objects;
  const axes = useMemo(() => axesReport(actionAxes, objects), [actionAxes, objects]);
  const axisObstacles = useMemo(() => labelObstacles(objects), [objects]);
  // El aviso de salto evita además los rótulos de los ejes visibles y el número de cada plano.
  const jumpObstacles = useMemo(() => {
    const rects = [...axisObstacles.rects];
    axes.axes.filter((axis) => axis.visible).forEach((report) => {
      const text = axisLabelText(report);
      const { label, cameraSide } = axisLabelLayout(report.geometry, report.side, text, axisObstacles);
      [[label, textWidth(text, 11, 0.12)], [cameraSide, textWidth("LADO DE CÁMARA", 9, 0.14)]].forEach(([point, width]) => {
        if (point) rects.push({ minX: point.x - width / 2, minY: point.y - 9, maxX: point.x + width / 2, maxY: point.y + 9 });
      });
    });
    objects.filter((object) => object.type === "camera" && String(object.shotNumber ?? "").trim()).forEach((camera) => {
      rects.push({ minX: camera.x + 24, minY: camera.y - 42, maxX: camera.x + 70, maxY: camera.y - 18 });
    });
    return { ...axisObstacles, rects };
  }, [axes, axisObstacles, objects]);
  const visibleAxisIds = useMemo(() => new Set(axes.axes.filter((axis) => axis.visible).map((axis) => axis.id)), [axes]);
  const wallRuns = useMemo(
    () => buildWallRuns(objects.filter((object) => object.type === "wall")),
    [objects],
  );
  const selectedWallIds = useMemo(() => {
    const ids = new Set(selectedIds.filter((id) => objects.find((object) => object.id === id)?.type === "wall"));
    objects.forEach((object) => {
      if (["door", "window"].includes(object.type) && object.wallId && selectedIds.includes(object.id)) ids.add(object.wallId);
    });
    return ids;
  }, [objects, selectedIds]);

  return (
    <main className="canvas-wrap">
      <CanvasToolbox
        tool={tool}
        onTool={onTool}
        onFit={onFit}
        drawingSmoothing={drawingSmoothing}
        onDrawingSmoothing={onDrawingSmoothing}
        hasSelection={Boolean(selected)}
        selectedIsImage={selected?.type === "image"}
      />
      <div
        ref={containerRef}
        className={`infinite-canvas ${cursorMode}`}
        onContextMenu={(event) => {
          event.preventDefault();
          if (tool.startsWith("wall")) return;
          if (isVectorDrawingTool && draftGraphic?.type === "drawing" && draftGraphic.drawingKind === "vector" && draftGraphic.points.length >= 2) {
            finishVectorDrawing(false);
            return;
          }
          if (positionPathTool?.type === "pen" && draftPositionPath?.type === "pen" && draftPositionPath.points.length >= 2) {
            finishDraftPositionPath();
            return;
          }
          if (isPositionPathTool) return;
          const bounds = containerRef.current?.getBoundingClientRect();
          setContextMenu({
            x: bounds ? event.clientX - bounds.left : event.clientX,
            y: bounds ? event.clientY - bounds.top : event.clientY,
            point: adjustedPoint(pointFromClient(event.clientX, event.clientY)),
          });
        }}
        onDragOver={(event) => {
          event.preventDefault();
          event.dataTransfer.dropEffect = "copy";
        }}
        onDrop={handleDrop}
      >
        {contextMenu && (
          <div
            className="canvas-context-menu"
            style={{ left: contextMenu.x, top: contextMenu.y }}
            role="menu"
            onPointerDown={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onImportImage?.(contextMenu.point);
                setContextMenu(null);
              }}
            >
              <FileImage size={15} />
              <span>Añadir imagen</span>
            </button>
          </div>
        )}
        {isWallDrawingTool && (
          <div className="wall-drawing-guide">
            <strong>Trazando muro</strong>
            <span>Clic: fijar nodo · Enter: terminar · Escape: cancelar · Shift: 45°</span>
          </div>
        )}
        {isPositionPathTool && (
          <div className="wall-drawing-guide position-path-guide">
            <strong>Trayectoria</strong>
            <span>{positionPathTool.type === "pen" ? "Clic: nodo · clic y arrastra: curva · Enter o botón derecho: aplicar" : "Arrastra sobre el lienzo para dibujar el recorrido"}</span>
          </div>
        )}
        <svg
          ref={canvasRef}
          className="drawing-canvas"
          viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`}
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
            {draftGraphic?.type === "drawing" && (
              <g className="graphic-draft">
                <path className="graphic-draft-line" d={pathDFromPoints([
                  ...(draftGraphic.points ?? []),
                  draftGraphic.drawingKind === "vector" && !draftGraphic.draggingHandle ? draftGraphic.cursor : null,
                ].filter(Boolean), false)} />
                {draftGraphic.drawingKind === "vector" && (draftGraphic.points ?? []).map((point, index) => <React.Fragment key={`draft-vector-${index}`}>
                  {(Number.isFinite(point.inX) || Number.isFinite(point.outX)) && <g className="position-path-draft-handles">
                    {Number.isFinite(point.inX) && Number.isFinite(point.inY) && <><path d={`M ${point.inX} ${point.inY} L ${point.x} ${point.y}`} /><circle cx={point.inX} cy={point.inY} r="3.5" /></>}
                    {Number.isFinite(point.outX) && Number.isFinite(point.outY) && <><path d={`M ${point.x} ${point.y} L ${point.outX} ${point.outY}`} /><circle cx={point.outX} cy={point.outY} r="3.5" /></>}
                  </g>}
                  <circle className="draft-vector-node" cx={point.x} cy={point.y} r="5" />
                </React.Fragment>)}
              </g>
            )}
            <PositionPathDraft draft={draftPositionPath} />
            {rotationReadout && (
              <g className="rotation-readout" transform={`translate(${rotationReadout.x + 18 / viewport.zoom} ${rotationReadout.y - 18 / viewport.zoom}) scale(${1 / viewport.zoom})`} pointerEvents="none">
                <rect x="-4" y="-13" width={String(rotationReadout.value).length * 7.5 + 16} height="19" rx="3" />
                <text x="4" y="0">{rotationReadout.value}°</text>
              </g>
            )}
            {axes.axes.filter((axis) => axis.visible).map((axis) => <ActionAxisLayer key={axis.id} report={axis} obstacles={axisObstacles} />)}
            {wallRuns.map((run) => (
              <WallAppearance
                key={`run-${run.id}`}
                wallKind={run.wallKind}
                thickness={run.thickness}
                color={run.color}
                d={run.d}
                walls={run.walls}
                start={run.start}
                end={run.end}
              />
            ))}
            {objects.filter((camera) => camera.type === "camera" && camera.trackingTargetId).map((camera) => {
              const target = objects.find((object) => object.id === camera.trackingTargetId && object.type !== "wall" && object.visible !== false);
              return target ? <CameraTrackingLine key={`tracking-${camera.id}`} camera={camera} target={target} selected={camera.id === selectedId} /> : null;
            })}
            {!animationMode && <TrajectoryLayer objects={objects} timeline={timeline} onSelectOwner={(id) => onSelectionChange([id])} />}
            {!animationMode && <PositionGhosts objects={objects} selectedId={selectedId} onPositionDown={startPositionInteraction} onPositionDoubleClick={togglePositionCorner} />}
            {renderObjects.map((object) => object.type === "wall" ? (
              <WallGraphic
                key={object.id}
                wall={object}
                selected={selectedWallIds.has(object.id)}
                showHandles={!multiSelection && object.id === selectedId}
                showBody={object.id === "draft" || selectedWallIds.has(object.id)}
                draft={object.id === "draft"}
                freeStart={object.id !== "draft" && isFreeWallEndpoint(objects, object, "start")}
                freeEnd={object.id !== "draft" && isFreeWallEndpoint(objects, object, "end")}
                onPointerDown={startObjectInteraction}
                onHandleDown={startHandleInteraction}
                onContinue={continueWallFromEndpoint}
                onStructureSelect={selectWallStructure}
              />
            ) : (
              <StandardObject
                key={object.id}
                object={object}
                selected={selectedIds.includes(object.id) && !(animationEditing && object.id === selectedId)}
                multiSelected={multiSelection}
                cropEditing={cropEditingId === object.id}
                onPointerDown={startObjectInteraction}
                onDoubleClick={openAdvancedObjectControls}
              />
            ))}
            {selected?.type === "drawing" && advancedSelectionId === selected.id && !multiSelection && (
              <DrawingPathEditor drawing={selected} onNodeDown={startDrawingPathNode} onHandleDown={startDrawingPathHandle} />
            )}
            {objects.filter((object) => object.type !== "wall" && object.type !== "text").map((object) => (
              <React.Fragment key={`name-${object.id}`}>
                {NAMED_IN_EXPORT.has(object.type) && <ExportName object={object} obstacles={jumpObstacles} />}
                {advancedSelectionId === object.id && !(animationEditing && object.id === selectedId) && <EditableName object={object} onUpdate={onUpdate} />}
              </React.Fragment>
            ))}
            {objects.filter((object) => object.type === "text" && object.id === advancedSelectionId && !object.locked).map((object) => (
              <TextEditor key={`edit-${object.id}`} object={object} onUpdate={onUpdate} onDone={() => setAdvancedSelectionId(null)} />
            ))}
            <CameraShotMarks objects={objects} heightAngleStyle={heightAngleStyle} />
            <CameraMovementMarks objects={objects} heightAngleStyle={heightAngleStyle} />
            <LightRoleLabels objects={objects} />
            {!animationMode && <PositionNumbers objects={objects} />}
            {objects.filter((object) => object.type === "camera").map((camera) => {
              if (camera.axisCrossingIntended) return null;
              const warning = axisJumpLabel(axes.cameras.get(camera.id)?.filter((check) => visibleAxisIds.has(check.axisId)));
              if (!warning) return null;
              // Junto a su cámara, en el primer sitio donde no pisa muros, objetos ni rótulos del eje.
              const at = placeNear({ center: camera, width: textWidth(warning, 10, -0.08), height: 13, obstacles: jumpObstacles });
              return <text key={`axis-jump-${camera.id}`} className="axis-jump-warning" x={at.x} y={at.y + 3.5}>{warning}</text>;
            })}
            {animationMode && <AnimationPaths
              objects={objects}
              timeline={timeline}
              selectedId={selectedId}
              selectedKeyframe={selectedKeyframe}
              selectedPathPoint={selectedPathPoint}
              onPathDown={selectAnimationPath}
              onNodeDown={startTimelineNode}
              onHandleDown={startTimelineHandle}
              onPathPointDown={startPositionPathPoint}
              onPathHandleDown={startPositionPathHandle}
            />}
            {selected?.type === "image" && cropEditingId === selected.id && <ImageCropOverlay object={selected} />}
            {selected && !multiSelection && selected.type !== "wall" && (
              <>
                {(tool === "transform" || (tool === "crop" && selected.type === "image") || (tool === "select" && selected.type === "text" && advancedSelectionId !== selected.id) || animationEditing) && <StandardControls
                  object={selected}
                  onHandleDown={startHandleInteraction}
                  rotationOnly={animationEditing}
                  cropActive={tool === "crop"}
                  onCropToggle={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    cropOriginalRef.current = null;
                    setCropEditingId(null);
                    onTool("select");
                  }}
                />}
                {!animationEditing && tool === "select" && FACING_OFFSET[selected.type] === undefined && selected.type !== "text" && canRotate(selected) && (
                  <SelectRotationHandle object={selected} onHandleDown={startHandleInteraction} />
                )}
                {!animationEditing && tool === "select" && FACING_OFFSET[selected.type] !== undefined && !selected.locked
                  && !(selected.type === "camera" && selected.trackingTargetId) && (
                  <AimHandle object={selected} onHandleDown={startHandleInteraction} />
                )}
                {/* Cada posición del recorrido se orienta igual que la figura real, con su propio punto. */}
                {!animationEditing && !animationMode && tool === "select" && hasPositions(selected) && !selected.locked && positionChain(selected).slice(1).map((point) => (
                  <AimHandle key={`aim-${point.id}`} object={{ ...selected, x: point.x, y: point.y, rotation: point.rotation }} onHandleDown={(event) => startPositionRotate(event, selected, point)} />
                ))}
                {!animationEditing && tool === "transform" && selected.type === "camera" && (
                  <CameraTrackingControl
                    camera={selected}
                    target={objects.find((object) => object.id === selected.trackingTargetId && object.type !== "wall" && object.visible !== false)}
                    previewPoint={linkPreview?.cameraId === selected.id ? linkPreview.point : null}
                    onHandleDown={startHandleInteraction}
                  />
                )}
                {!animationEditing && advancedSelectionId === selected.id && (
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
            {onOpenExample && <button type="button" className="empty-canvas-example" onClick={onOpenExample}>Abrir el ejemplo: una cena con dos personajes</button>}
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
