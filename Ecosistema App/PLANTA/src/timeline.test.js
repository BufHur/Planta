import assert from "node:assert/strict";
import test from "node:test";
import { interpolateTimelineObjects, normalizeTimeline, removeKeyframes, updateKeyframeValues, upsertKeyframe, upsertKeyframeValues, valuesAtTime } from "./timeline.js";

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

test("removes several selected keyframes without changing scene objects", () => {
  const objects = [
    { id: "person", type: "person", x: 10, y: 20, rotation: 0 },
    { id: "camera", type: "camera", x: 30, y: 40, rotation: 0 },
  ];
  const timeline = {
    duration: 10,
    loop: false,
    tracks: {
      person: [
        { id: "p1", time: 0, values: { x: 10 } },
        { id: "p2", time: 5, values: { x: 50 } },
      ],
      camera: [{ id: "c1", time: 2, values: { x: 30 } }],
    },
  };

  const next = removeKeyframes(timeline, [
    { objectId: "person", keyframeId: "p2" },
    { objectId: "camera", keyframeId: "c1" },
  ]);

  assert.deepEqual(next.tracks.person.map((keyframe) => keyframe.id), ["p1"]);
  assert.equal(next.tracks.camera, undefined);
  assert.deepEqual(objects, [
    { id: "person", type: "person", x: 10, y: 20, rotation: 0 },
    { id: "camera", type: "camera", x: 30, y: 40, rotation: 0 },
  ]);
});

test("updates the selected keyframe without creating another one", () => {
  const timeline = {
    duration: 10,
    loop: false,
    tracks: {
      person: [{
        id: "p1",
        time: 4,
        easing: "smooth",
        values: { x: 20, y: 30, rotation: 0 },
        spatial: { inX: 10, inY: 30, outX: 30, outY: 30, linked: true },
      }],
    },
  };

  const rotated = updateKeyframeValues(timeline, "person", "p1", { rotation: 90 });
  const moved = updateKeyframeValues(rotated, "person", "p1", { x: 40, y: 50 });

  assert.equal(moved.tracks.person.length, 1);
  assert.equal(moved.tracks.person[0].time, 4);
  assert.deepEqual(moved.tracks.person[0].values, { x: 40, y: 50, rotation: 90 });
  assert.deepEqual(moved.tracks.person[0].spatial, { inX: 30, inY: 50, outX: 50, outY: 50, linked: true });
});

test("adds rotation keys without changing position keys", () => {
  let timeline = { duration: 10, loop: false, tracks: {} };
  timeline = upsertKeyframeValues(timeline, "person", 0, { x: 0, y: 0 });
  timeline = upsertKeyframeValues(timeline, "person", 6, { x: 120, y: 40 });
  timeline = upsertKeyframeValues(timeline, "person", 0, { rotation: 0 });
  timeline = upsertKeyframeValues(timeline, "person", 6, { rotation: 90 });
  timeline = upsertKeyframeValues(timeline, "person", 2.7, { rotation: 45 });

  const positionFrames = timeline.tracks.person.filter((frame) => Number.isFinite(frame.values.x));
  const rotationFrames = timeline.tracks.person.filter((frame) => Number.isFinite(frame.values.rotation));
  assert.deepEqual(positionFrames.map((frame) => frame.time), [0, 6]);
  assert.deepEqual(rotationFrames.map((frame) => frame.time), [0, 2.7, 6]);
  assert.equal(valuesAtTime(timeline.tracks.person, 2.7).rotation, 45);
});
