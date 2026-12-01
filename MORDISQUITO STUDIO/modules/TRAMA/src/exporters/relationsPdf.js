// PDF del mapa de relaciones: una página A4 apaisada con la cabecera y el pie comunes (para la biblia o el dosier).
// Todos los textos pasan por guardDoc (solo letras que la fuente estándar dibuja).
import { jsPDF } from "jspdf";
import { guardDoc } from "./pdfText.js";
import { drawFrame } from "./reportsPdf.js";
import { MAP_SIZE, RELATION_TYPES, layoutFor, relationType, sharedScenes } from "../relations.js";

const hexToRgb = (hex) => [1, 3, 5].map((index) => Number.parseInt(hex.slice(index, index + 2), 16));

// characters: [{ key, name }]; relations: { links, layout } (por nombre normalizado); scenes: [{ characters }].
export function buildRelationsPdf(characters, relations, work = {}, { weighted = false, scenes = [] } = {}) {
  const doc = guardDoc(new jsPDF({ unit: "mm", format: "a4", orientation: "landscape" }));
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const left = 12;
  const top = 18;
  const areaW = W - 2 * left;
  const areaH = H - top - 30;
  const scale = Math.min(areaW / MAP_SIZE.width, areaH / MAP_SIZE.height);
  const ox = left + (areaW - MAP_SIZE.width * scale) / 2;
  const oy = top;
  const at = (point) => ({ x: ox + point.x * scale, y: oy + point.y * scale });
  const radius = 34 * scale;

  const keys = characters.map((character) => character.key);
  const nameOf = (key) => characters.find((character) => character.key === key)?.name ?? key;
  const layout = layoutFor(keys, relations?.layout ?? {});
  const links = (relations?.links ?? []).filter((link) => keys.includes(link.from) && keys.includes(link.to));

  doc.setFont("helvetica", "bold").setFontSize(14).setTextColor(17, 17, 17).text("Mapa de relaciones", left, top - 4);

  links.forEach((link, index) => {
    const a = at(layout[link.from]);
    const b = at(layout[link.to]);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.hypot(dx, dy) || 1;
    const ux = dx / length;
    const uy = dy / length;
    const same = links.slice(0, index).filter((other) => [other.from, other.to].sort().join() === [link.from, link.to].sort().join()).length;
    const px = -uy * same * 6;
    const py = ux * same * 6;
    const start = { x: a.x + ux * radius + px, y: a.y + uy * radius + py };
    const end = { x: b.x - ux * (radius + (link.mutual ? 0 : 1.5)) + px, y: b.y - uy * (radius + (link.mutual ? 0 : 1.5)) + py };
    const color = hexToRgb(relationType(link.type).hex);
    const shared = sharedScenes(scenes, nameOf(link.from), nameOf(link.to));
    doc.setDrawColor(...color).setFillColor(...color).setLineWidth(weighted ? 0.4 + Math.min(shared, 6) * 0.3 : 0.6).line(start.x, start.y, end.x, end.y);
    if (!link.mutual) {
      // Punta de flecha en el extremo
      const size = 3;
      doc.triangle(end.x, end.y, end.x - ux * size + uy * size * 0.45, end.y - uy * size - ux * size * 0.45, end.x - ux * size - uy * size * 0.45, end.y - uy * size + ux * size * 0.45, "F");
    }
    const text = [link.label, weighted ? `${shared} ${shared === 1 ? "escena" : "escenas"}` : ""].filter(Boolean).join(" · ");
    if (text) {
      doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(17, 17, 17);
      const mx = (start.x + end.x) / 2 + px * 0.4;
      const my = (start.y + end.y) / 2 + py * 0.4;
      // Fondo blanco, un poco más ancho que las letras, que corta la línea para que el texto se lea limpio
      const textWidth = doc.getTextWidth(text) + 3;
      doc.setFillColor(255, 255, 255).rect(mx - textWidth / 2, my - 2.4, textWidth, 4.8, "F");
      doc.text(text, mx, my + 1.1, { align: "center" });
    }
  });

  characters.forEach((character) => {
    const p = at(layout[character.key]);
    doc.setFillColor(250, 248, 243).setDrawColor(17, 17, 17).setLineWidth(0.4).circle(p.x, p.y, radius, "FD");
    doc.setFont("helvetica", "bold").setFontSize(14).setTextColor(111, 111, 111).text(character.name.slice(0, 1), p.x, p.y + 1.8, { align: "center" });
    doc.setFont("helvetica", "bold").setFontSize(9).setTextColor(17, 17, 17).text(character.name, p.x, p.y + radius + 4.2, { align: "center" });
  });

  // Leyenda de tipos (con la relación y su texto en blanco y negro: el tipo también va escrito)
  let x = left;
  const y = H - 22;
  doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(17, 17, 17);
  RELATION_TYPES.forEach((type) => {
    doc.setFillColor(...hexToRgb(type.hex)).rect(x, y - 2.6, 5, 2.6, "F");
    doc.text(type.label, x + 7, y);
    x += 12 + doc.getTextWidth(type.label);
  });
  doc.setTextColor(111, 111, 111).text("La flecha va del primero al segundo personaje de la relación.", W - left, y, { align: "right" });

  drawFrame(doc, work, "Mapa de relaciones");
  return doc;
}

export function downloadRelationsPdf(characters, relations, work, options, fileName = "relaciones") {
  buildRelationsPdf(characters, relations, work, options).save(`${fileName}.pdf`);
}
