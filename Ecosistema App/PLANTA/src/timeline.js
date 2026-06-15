export const DEFAULT_TIMELINE = { duration: 10, loop: false, tracks: {} };

const COMMON = ["x", "y", "rotation"];
const BY_TYPE = {
  camera: ["fieldOfViewDistance", "fieldOfViewAngle", "fieldOfViewOpacity", "trackingTargetId"],
  light: ["lightBeamDistance", "lightBeamAngle", "lightIntensity", "rotation"],
  person: ["lookDirectionVisible", "movementArrowVisible"],
  door: [],
  window: [],
  prop: [],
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
        values: patch.values ? { ...keyframe.values, ...patch.values } : keyframe.values,
      } : keyframe).sort((left, right) => left.time - right.time),
    },
  };
}

export function removeKeyframe(timeline, objectId, keyframeId) {
  const remaining = (timeline?.tracks?.[objectId] ?? []).filter((keyframe) => keyframe.id !== keyframeId);
  const tracks = { ...(timeline?.tracks ?? {}) };
  if (remaining.length) tracks[objectId] = remaining;
  else delete tracks[objectId];
  return { ...timeline, tracks };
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
      const difference = key === "rotation" ? ((end - start + 540) % 360) - 180 : end - start;
      values[key] = start + difference * progress;
    } else values[key] = progress < 0.5 ? start : end;
  });
  return values;
}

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

export function valuesAtTime(keyframes, time) {
  if (!keyframes?.length) return null;
  if (time <= keyframes[0].time) return keyframes[0].values;
  if (time >= keyframes.at(-1).time) return keyframes.at(-1).values;
  const nextIndex = keyframes.findIndex((keyframe) => keyframe.time >= time);
  const from = keyframes[nextIndex - 1];
  const to = keyframes[nextIndex];
  const progress = eased((time - from.time) / Math.max(0.001, to.time - from.time), to.easing);
  const values = valuesBetween(from.values, to.values, progress);
  if ([from.values?.x, from.values?.y, to.values?.x, to.values?.y].every(Number.isFinite)) {
    const fromHandle = spatialHandles(keyframes, nextIndex - 1);
    const toHandle = spatialHandles(keyframes, nextIndex);
    values.x = cubic(from.values.x, fromHandle.outX, toHandle.inX, to.values.x, progress);
    values.y = cubic(from.values.y, fromHandle.outY, toHandle.inY, to.values.y, progress);
  }
  return values;
}

export function interpolateTimelineObjects(objects, timeline, time) {
  return objects.map((object) => {
    const values = valuesAtTime(timeline?.tracks?.[object.id], time);
    return values ? { ...object, ...values } : object;
  });
}
