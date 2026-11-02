import test from "node:test";
import assert from "node:assert/strict";
import { buildLegend } from "./legend.js";
import { LENS_TYPES, lensFieldOfView, lensTypeOf, movementMark } from "./equipment.js";
import { createObject, createWall } from "./projectModel.js";

test("la leyenda explica solo lo que aparece en la planta", () => {
  const objects = [
    createObject("person", "Lucía", { color: "#cc3300", positions: [{ x: 100, y: 0 }] }),
    createObject("person", "Madre & <hija>"),
    createObject("camera", "CAM 1", { shotNumber: "1", shotMovement: "Panorámica a la derecha", positions: [{ x: 0, y: 200 }] }),
    createWall("fixed", { x1: 0, y1: 0, x2: 300, y2: 0 }),
  ];
  const legend = buildLegend(objects, { x: 10, y: 20 });
  assert.deepEqual(legend.rows, ["Lucía", "Madre & <hija>", "Cámara y n.º de plano", "Travelling", "Panorámica", "Muro fijo"]);
  assert.ok(legend.markup.includes("Madre &amp; &lt;hija&gt;"));
  assert.ok(legend.markup.startsWith('<g class="plan-legend" transform="translate(10 20)">'));
  assert.equal(buildLegend([]), null);
  assert.ok(buildLegend(objects, { withAxis: true }).rows.includes("Eje de acción (180°)"));
  assert.ok(!legend.rows.includes("Eje de acción (180°)"));
});

test("objetivo angular, normal o tele según la focal equivalente", () => {
  assert.equal(lensTypeOf({ fieldOfViewAngle: 54 }).label, "Normal");
  LENS_TYPES.forEach((lens) => {
    assert.equal(lensTypeOf({ fieldOfViewAngle: lensFieldOfView(lens.id, 36), cameraSensorWidth: 36 }).id, lens.id);
    assert.equal(lensTypeOf({ fieldOfViewAngle: lensFieldOfView(lens.id, 24.9), cameraSensorWidth: 24.9 }).id, lens.id);
  });
});

test("cada movimiento de cámara tiene su símbolo, también los de versiones anteriores", () => {
  assert.deepEqual(movementMark("Panorámica a la izquierda"), { kind: "pan", direction: -1 });
  assert.deepEqual(movementMark("Dolly out"), { kind: "dolly", direction: -1 });
  assert.deepEqual(movementMark("Grúa sube"), { kind: "crane", direction: -1 });
  assert.deepEqual(movementMark("Cámara en mano"), { kind: "tag", label: "EN MANO" });
  assert.equal(movementMark("Fijo"), null);
  assert.equal(movementMark(""), null);
});
