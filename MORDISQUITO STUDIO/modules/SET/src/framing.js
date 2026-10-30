// Encuadre y eje de acción: qué personajes ve cada cámara y qué cámaras saltan el eje de 180°.
// Funciones puras sobre los objetos del proyecto, compartidas por el lienzo, el inspector,
// la lista de planos y el PDF.

// Desplazamiento del eje óptico respecto al centro del icono de cámara (en cm, eje Y local).
export const CAMERA_OPTICAL_Y = 6.6;
// Radio aproximado de un personaje visto en planta, para detectar si entra solo en parte.
const PERSON_RADIUS = 23;

const toRadians = (degrees) => degrees * Math.PI / 180;
const normalizeAngle = (radians) => Math.atan2(Math.sin(radians), Math.cos(radians));

// Origen y dirección del eje óptico. La cámara mira hacia -X local (rotación + 180°).
export function cameraOptics(camera) {
  const rotation = toRadians(camera.rotation || 0);
  return {
    origin: {
      x: camera.x - Math.sin(rotation) * CAMERA_OPTICAL_Y,
      y: camera.y + Math.cos(rotation) * CAMERA_OPTICAL_Y,
    },
    direction: rotation + Math.PI,
    halfAngle: toRadians(Math.min(170, Math.max(1, camera.fieldOfViewAngle ?? 54)) / 2),
  };
}

// Personajes dentro del ángulo de visión. «full»: el centro entra en cuadro;
// «edge»: solo entra parte del cuerpo por el borde del encuadre.
export function charactersInFrame(camera, objects) {
  const { origin, direction, halfAngle } = cameraOptics(camera);
  return objects
    .filter((object) => object.type === "person" && object.visible !== false)
    .map((person) => {
      const dx = person.x - origin.x;
      const dy = person.y - origin.y;
      const distance = Math.hypot(dx, dy);
      if (distance < 1) return null;
      const offset = Math.abs(normalizeAngle(Math.atan2(dy, dx) - direction));
      if (offset >= Math.PI / 2) return null;
      const margin = Math.atan(PERSON_RADIUS / distance);
      if (offset <= halfAngle) return { id: person.id, name: person.name, status: "full", distance };
      if (offset <= halfAngle + margin) return { id: person.id, name: person.name, status: "edge", distance };
      return null;
    })
    .filter(Boolean)
    .sort((left, right) => left.distance - right.distance);
}

export function framingLabel(entries) {
  if (!entries.length) return "Nadie";
  return entries.map((entry) => entry.status === "edge" ? `${entry.name} (borde)` : entry.name).join(", ");
}

// Eje de acción entre dos personajes. Devuelve null si falta alguno o coinciden.
export function axisGeometry(axis, objects) {
  if (!axis) return null;
  const a = objects.find((object) => object.id === axis.personAId && object.type === "person");
  const b = objects.find((object) => object.id === axis.personBId && object.type === "person");
  if (!a || !b || a === b) return null;
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  if (length < 1) return null;
  return { a: { x: a.x, y: a.y }, b: { x: b.x, y: b.y }, nameA: a.name, nameB: b.name, length };
}

// 1 o -1 según el lado del eje (producto vectorial A→B × A→P); 0 sobre el propio eje.
export function sideOfAxis(geometry, point) {
  const cross = (geometry.b.x - geometry.a.x) * (point.y - geometry.a.y) - (geometry.b.y - geometry.a.y) * (point.x - geometry.a.x);
  const distance = cross / geometry.length;
  if (Math.abs(distance) < 5) return 0;
  return distance > 0 ? 1 : -1;
}

function resolveSide(axis, cameras) {
  if (axis.side === 1 || axis.side === -1) return axis.side;
  const positive = cameras.filter((camera) => camera.side === 1).length;
  const negative = cameras.filter((camera) => camera.side === -1).length;
  if (positive === negative) return cameras.find((camera) => camera.side)?.side ?? 1;
  return positive > negative ? 1 : -1;
}

export const axisLabel = (index) => `Eje ${index + 1}`;

// Informe de todos los ejes de la planta. El primero es el principal.
// Cada cámara se compara con los ejes que le corresponden:
//   - axisId de la cámara = un eje concreto: solo ese;
//   - axisId = "none": ninguno;
//   - automático: los ejes con alguno de sus dos personajes en cuadro.
// El lado de cámara automático de cada eje es el de la mayoría de sus cámaras
// (en empate, el de la primera por nombre).
export function axesReport(axes, objects) {
  const valid = (axes ?? [])
    .map((axis, index) => ({ axis, index, geometry: axisGeometry(axis, objects) }))
    .filter((entry) => entry.geometry);
  const cameras = objects
    .filter((object) => object.type === "camera" && object.visible !== false)
    .sort((left, right) => left.name.localeCompare(right.name, "es", { numeric: true }));
  const checks = cameras.map((camera) => {
    let targets;
    if (camera.axisId === "none") targets = [];
    else if (camera.axisId && valid.some((entry) => entry.axis.id === camera.axisId)) targets = valid.filter((entry) => entry.axis.id === camera.axisId);
    else {
      const inFrame = new Set(charactersInFrame(camera, objects).map((entry) => entry.id));
      targets = valid.filter((entry) => inFrame.has(entry.axis.personAId) || inFrame.has(entry.axis.personBId));
    }
    return { camera, targets };
  });
  const report = valid.map((entry) => {
    const assigned = checks
      .filter((check) => check.targets.includes(entry))
      .map((check) => ({ id: check.camera.id, name: check.camera.name, side: sideOfAxis(entry.geometry, check.camera) }));
    const side = resolveSide(entry.axis, assigned);
    const automatic = entry.axis.side !== 1 && entry.axis.side !== -1;
    const positive = assigned.filter((camera) => camera.side === 1).length;
    const negative = assigned.filter((camera) => camera.side === -1).length;
    return {
      id: entry.axis.id,
      index: entry.index,
      label: axisLabel(entry.index),
      primary: entry.index === 0,
      visible: entry.axis.visible !== false,
      automatic,
      // En automático con tantas cámaras a un lado como al otro, el lado es provisional.
      tie: automatic && positive > 0 && positive === negative,
      geometry: entry.geometry,
      side,
      cameras: assigned.map((camera) => ({ ...camera, jumps: camera.side !== 0 && camera.side !== side })),
    };
  });
  const byCamera = new Map(checks.map((check) => [
    check.camera.id,
    report
      .filter((axis) => check.targets.some((target) => target.axis.id === axis.id))
      .map((axis) => {
        const camera = axis.cameras.find((entry) => entry.id === check.camera.id);
        return { axisId: axis.id, label: axis.label, names: `${axis.geometry.nameA} — ${axis.geometry.nameB}`, axisSide: axis.side, tie: axis.tie, side: camera.side, jumps: camera.jumps };
      }),
  ]));
  return { axes: report, cameras: byCamera };
}

// Aviso para una cámara que queda al otro lado de uno o varios ejes: «Al otro lado del eje 2»
// o «Al otro lado de los ejes 1 y 3». Cruzar el eje no es un error (a veces se busca), así que
// es una ayuda neutra; con `intended` (cruce intencionado) se anota en lugar de avisar.
export function axisJumpLabel(checks, { intended = false } = {}) {
  const numbers = (checks ?? []).filter((check) => check.jumps).map((check) => check.label.replace("Eje ", ""));
  if (!numbers.length) return "";
  const list = numbers.length === 1 ? `del eje ${numbers[0]}` : `de los ejes ${numbers.slice(0, -1).join(", ")} y ${numbers.at(-1)}`;
  return intended ? `Cruza a propósito ${list.replace(/^de(l)? /, (match) => (match === "del " ? "el " : ""))}` : `Al otro lado ${list}`;
}

// Lista de ejes válida: sin personajes inexistentes ni parejas repetidas.
// Acepta el formato antiguo de un único eje (actionAxis).
export function normalizeActionAxes(axes, objects, legacyAxis = null) {
  const list = Array.isArray(axes) ? axes : legacyAxis ? [legacyAxis] : [];
  const people = new Set(objects.filter((object) => object.type === "person").map((object) => object.id));
  const pairs = new Set();
  const ids = new Set();
  return list.flatMap((axis) => {
    if (!axis || typeof axis !== "object") return [];
    const { personAId, personBId } = axis;
    if (!people.has(personAId) || !people.has(personBId) || personAId === personBId) return [];
    const pair = [personAId, personBId].sort().join("|");
    if (pairs.has(pair)) return [];
    pairs.add(pair);
    const id = typeof axis.id === "string" && axis.id && !ids.has(axis.id) ? axis.id : `axis-${pair}`;
    ids.add(id);
    return [{
      id,
      personAId,
      personBId,
      side: axis.side === 1 || axis.side === -1 ? axis.side : "auto",
      visible: axis.visible !== false,
    }];
  });
}
