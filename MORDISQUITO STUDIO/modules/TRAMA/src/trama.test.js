import { test } from "node:test";
import assert from "node:assert/strict";
import { createStudioProject, importModuleData, sceneCode } from "../../../core/shared-data/studioProject.js";
import { detectBlockType, parseSceneHeading, reviewFormat, suggestionsFor, tabType, typeForEmptyEnter } from "./screenplayRules.js";
import { importScreenplay, parseFdx, parseFountain } from "./importers.js";
import { blocksFromProject, buildStudioProjectFromTrama, formatEighths, sceneNumbering } from "./studioExport.js";

const types = (blocks) => blocks.map((block) => block.type);

test("Fountain: título, encabezados, personajes, acotaciones, diálogos y transiciones", () => {
  const { title, blocks } = parseFountain(`Title: La cena
Author: Juan

INT. COCINA - NOCHE

Lucía pone la mesa.
Mira el reloj.

LUCÍA
(en voz baja)
Llegas tarde.
Otra vez.

MARCOS (O.S.)
Ya voy.

CORTE A:

.FLASHBACK EN EL PATIO
`);
  assert.equal(title, "La cena");
  assert.deepEqual(types(blocks), ["scene-heading", "action", "character", "parenthetical", "dialogue", "character", "dialogue", "transition", "scene-heading"]);
  assert.equal(blocks[1].text, "Lucía pone la mesa. Mira el reloj.");
  assert.equal(blocks[4].text, "Llegas tarde. Otra vez.");
  assert.equal(blocks[8].text, "FLASHBACK EN EL PATIO");
});

test("Final Draft (.fdx): párrafos por tipo, texto con formato y entidades", () => {
  const { blocks } = parseFdx(`<?xml version="1.0"?><FinalDraft DocumentType="Script"><Content>
<Paragraph Type="Scene Heading"><Text>INT. BAR - DÍA</Text></Paragraph>
<Paragraph Type="Action"><Text>Toni entra </Text><Text Style="Bold">empapado</Text><Text> &amp; serio.</Text></Paragraph>
<Paragraph Type="Character"><Text>TONI</Text></Paragraph>
<Paragraph Type="Dialogue"><Text>Un café.</Text></Paragraph>
<Paragraph Type="Cast List"><Text>ignorar</Text></Paragraph>
</Content></FinalDraft>`);
  assert.deepEqual(types(blocks), ["scene-heading", "action", "character", "dialogue"]);
  assert.equal(blocks[1].text, "Toni entra empapado & serio.");
  assert.throws(() => parseFdx("<html></html>"), /Final Draft/);
  assert.throws(() => importScreenplay("vacio.fountain", ""), /ningún guion/);
});

test("numeración: secuencia y letra del encabezado o la siguiente secuencia con la A", () => {
  const blocks = [
    { id: "a", type: "scene-heading", text: "INT. A - DÍA" },
    { id: "b", type: "scene-heading", text: "INT. B - DÍA", sequence: "3", letter: "b" },
    { id: "c", type: "scene-heading", text: "INT. C - DÍA" },
  ];
  assert.deepEqual([...sceneNumbering(blocks).values()].map((item) => item.code), ["1A", "3B", "4A"]);
  assert.equal(formatEighths(10), "1 2/8");
  assert.equal(formatEighths(3), "3/8");
});

test("el guion llega al proyecto con códigos, páginas y día de ficción", () => {
  const { blocks } = importScreenplay("corto.fountain", "INT. COCINA - NOCHE\n\nLucía espera.\n\nEXT. CALLE - DÍA\n\nLlueve.\n");
  blocks[0].storyDay = "1";
  const project = buildStudioProjectFromTrama(blocks, "Corto");
  const [first, second] = project.scenes;
  assert.equal(sceneCode(project, first), "1A");
  assert.equal(sceneCode(project, second), "2A");
  assert.equal(first.storyDay, "1");
  assert.ok(first.pageEighths >= 1);
  assert.equal(first.pageRange, "1");
  assert.equal(project.locations.length, 2);
});

test("un proyecto empezado en SET: TRAMA parte de sus escenas y las adopta sin duplicarlas", () => {
  const { project } = importModuleData(createStudioProject({ title: "La cena" }), "SET", {
    sequences: [{ ref: "q", number: "3" }],
    locations: [{ ref: "l", name: "Cocina" }],
    scenes: [{ ref: "s", sequenceRef: "q", letter: "B", locationRef: "l", intExt: "INT.", timeOfDay: "NOCHE" }],
    data: { plans: [1] },
  });
  const sceneId = project.scenes[0].id;
  const blocks = blocksFromProject(project);
  assert.equal(blocks[0].text, "INT. COCINA - NOCHE");
  const next = buildStudioProjectFromTrama(blocks, "La cena", project);
  const active = next.scenes.filter((scene) => scene.status === "active");
  assert.equal(active.length, 1);
  assert.equal(active[0].id, sceneId);
  assert.equal(active[0].provisional, false);
  assert.equal(sceneCode(next, active[0]), "3B");
  assert.deepEqual(next.modules.SET, { plans: [1] });
  assert.equal(next.locations.filter((location) => location.status === "active").length, 1);
  assert.deepEqual(blocksFromProject(next).map((block) => block.text), blocks.map((block) => block.text));
});

test("INT./EXT. es una sola escena con la localización limpia", () => {
  const cases = [
    ["INT./EXT. COCHE DE MARCOS - DÍA", "INT./EXT.", "COCHE DE MARCOS", "DÍA"],
    ["INT/EXT. PORTAL - NOCHE", "INT./EXT.", "PORTAL", "NOCHE"],
    ["EXT./INT. PATIO - TARDE", "EXT./INT.", "PATIO", "TARDE"],
    ["I/E. BAR - DÍA", "INT./EXT.", "BAR", "DÍA"],
    ["INT. COCINA - NOCHE", "INT.", "COCINA", "NOCHE"],
    ["EXT COCINA - NOCHE", "EXT.", "COCINA", "NOCHE"],
  ];
  for (const [text, setting, location, time] of cases) {
    const parsed = parseSceneHeading(text);
    assert.deepEqual([parsed.valid, parsed.setting, parsed.location, parsed.time], [true, setting, location, time], text);
  }
  assert.equal(parseSceneHeading("LUCÍA").valid, false);
});

test("los avisos de revisión numeran escenas, no bloques", () => {
  const blocks = [
    { id: "a", type: "scene-heading", text: "INT. A - DÍA" },
    { id: "b", type: "action", text: "Algo." },
    { id: "c", type: "action", text: "Más." },
    { id: "d", type: "scene-heading", text: "COCINA" },
  ];
  assert.match(reviewFormat(blocks)[0].text, /^Escena 2:/);
});

test("Tab y Mayús+Tab: ciclo corto, de ida y de vuelta", () => {
  assert.equal(tabType("action"), "character");
  assert.equal(tabType("character"), "scene-heading");
  assert.equal(tabType("action", true), "shot");
  // Con Mayús+Tab se vuelve por donde se vino, desde cualquier tipo.
  for (const type of ["action", "character", "scene-heading", "transition", "shot"]) {
    assert.equal(tabType(tabType(type), true), type);
  }
  assert.equal(tabType("dialogue"), "parenthetical");
  assert.equal(tabType("parenthetical"), "dialogue");
});

test("lo que se escribe se reconoce: INT./EXT. en una acción es un encabezado; Enter vacío cambia el tipo", () => {
  assert.equal(detectBlockType("action", "int. cocina - día"), "scene-heading");
  assert.equal(detectBlockType("action", "EXT./INT. patio - tarde"), "scene-heading");
  assert.equal(detectBlockType("action", "I/E. bar - día"), "scene-heading");
  assert.equal(detectBlockType("action", "Interiores vacíos."), "action");
  assert.equal(detectBlockType("action", "Ext lo dijo en voz baja"), "action");
  assert.equal(detectBlockType("dialogue", "int. cocina"), "dialogue");
  assert.equal(typeForEmptyEnter("action"), "scene-heading");
  assert.equal(typeForEmptyEnter("dialogue"), "action");
});

test("autocompletar: personajes por frecuencia, interior/exterior, localizaciones y momento del día", () => {
  const known = {
    characters: [{ name: "LUCÍA", count: 5 }, { name: "LUIS", count: 2 }, { name: "MARCOS", count: 9 }],
    locations: [{ name: "COCINA" }, { name: "COCHE DE MARCOS" }, { name: "PORTAL" }],
  };
  const labels = (type, text) => suggestionsFor(type, text, known).map((item) => item.label);
  assert.deepEqual(labels("character", ""), ["MARCOS", "LUCÍA", "LUIS"]);
  assert.deepEqual(labels("character", "lu"), ["LUCÍA", "LUIS"]);
  assert.deepEqual(labels("character", "LUCÍA"), []);
  assert.deepEqual(labels("character", "LUCÍA (V"), []);
  assert.deepEqual(labels("scene-heading", ""), ["INT.", "EXT.", "INT./EXT."]);
  assert.deepEqual(labels("scene-heading", "i"), ["INT.", "INT./EXT."]);
  assert.deepEqual(labels("scene-heading", "x"), []);
  assert.deepEqual(labels("scene-heading", "IN"), ["INT.", "INT./EXT."]);
  assert.deepEqual(labels("scene-heading", "int. co"), ["COCINA", "COCHE DE MARCOS"]);
  assert.equal(suggestionsFor("scene-heading", "INT./EXT. coc", known)[0].text, "INT./EXT. COCINA - ");
  assert.deepEqual(labels("scene-heading", "INT. COCINA - n"), ["NOCHE"]);
  assert.equal(suggestionsFor("scene-heading", "INT. COCINA - n", known)[0].text, "INT. COCINA - NOCHE");
  assert.deepEqual(labels("action", "lu"), []);
});
