// Proyecto de ejemplo que se abre en un clic: una escena de dos personajes en un salón.
// Sirve para enseñar SET de principio a fin (cámaras numeradas, trayectoria, altura y
// angulación, eje de 180°, lista de planos y PDF) sin dibujar nada antes.
import { doorPlacementOnWall } from "./geometry.js";
import { fieldOfViewFromFocal, variantOverrides } from "./equipment.js";
import { createObject, createWall, normalizeProject } from "./projectModel.js";

export const EXAMPLE_PROJECT_NAME = "Ejemplo · La cena";

// Rotación de una cámara para que mire de (x, y) hacia (tx, ty): su objetivo apunta a -x.
const aimCamera = (x, y, tx, ty) => Math.round(Math.atan2(ty - y, tx - x) * 180 / Math.PI + 180);

export function createExampleProject() {
  // Salón de 6 × 4,5 m con la puerta abajo a la izquierda y la ventana arriba.
  const corners = [[-300, -225], [300, -225], [300, 225], [-300, 225]];
  const walls = corners.map(([x1, y1], index) => {
    const [x2, y2] = corners[(index + 1) % corners.length];
    return createWall("fixed", { x1, y1, x2, y2, controlX: (x1 + x2) / 2, controlY: (y1 + y2) / 2, thickness: 15 });
  });
  const opening = (type, point, overrides) => createObject(type, type === "door" ? "Puerta" : "Ventana", { ...doorPlacementOnWall(walls, point), ...overrides });
  const door = opening("door", { x: -190, y: 225 }, { doorKind: "swing", width: 90, swingDirection: "in", hingeSide: "left" });
  const window = opening("window", { x: 60, y: -225 }, { windowKind: "sliding", width: 160 });
  const room = createObject("text", "Salón", { text: "Salón", textRole: "room", fontFamily: "Cormorant Garamond", fontSize: 30, fill: "#6f6f6f", width: 280, height: 50, x: 165, y: 188 });
  const table = createObject("prop", "Mesa", { ...variantOverrides("prop", "table-rectangular"), x: 0, y: 0 });
  const chairLucia = createObject("prop", "Silla", { ...variantOverrides("prop", "chair"), x: -100, y: 0, rotation: 270 });
  const chairToni = createObject("prop", "Silla", { ...variantOverrides("prop", "chair"), x: 100, y: 0, rotation: 90 });
  const sofa = createObject("prop", "Sofá", { ...variantOverrides("prop", "sofa"), x: 170, y: -170 });

  // Lucía y Toni cenan frente a frente; al final ella se levanta y va a la ventana.
  const lucia = createObject("person", "Lucía", {
    color: "#8B5A4A",
    x: -115,
    y: 0,
    rotation: 90,
    actionText: "Cena; se levanta y va a la ventana",
    positions: [{ x: -60, y: -120, rotation: null }, { x: 60, y: -180, rotation: null }],
  });
  const toni = createObject("person", "Toni", { color: "#36586B", x: 115, y: 0, rotation: 270, actionText: "Cena; no contesta" });

  const camera = (name, x, y, target, overrides) => createObject("camera", name, {
    ...variantOverrides("camera", null),
    x,
    y,
    rotation: aimCamera(x, y, target.x, target.y),
    ...overrides,
  });
  const master = camera("CAM 1", 0, 190, { x: 0, y: 0 }, {
    fieldOfViewAngle: fieldOfViewFromFocal(24),
    fieldOfViewDistance: 320,
    shotNumber: "1",
    shotSize: "Plano general",
    shotAngle: "Normal",
    shotHeight: "Normal",
    shotMovement: "Fijo",
    shotDescription: "Lucía y Toni cenan en silencio.",
  });
  const overToni = camera("CAM 2", 190, 95, lucia, {
    fieldOfViewAngle: fieldOfViewFromFocal(50),
    fieldOfViewDistance: 260,
    shotNumber: "2",
    shotSize: "Plano medio corto",
    shotAngle: "Normal",
    shotHeight: "Normal",
    shotMovement: "Fijo",
    shotDescription: "Lucía: «¿Vas a decírselo?»",
  });
  const onToni = camera("CAM 3", -190, 95, toni, {
    fieldOfViewAngle: fieldOfViewFromFocal(85),
    fieldOfViewDistance: 280,
    shotNumber: "3",
    shotSize: "Primer plano",
    shotAngle: "Contrapicado",
    shotHeight: "Baja",
    shotMovement: "Fijo",
    shotDescription: "Toni no contesta. Aparta la mirada.",
  });
  const key = createObject("light", "Fresnel", { ...variantOverrides("light", "Fresnel"), lightRole: "Principal", x: -250, y: -165, rotation: -57, lightBeamDistance: 240 });

  return normalizeProject({
    scene: EXAMPLE_PROJECT_NAME,
    viewport: { centerX: 0, centerY: 10, zoom: 0.9 },
    metadata: {
      workTitle: "Ejemplo de SET",
      production: "El Mordisquito Films",
      author: "",
      sequenceNumber: "1",
      sequenceTitle: "La cena",
      sceneLetter: "A",
      setName: "Salón",
      intExt: "INT.",
      timeOfDay: "NOCHE",
      notes: "Proyecto de ejemplo: mueve una cámara, cambia su altura y angulación, revisa el eje y exporta el PDF.",
    },
    objects: [...walls, door, window, room, table, chairLucia, chairToni, sofa, lucia, toni, master, overToni, onToni, key],
    actionAxes: [{ personAId: lucia.id, personBId: toni.id, side: "auto", visible: true }],
  });
}
