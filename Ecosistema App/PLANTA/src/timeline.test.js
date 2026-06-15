import assert from "node:assert/strict";
import test from "node:test";
import { interpolateTimelineObjects, normalizeTimeline, upsertKeyframe, valuesAtTime } from "./timeline.js";

test("interpolates position and shortest rotation", () => {
  const values = valuesAtTime([
    { time: 0, easing: "linear", values: { x: 0, rotation: 350 } },
    { time: 10, easing: "linear", values: { x: 100, rotation: 10 } },
  ], 5);
  assert.equal(values.x, 50);
  assert.equal(values.rotation, 360);
});

test("keeps discrete values until transition midpoint", () => {
  const values = valuesAtTime([
    { time: 0, easing: "linear", values: { trackingTargetId: "a" } },
    { time: 10, easing: "linear", values: { trackingTargetId: "b" } },
  ], 4);
  assert.equal(values.trackingTargetId, "a");
});

test("removes tracks belonging to missing objects", () => {
  const timeline = normalizeTimeline({ tracks: {
    present: [{ id: "k1", time: 0, values: { x: 0 } }],
    missing: [{ id: "k2", time: 0, values: { x: 0 } }],
  } }, [{ id: "present" }]);
  assert.deepEqual(Object.keys(timeline.tracks), ["present"]);
});

test("does not overwrite base object values", () => {
  const objects = [{ id: "camera", type: "camera", x: 0, y: 0, rotation: 0 }];
  const animated = interpolateTimelineObjects(objects, { tracks: { camera: [
    { time: 0, easing: "linear", values: { x: 0, y: 0, rotation: 0 } },
    { time: 5, easing: "linear", values: { x: 50, y: 100, rotation: 90 } },
  ] } }, 2.5);
  assert.equal(animated[0].x, 25);
  assert.equal(objects[0].x, 0);
});

test("uses bezier handles for curved movement", () => {
  const values = valuesAtTime([
    { time: 0, easing: "linear", values: { x: 0, y: 0 }, spatial: { inX: -20, inY: 0, outX: 0, outY: 100, linked: false } },
    { time: 10, easing: "linear", values: { x: 100, y: 0 }, spatial: { inX: 100, inY: 100, outX: 120, outY: 0, linked: false } },
  ], 5);
  assert.equal(values.x, 50);
  assert.equal(values.y, 75);
});

test("creates distinct keyframes while preserving the base object", () => {
  const base = { id: "camera", type: "camera", x: 10, y: 20, rotation: 0 };
  let timeline = { duration: 10, loop: false, tracks: {} };
  timeline = upsertKeyframe(timeline, base, 0);
  timeline = upsertKeyframe(timeline, { ...base, x: 210 }, 5);

  assert.equal(timeline.tracks.camera.length, 2);
  assert.equal(interpolateTimelineObjects([base], timeline, 2.5)[0].x, 110);
  assert.equal(base.x, 10);
});
