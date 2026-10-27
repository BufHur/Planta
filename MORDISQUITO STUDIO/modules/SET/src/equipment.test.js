import test from "node:test";
import assert from "node:assert/strict";
import {
  CAMERA_VARIANTS,
  LIGHT_VARIANTS,
  PROP_CATALOG,
  fieldOfViewFromFocal,
  focalFromFieldOfView,
  fullFrameEquivalent,
  shotListRows,
  variantOverrides,
} from "./equipment.js";
import { createObject, normalizeProject } from "./projectModel.js";

test("calcula el ángulo de visión horizontal a partir de focal y sensor", () => {
  assert.equal(fieldOfViewFromFocal(35, 36), 54.4);
  assert.equal(fieldOfViewFromFocal(50, 36), 39.6);
  assert.equal(fieldOfViewFromFocal(50, 24.89), 28);
  assert.equal(fieldOfViewFromFocal(600, 36), 3.4);
  assert.equal(fieldOfViewFromFocal(1, 36), 170);
});

test("la focal derivada del ángulo recupera la focal introducida", () => {
  for (const [focal, sensor] of [[18, 23.5], [35, 36], [85, 24.89], [135, 36], [12, 17.3]]) {
    const angle = fieldOfViewFromFocal(focal, sensor);
    assert.equal(Math.round(focalFromFieldOfView(angle, sensor)), focal);
  }
  assert.equal(Math.round(fullFrameEquivalent(50, 24.89)), 72);
});

test("las variantes de la biblioteca producen valores iniciales coherentes", () => {
  const camera = variantOverrides("camera", "cine-modular");
  assert.equal(camera.cameraSubtype, "cine-modular");
  assert.equal(camera.fieldOfViewAngle, 54.4);
  assert.equal(variantOverrides("camera", "inexistente").cameraSubtype, null);
  const softbox = variantOverrides("light", "Softbox");
  assert.deepEqual([softbox.lightType, softbox.width, softbox.height, softbox.lightBeamAngle], ["Softbox", 84, 36, 90]);
  assert.deepEqual(variantOverrides("prop", "sofa"), { propKind: "sofa", width: 200, height: 90 });
  assert.equal(new Set(CAMERA_VARIANTS.map((variant) => variant.id)).size, CAMERA_VARIANTS.length);
  assert.equal(new Set(LIGHT_VARIANTS.map((variant) => variant.id)).size, LIGHT_VARIANTS.length);
  assert.equal(PROP_CATALOG.flatMap((group) => group.items).length, 26);
});

test("la lista de planos ordena por número y después por nombre", () => {
  const objects = [
    createObject("camera", "Cámara B", { shotNumber: "12B", fieldOfViewAngle: 39.6 }),
    createObject("person", "Ana"),
    createObject("camera", "Cámara C"),
    createObject("camera", "Cámara A", { shotNumber: "12A", shotSize: "Plano medio", cameraSubtype: "dslr", cameraSensorWidth: 24.89 }),
  ];
  const rows = shotListRows(objects);
  assert.deepEqual(rows.map((row) => row.name), ["Cámara A", "Cámara B", "Cámara C"]);
  assert.equal(rows[0].equipment, "DSLR / mirrorless");
  assert.equal(rows[0].sensor, "Super 35 (24,9 mm)");
  assert.equal(rows[1].focal, 50);
  assert.equal(rows[0].size, "Plano medio");
});

test("los proyectos antiguos reciben los campos nuevos de cámara sin cambiar su óptica", () => {
  const project = normalizeProject({ version: 10, objects: [{ id: "c1", type: "camera", name: "Cámara A", x: 0, y: 0, fieldOfViewAngle: 70 }] });
  const [camera] = project.objects;
  assert.equal(camera.fieldOfViewAngle, 70);
  assert.equal(camera.cameraSubtype, null);
  assert.equal(camera.cameraSensorWidth, 36);
  assert.equal(camera.shotDescription, "");
  assert.throws(() => normalizeProject({ objects: [{ id: "c2", type: "camera", cameraSensorWidth: -1 }] }));
});
