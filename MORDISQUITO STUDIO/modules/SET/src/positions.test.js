import test from "node:test";
import assert from "node:assert/strict";
import { nextPositionPoint, positionAlong, positionChain, positionSamples } from "./positions.js";
import { createObject } from "./projectModel.js";
import { interpolateTimelineObjects } from "./timeline.js";
import { trajectoryPoints } from "./geometry.js";
import { shotListRows } from "./equipment.js";

test("la posición 1 es el propio objeto y un personaje mira hacia donde llega por la curva", () => {
  const person = createObject("person", "Lucía", { x: 0, y: 0, rotation: 0, positions: [{ x: 200, y: 0 }, { x: 200, y: 300, rotation: 45 }] });
  const chain = positionChain(person);
  assert.deepEqual(chain.map(({ x, y }) => [x, y]), [[0, 0], [200, 0], [200, 300]]);
  // Llega a la posición 2 girando ya hacia la 3: la curva entra en diagonal.
  assert.equal(chain[1].rotation, 146);
  assert.equal(chain[2].rotation, 45);
});

test("una cámara en travelling conserva su orientación y la siguiente posición es lateral", () => {
  const camera = createObject("camera", "CAM 1", { x: 0, y: 0, rotation: 0, positions: [{ x: 0, y: 300 }] });
  assert.equal(positionChain(camera)[1].rotation, 0);
  assert.deepEqual(nextPositionPoint(camera, 100), { x: 0, y: 400 });
});

test("las posiciones se normalizan y descartan las que no tienen coordenadas", () => {
  const person = createObject("person", "Madre", { positions: [{ x: "10", y: 20 }, { x: null }, { x: 5, y: 6, rotation: null }] });
  assert.equal(person.positions.length, 2);
  assert.equal(person.positions[0].x, 10);
  assert.equal(person.positions[1].rotation, null);
  assert.ok(person.positions[0].id);
});

test("Animar recorre las posiciones a lo largo de la duración si no hay fotogramas", () => {
  const person = createObject("person", "Lucía", { x: 0, y: 0, positions: [{ x: 100, y: 0 }, { x: 100, y: 100 }] });
  const [middle] = interpolateTimelineObjects([person], { duration: 10, tracks: {} }, 5);
  assert.ok(Math.hypot(middle.x - 100, middle.y) < 15);
  assert.deepEqual(positionAlong(person, 1), { x: 100, y: 100, rotation: 180 });
});

test("las posiciones cuentan para el encuadre de la exportación y marcan el travelling", () => {
  const camera = createObject("camera", "CAM 1", { x: 0, y: 0, positions: [{ x: 500, y: 0 }] });
  assert.ok(trajectoryPoints([camera], { tracks: {} }).some((point) => point.x === 500));
  assert.equal(shotListRows([camera])[0].movement, "Travelling");
});


test("el personaje pasa en curva por sus posiciones y mira según la curva", () => {
  const person = createObject("person", "Lucía", { x: 0, y: 0, positions: [{ x: 200, y: 0 }, { x: 200, y: 200 }] });
  const middle = positionSamples(person).find((sample) => sample.segment === 0 && sample.t === 0.5);
  assert.ok(middle.y < -5, "el primer tramo se curva antes de girar");
  const quarter = positionAlong(person, 0.5);
  assert.ok(quarter.rotation > 90 && quarter.rotation < 180, "a mitad de curva mira en diagonal");
});

test("una esquina llega y sale recta; cámara y trayectoria recta no se curvan", () => {
  const corner = createObject("person", "Lucía", { x: 0, y: 0, positions: [{ x: 200, y: 0, corner: true }, { x: 200, y: 200 }] });
  assert.ok(positionSamples(corner).filter((sample) => sample.segment === 0).every((sample) => Math.abs(sample.y) < 0.001));
  // En la esquina llega recto (mirando a la derecha) y desde ahí gira en seco.
  assert.equal(positionChain(corner)[1].rotation, 90);
  const straight = createObject("person", "Madre", { x: 0, y: 0, straightTrajectory: true, positions: [{ x: 200, y: 0 }, { x: 200, y: 200 }] });
  assert.ok(positionSamples(straight).filter((sample) => sample.segment === 0).every((sample) => Math.abs(sample.y) < 0.001));
  const camera = createObject("camera", "CAM 1", { x: 0, y: 0, positions: [{ x: 200, y: 0 }, { x: 200, y: 200 }] });
  assert.ok(positionSamples(camera).filter((sample) => sample.segment === 0).every((sample) => Math.abs(sample.y) < 0.001));
});
