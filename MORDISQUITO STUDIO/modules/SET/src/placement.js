// Dónde cae un objeto nuevo (X15 / D1): si se añade desde la biblioteca sin arrastrar, no debe
// taparse con lo que ya hay. Se parte del último objeto seleccionado (o del centro de la vista)
// y se busca, en anillos crecientes alrededor, el primer sitio libre.
const FIGURES = new Set(["person", "camera", "light", "prop"]);

export const PLACED_TYPES = FIGURES;

export function freeSpot(objects, anchor, { step = 80, minGap = 70, rings = 10 } = {}) {
  const taken = objects.filter((object) => FIGURES.has(object.type) && object.visible !== false && Number.isFinite(object.x) && Number.isFinite(object.y));
  const isFree = (point) => taken.every((object) => Math.hypot(object.x - point.x, object.y - point.y) >= minGap);
  if (isFree(anchor)) return { x: anchor.x, y: anchor.y };
  for (let ring = 1; ring <= rings; ring += 1) {
    const count = 6 * ring;
    for (let index = 0; index < count; index += 1) {
      const angle = (index / count) * Math.PI * 2;
      const point = { x: anchor.x + Math.cos(angle) * ring * step, y: anchor.y + Math.sin(angle) * ring * step };
      if (isFree(point)) return point;
    }
  }
  return { x: anchor.x + step, y: anchor.y + step };
}
