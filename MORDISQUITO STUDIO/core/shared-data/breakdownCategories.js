// Categorías del desglose de guion, comunes a toda la suite (ver docs/ETIQUETAS-DESGLOSE.md).
// TRAMA las usa para etiquetar el texto; ORDEN, para la hoja de desglose de cada escena; SET las
// lee en continuidad. Las claves son las que ORDEN ya guarda en `plan.scenes[id].elements`:
// no se cambian nunca (sí se pueden añadir categorías nuevas al final).
//
// - mark: símbolo de la plantilla «Desglose de guion» (◯ vestuario, ✱ maquillaje y peluquería…).
// - rgb: color de la categoría en pantalla y en PDF.
// - forCharacter: el elemento va a un personaje (vestuario, maquillaje, peluquería).
// - hint: ejemplo para el campo vacío.
export const BREAKDOWN_CATEGORIES = [
  { key: "wardrobe", label: "Vestuario", mark: "◯", rgb: [60, 60, 60], forCharacter: true, hint: "Liam – Día 1 – Vestimenta 1" },
  { key: "props", label: "Accesorios y atrezo", mark: "■", rgb: [120, 70, 150], forCharacter: false, hint: "Llaves del coche" },
  { key: "extras", label: "Figuración", mark: "■", rgb: [70, 130, 80], forCharacter: false, hint: "Hombres" },
  { key: "set", label: "Decoración", mark: "■", rgb: [205, 165, 30], forCharacter: false, hint: "Mesas grandes" },
  { key: "makeup", label: "Maquillaje", mark: "✱", rgb: [60, 60, 60], forCharacter: true, hint: "Cicatriz" },
  { key: "hair", label: "Peluquería", mark: "✱", rgb: [60, 60, 60], forCharacter: true, hint: "Pelo engominado" },
  { key: "stunts", label: "Especialistas y dobles", mark: "■", rgb: [215, 120, 40], forCharacter: false, hint: "Doble de Ana (caída)" },
  { key: "vehicles", label: "Vehículos y animales", mark: "■", rgb: [215, 120, 160], forCharacter: false, hint: "Mercedes W116" },
  { key: "sound", label: "Música y sonido", mark: "■", rgb: [138, 106, 74], forCharacter: false, hint: "Música de fiesta" },
  { key: "fx", label: "Efectos FX / VFX", mark: "■", rgb: [60, 110, 180], forCharacter: false, hint: "Lluvia" },
  { key: "lighting", label: "Efectos de iluminación", mark: "■", rgb: [150, 150, 150], forCharacter: false, hint: "Parpadeo de luz" },
  { key: "equipment", label: "Equipo especial", mark: "☐", rgb: [60, 60, 60], forCharacter: false, hint: "Dron, grúa, steadicam" },
  { key: "production", label: "Producción", mark: "■", rgb: [111, 111, 111], forCharacter: false, hint: "Permiso de rodaje" },
];

const BY_KEY = new Map(BREAKDOWN_CATEGORIES.map((category) => [category.key, category]));

export const isBreakdownCategory = (key) => BY_KEY.has(key);
export const breakdownCategory = (key) => BY_KEY.get(key) ?? BY_KEY.get("production");
export const breakdownCss = (key) => `rgb(${breakdownCategory(key).rgb.join(", ")})`;

// Nombre de un elemento para compararlo: «La pistola », «pistola» y «una Pistola» son el mismo
// elemento (sin mayúsculas, tildes, espacios de más ni artículo delante).
const LEADING_ARTICLE = /^(el|la|los|las|un|una|unos|unas|lo)\s+/;
export const breakdownNameKey = (name) => {
  const plain = String(name ?? "").trim().replace(/\s+/g, " ").toLocaleLowerCase("es")
    .normalize("NFD").replace(/[̀-ͯ]/g, "");
  const bare = plain.replace(LEADING_ARTICLE, "");
  return bare || plain;
};

// Nombre que se propone al etiquetar un texto: sin artículo delante y con mayúscula inicial
// («una pistola vieja» → «Pistola vieja»).
export const breakdownSuggestedName = (text) => {
  const clean = String(text ?? "").trim().replace(/\s+/g, " ");
  const bare = clean.replace(/^(el|la|los|las|un|una|unos|unas|lo)\s+/i, "") || clean;
  return bare.charAt(0).toLocaleUpperCase("es") + bare.slice(1);
};
