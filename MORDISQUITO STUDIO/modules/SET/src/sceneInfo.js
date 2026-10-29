// Datos de la obra y de la escena de cada planta. Una escena es todo lo que ocurre en un
// mismo espacio y tiempo; la secuencia es la unidad dramática que agrupa una o varias
// escenas. Las escenas se numeran con la secuencia y una letra: ESC. 3A, ESC. 3B…

export const INT_EXT_OPTIONS = ["INT.", "EXT.", "INT./EXT."];
export const TIME_OF_DAY_OPTIONS = ["DÍA", "NOCHE", "ATARDECER", "AMANECER"];

export const EMPTY_SCENE_INFO = {
  workTitle: "",
  sequenceNumber: "",
  sequenceTitle: "",
  sceneLetter: "",
  setName: "",
  intExt: "",
  timeOfDay: "",
};

const clean = (value) => String(value ?? "").trim();

export function normalizeSceneInfo(input = {}) {
  return Object.fromEntries(Object.keys(EMPTY_SCENE_INFO).map((key) => [key, String(input?.[key] ?? "")]));
}

// «ESC. 3B»; sin secuencia ni letra no hay código.
export function sceneCode(info) {
  const code = `${clean(info?.sequenceNumber)}${clean(info?.sceneLetter).toUpperCase()}`;
  return code ? `ESC. ${code}` : "";
}

// «Secuencia 3 · El robo»
export function sequenceLabel(info) {
  const number = clean(info?.sequenceNumber);
  const title = clean(info?.sequenceTitle);
  if (!number && !title) return "";
  return [number ? `Secuencia ${number}` : "Secuencia", title].filter(Boolean).join(" · ");
}

// «INT. DÍA»
export function sceneTimeLabel(info) {
  return [clean(info?.intExt), clean(info?.timeOfDay)].filter(Boolean).join(" ");
}

// Línea que identifica la escena en la cabecera y en cada hoja: «ESC. 3B · Comisaría · INT. DÍA».
export function sceneHeading(info) {
  return [sceneCode(info), clean(info?.setName), sceneTimeLabel(info)].filter(Boolean).join(" · ");
}
