import test from "node:test";
import assert from "node:assert/strict";
import { freeSpot } from "./placement.js";

const at = (type, x, y) => ({ type, x, y });

test("un objeto nuevo cae en el ancla si está libre", () => {
  assert.deepEqual(freeSpot([], { x: 10, y: 20 }), { x: 10, y: 20 });
});

test("una cámara nueva no tapa al personaje que ya está en el centro", () => {
  const objects = [at("person", 0, 0)];
  const spot = freeSpot(objects, { x: 0, y: 0 });
  assert.ok(Math.hypot(spot.x, spot.y) >= 70);
});

test("varios objetos seguidos quedan escalonados, sin solaparse", () => {
  let objects = [];
  for (const type of ["person", "camera", "light", "person", "camera"]) {
    const spot = freeSpot(objects, { x: 0, y: 0 });
    objects = [...objects, at(type, spot.x, spot.y)];
  }
  for (let i = 0; i < objects.length; i += 1) {
    for (let j = i + 1; j < objects.length; j += 1) {
      assert.ok(Math.hypot(objects[i].x - objects[j].x, objects[i].y - objects[j].y) >= 70, `${i} y ${j} se solapan`);
    }
  }
});

test("muros y puertas no cuentan como ocupados", () => {
  assert.deepEqual(freeSpot([at("wall", 0, 0), at("door", 0, 0)], { x: 0, y: 0 }), { x: 0, y: 0 });
});
