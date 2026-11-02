import test from "node:test";
import assert from "node:assert/strict";
import { createObject, createWall } from "./projectModel.js";
import { axisLabelLayout, labelObstacles, placeNear } from "./axisLabels.js";

const room = () => [
  createWall("fixed", { x1: -300, y1: -225, x2: 300, y2: -225 }),
  createWall("fixed", { x1: 300, y1: -225, x2: 300, y2: 225 }),
  createWall("fixed", { x1: 300, y1: 225, x2: -300, y2: 225 }),
  createWall("fixed", { x1: -300, y1: 225, x2: -300, y2: -225 }),
];

const inside = (point, rect) => point.x >= rect.minX && point.x <= rect.maxX && point.y >= rect.minY && point.y <= rect.maxY;

test("el rótulo del eje no cruza un muro aunque el sitio preferido lo haga", () => {
  const objects = [...room(), createObject("person", "Lucía", { x: -100, y: 0 }), createObject("person", "Toni", { x: 100, y: 0 })];
  const geometry = { a: { x: -100, y: 0 }, b: { x: 100, y: 0 }, length: 200 };
  const text = "EJE 1 · 180° · Lucía — Toni";
  const { label, cameraSide } = axisLabelLayout(geometry, 1, text, labelObstacles(objects));
  const half = (text.length * 11 * 0.82 + 8) / 2;
  // Ni el principio ni el final del rótulo tocan el muro derecho (x = 300 ± 7,5).
  assert.ok(label.x + half < 292 || label.x - half > 308, `rótulo en ${label.x}`);
  assert.ok(Math.abs(label.y - -16) < 0.01 || Math.abs(label.y - 16) < 0.01);
  // «LADO DE CÁMARA» va al otro lado de la línea que el rótulo.
  assert.ok(Math.sign(cameraSide.y) !== Math.sign(label.y));
});

test("el rótulo esquiva a los personajes y sus posiciones", () => {
  const lucia = createObject("person", "Lucía", { x: 0, y: 0 });
  const toni = createObject("person", "Toni", { x: 200, y: 0, positions: [{ id: "p2", x: 330, y: -16, rotation: null }] });
  const obstacles = labelObstacles([lucia, toni, createObject("text", "Nota", { x: 700, y: 0, width: 40, height: 20 })]);
  const { label } = axisLabelLayout({ a: { x: 0, y: 0 }, b: { x: 200, y: 0 }, length: 200 }, 1, "EJE 1", obstacles);
  obstacles.rects.forEach((rect) => assert.ok(!inside(label, rect)));
});

test("sin lado de cámara no hay rótulo de lado", () => {
  const { cameraSide } = axisLabelLayout({ a: { x: 0, y: 0 }, b: { x: 200, y: 0 }, length: 200 }, 0, "EJE 1", labelObstacles([]));
  assert.equal(cameraSide, null);
});

test("el aviso de salto busca un sitio libre junto a su cámara", () => {
  const camera = createObject("camera", "CAM 1", { x: 0, y: 0 });
  // Una mesa justo debajo de la cámara, donde iría el aviso.
  const table = createObject("prop", "Mesa", { x: 0, y: 60, width: 140, height: 50 });
  const obstacles = labelObstacles([camera, table]);
  const at = placeNear({ center: camera, width: 90, height: 13, obstacles });
  obstacles.rects.forEach((rect) => assert.ok(at.x + 45 < rect.minX || at.x - 45 > rect.maxX || at.y + 6.5 < rect.minY || at.y - 6.5 > rect.maxY));
});
