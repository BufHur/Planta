import { hasPositions, positionAlong } from "./positions.js";

export const DEFAULT_TIMELINE = { duration: 10, loop: false, tracks: {} };

const COMMON = ["x", "y", "rotation"];
const BY_TYPE = {
  camera: ["fieldOfViewDistance", "fieldOfViewAngle", "fieldOfViewOpacity", "trackingTargetId"],
  light: ["lightBeamDistance", "lightBeamAngle", "lightIntensity", "rotation"],
  person: ["lookDirectionVisible", "movementArrowVisible"],
  door: [],
  window: [],
  prop: [],
  image: ["width", "height", "imageContentWidth", "imageContentHeight", "imageOffsetX", "imageOffsetY", "imageScale", "opacity"],
  shape: ["width", "height", "fill", "strokeColor", "strokeWidth", "opacity"],
  drawing: ["width", "height", "strokeColor", "strokeWidth", "opacity"],
  text: ["width", "height", "fontSize", "fill", "opacity"],
};
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function captureAnimatableValues(object) {
  if (!object || object.type === "wall") return {};
  const keys = [...new Set([...COMMON, ...(BY_TYPE[object.type] ?? [])])];
  return Object.fromEntries(keys.filter((key) => object[key] !== undefined).map((key) => [key, object[key]]));
}

export function normalizeTimeline(input, objects = []) {
  const objectIds = new Set(objects.map((object) => object.id));
  const duration = clamp(Number(input?.duration) || DEFAULT_TIMELINE.duration, 1, 3600);
  const tracks = {};
  Object.entries(input?.tracks ?? {}).forEach(([objectId, keyframes]) => {
    if (!objectIds.has(objectId) || !Array.isArray(keyframes)) return;
    const normalized = keyframes
      .filter((keyframe) => keyframe && Number.isFinite(Number(keyframe.time)))
      .map((keyframe) => ({
        id: keyframe.id ?? crypto.randomUUID(),
        time: clamp(Number(keyframe.time), 0, duration),
        easing: ["linear", "smooth", "ease-in", "ease-out"].includes(keyframe.easing) ? keyframe.easing : "smooth",
        values: { ...(keyframe.values ?? {}) },
        spatial: keyframe.spatial
          && [keyframe.spatial.inX, keyframe.spatial.inY, keyframe.spatial.outX, keyframe.spatial.outY].every(Number.isFinite)
          ? { ...keyframe.spatial, linked: keyframe.spatial.linked !== false }
          : null,
      }))
      .sort((left, right) => left.time - right.time);
    if (normalized.length) tracks[objectId] = normalized;
  });
  return { duration, loop: Boolean(input?.loop), tracks };
}

export function upsertKeyframe(timeline, object, time, easing = "smooth") {
  const duration = clamp(Number(timeline?.duration) || 10, 1, 3600);
  const keyframes = [...(timeline?.tracks?.[object.id] ?? [])];
  const safeTime = clamp(Number(time) || 0, 0, duration);
  const index = keyframes.findIndex((keyframe) => Math.abs(keyframe.time - safeTime) < 0.01);
  const keyframe = {
    id: index >= 0 ? keyframes[index].id : crypto.randomUUID(),
    time: safeTime,
    easing,
    values: captureAnimatableValues(object),
    spatial: index >= 0 ? keyframes[index].spatial ?? null : null,
  };
  if (index >= 0) keyframes[index] = keyframe;
  else keyframes.push(keyframe);
  keyframes.sort((left, right) => left.time - right.time);
  return { ...timeline, duration, tracks: { ...(timeline?.tracks ?? {}), [object.id]: keyframes } };
}

export function upsertKeyframeValues(timeline, objectId, time, values, easing = "smooth") {
  const duration = clamp(Number(timeline?.duration) || 10, 1, 3600);
  const keyframes = [...(timeline?.tracks?.[objectId] ?? [])];
  const safeTime = clamp(Number(time) || 0, 0, duration);
  const keys = Object.keys(values);
  const index = keyframes.findIndex((keyframe) => (
    Math.abs(keyframe.time - safeTime) < 0.01
    && keys.some((key) => keyframe.values?.[key] !== undefined)
  ));
  if (index >= 0) {
    keyframes[index] = { ...keyframes[index], values: { ...keyframes[index].values, ...values } };
  } else {
    keyframes.push({ id: crypto.randomUUID(), time: safeTime, easing, values: { ...values }, spatial: null });
  }
  keyframes.sort((left, right) => left.time - right.time);
  return { ...timeline, duration, tracks: { ...(timeline?.tracks ?? {}), [objectId]: keyframes } };
}

const withoutPositionValues = (keyframe) => {
  const values = Object.fromEntries(Object.entries(keyframe.values ?? {}).filter(([key]) => !["x", "y"].includes(key)));
  if (!Object.keys(values).length) return null;
  return { ...keyframe, values, spatial: null };
};

export function replacePositionKeyframes(timeline, objectId, points, easing = "smooth") {
  const duration = clamp(Number(timeline?.duration) || 10, 1, 3600);
  const validPoints = (points ?? []).filter((point) => Number.isFinite(point?.x) && Number.isFinite(point?.y));
  if (validPoints.length < 2) return timeline;
  const tracks = { ...(timeline?.tracks ?? {}) };
  const preserved = (tracks[objectId] ?? []).map(withoutPositionValues).filter(Boolean);
  const lastIndex = validPoints.length - 1;
  const positionKeyframes = validPoints.map((point, index) => ({
    id: crypto.randomUUID(),
    time: Math.round((duration * index / lastIndex) * 100) / 100,
    easing,
    values: { x: point.x, y: point.y },
    spatial: null,
  }));
  tracks[objectId] = [...preserved, ...positionKeyframes].sort((left, right) => left.time - right.time);
  return { ...timeline, duration, tracks };
}

export function setPositionPathBoundaryKeyframes(timeline, objectId, points, closed = false, easing = "linear") {
  const duration = clamp(Number(timeline?.duration) || 10, 1, 3600);
  const validPoints = (points ?? []).filter((point) => Number.isFinite(point?.x) && Number.isFinite(point?.y));
  if (validPoints.length < 2) return timeline;
  const tracks = { ...(timeline?.tracks ?? {}) };
  const current = [...(tracks[objectId] ?? [])].sort((left, right) => left.time - right.time);
  const existingPosition = current.filter((keyframe) => Number.isFinite(keyframe.values?.x) && Number.isFinite(keyframe.values?.y));
  const preserved = current.map(withoutPositionValues).filter(Boolean);
  const startTime = existingPosition[0]?.time ?? 0;
  const endTime = Math.max(startTime + 0.1, existingPosition.at(-1)?.time ?? duration);
  const start = validPoints[0];
  const end = closed ? start : validPoints.at(-1);
  tracks[objectId] = [
    ...preserved,
    { id: crypto.randomUUID(), time: startTime, easing, values: { x: start.x, y: start.y }, spatial: null },
    { id: crypto.randomUUID(), time: Math.min(duration, endTime), easing, values: { x: end.x, y: end.y }, spatial: null },
  ].sort((left, right) => left.time - right.time);
  return { ...timeline, duration, tracks };
}

export function reversePositionKeyframes(timeline, objectId) {
  const keyframes = timeline?.tracks?.[objectId] ?? [];
  const positionFrames = keyframes
    .filter((keyframe) => Number.isFinite(keyframe.values?.x) && Number.isFinite(keyframe.values?.y))
    .sort((left, right) => left.time - right.time);
  if (positionFrames.length < 2) return timeline;
  const reversedPoints = positionFrames
    .map((keyframe) => ({ x: keyframe.values.x, y: keyframe.values.y }))
    .reverse();
  return replacePositionKeyframes(timeline, objectId, reversedPoints, positionFrames[0].easing ?? "smooth");
}

export function reversePositionPath(positionPath) {
  const points = (positionPath?.points ?? []).filter((point) => Number.isFinite(point?.x) && Number.isFinite(point?.y));
  if (points.length < 2) return positionPath ?? null;
  const closed = Boolean(positionPath?.closed);
  const body = closed && points.length > 2 && points[0].x === points.at(-1).x && points[0].y === points.at(-1).y
    ? points.slice(0, -1)
    : points;
  const reversed = [...body].reverse().map((point) => {
    const next = { ...point };
    if (Number.isFinite(point.outX) && Number.isFinite(point.outY)) {
      next.inX = point.outX;
      next.inY = point.outY;
    } else {
      delete next.inX;
      delete next.inY;
    }
    if (Number.isFinite(point.inX) && Number.isFinite(point.inY)) {
      next.outX = point.inX;
      next.outY = point.inY;
    } else {
      delete next.outX;
      delete next.outY;
    }
    return next;
  });
  return {
    ...positionPath,
    points: closed ? [...reversed, reversed[0]] : reversed,
  };
}

export function updateKeyframe(timeline, objectId, keyframeId, patch) {
  const keyframes = timeline?.tracks?.[objectId];
  if (!keyframes) return timeline;
  return {
    ...timeline,
    tracks: {
      ...timeline.tracks,
      [objectId]: keyframes.map((keyframe) => keyframe.id === keyframeId ? {
        ...keyframe,
        ...patch,
        time: patch.time === undefined ? keyframe.time : clamp(Number(patch.time), 0, timeline.duration),
        values: patch.values ? (patch.replaceValues ? patch.values : { ...keyframe.values, ...patch.values }) : keyframe.values,
      } : keyframe).sort((left, right) => left.time - right.time),
    },
  };
}

export function updateKeyframeValues(timeline, objectId, keyframeId, values) {
  const keyframe = timeline?.tracks?.[objectId]?.find((item) => item.id === keyframeId);
  if (!keyframe) return timeline;
  const dx = Number.isFinite(values.x) && Number.isFinite(keyframe.values?.x) ? values.x - keyframe.values.x : 0;
  const dy = Number.isFinite(values.y) && Number.isFinite(keyframe.values?.y) ? values.y - keyframe.values.y : 0;
  const spatial = keyframe.spatial && (dx || dy)
    ? {
        ...keyframe.spatial,
        inX: keyframe.spatial.inX + dx,
        inY: keyframe.spatial.inY + dy,
        outX: keyframe.spatial.outX + dx,
        outY: keyframe.spatial.outY + dy,
      }
    : keyframe.spatial;
  return updateKeyframe(timeline, objectId, keyframeId, { values, spatial });
}

export function moveKeyframeChannel(timeline, objectId, keyframeId, channel, time) {
  const frame = timeline?.tracks?.[objectId]?.find((item) => item.id === keyframeId);
  if (!frame || !channel) return updateKeyframe(timeline, objectId, keyframeId, { time });
  const channelKeys = channel === "position" ? ["x", "y"] : channel === "rotation" ? ["rotation"] : [];
  const channelValues = Object.fromEntries(Object.entries(frame.values ?? {}).filter(([key]) => channelKeys.includes(key)));
  const remainingValues = Object.fromEntries(Object.entries(frame.values ?? {}).filter(([key]) => !channelKeys.includes(key)));
  if (!Object.keys(remainingValues).length) return updateKeyframe(timeline, objectId, keyframeId, { time });
  let next = updateKeyframe(timeline, objectId, keyframeId, {
    time,
    values: channelValues,
    replaceValues: true,
    spatial: channel === "position" ? frame.spatial : null,
  });
  const keyframes = [...next.tracks[objectId], {
    id: crypto.randomUUID(),
    time: frame.time,
    easing: frame.easing,
    values: remainingValues,
    spatial: channel === "position" ? null : frame.spatial,
  }].sort((left, right) => left.time - right.time);
  return { ...next, tracks: { ...next.tracks, [objectId]: keyframes } };
}

export function removeKeyframe(timeline, objectId, keyframeId) {
  const remaining = (timeline?.tracks?.[objectId] ?? []).filter((keyframe) => keyframe.id !== keyframeId);
  const tracks = { ...(timeline?.tracks ?? {}) };
  if (remaining.length) tracks[objectId] = remaining;
  else delete tracks[objectId];
  return { ...timeline, tracks };
}

export function removeKeyframes(timeline, selections = []) {
  return selections.reduce(
    (current, selection) => {
      if (!selection.channel) return removeKeyframe(current, selection.objectId, selection.keyframeId);
      const frame = current.tracks?.[selection.objectId]?.find((item) => item.id === selection.keyframeId);
      if (!frame) return current;
      const channelKeys = selection.channel === "position" ? ["x", "y"] : selection.channel === "rotation" ? ["rotation"] : [];
      const values = Object.fromEntries(Object.entries(frame.values ?? {}).filter(([key]) => !channelKeys.includes(key)));
      return Object.keys(values).length
        ? updateKeyframe(current, selection.objectId, selection.keyframeId, { values, replaceValues: true, spatial: selection.channel === "position" ? null : frame.spatial })
        : removeKeyframe(current, selection.objectId, selection.keyframeId);
    },
    timeline,
  );
}

function eased(progress, easing) {
  if (easing === "linear") return progress;
  if (easing === "ease-in") return progress * progress;
  if (easing === "ease-out") return 1 - (1 - progress) ** 2;
  return progress * progress * (3 - 2 * progress);
}

function valuesBetween(from, to, progress) {
  const values = { ...from };
  new Set([...Object.keys(from), ...Object.keys(to)]).forEach((key) => {
    const start = from[key];
    const end = to[key];
    if (typeof start === "number" && typeof end === "number") {
      const difference = key === "rotation" ? rotationDifference(start, end) : end - start;
      values[key] = start + difference * progress;
    } else values[key] = progress < 0.5 ? start : end;
  });
  return values;
}

const rotationDifference = (start, end) => {
  const raw = end - start;
  if (Math.abs(raw) >= 360 || Math.abs(start) >= 360 || Math.abs(end) >= 360) return raw;
  return ((end - start + 540) % 360) - 180;
};

const pointFor = (keyframe) => ({ x: Number(keyframe.values?.x) || 0, y: Number(keyframe.values?.y) || 0 });

export function spatialHandles(keyframes, index) {
  const current = pointFor(keyframes[index]);
  const previous = pointFor(keyframes[Math.max(0, index - 1)]);
  const next = pointFor(keyframes[Math.min(keyframes.length - 1, index + 1)]);
  const stored = keyframes[index]?.spatial;
  if (stored && [stored.inX, stored.inY, stored.outX, stored.outY].every(Number.isFinite)) return stored;
  const dx = (next.x - previous.x) / 6;
  const dy = (next.y - previous.y) / 6;
  return { inX: current.x - dx, inY: current.y - dy, outX: current.x + dx, outY: current.y + dy, linked: true };
}

const cubic = (from, c1, c2, to, progress) => {
  const inverse = 1 - progress;
  return inverse ** 3 * from + 3 * inverse ** 2 * progress * c1 + 3 * inverse * progress ** 2 * c2 + progress ** 3 * to;
};

const cubicPoint = (from, to, progress) => {
  const c1 = Number.isFinite(from.outX) && Number.isFinite(from.outY) ? { x: from.outX, y: from.outY } : from;
  const c2 = Number.isFinite(to.inX) && Number.isFinite(to.inY) ? { x: to.inX, y: to.inY } : to;
  return {
    x: cubic(from.x, c1.x, c2.x, to.x, progress),
    y: cubic(from.y, c1.y, c2.y, to.y, progress),
  };
};

const cubicSegmentLength = (from, to, steps = 16) => {
  let length = 0;
  let previous = from;
  for (let index = 1; index <= steps; index += 1) {
    const point = cubicPoint(from, to, index / steps);
    length += Math.hypot(point.x - previous.x, point.y - previous.y);
    previous = point;
  }
  return length;
};

function samplePositionPath(positionPath, progress) {
  const points = (positionPath?.points ?? []).filter((point) => Number.isFinite(point?.x) && Number.isFinite(point?.y));
  if (points.length < 2) return null;
  const closed = Boolean(positionPath?.closed);
  const segments = points.slice(1).map((point, index) => ({
    from: points[index],
    to: point,
    length: cubicSegmentLength(points[index], point),
  })).filter((segment) => segment.length > 0.001);
  if (closed) {
    const first = points[0];
    const last = points.at(-1);
    const alreadyClosed = Math.hypot(first.x - last.x, first.y - last.y) < 0.001;
    if (!alreadyClosed) {
      const length = cubicSegmentLength(last, first);
      if (length > 0.001) segments.push({ from: last, to: first, length });
    }
  }
  const total = segments.reduce((sum, segment) => sum + segment.length, 0);
  if (!total) return points[0];
  let target = clamp(progress, 0, 1) * total;
  for (const segment of segments) {
    if (target <= segment.length) {
      const local = target / segment.length;
      return cubicPoint(segment.from, segment.to, local);
    }
    target -= segment.length;
  }
  return segments.at(-1).to;
}

export function valuesAtTime(keyframes, time, positionPath = null) {
  if (!keyframes?.length) return null;
  const values = {};
  const keys = new Set(keyframes.flatMap((keyframe) => Object.keys(keyframe.values ?? {})));
  keys.forEach((key) => {
    const channelFrames = keyframes.filter((keyframe) => keyframe.values?.[key] !== undefined);
    if (!channelFrames.length) return;
    if (time <= channelFrames[0].time) {
      values[key] = channelFrames[0].values[key];
      return;
    }
    if (time >= channelFrames.at(-1).time) {
      values[key] = channelFrames.at(-1).values[key];
      return;
    }
    const nextIndex = channelFrames.findIndex((keyframe) => keyframe.time >= time);
    const from = channelFrames[nextIndex - 1];
    const to = channelFrames[nextIndex];
    const progress = eased((time - from.time) / Math.max(0.001, to.time - from.time), to.easing);
    const start = from.values[key];
    const end = to.values[key];
    if (typeof start === "number" && typeof end === "number") {
      const difference = key === "rotation" ? rotationDifference(start, end) : end - start;
      values[key] = start + difference * progress;
    } else values[key] = progress < 0.5 ? start : end;
  });
  const positionFrames = keyframes.filter((keyframe) => Number.isFinite(keyframe.values?.x) && Number.isFinite(keyframe.values?.y));
  if (positionPath && positionFrames.length > 1) {
    const start = positionFrames[0];
    const end = positionFrames.at(-1);
    if (time <= start.time) {
      values.x = start.values.x;
      values.y = start.values.y;
    } else if (time >= end.time) {
      values.x = end.values.x;
      values.y = end.values.y;
    } else {
      const progress = eased((time - start.time) / Math.max(0.001, end.time - start.time), end.easing);
      const point = samplePositionPath(positionPath, progress);
      if (point) {
        values.x = point.x;
        values.y = point.y;
      }
    }
    return values;
  }
  if (positionFrames.length > 1 && time > positionFrames[0].time && time < positionFrames.at(-1).time) {
    const nextIndex = positionFrames.findIndex((keyframe) => keyframe.time >= time);
    const from = positionFrames[nextIndex - 1];
    const to = positionFrames[nextIndex];
    const progress = eased((time - from.time) / Math.max(0.001, to.time - from.time), to.easing);
    const fromHandle = spatialHandles(positionFrames, nextIndex - 1);
    const toHandle = spatialHandles(positionFrames, nextIndex);
    values.x = cubic(from.values.x, fromHandle.outX, toHandle.inX, to.values.x, progress);
    values.y = cubic(from.values.y, fromHandle.outY, toHandle.inY, to.values.y, progress);
  }
  return values;
}

export function interpolateTimelineObjects(objects, timeline, time) {
  return objects.map((object) => {
    const keyframes = timeline?.tracks?.[object.id];
    const values = valuesAtTime(keyframes, time, object.movementMode === "path" ? object.positionPath : null);
    // Sin fotogramas de posición, las posiciones numeradas se recorren a lo largo de toda la duración.
    const positioned = !keyframes?.some((keyframe) => Number.isFinite(keyframe.values?.x)) && hasPositions(object)
      ? positionAlong(object, time / Math.max(0.001, Number(timeline?.duration) || 10))
      : null;
    return values || positioned ? { ...object, ...values, ...positioned } : object;
  });
}
