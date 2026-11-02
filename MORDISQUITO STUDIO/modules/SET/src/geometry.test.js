import test from "node:test";
import assert from "node:assert/strict";
import { alignAttachedDoors, buildWallRuns, cameraRotationTowards, constrainPointToAngles, contentBounds, doorPlacementOnWall, isClosingWallChain, isFreeWallEndpoint, moveObject, nearestWallParameter, openingPlacementOnNetwork, openingPlacementOnWall, orientTrackedCameras, quadraticPoint, snapPoint, snapWallNode, splitWallAndOpenings, splitWallGeometry, wallLength, wallNetworkIds, wallNodeUpdates, wallSegmentMoveUpdates, wallStructureSelectionIds, wallHatchPath } from "./geometry.js";
import { PROJECT_VERSION, createObject, createProject, createWall, normalizeProject, reorderObjects, selectionWithGroups } from "./projectModel.js";

test("export bounds contain wide visible beams and ignore hidden beams", () => {
  const camera = createObject("camera", "A", { x: -100, y: -200, fieldOfViewAngle: 140, fieldOfViewDistance: 300 });
  const bounds = contentBounds([camera], 0);
  const halfWidth = Math.tan(70 * Math.PI / 180) * 300;
  assert.ok(bounds.minY <= camera.y - halfWidth);
  assert.ok(bounds.maxY >= camera.y + halfWidth);
  const hidden = contentBounds([{ ...camera, fieldOfViewVisible: false }], 0);
  assert.ok(hidden.width < bounds.width);
});

test("calculates straight and curved wall lengths", () => {
  const straight = createWall("fixed", {
    x1: 0,
    y1: 0,
    x2: 300,
    y2: 0,
    controlX: 150,
    controlY: 0,
  });
  const curved = createWall("mobile", {
    x1: -200,
    y1: -100,
    x2: 200,
    y2: -100,
    controlX: 0,
    controlY: -300,
  });

  assert.equal(Math.round(wallLength(straight)), 300);
  assert.ok(wallLength(curved) > 400);
});

test("normalizes vector drawings as transparent editable paths", () => {
  const project = normalizeProject({ objects: [{
    id: "drawing-1",
    type: "drawing",
    name: "Recorrido",
    drawingKind: "vector",
    closed: true,
    fill: "#ffffff",
    width: 300,
    height: 180,
    points: [
      { x: -0.5, y: -0.5, outX: -0.2, outY: -0.6 },
      { x: 0.5, y: 0.5, inX: 0.2, inY: 0.4 },
    ],
  }] });
  const drawing = project.objects[0];
  assert.equal(drawing.drawingKind, "vector");
  assert.equal(drawing.closed, true);
  assert.equal(drawing.fill, "none");
  assert.equal(drawing.points.length, 2);
  assert.deepEqual(drawing.points[0], { x: -0.5, y: -0.5, outX: -0.2, outY: -0.6 });
});

test("renders connected wall segments as one continuous run", () => {
  const walls = [
    createWall("fixed", { id: "wall-1", x1: 0, y1: 0, x2: 200, y2: 0, controlX: 100, controlY: 0 }),
    createWall("fixed", { id: "wall-2", x1: 200, y1: 0, x2: 200, y2: 160, controlX: 200, controlY: 80 }),
  ];
  const runs = buildWallRuns(walls);

  assert.equal(runs.length, 1);
  assert.deepEqual(runs[0].wallIds, ["wall-1", "wall-2"]);
  assert.match(runs[0].d, /M 0 0 Q 100 0 200 0 Q 200 80 200 160/);
  assert.deepEqual(runs[0].start, { x: 0, y: 0, dx: 100, dy: 0 });
  assert.deepEqual(runs[0].end, { x: 200, y: 160, dx: 0, dy: 80 });
});

test("renders closed wall structures without open end caps", () => {
  const walls = [
    createWall("fixed", { id: "wall-1", x1: 0, y1: 0, x2: 200, y2: 0, controlX: 100, controlY: 0 }),
    createWall("fixed", { id: "wall-2", x1: 200, y1: 0, x2: 200, y2: 120, controlX: 200, controlY: 60 }),
    createWall("fixed", { id: "wall-3", x1: 200, y1: 120, x2: 0, y2: 120, controlX: 100, controlY: 120 }),
    createWall("fixed", { id: "wall-4", x1: 0, y1: 120, x2: 0, y2: 0, controlX: 0, controlY: 60 }),
  ];
  const runs = buildWallRuns(walls);

  assert.equal(runs.length, 1);
  assert.equal(runs[0].closed, true);
  assert.equal(runs[0].start, null);
  assert.equal(runs[0].end, null);
  assert.match(runs[0].d, /Z$/);
});

test("keeps disconnected walls in separate visual runs", () => {
  const walls = [
    createWall("fixed", { id: "wall-1", x1: 0, y1: 0, x2: 100, y2: 0 }),
    createWall("fixed", { id: "wall-2", x1: 300, y1: 0, x2: 400, y2: 0 }),
  ];

  assert.equal(buildWallRuns(walls).length, 2);
});

test("finds a connected wall network and moves a shared node together", () => {
  const walls = [
    createWall("fixed", { id: "wall-1", x1: 0, y1: 0, x2: 100, y2: 0, controlX: 50, controlY: 0 }),
    createWall("fixed", { id: "wall-2", x1: 100, y1: 0, x2: 100, y2: 100, controlX: 100, controlY: 50 }),
    createWall("fixed", { id: "wall-3", x1: 300, y1: 0, x2: 400, y2: 0 }),
  ];

  assert.deepEqual(wallNetworkIds(walls, "wall-1"), ["wall-1", "wall-2"]);
  const updates = wallNodeUpdates(walls, walls[0], "end", { x: 120, y: 20 });
  assert.equal(updates.length, 2);
  assert.deepEqual(updates.map((update) => update.patch), [
    { x2: 120, y2: 20, controlX: 60, controlY: 10 },
    { x1: 120, y1: 20, controlX: 110, controlY: 60 },
  ]);
  assert.equal(isFreeWallEndpoint(walls, walls[0], "start"), true);
  assert.equal(isFreeWallEndpoint(walls, walls[0], "end"), false);
});

test("moving one wall segment reshapes connected neighbours through shared nodes", () => {
  const walls = [
    createWall("fixed", { id: "wall-1", x1: 0, y1: 0, x2: 100, y2: 0, controlX: 50, controlY: 0 }),
    createWall("fixed", { id: "wall-2", x1: 100, y1: 0, x2: 100, y2: 100, controlX: 100, controlY: 50 }),
    createWall("fixed", { id: "wall-3", x1: 100, y1: 100, x2: 0, y2: 100, controlX: 50, controlY: 100 }),
  ];
  const updates = wallSegmentMoveUpdates(walls, walls[1], 20, 10);
  const byId = Object.fromEntries(updates.map((update) => [update.id, update.patch]));

  assert.deepEqual(byId["wall-1"], { x2: 120, y2: 10, controlX: 60, controlY: 5 });
  assert.deepEqual(byId["wall-2"], { x1: 120, y1: 10, controlX: 120, controlY: 60, x2: 120, y2: 110 });
  assert.deepEqual(byId["wall-3"], { x1: 120, y1: 110, controlX: 60, controlY: 105 });
});

test("wall structure selection includes connected walls and embedded openings", () => {
  const walls = [
    createWall("fixed", { id: "wall-1", x1: 0, y1: 0, x2: 100, y2: 0 }),
    createWall("fixed", { id: "wall-2", x1: 100, y1: 0, x2: 100, y2: 100 }),
    createWall("fixed", { id: "wall-3", x1: 300, y1: 0, x2: 400, y2: 0 }),
  ];
  const door = createObject("door", "Puerta 1", { id: "door-1", wallId: "wall-2" });
  const window = createObject("window", "Ventana 1", { id: "window-1", wallId: "wall-3" });

  assert.deepEqual(wallStructureSelectionIds([...walls, door, window], "wall-1"), ["wall-1", "wall-2", "door-1"]);
});

test("constrains wall previews to 45 degree increments", () => {
  const point = constrainPointToAngles({ x: 0, y: 0 }, { x: 80, y: 28 });
  assert.ok(Math.abs(point.y) < 0.0001);
});

test("merges wall nodes when their endpoints are very close", () => {
  const wall = createWall("fixed", { id: "wall-1", x1: 100, y1: 80, x2: 240, y2: 80 });

  assert.deepEqual(snapWallNode({ x: 108, y: 85 }, [wall], 12), { x: 100, y: 80 });
  assert.equal(snapWallNode({ x: 120, y: 100 }, [wall], 12), null);
  assert.equal(snapWallNode({ x: 101, y: 81 }, [wall], 12, ["wall-1"]), null);
});

test("detects when a wall chain returns to its first node", () => {
  const origin = { x: 100, y: 80 };

  assert.equal(isClosingWallChain({ x: 106, y: 86 }, origin, 2, 12), true);
  assert.equal(isClosingWallChain({ x: 130, y: 80 }, origin, 2, 12), false);
  assert.equal(isClosingWallChain({ x: 106, y: 86 }, origin, 1, 12), false);
});

test("keeps negative coordinates inside export bounds", () => {
  const wall = createWall("fixed", {
    x1: -500,
    y1: -200,
    x2: -100,
    y2: -200,
  });
  const bounds = contentBounds([wall]);

  assert.ok(bounds.minX < -500);
  assert.ok(bounds.maxX > -100);
});

test("moves an object's position path with the object", () => {
  const camera = createObject("camera", "Camara A", {
    x: 10,
    y: 20,
    movementMode: "path",
    positionPath: {
      type: "pen",
      closed: false,
      points: [{ x: 10, y: 20, outX: 50, outY: 80 }, { x: 100, y: 40, inX: 70, inY: 10 }],
    },
  });
  const moved = moveObject(camera, 15, -5);

  assert.equal(moved.x, 25);
  assert.equal(moved.y, 15);
  assert.deepEqual(moved.positionPath.points, [{ x: 25, y: 15, outX: 65, outY: 75 }, { x: 115, y: 35, inX: 85, inY: 5 }]);
});

test("migrates legacy projects and removes only the original demo", () => {
  const demo = [
    { type: "camera", x: 250, y: 435 },
    { type: "camera", x: 735, y: 455 },
    { type: "person", x: 435, y: 345 },
    { type: "person", x: 620, y: 345 },
    { type: "light", x: 315, y: 185 },
  ];
  const custom = [{ type: "camera", x: -120, y: 80, name: "Cámara libre" }];

  assert.equal(normalizeProject(demo, { removeDemo: true }).objects.length, 0);
  assert.equal(normalizeProject(custom, { removeDemo: true }).objects.length, 1);
  assert.equal(normalizeProject([]).version, PROJECT_VERSION);
  assert.deepEqual(normalizeProject([]).metadata, {
    production: "", author: "", shootingDate: "", notes: "",
    workTitle: "", sequenceNumber: "", sequenceTitle: "", sceneLetter: "", setName: "", intExt: "", timeOfDay: "",
  });
  assert.equal(normalizeProject(custom).objects[0].visible, true);
  assert.equal(normalizeProject(custom).objects[0].groupId, null);
});

test("normalizes layer folders and removes invalid folder references", () => {
  const project = normalizeProject({
    layerFolders: [{ id: "folder-1", name: "Arquitectura", collapsed: true }],
    objects: [
      { id: "wall-1", type: "wall", folderId: "folder-1" },
      { id: "camera-1", type: "camera", folderId: "missing-folder" },
    ],
  });

  assert.deepEqual(project.layerFolders, [{ id: "folder-1", name: "Arquitectura", collapsed: true }]);
  assert.equal(project.objects.find((object) => object.id === "wall-1").folderId, "folder-1");
  assert.equal(project.objects.find((object) => object.id === "camera-1").folderId, null);
});

test("keeps layer folders when saving a project", () => {
  const folders = [{ id: "folder-1", name: "Decorado", collapsed: false }];
  const project = createProject([], { centerX: 0, centerY: 0, zoom: 1 }, "Prueba", undefined, {}, folders);

  assert.deepEqual(project.layerFolders, folders);
});

test("normalizes architectural doors with opening defaults", () => {
  const project = normalizeProject([{ type: "door", name: "Puerta principal", x: 40, y: -20 }]);
  const door = project.objects[0];

  assert.equal(door.type, "door");
  assert.equal(door.width, 90);
  assert.equal(door.doorKind, "swing");
  assert.equal(door.swingDirection, "in");
  assert.equal(door.hingeSide, "left");
});

test("normalizes the three architectural window variants", () => {
  const project = normalizeProject([
    { type: "window", name: "Ventana corredera", windowKind: "sliding" },
    { type: "window", name: "Ventana fija", windowKind: "fixed" },
    { type: "window", name: "Ventana abatible", windowKind: "casement" },
  ]);

  assert.deepEqual(project.objects.map((window) => window.windowKind), ["sliding", "fixed", "casement"]);
  assert.ok(project.objects.every((window) => window.width === 120));
});

test("aligns a door with the nearest wall", () => {
  const wall = createWall("fixed", {
    id: "wall-1",
    x1: 0,
    y1: 100,
    x2: 300,
    y2: 100,
    controlX: 150,
    controlY: 100,
  });
  const placement = doorPlacementOnWall([wall], { x: 140, y: 124 });

  assert.equal(placement.wallId, "wall-1");
  assert.equal(placement.y, 100);
  assert.equal(placement.rotation, 0);
  assert.equal(doorPlacementOnWall([wall], { x: 140, y: 200 }), null);
});

test("keeps an attached door on a wall after the wall moves", () => {
  const wall = createWall("fixed", {
    id: "wall-1",
    x1: 100,
    y1: 200,
    x2: 300,
    y2: 200,
    controlX: 200,
    controlY: 200,
  });
  const door = createObject("door", "Puerta 1", { id: "door-1", wallId: wall.id, wallT: 0.5 });
  const aligned = alignAttachedDoors([wall, door])[1];

  assert.equal(aligned.x, 200);
  assert.equal(aligned.y, 200);
  assert.equal(aligned.rotation, 0);
});

test("keeps an attached window on a wall after the wall moves", () => {
  const wall = createWall("fixed", {
    id: "wall-1",
    x1: -100,
    y1: 50,
    x2: 100,
    y2: 50,
    controlX: 0,
    controlY: 50,
  });
  const window = createObject("window", "Ventana 1", { id: "window-1", wallId: wall.id, wallT: 0.25 });
  const aligned = alignAttachedDoors([wall, window])[1];

  assert.equal(aligned.x, -50);
  assert.equal(aligned.y, 50);
  assert.equal(aligned.wallThickness, 15);
});

test("slides an attached opening along its wall without leaving the ends", () => {
  const wall = createWall("fixed", {
    id: "wall-1",
    x1: 0,
    y1: 0,
    x2: 300,
    y2: 0,
    controlX: 150,
    controlY: 0,
  });
  const centered = openingPlacementOnWall(wall, { x: 210, y: 70 }, 90);
  const atEnd = openingPlacementOnWall(wall, { x: 400, y: 0 }, 90);

  assert.ok(Math.abs(centered.x - 210) < 3);
  assert.equal(centered.y, 0);
  assert.ok(Math.abs(atEnd.x - 255) < 0.001);
  assert.equal(atEnd.wallId, "wall-1");
});

test("moves an attached opening onto the next wall across a corner", () => {
  const horizontal = createWall("fixed", {
    id: "wall-1",
    x1: 0,
    y1: 0,
    x2: 300,
    y2: 0,
    controlX: 150,
    controlY: 0,
  });
  const vertical = createWall("fixed", {
    id: "wall-2",
    x1: 300,
    y1: 0,
    x2: 300,
    y2: 300,
    controlX: 300,
    controlY: 150,
  });
  const placement = openingPlacementOnNetwork([horizontal, vertical], horizontal.id, { x: 302, y: 150 }, 90);

  assert.equal(placement.wallId, vertical.id);
  assert.ok(Math.abs(placement.x - 300) < 0.001);
  assert.ok(Math.abs(placement.y - 150) < 3);
  assert.equal(placement.rotation, 90);
});

test("does not move an opening onto a disconnected nearby wall", () => {
  const source = createWall("fixed", { id: "wall-1", x1: 0, y1: 0, x2: 200, y2: 0 });
  const separate = createWall("fixed", { id: "wall-2", x1: 200, y1: 20, x2: 400, y2: 20 });
  const placement = openingPlacementOnNetwork([source, separate], source.id, { x: 300, y: 20 }, 60);

  assert.equal(placement.wallId, source.id);
});

test("splits straight and curved walls without changing their shape", () => {
  const wall = createWall("fixed", {
    id: "wall-1",
    x1: 0,
    y1: 0,
    controlX: 100,
    controlY: -100,
    x2: 200,
    y2: 0,
  });
  const split = splitWallGeometry(wall, 0.5);
  const midpoint = quadraticPoint(wall, 0.5);

  assert.deepEqual({ x: split.first.x2, y: split.first.y2 }, midpoint);
  assert.deepEqual({ x: split.second.x1, y: split.second.y1 }, midpoint);
  assert.ok(Math.abs(nearestWallParameter(wall, midpoint).t - 0.5) < 0.01);
});

test("reassigns architectural openings to the correct split wall", () => {
  const wall = createWall("fixed", { id: "wall-1", name: "Muro fijo 1", x1: 0, y1: 0, x2: 400, y2: 0 });
  const door = createObject("door", "Puerta 1", { id: "door-1", wallId: wall.id, wallT: 0.25 });
  const window = createObject("window", "Ventana 1", { id: "window-1", wallId: wall.id, wallT: 0.75 });
  const split = splitWallAndOpenings([wall, door, window], wall.id, { x: 200, y: 0 }, "wall-2");

  assert.equal(split.filter((object) => object.type === "wall").length, 2);
  assert.equal(split.find((object) => object.id === door.id).wallId, "wall-1");
  assert.equal(split.find((object) => object.id === window.id).wallId, "wall-2");
  assert.equal(split.find((object) => object.id === door.id).wallT, 0.5);
  assert.equal(split.find((object) => object.id === window.id).wallT, 0.5);
});

test("keeps a linked camera aimed at its person", () => {
  const person = createObject("person", "Personaje 1", { id: "person-1", x: 200, y: 100 });
  const camera = createObject("camera", "Cámara A", {
    id: "camera-1",
    x: 0,
    y: 100,
    rotation: 90,
    trackingTargetId: person.id,
  });
  const oriented = orientTrackedCameras([camera, person]);

  assert.equal(oriented[0].rotation, cameraRotationTowards(camera, person));
  assert.equal(oriented[0].rotation, -180);
  assert.equal(orientTrackedCameras([camera])[0].trackingTargetId, null);
});

test("a hidden tracking target keeps the camera link and its last orientation", () => {
  const person = createObject("person", "Ana", { id: "person-1", x: 200, y: 100 });
  const camera = createObject("camera", "Cámara A", { id: "camera-1", x: 0, y: 100, rotation: 33, trackingTargetId: person.id });
  const [hiddenCase] = orientTrackedCameras([camera, { ...person, visible: false }]);
  assert.equal(hiddenCase.trackingTargetId, person.id);
  assert.equal(hiddenCase.rotation, 33);
  const [shownAgain] = orientTrackedCameras([hiddenCase, person]);
  assert.equal(shownAgain.rotation, cameraRotationTowards(camera, person));
});

test("keeps a linked camera aimed at any visible scene object", () => {
  const image = createObject("image", "Coche referencia", { id: "image-1", x: 0, y: 240, width: 180, height: 100 });
  const hiddenImage = createObject("image", "Referencia oculta", { id: "image-2", x: 0, y: -240, visible: false });
  const camera = createObject("camera", "Cámara A", {
    id: "camera-1",
    x: 0,
    y: 0,
    rotation: 0,
    trackingTargetId: image.id,
  });
  const oriented = orientTrackedCameras([camera, image, hiddenImage]);

  assert.equal(oriented[0].rotation, cameraRotationTowards(camera, image));
  // Un objetivo oculto conserva el vínculo (antes se perdía); la cámara no se reorienta.
  const linkedToHidden = orientTrackedCameras([{ ...camera, trackingTargetId: hiddenImage.id }, image, hiddenImage])[0];
  assert.equal(linkedToHidden.trackingTargetId, hiddenImage.id);
  assert.equal(linkedToHidden.rotation, camera.rotation);
});

test("snaps to the grid or a nearby object only at the final position", () => {
  const person = createObject("person", "Personaje 1", { id: "person-1", x: 105, y: 85 });

  assert.deepEqual(snapPoint({ x: 43, y: 57 }, [], 20, 12), { x: 40, y: 60 });
  assert.deepEqual(snapPoint({ x: 108, y: 88 }, [person], 20, 12), { x: 105, y: 85 });
});

test("expands a selection to every member of the same group", () => {
  const objects = [
    createObject("camera", "Cámara A", { id: "camera-1", groupId: "group-1" }),
    createObject("person", "Personaje 1", { id: "person-1", groupId: "group-1" }),
    createObject("light", "Luz 1", { id: "light-1" }),
  ];

  assert.deepEqual(selectionWithGroups(objects, ["camera-1"]), ["camera-1", "person-1"]);
  assert.deepEqual(selectionWithGroups(objects, ["light-1"]), ["light-1"]);
});

test("changes visual order without mutating or losing layers", () => {
  const objects = [
    createObject("camera", "Cámara A", { id: "camera-1" }),
    createObject("person", "Personaje 1", { id: "person-1" }),
    createObject("light", "Luz 1", { id: "light-1" }),
  ];
  const reordered = reorderObjects(objects, "person-1", 1);

  assert.deepEqual(reordered.map((object) => object.id), ["camera-1", "light-1", "person-1"]);
  assert.deepEqual(objects.map((object) => object.id), ["camera-1", "person-1", "light-1"]);
  assert.equal(reorderObjects(objects, "camera-1", -1), objects);
});

test("export bounds include visible trajectories", async () => {
  const { trajectoryPoints } = await import("./geometry.js");
  const person = createObject("person", "Ana", { id: "p1", x: 0, y: 0 });
  const hidden = createObject("person", "Luis", { id: "p2", x: 0, y: 0, showTrajectory: false });
  const timeline = { duration: 10, tracks: {
    p1: [{ id: "a", time: 0, values: { x: 0, y: 0 } }, { id: "b", time: 5, values: { x: 900, y: 0 } }],
    p2: [{ id: "c", time: 0, values: { x: 0, y: 0 } }, { id: "d", time: 5, values: { x: -900, y: 0 } }],
  } };
  const points = trajectoryPoints([person, hidden], timeline);
  assert.deepEqual(points, [{ x: 0, y: 0 }, { x: 900, y: 0 }]);
  const bounds = contentBounds([person, hidden], 0, points);
  assert.ok(bounds.maxX >= 930);
  assert.ok(bounds.minX > -200);
});

test("la trama de un muro va a 45° respecto al muro en cualquier orientación", () => {
  const slopes = [0, 30, 90].map((degrees) => {
    const radians = degrees * Math.PI / 180;
    const wall = { x1: 0, y1: 0, x2: Math.cos(radians) * 200, y2: Math.sin(radians) * 200, controlX: Math.cos(radians) * 100, controlY: Math.sin(radians) * 100 };
    const [x1, y1, x2, y2] = wallHatchPath([wall], 12).split(" M ")[3].replace("M ", "").split(" L ").join(" ").split(" ").map(Number);
    return Math.round(Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI - degrees);
  });
  assert.deepEqual(slopes, [45, 45, 45]);
});

test("la trama de un muro no depende del sentido en que se dibujó", () => {
  const forward = { x1: 0, y1: 0, x2: 160, y2: -90, controlX: 80, controlY: -45 };
  const backward = { x1: 160, y1: -90, x2: 0, y2: 0, controlX: 80, controlY: -45 };
  assert.equal(wallHatchPath([backward], 12), wallHatchPath([forward], 12));
});

test("se giran a mano todos los objetos salvo muros, huecos pegados a muro y cámaras que siguen a alguien", async () => {
  const { canRotate, normalizeRotation } = await import("./geometry.js");
  const { createObject, createWall } = await import("./projectModel.js");
  assert.equal(canRotate(createObject("prop", "Sofá")), true);
  assert.equal(canRotate(createObject("door", "Puerta")), true);
  assert.equal(canRotate(createObject("door", "Puerta", { wallId: "w1", wallT: 0.5 })), false);
  assert.equal(canRotate(createObject("camera", "CAM 1", { trackingTargetId: "p1" })), false);
  assert.equal(canRotate(createObject("prop", "Mesa", { locked: true })), false);
  assert.equal(canRotate(createWall("fixed")), false);
  assert.equal(normalizeRotation(-90), 270);
  assert.equal(normalizeRotation(450), 90);
});
