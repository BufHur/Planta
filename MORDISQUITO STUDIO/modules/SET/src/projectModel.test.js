import test from "node:test";
import assert from "node:assert/strict";
import { normalizeProject, PROJECT_VERSION, projectsEquivalent } from "./projectModel.js";

test("compares projects structurally without serialising unchanged objects", () => {
  const project = normalizeProject({ objects: [{ id: "a", type: "camera", x: 0 }, { id: "b", type: "person", x: 10 }] });
  const same = { ...project, objects: project.objects.map((object) => ({ ...object })) };
  assert.equal(projectsEquivalent(project, same), true);
  assert.equal(projectsEquivalent(project, { ...project, viewport: { ...project.viewport } }), true);
  const moved = { ...project, objects: project.objects.map((object) => object.id === "b" ? { ...object, x: 11 } : object) };
  assert.equal(projectsEquivalent(project, moved), false);
  assert.equal(projectsEquivalent(project, { ...project, objects: project.objects.slice(1) }), false);
  assert.equal(projectsEquivalent(project, { ...project, scene: "Otra" }), false);
  const withPath = { ...project, objects: [{ ...project.objects[0], positionPath: { type: "pen", closed: false, points: [{ x: 0, y: 0 }, { x: 1, y: 1 }] } }, project.objects[1]] };
  const copiedPath = { ...withPath, objects: [{ ...withPath.objects[0], positionPath: structuredClone(withPath.objects[0].positionPath) }, project.objects[1]] };
  assert.equal(projectsEquivalent(withPath, copiedPath), true);
  assert.equal(projectsEquivalent(project, { ...project, objects: [{ ...project.objects[0], extra: 1 }, project.objects[1]] }), false);
});

test("rejects unrelated JSON and future projects rather than silently clearing the scene", () => {
  for (const value of [null, {}, { hello: "world" }, { objects: null }, { objects: [], version: PROJECT_VERSION + 1 }]) {
    assert.throws(() => normalizeProject(value));
  }
});

test("rejects duplicate identifiers, invalid geometry and external images", () => {
  for (const objects of [
    [{ type: "person", id: "a" }, { type: "camera", id: "a" }],
    [{ type: "camera", x: "invalid" }],
    [{ type: "wall", thickness: -15 }],
    [{ type: "image", src: "https://example.com/image.jpg" }],
    [{ type: "unsupported" }],
  ]) assert.throws(() => normalizeProject({ objects }));
});

test("keeps embedded images and legacy object arrays", () => {
  const src = "data:image/png;base64,iVBORw0KGgo=";
  const project = normalizeProject([{ type: "image", src, x: -50 }]);
  assert.equal(project.objects[0].src, src);
  assert.equal(project.objects[0].x, -50);
});

test("migrates legacy image dimensions without changing its aspect ratio", () => {
  const [image] = normalizeProject([{ type: "image", width: 280, height: 420 }]).objects;
  assert.equal(image.imageContentWidth, 280);
  assert.equal(image.imageContentHeight, 420);
  const [cropped] = normalizeProject([{ ...image, width: 100, imageContentWidth: 280 }]).objects;
  assert.equal(cropped.imageContentWidth, 280);
});
