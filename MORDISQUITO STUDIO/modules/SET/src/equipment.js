import { axesReport, axisJumpLabel, charactersInFrame, framingLabel } from "./framing.js";

// Catálogo de equipo audiovisual y datos ópticos compartidos por la biblioteca,
// el lienzo, el inspector y la lista de planos.

// Variantes de cámara recuperadas de la rama PLANTA-desarrollo. `null` es la cámara
// por defecto de SET (icono PNG); `front` es la distancia del objetivo al centro.
export const CAMERA_VARIANTS = [
  { id: null, label: "Cámara de cine", front: 31 },
  { id: "cine-compacta", label: "Cine compacta", front: 36, width: 72 },
  { id: "cine-modular", label: "Cine modular", front: 46, width: 92 },
  { id: "cine-analogica", label: "Cine analógica", front: 44, width: 88 },
  { id: "eng", label: "Vídeo ENG", front: 31, width: 62 },
  { id: "broadcast", label: "Broadcast", front: 42, width: 84 },
  { id: "videocamara", label: "Videocámara compacta", front: 32, width: 68 },
  { id: "dslr", label: "DSLR / mirrorless", front: 29, width: 58 },
  { id: "ptz", label: "PTZ robotizada", front: 22, width: 48 },
  { id: "smartphone", label: "Smartphone", front: 35, width: 70 },
];

// Tipos de luz. "Foco" conserva el icono PNG original de SET. El resto se dibuja en
// SVG con el haz hacia +Y, igual que el foco por defecto.
export const LIGHT_VARIANTS = [
  { id: "Foco", label: "Foco", front: 31, width: 62, height: 46 },
  { id: "Fresnel", label: "Fresnel", front: 29, span: 0, width: 50, height: 62, beamAngle: 40 },
  { id: "PAR", label: "PAR", front: 19, span: 0, width: 48, height: 40, beamAngle: 30 },
  { id: "Panel LED", label: "Panel LED", front: 8, span: 56, width: 64, height: 30, beamAngle: 70 },
  { id: "Softbox", label: "Softbox", front: 6, span: 76, width: 84, height: 36, beamAngle: 90 },
  { id: "Tubo LED", label: "Tubo LED", front: 3, span: 116, width: 124, height: 12, beamAngle: 110 },
  { id: "Reflector", label: "Reflector / rebote", front: 4, span: 76, width: 84, height: 30, beamAngle: 70 },
];

export const PROP_CATALOG = [
  { group: "Mobiliario", items: [
    ["chair", "Silla", 55, 70], ["table-square", "Mesa cuadrada", 100, 100], ["table-rectangular", "Mesa rectangular", 140, 80],
    ["table-round", "Mesa redonda", 100, 100], ["table-oval", "Mesa ovalada", 140, 90], ["sofa", "Sofá", 200, 90],
    ["bed", "Cama", 150, 200], ["wardrobe", "Armario", 120, 60], ["coat-rack", "Perchero", 50, 50], ["mirror", "Espejo", 80, 20],
    ["floor-lamp", "Lámpara de pie", 45, 45], ["plant", "Planta", 60, 60],
  ] },
  { group: "Objetos", items: [
    ["laptop", "Portátil", 35, 25], ["phone", "Móvil", 10, 16], ["book", "Libro", 20, 26], ["cup", "Taza", 10, 10],
    ["bottle", "Botella", 10, 10], ["radio", "Radio", 30, 18], ["suitcase", "Maleta", 70, 45], ["crate", "Caja", 60, 60],
  ] },
  { group: "Vehículos", items: [["car", "Coche", 180, 440], ["bicycle", "Bicicleta", 60, 170]] },
  { group: "Rodaje", items: [
    ["clapperboard", "Claqueta", 30, 25], ["monitor", "Monitor", 60, 30], ["director-chair", "Silla de dirección", 60, 60],
    ["boom-mic", "Pértiga", 200, 30],
  ] },
];

// Anchura del sensor en mm.
export const SENSOR_FORMATS = [
  { width: 36, label: "Full Frame (36 mm)" },
  { width: 54.12, label: "ARRI 65 (54,1 mm)" },
  { width: 44, label: "Medio formato (44 mm)" },
  { width: 27.99, label: "Super 35 · 4K (28 mm)" },
  { width: 24.89, label: "Super 35 (24,9 mm)" },
  { width: 23.5, label: "APS-C (23,5 mm)" },
  { width: 17.3, label: "Micro 4/3 (17,3 mm)" },
  { width: 12.52, label: "Super 16 (12,5 mm)" },
  { width: 6.17, label: 'Móvil 1/2,3" (6,2 mm)' },
];

export const SHOT_SIZES = [
  "Gran plano general", "Plano general", "Plano de conjunto", "Plano entero", "Plano americano", "Plano medio",
  "Plano medio corto", "Primer plano", "Primerísimo primer plano", "Plano detalle", "Plano escorzo", "Plano subjetivo",
  "Inserto", "Plano secuencia",
];
export const SHOT_ANGLES = ["Normal", "Picado", "Contrapicado", "Cenital", "Nadir", "Holandés"];
export const SHOT_HEIGHTS = ["Alta", "Normal", "Baja"];

// Símbolo de altura y angulación de la convención de plantas: una «I» (el rango de alturas)
// con el «ojo» de la cámara a su altura y abierto hacia donde mira. Devuelve segmentos
// [x1, y1, x2, y2] en una caja de 0,75 × 1 (y hacia abajo) para dibujarlo en SVG o PDF.
export function heightAngleStrokes(height, angle) {
  if (!height && !angle) return [];
  const eyeY = angle === "Cenital" ? 0.08 : angle === "Nadir" ? 0.92 : height === "Alta" ? 0.14 : height === "Baja" ? 0.86 : 0.5;
  const direction = ({ Picado: 35, Contrapicado: -35, Cenital: 90, Nadir: -90 }[angle] ?? 0) * Math.PI / 180;
  const spread = 20 * Math.PI / 180;
  const x = 0.22;
  const round = (value) => Math.round(value * 1000) / 1000;
  const strokes = [[x, 0, x, 1], [0.04, 0, 0.4, 0], [0.04, 1, 0.4, 1]];
  [-1, 1].forEach((side) => {
    const ray = direction + side * spread;
    strokes.push([x, eyeY, x + Math.cos(ray) * 0.46, eyeY + Math.sin(ray) * 0.46]);
  });
  // Arco entre los dos rayos, como en los apuntes.
  for (let step = 0; step < 4; step += 1) {
    const from = direction - spread + (2 * spread * step) / 4;
    const to = direction - spread + (2 * spread * (step + 1)) / 4;
    strokes.push([x + Math.cos(from) * 0.26, eyeY + Math.sin(from) * 0.26, x + Math.cos(to) * 0.26, eyeY + Math.sin(to) * 0.26]);
  }
  // El plano holandés se marca con un trazo inclinado en el extremo del ojo.
  if (angle === "Holandés") strokes.push([x + 0.5, eyeY - 0.12, x + 0.62, eyeY + 0.12]);
  return strokes.map((segment) => segment.map(round));
}
// Cómo se muestra en la planta la altura y angulación de cada cámara. El dato es siempre el
// mismo; cada escuela lo dibuja a su manera, así que el equipo elige y la leyenda lo explica.
export const HEIGHT_ANGLE_STYLES = [
  { id: "none", label: "No mostrar en la planta" },
  { id: "text", label: "Texto (ALTA · PICADO)" },
  { id: "symbol", label: "Símbolo «I» (apuntes IDAC)" },
];

// «ALTA · PICADO»; lo normal no se escribe, para no llenar la planta de etiquetas.
export function heightAngleText(height, angle) {
  return [height && height !== "Normal" ? height : "", angle && angle !== "Normal" ? angle : ""].filter(Boolean).join(" · ").toUpperCase();
}

// Los movimientos llevan su sentido, porque la planta lo dibuja (convención de los apuntes).
export const SHOT_MOVEMENTS = [
  "Fijo", "Panorámica a la derecha", "Panorámica a la izquierda", "Tilt hacia arriba", "Tilt hacia abajo",
  "Travelling", "Travelling in", "Travelling out", "Travelling circular", "Grúa sube", "Grúa baja",
  "Steadicam", "Gimbal", "Cámara en mano", "Zoom in", "Zoom out", "Dron",
];

// Movimientos de versiones anteriores, sin sentido o con otro nombre.
const LEGACY_MOVEMENTS = { "Dolly in": "Travelling in", "Dolly out": "Travelling out" };

// Cómo se dibuja cada movimiento junto a la cámara: «pan» y «dolly» van en la dirección de
// la cámara, «tilt» y «crane» son un icono junto al número y el resto una etiqueta corta.
export function movementMark(movement) {
  const value = LEGACY_MOVEMENTS[movement] ?? movement ?? "";
  if (value === "Panorámica a la derecha") return { kind: "pan", direction: 1 };
  if (value === "Panorámica a la izquierda") return { kind: "pan", direction: -1 };
  if (value === "Tilt hacia arriba") return { kind: "tilt", direction: -1 };
  if (value === "Tilt hacia abajo") return { kind: "tilt", direction: 1 };
  if (value === "Travelling in") return { kind: "dolly", direction: 1 };
  if (value === "Travelling out") return { kind: "dolly", direction: -1 };
  if (value === "Grúa sube") return { kind: "crane", direction: -1 };
  if (value === "Grúa baja") return { kind: "crane", direction: 1 };
  const tags = {
    "Panorámica": "PANORÁMICA", "Tilt": "TILT", "Grúa": "GRÚA", "Travelling circular": "TRAV. CIRCULAR",
    "Steadicam": "STEADICAM", "Gimbal": "GIMBAL", "Cámara en mano": "EN MANO", "Zoom in": "ZOOM IN",
    "Zoom out": "ZOOM OUT", "Dron": "DRON",
  };
  return tags[value] ? { kind: "tag", label: tags[value] } : null;
}

// Tipo de objetivo de la convención (normal, angular o teleobjetivo) a partir de la focal
// equivalente en Full Frame. Elegir uno aplica una focal típica conservando el sensor.
export const LENS_TYPES = [
  { id: "wide", label: "Angular", focal: 24, below: 32 },
  { id: "normal", label: "Normal", focal: 50, below: 70 },
  { id: "tele", label: "Tele", focal: 100, below: Infinity },
];

// Función de cada luz en el esquema, como en los diagramas de iluminación.
export const LIGHT_ROLES = ["Principal", "Relleno", "Contra", "Fondo", "Ambiente", "Efecto", "Práctica"];

export const DEFAULT_FOCAL_LENGTH = 35;
export const DEFAULT_SENSOR_WIDTH = 36;
const MIN_ANGLE = 1;
const MAX_ANGLE = 170;

export function cameraVariant(id) {
  return CAMERA_VARIANTS.find((variant) => variant.id === (id || null)) ?? CAMERA_VARIANTS[0];
}

export function lightVariant(type) {
  return LIGHT_VARIANTS.find((variant) => variant.id === type) ?? null;
}

// Ángulo de visión horizontal (grados) a partir de la focal y la anchura del sensor.
export function fieldOfViewFromFocal(focalLength, sensorWidth = DEFAULT_SENSOR_WIDTH) {
  const focal = Math.max(1, Number(focalLength) || DEFAULT_FOCAL_LENGTH);
  const sensor = Math.max(1, Number(sensorWidth) || DEFAULT_SENSOR_WIDTH);
  const angle = 2 * Math.atan(sensor / (2 * focal)) * 180 / Math.PI;
  return Math.round(Math.min(MAX_ANGLE, Math.max(MIN_ANGLE, angle)) * 10) / 10;
}

// Focal equivalente al ángulo actual: el ángulo sigue siendo la fuente de verdad
// porque también se edita arrastrando el cono y se anima en la línea de tiempo.
export function focalFromFieldOfView(angle, sensorWidth = DEFAULT_SENSOR_WIDTH) {
  const clamped = Math.min(MAX_ANGLE, Math.max(MIN_ANGLE, Number(angle) || 54));
  const sensor = Math.max(1, Number(sensorWidth) || DEFAULT_SENSOR_WIDTH);
  return sensor / (2 * Math.tan(clamped * Math.PI / 360));
}

export function fullFrameEquivalent(focalLength, sensorWidth = DEFAULT_SENSOR_WIDTH) {
  return focalLength * DEFAULT_SENSOR_WIDTH / Math.max(1, Number(sensorWidth) || DEFAULT_SENSOR_WIDTH);
}

export function lensTypeOf(camera) {
  const sensor = camera?.cameraSensorWidth ?? DEFAULT_SENSOR_WIDTH;
  const equivalent = fullFrameEquivalent(focalFromFieldOfView(camera?.fieldOfViewAngle ?? 54, sensor), sensor);
  return LENS_TYPES.find((lens) => equivalent < lens.below);
}

export function lensFieldOfView(lensId, sensorWidth = DEFAULT_SENSOR_WIDTH) {
  const lens = LENS_TYPES.find((item) => item.id === lensId) ?? LENS_TYPES[1];
  const sensor = Number(sensorWidth) || DEFAULT_SENSOR_WIDTH;
  return fieldOfViewFromFocal(lens.focal * sensor / DEFAULT_SENSOR_WIDTH, sensor);
}

export function sensorLabel(width) {
  const match = SENSOR_FORMATS.find((format) => Math.abs(format.width - width) < 0.01);
  return match?.label ?? `${String(Math.round(width * 10) / 10).replace(".", ",")} mm`;
}

// Valores iniciales al colocar un equipo desde la biblioteca o arrastrándolo.
export function variantOverrides(type, variant) {
  if (type === "camera") {
    const found = cameraVariant(variant);
    return {
      cameraSubtype: found.id,
      cameraSensorWidth: DEFAULT_SENSOR_WIDTH,
      fieldOfViewAngle: fieldOfViewFromFocal(DEFAULT_FOCAL_LENGTH, DEFAULT_SENSOR_WIDTH),
    };
  }
  if (type === "light") {
    const found = lightVariant(variant) ?? LIGHT_VARIANTS[0];
    return {
      lightType: found.id,
      width: found.width,
      height: found.height,
      ...(found.beamAngle ? { lightBeamAngle: found.beamAngle } : {}),
    };
  }
  if (type === "prop") {
    const item = PROP_CATALOG.flatMap((group) => group.items).find(([kind]) => kind === variant);
    const [kind, , width, height] = item ?? ["chair", "Silla", 55, 70];
    return { propKind: kind, width, height };
  }
  return {};
}

// Guion técnico: valores habituales que se proponen (se puede escribir otro).
export const SHOT_FPS = ["24", "25", "30", "48", "50", "60", "120"];
export const SHOT_SOUNDS = ["Directo", "Sin sonido (MOS)", "Playback", "Wild track"];
export const SHOT_SUPPORTS = ["Trípode", "Dolly", "Slider", "Steadicam", "Gimbal", "Grúa", "Dron", "Cámara en mano"];

const HEAVY_MOVEMENTS = ["Travelling", "Grúa", "Steadicam", "Dron"];
const LIGHT_MOVEMENTS = ["Gimbal", "Cámara en mano"];

// Tiempos orientativos (minutos) para un plano. Solo es una sugerencia: los tiempos los decide
// la persona y son los que se suman y se publican. Preparar un movimiento con vía, grúa,
// steadicam o dron lleva más; un plano secuencia se rueda más despacio.
export function suggestedMinutes(camera) {
  const movement = camera.shotMovement || (camera.positions?.length ? "Travelling" : "");
  const heavy = HEAVY_MOVEMENTS.some((name) => movement.startsWith(name));
  const light = LIGHT_MOVEMENTS.includes(movement);
  return {
    setup: heavy ? 30 : light ? 20 : 15,
    shoot: camera.shotSize === "Plano secuencia" ? 30 : heavy ? 15 : 10,
  };
}

const minutesValue = (value) => (Number.isFinite(value) && value >= 0 ? value : null);

// «45 min», «1 h», «1 h 05».
export function durationLabel(minutes) {
  const total = Math.round(minutes);
  if (total < 60) return `${total} min`;
  const rest = total % 60;
  return rest ? `${Math.floor(total / 60)} h ${String(rest).padStart(2, "0")}` : `${total / 60} h`;
}

// Suma de los tiempos decididos; `pending` cuenta los planos a los que les falta alguno.
export function shotListTotals(rows) {
  const setup = rows.reduce((sum, row) => sum + (row.setupMinutes ?? 0), 0);
  const shoot = rows.reduce((sum, row) => sum + (row.shootMinutes ?? 0), 0);
  return { setup, shoot, total: setup + shoot, pending: rows.filter((row) => row.setupMinutes === null || row.shootMinutes === null).length };
}

// Filas del guion técnico (antes lista de planos): una por cámara, ordenadas por número de
// plano y nombre.
export function shotListRows(objects, actionAxes = []) {
  const axes = axesReport(actionAxes, objects);
  return objects
    .filter((object) => object.type === "camera")
    .map((camera) => {
      const sensor = camera.cameraSensorWidth ?? DEFAULT_SENSOR_WIDTH;
      return {
        id: camera.id,
        number: camera.shotNumber ?? "",
        name: camera.name,
        equipment: camera.cameraEquipment?.trim() ?? "",
        focal: Math.round(focalFromFieldOfView(camera.fieldOfViewAngle, sensor)),
        angle: Math.round(camera.fieldOfViewAngle ?? 54),
        sensor: sensorLabel(sensor),
        size: camera.shotSize ?? "",
        cameraAngle: camera.shotAngle ?? "",
        height: camera.shotHeight ?? "",
        // Una cámara con varias posiciones hace un travelling aunque no se haya escrito.
        movement: camera.shotMovement || (camera.positions?.length ? "Travelling" : ""),
        description: camera.shotDescription ?? "",
        fps: camera.shotFps ?? "",
        sound: camera.shotSound ?? "",
        setupMinutes: minutesValue(camera.shotSetupMinutes),
        shootMinutes: minutesValue(camera.shotShootMinutes),
        suggested: suggestedMinutes(camera),
        inFrame: framingLabel(charactersInFrame(camera, objects)),
        axisWarning: axisJumpLabel(axes.cameras.get(camera.id), { intended: Boolean(camera.axisCrossingIntended) }),
      };
    })
    .sort((left, right) => {
      const byNumber = String(left.number).localeCompare(String(right.number), "es", { numeric: true });
      if (left.number && right.number && byNumber) return byNumber;
      if (left.number && !right.number) return -1;
      if (!left.number && right.number) return 1;
      return left.name.localeCompare(right.name, "es", { numeric: true });
    });
}
