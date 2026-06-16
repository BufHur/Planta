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
      const difference = key === "rotation" ? ((end - start + 540) % 360) - 180 : end - start;
      values[key] = start + difference * progress;
    } else values[key] = progress < 0.5 ? start : end;
  });
  const positionFrames = keyframes.filter((keyframe) => Number.isFinite(keyframe.values?.x) && Number.isFinite(keyframe.values?.y));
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
    const values = valuesAtTime(timeline?.tracks?.[object.id], time);
    return values ? { ...object, ...values } : object;
  });
}
