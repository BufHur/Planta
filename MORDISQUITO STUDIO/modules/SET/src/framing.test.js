import test from "node:test";
import assert from "node:assert/strict";
import { axesReport, axisGeometry, axisJumpLabel, cameraOptics, charactersInFrame, framingLabel, normalizeActionAxes, sideOfAxis } from "./framing.js";
import { createObject } from "./projectModel.js";

// Cámara con rotación 180°: mira hacia +X (las cámaras de SET miran hacia -X local).
const camera = (name, x, y, rotation, fieldOfViewAngle = 40) => createObject("camera", name, { id: name, x, y, rotation, fieldOfViewAngle });
const person = (name, x, y) => createObject("person", name, { id: name, x, y });

test("el eje óptico sale de la cámara en la dirección de su rotación", () => {
  const optics = cameraOptics(camera("C", 0, 0, 180));
  assert.ok(Math.abs(Math.cos(optics.direction) - 1) < 1e-9);
  assert.ok(Math.abs(optics.origin.y + 6.6) < 1e-9);
});

test("detecta quién está en cuadro, quién entra por el borde y quién queda fuera", () => {
  const cam = camera("C", 0, 0, 180, 40);
  const objects = [
    cam,
    person("Ana", 300, 0),
    person("Luis", 300, 115),
    person("Marta", 300, 400),
    person("Detrás", -300, 0),
    { ...person("Oculta", 200, 0), visible: false },
  ];
  const framed = charactersInFrame(cam, objects);
  assert.deepEqual(framed.map((entry) => [entry.name, entry.status]), [["Ana", "full"], ["Luis", "edge"]]);
  assert.equal(framingLabel(framed), "Ana, Luis (borde)");
  assert.equal(framingLabel([]), "Nadie");
});

// Cámara que apunta a un punto: rotación = dirección − 180° (las cámaras miran hacia −X local).
const aimed = (name, x, y, target, extra = {}) => createObject("camera", name, {
  id: name, x, y, fieldOfViewAngle: 40,
  rotation: Math.atan2(target.y - y, target.x - x) * 180 / Math.PI - 180,
  ...extra,
});

test("un único eje: lado por mayoría y cámaras que lo saltan", () => {
  const ana = person("Ana", -100, 0);
  const luis = person("Luis", 100, 0);
  const objects = [ana, luis, aimed("CAM A", -60, 300, luis), aimed("CAM B", 60, 300, ana), aimed("CAM C", 0, -300, ana)];
  const axes = [{ id: "e1", personAId: "Ana", personBId: "Luis", side: "auto" }];
  const report = axesReport(axes, objects);
  const [axis] = report.axes;
  assert.equal(axis.label, "Eje 1");
  assert.equal(axis.primary, true);
  assert.equal(axis.side, 1);
  assert.equal(axis.tie, false);
  assert.deepEqual(axis.cameras.map((camera) => [camera.name, camera.jumps]), [["CAM A", false], ["CAM B", false], ["CAM C", true]]);
  assert.equal(axisJumpLabel(report.cameras.get("CAM C")), "Al otro lado del eje 1");
  assert.equal(axisJumpLabel(report.cameras.get("CAM C"), { intended: true }), "Cruza a propósito el eje 1");
  const forced = axesReport([{ ...axes[0], side: -1 }], objects);
  assert.deepEqual(forced.axes[0].cameras.filter((camera) => camera.jumps).map((camera) => camera.name), ["CAM A", "CAM B"]);
  assert.equal(sideOfAxis(axisGeometry(axes[0], objects), { x: 250, y: 2 }), 0);
  // Dos cámaras a cada lado en automático: empate; fijado a mano, no.
  const tied = [...objects, aimed("CAM D", 60, -300, luis)];
  assert.equal(axesReport(axes, tied).axes[0].tie, true);
  assert.equal(axesReport(axes, tied).cameras.get("CAM A")[0].tie, true);
  assert.equal(axesReport([{ ...axes[0], side: 1 }], tied).axes[0].tie, false);
});

test("en una cena cada cámara se compara solo con los ejes de quien tiene en cuadro", () => {
  // Mesa: Ana y Luis a un lado, Marta enfrente. Eje 1 Ana–Luis, eje 2 Ana–Marta.
  const ana = person("Ana", 0, 0);
  const luis = person("Luis", 200, 0);
  const marta = person("Marta", 0, 300);
  const axes = [
    { id: "e1", personAId: "Ana", personBId: "Luis", side: 1 },
    { id: "e2", personAId: "Ana", personBId: "Marta", side: 1 },
  ];
  const objects = [
    ana, luis, marta,
    // Plano de Luis desde el lado 1 del eje Ana–Luis (por debajo): no ve a Marta.
    aimed("CAM 1", 300, 150, luis, { fieldOfViewAngle: 20 }),
    // Plano de Marta desde el lado -1 del eje Ana–Marta (a la derecha): lo salta.
    aimed("CAM 2", 150, 450, marta, { fieldOfViewAngle: 20 }),
    // Inserto sin personajes: no se comprueba ningún eje.
    aimed("CAM 3", 600, 600, { x: 900, y: 900 }),
    // Eje fijado a mano: se comprueba aunque no vea a sus personajes.
    aimed("CAM 4", 600, 600, { x: 900, y: 900 }, { axisId: "e1" }),
  ];
  const report = axesReport(axes, objects);
  const checked = (name) => report.cameras.get(name).map((check) => `${check.label}:${check.jumps ? "salta" : "ok"}`);
  assert.deepEqual(checked("CAM 1"), ["Eje 1:ok"]);
  assert.deepEqual(checked("CAM 2"), ["Eje 2:salta"]);
  assert.deepEqual(checked("CAM 3"), []);
  assert.deepEqual(checked("CAM 4"), ["Eje 1:ok"]);
  assert.equal(report.axes[1].primary, false);
  const ignored = axesReport(axes, objects.map((object) => object.id === "CAM 2" ? { ...object, axisId: "none" } : object));
  assert.deepEqual(ignored.cameras.get("CAM 2"), []);
  assert.equal(axisJumpLabel([{ label: "Eje 1", jumps: true }, { label: "Eje 2", jumps: false }, { label: "Eje 3", jumps: true }]), "Al otro lado de los ejes 1 y 3");
  assert.equal(axisJumpLabel([{ label: "Eje 1", jumps: true }, { label: "Eje 3", jumps: true }], { intended: true }), "Cruza a propósito los ejes 1 y 3");
});

test("normaliza la lista de ejes y migra el eje único antiguo", () => {
  const objects = [person("Ana", 0, 0), person("Luis", 100, 0), person("Marta", 0, 100), camera("CAM A", 0, 100, 90)];
  assert.deepEqual(normalizeActionAxes(null, objects, { personAId: "Ana", personBId: "Luis", side: 1 }), [
    { id: "axis-Ana|Luis", personAId: "Ana", personBId: "Luis", side: 1, visible: true },
  ]);
  const axes = normalizeActionAxes([
    { id: "x", personAId: "Ana", personBId: "Luis" },
    { id: "y", personAId: "Luis", personBId: "Ana" },
    { id: "x", personAId: "Ana", personBId: "Marta", side: 7 },
    { personAId: "Ana", personBId: "CAM A" },
    { personAId: "Ana", personBId: "Ana" },
  ], objects);
  assert.deepEqual(axes.map((axis) => [axis.id, axis.personBId, axis.side]), [["x", "Luis", "auto"], ["axis-Ana|Marta", "Marta", "auto"]]);
  assert.equal(axesReport([], objects).axes.length, 0);
});
