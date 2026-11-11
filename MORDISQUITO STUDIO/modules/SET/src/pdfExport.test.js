import test from "node:test";
import assert from "node:assert/strict";
import { buildPlanPdf, encodeWinAnsi, wrapText } from "./pdfExport.js";
import { legendRows } from "./legend.js";
import { createObject } from "./projectModel.js";

// Aproximación de Helvetica: medio cuerpo por carácter (algo más en negrita).
const measure = (text, size, bold) => String(text).length * size * (bold ? 0.58 : 0.52);
const asText = (bytes) => Array.from(bytes, (byte) => String.fromCharCode(byte)).join("");

const row = (index, description = "") => ({
  id: `c${index}`, number: `${index}A`, name: `Cámara ${index}`, equipment: "Cine compacta", focal: 35, angle: 54,
  sensor: "Full Frame (36 mm)", size: "Plano medio", cameraAngle: "Picado", height: "Alta", movement: "Fijo",
  description, inFrame: "Ana, Luis (borde)", axisWarning: index === 2 ? "Salta el eje 1" : "",
});

test("codifica el español en WinAnsi y sustituye lo que no cabe", () => {
  assert.equal(encodeWinAnsi("Cámara ñ ¿¡ 54° — …"), "C\xe1mara \xf1 \xbf\xa1 54\xb0 \x97 \x85");
  assert.equal(encodeWinAnsi("日本"), "??");
});

test("parte el texto respetando saltos de línea y palabras largas", () => {
  const lines = wrapText("uno dos tres cuatro\ncinco", 10 * 0.52 * 9, 10, false, measure);
  assert.deepEqual(lines, ["uno dos", "tres", "cuatro", "cinco"]);
  assert.deepEqual(wrapText("abcdefghij", 10 * 0.52 * 4, 10, false, measure), ["abcd", "efgh", "ij"]);
  assert.deepEqual(wrapText("", 100, 10, false, measure), [""]);
});

test("genera un PDF válido con hoja fija, imagen y tabla paginada", () => {
  const jpeg = "\xff\xd8\xff\xe0FAKEJPEG\xff\xd9";
  const rows = Array.from({ length: 40 }, (_, index) => row(index + 1, index === 0 ? "Ana entra (por la puerta) y se sienta.\nLuis la mira." : ""));
  const bytes = buildPlanPdf({
    sheet: {
      workTitle: "La noche del robo",
      sequence: "Secuencia 3 · El robo",
      sceneCode: "ESC. 3B",
      setName: "Comisaría",
      timeLabel: "INT. DÍA",
      heading: "La noche del robo · Secuencia 3 · El robo · ESC. 3B · Comisaría · INT. DÍA",
      credits: [["Producción", "Mordisquito"], ["Dirección", ""], ["Rodaje", "12 de noviembre de 2026"]],
      exportedLabel: "Exportado el 27/10/2026",
    },
    legend: legendRows([createObject("person", "Lucía", { positions: [{ x: 100, y: 0 }] }), createObject("camera", "CAM 1")]),
    plan: { jpeg, pixelWidth: 1200, pixelHeight: 800, width: 1200, height: 800 },
    rows,
    notes: "Rodar primero el máster.",
    measure,
  });
  const pdf = asText(bytes);
  assert.ok(pdf.startsWith("%PDF-1.4"));
  assert.ok(pdf.trimEnd().endsWith("%%EOF"));
  const pageCount = Number(pdf.match(/\/Type \/Pages \/Kids \[[^\]]*\] \/Count (\d+)/)[1]);
  assert.ok(pageCount >= 3, `se esperaban varias páginas y hay ${pageCount}`);
  assert.equal((pdf.match(/\/Type \/Page /g) ?? []).length, pageCount);
  assert.ok(pdf.includes(`(${pageCount} / ${pageCount})`));
  assert.ok(pdf.includes("(GUION T\xc9CNICO)"));
  assert.ok(!pdf.includes("/Im2"));
  // Los paréntesis van escapados dentro de las cadenas PDF.
  assert.ok(pdf.includes("Guion t\xe9cnico \\(continuaci\xf3n\\)"));
  assert.ok(pdf.includes("(Ana entra \\(por la puerta\\)"));
  assert.ok(pdf.includes(jpeg));
  assert.ok(pdf.includes("(Altura alta)"));
  // Columna de la hoja: escena, escenario, créditos rellenos (no los vacíos) y leyenda vectorial.
  assert.ok(pdf.includes("(ESC. 3B)"));
  assert.ok(pdf.includes("(Comisaría)"));
  assert.ok(pdf.includes("(PRODUCCIÓN)"));
  assert.ok(!pdf.includes("(DIRECCIÓN)"));
  assert.ok(pdf.includes("(LEYENDA)"));
  assert.ok(pdf.includes("(Lucía)"));
  assert.ok(/\[[\d. ]+\] 0 d /.test(pdf), "la trayectoria del personaje va discontinua");
  // Las hojas de la lista repiten la línea que identifica la escena.
  assert.equal((pdf.match(/ESC. 3B · Comisaría · INT. DÍA/g) ?? []).length, pageCount - 1);
  // Cada entrada de la tabla xref apunta al inicio de su objeto.
  const xrefStart = Number(pdf.match(/startxref\n(\d+)/)[1]);
  const offsets = [...pdf.slice(xrefStart).matchAll(/(\d{10}) 00000 n /g)].map((match) => Number(match[1]));
  offsets.forEach((offset, index) => assert.ok(pdf.startsWith(`${index + 1} 0 obj`, offset), `objeto ${index + 1}`));
});

test("sin cámaras genera solo la página de la planta", () => {
  const pdf = asText(buildPlanPdf({ sheet: { fileTitle: "Vacía" }, plan: null, rows: [], measure }));
  assert.equal(Number(pdf.match(/\/Count (\d+)/)[1]), 1);
  assert.ok(!pdf.includes("/Im1 Do"));
});

test("encadena varias escenas (un escenario o una secuencia) con su imagen cada una", () => {
  const plan = (tag) => ({ jpeg: `\xff\xd8${tag}\xff\xd9`, pixelWidth: 800, pixelHeight: 600, width: 800, height: 600 });
  const sheets = ["3A", "4A"].map((code, index) => ({
    sheet: { workTitle: "La noche del robo", sceneCode: `ESC. ${code}`, setName: "Banco", heading: `ESC. ${code} · Banco` },
    plan: plan(`IMG${index}`),
    rows: [row(index + 1)],
  }));
  const pdf = asText(buildPlanPdf({ sheets, documentTitle: "Banco", measure }));
  assert.equal(Number(pdf.match(/\/Type \/Pages \/Kids \[[^\]]*\] \/Count (\d+)/)[1]), 4);
  assert.ok(pdf.includes("/Im1 Do") && pdf.includes("/Im2 Do"));
  assert.ok(pdf.includes("IMG0") && pdf.includes("IMG1"));
  assert.ok(pdf.includes("(ESC. 3A)") && pdf.includes("(ESC. 4A)"));
  assert.ok(pdf.includes("/Title (Banco)"));
});

test("el logo de la productora va en la cabecera común del guion técnico", () => {
  const jpeg = "\xff\xd8\xff\xe0FAKEJPEG\xff\xd9";
  const bytes = buildPlanPdf({
    sheet: { workTitle: "La cena", production: "El Mordisquito Films" },
    plan: { jpeg, pixelWidth: 1200, pixelHeight: 800, width: 1200, height: 800 },
    rows: [row(1, "Lucía cena")],
    logo: { jpeg, pixelWidth: 300, pixelHeight: 100 },
    measure: (text, size) => String(text).length * size * 0.5,
  });
  const pdf = Array.from(bytes, (byte) => String.fromCharCode(byte)).join("");
  assert.ok(pdf.includes("/Im2"));
  assert.ok(pdf.includes("/Width 300 /Height 100"));
  assert.match(pdf, /\/Im2 Do/);
});

test("sin título de obra ni nombre de planta, el PDF dice «Sin título» y no «Nueva planta»", () => {
  const pdf = asText(buildPlanPdf({ sheet: { workTitle: "", fileTitle: "" }, plan: null, rows: [], measure }));
  assert.ok(pdf.includes("Sin título"));
  assert.ok(!pdf.includes("Nueva planta"));
  const titled = asText(buildPlanPdf({ sheet: { workTitle: "La cena", fileTitle: "" }, plan: null, rows: [], measure }));
  assert.ok(titled.includes("La cena"));
});
