// Hoja de continuidad en PDF (docs/RACCORD-EN-SET.md): por escena o por día de ficción, con la
// cabecera y el pie comunes de MORDISQUITO STUDIO, personajes con vestuario y estado, atrezo,
// fotos y notas por plano. Solo tinta y grises: se lee igual en blanco y negro.
import { PAGE, serializePdf, wrapText } from "./pdfExport.js";

const INK = [0.067, 0.067, 0.067];
const STONE = [0.435, 0.435, 0.435];
const RULE = [0.8, 0.8, 0.8];
const PHOTO_HEIGHT = 74;

// sheets: salida de continuitySheet. photos: { [assetId]: { jpeg, pixelWidth, pixelHeight } }.
export function buildContinuityPdf({ sheets, photos = {}, work = "", production = "", direction = "", exportedLabel = "", documentName = "Hoja de continuidad", logo = null, measure }) {
  const { width: W, height: H, margin: M } = PAGE;
  const pages = [];
  let page;
  let y;
  const bottom = M + 24;
  const images = [];
  const imageIndex = new Map();
  const imageFor = (id) => {
    if (!photos[id]) return null;
    if (!imageIndex.has(id)) {
      imageIndex.set(id, images.length);
      images.push(photos[id]);
    }
    return imageIndex.get(id);
  };

  const text = (x, yy, value, { size = 9, bold = false, fill = INK, align = "left" } = {}) => {
    const offset = align === "right" ? measure(value, size, bold) : align === "center" ? measure(value, size, bold) / 2 : 0;
    page.push({ type: "text", x: x - offset, y: yy, value, size, bold, fill });
  };
  const rule = (yy, stroke = RULE) => page.push({ type: "line", x1: M, y1: yy, x2: W - M, y2: yy, width: 0.6, stroke });
  const newPage = () => {
    page = [];
    pages.push(page);
    y = H - M - 24;
  };
  const ensure = (height) => { if (y - height < bottom) newPage(); };
  const block = (value, { x = M, size = 9, bold = false, fill = INK, width = W - 2 * M - (x - M), gap = 2 } = {}) => {
    wrapText(value, width, size, bold, measure).forEach((row) => {
      ensure(size + 3);
      y -= size + 3;
      text(x, y, row, { size, bold, fill });
    });
    y -= gap;
  };
  const heading = (value) => {
    ensure(30);
    y -= 8;
    rule(y + 2, INK);
    y -= 10;
    text(M, y, value.toUpperCase(), { size: 8, bold: true, fill: STONE });
    y -= 4;
  };
  // Fotos en fila, con su alto fijo y su proporción; saltan de página si no caben.
  const photoRow = (ids, x = M) => {
    const placed = ids.map((id) => ({ id, index: imageFor(id), image: photos[id] })).filter((item) => item.index !== null);
    if (!placed.length) return;
    ensure(PHOTO_HEIGHT + 6);
    let cursor = x;
    placed.forEach((item) => {
      const width = PHOTO_HEIGHT * item.image.pixelWidth / item.image.pixelHeight;
      if (cursor + width > W - M) { cursor = x; y -= PHOTO_HEIGHT + 6; ensure(PHOTO_HEIGHT + 6); }
      page.push({ type: "image", image: item.index, x: cursor, y: y - PHOTO_HEIGHT, width, height: PHOTO_HEIGHT });
      cursor += width + 6;
    });
    y -= PHOTO_HEIGHT + 8;
  };

  sheets.forEach((sheet) => {
    newPage();
    ensure(60);
    y -= 22;
    text(M, y, sheet.title, { size: 22, bold: true });
    y -= 6;
    if (sheet.subtitle) block(sheet.subtitle, { size: 10, fill: STONE, gap: 4 });
    if (sheet.notes) block(sheet.notes, { size: 9, gap: 4 });

    if (sheet.warnings.length) {
      heading("Avisos");
      sheet.warnings.forEach((warning) => block(`• ${warning.message}${warning.accepted ? " (cambio intencionado)" : ""}`, { size: 8.5, fill: warning.accepted ? STONE : INK }));
    }

    heading("Personajes");
    if (!sheet.characters.length) block("Sin personajes en el guion de esta escena.", { size: 8.5, fill: STONE });
    sheet.characters.forEach((character) => {
      ensure(40);
      y -= 12;
      text(M, y, character.name, { size: 11, bold: true });
      if (character.sameAs) text(M + measure(character.name, 11, true) + 8, y, `igual que en ${character.sameAs}`, { size: 8, fill: STONE });
      y -= 2;
      if (character.empty) block("Sin ficha de continuidad.", { x: M + 12, size: 8.5, fill: STONE });
      character.rows.forEach(([label, value]) => {
        const rows = wrapText(value, W - 2 * M - 112, 9, false, measure);
        ensure(rows.length * 12);
        rows.forEach((row, index) => {
          y -= 12;
          if (index === 0) text(M + 12, y, label, { size: 8, bold: true, fill: STONE });
          text(M + 100, y, row, { size: 9 });
        });
      });
      photoRow(character.photos, M + 12);
      y -= 4;
    });

    if (sheet.props.length) {
      heading("Atrezo");
      sheet.props.forEach((prop) => {
        ensure(14);
        y -= 12;
        text(M + 12, y, prop.name || "Objeto", { size: 9, bold: true });
        const states = [prop.start && `empieza: ${prop.start}`, prop.end && `termina: ${prop.end}`].filter(Boolean).join("   ·   ");
        if (states) text(M + 150, y, states, { size: 9 });
      });
      y -= 4;
    }

    if (sheet.shots.length) {
      heading("Por plano");
      sheet.shots.forEach((shot) => {
        ensure(30);
        y -= 12;
        text(M + 12, y, shot.title, { size: 9.5, bold: true });
        if (shot.notes) block(shot.notes, { x: M + 12, size: 9, gap: 3 });
        photoRow(shot.photos, M + 12);
      });
    }
  });

  if (!pages.length) newPage();

  // Cabecera y pie comunes (design-system/README.md), ya conocido el total de páginas.
  pages.forEach((items, index) => {
    page = items;
    const headerY = H - M + 12;
    text(M, headerY, work || "Sin título", { size: 7.5, bold: true });
    if (production) text(M + measure(work || "Sin título", 7.5, true), headerY, ` · ${production}`, { size: 7.5, fill: STONE });
    let right = W - M;
    if (logo) {
      const height = 14;
      const width = Math.min(64, height * logo.pixelWidth / logo.pixelHeight);
      page.push({ type: "image", image: images.length, x: right - width, y: headerY - 3, width, height: width * logo.pixelHeight / logo.pixelWidth });
      right -= width + 8;
    }
    text(right, headerY, documentName.toUpperCase(), { size: 7.5, bold: true, align: "right" });
    rule(headerY - 5);
    rule(M + 10);
    text(M, M, [direction && `Dirección: ${direction}`, exportedLabel].filter(Boolean).join(" · "), { size: 7.5, fill: STONE });
    text(W - M, M, `${index + 1} / ${pages.length}`, { size: 7.5, fill: STONE, align: "right" });
  });

  return serializePdf(pages, { title: `${documentName}${work ? ` · ${work}` : ""}`, images: [...images, logo] });
}
