import { test } from "node:test";
import assert from "node:assert/strict";
import { createStudioProject, importModuleData, sceneCode } from "../../../core/shared-data/studioProject.js";
import { deriveCharacters, detectBlockType, parseSceneHeading, reviewFormat, suggestionsFor, tabType, typeForEmptyEnter } from "./screenplayRules.js";
import { COLUMNS, fragmentText, layoutScreenplay, spaceBefore, wrapLines, wrapLinesDetailed } from "./screenplayFormat.js";
import { importScreenplay, parseFdx, parseFountain } from "./importers.js";
import { blocksFromProject, buildStudioProjectFromTrama, formatEighths, nextLetter, sceneMeasures, sceneNumbering } from "./studioExport.js";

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
<Paragraph Type="New Act"><Text>ignorar</Text></Paragraph>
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

test("páginas: las líneas se parten por palabras como en pantalla y en el PDF", () => {
  assert.deepEqual(wrapLines("uno dos tres", 7), ["uno dos", "tres"]);
  assert.deepEqual(wrapLines("abcdefghij", 4), ["abcd", "efgh", "ij"]);
  assert.deepEqual(wrapLines("a\n\nb", 10), ["a", "", "b"]);
  assert.deepEqual(wrapLines("", 10), [""]);
  assert.equal(wrapLines("x".repeat(57), COLUMNS.action).length, 1);
  assert.equal(wrapLines("x".repeat(58), COLUMNS.action).length, 2);
});

test("páginas: huecos estándar entre bloques y ninguno al principio de página", () => {
  const heading = { type: "scene-heading" }, action = { type: "action" }, character = { type: "character" };
  const dialogue = { type: "dialogue" }, parenthetical = { type: "parenthetical" }, transition = { type: "transition" };
  assert.equal(spaceBefore(heading, action), 2);
  assert.equal(spaceBefore(action, heading), 1);
  assert.equal(spaceBefore(character, dialogue), 1);
  assert.equal(spaceBefore(parenthetical, character), 0);
  assert.equal(spaceBefore(dialogue, parenthetical), 0);
  assert.equal(spaceBefore(transition, dialogue), 1);
  assert.equal(spaceBefore(heading, null), 0);
  const [page] = layoutScreenplay([
    { id: "1", type: "scene-heading", text: "INT. A - DÍA" },
    { id: "2", type: "action", text: "Algo." },
    { id: "3", type: "character", text: "LUCÍA" },
    { id: "4", type: "dialogue", text: "Hola." },
  ]);
  assert.deepEqual(page.entries.map((entry) => entry.before), [0, 1, 1, 0]);
  assert.equal(page.usedLines, 1 + (1 + 1) + (1 + 1) + (0 + 1));
});

test("páginas: 55 líneas por página, personaje y diálogo no se separan y el encabezado va con su acción", () => {
  const blocks = [];
  for (let i = 0; i < 12; i += 1) {
    blocks.push({ id: `a${i}`, type: "action", text: "palabra ".repeat(30).trim() }); // 4 líneas
    blocks.push({ id: `c${i}`, type: "character", text: "LUCÍA" });
    blocks.push({ id: `d${i}`, type: "dialogue", text: "Hola, ¿qué tal? ".repeat(4).trim() });
  }
  const pages = layoutScreenplay(blocks);
  assert.ok(pages.length > 1);
  pages.forEach((page) => assert.ok(page.usedLines <= 55, `página con ${page.usedLines} líneas`));
  pages.forEach((page) => {
    const ids = page.entries.map((entry) => entry.block.id);
    ids.forEach((id) => {
      if (id.startsWith("c")) assert.ok(ids.includes(`d${id.slice(1)}`), "el diálogo se queda con su personaje");
    });
    assert.equal(page.entries[0].before, 0);
  });
  const heading = [
    { id: "h", type: "scene-heading", text: "INT. A - DÍA" },
    { id: "x", type: "action", text: "Algo." },
  ];
  const filler = Array.from({ length: 26 }, (_, i) => ({ id: `f${i}`, type: "action", text: "una\nde\ndos" })); // 3 líneas + 1 de hueco
  const split = layoutScreenplay([...filler, ...heading]);
  const pageOfHeading = split.findIndex((page) => page.entries.some((entry) => entry.block.id === "h"));
  const pageOfAction = split.findIndex((page) => page.entries.some((entry) => entry.block.id === "x"));
  assert.equal(pageOfHeading, pageOfAction);
});

test("octavos: una página llena son 8/8 y el rango de páginas sale de la misma cuenta", () => {
  const blocks = [{ id: "h", type: "scene-heading", text: "INT. A - DÍA" }];
  for (let i = 0; i < 27; i += 1) blocks.push({ id: `a${i}`, type: "action", text: "una\nde" }); // 2 líneas + 1 de hueco
  const measures = sceneMeasures(blocks);
  const only = measures.get("h");
  assert.ok(only.pageEighths >= 8 && only.pageEighths <= 12, `octavos: ${only.pageEighths}`);
  assert.match(only.pageRange, /^1(-2)?$/);
});

test("autor: Fountain (Author), Final Draft (portada) y work.writer del proyecto", () => {
  const fountain = parseFountain("Title: La cena\nAuthor: Ana Prueba\nDraft date: 1/1/2026\n\nINT. COCINA - DÍA\n\nAlgo.\n");
  assert.equal(fountain.title, "La cena");
  assert.equal(fountain.author, "Ana Prueba");
  assert.equal(parseFountain("Title: X\nAuthors: Ana y Luis\n\nINT. A - DÍA\n").author, "Ana y Luis");
  assert.equal(parseFountain("INT. A - DÍA\n\nAlgo.\n").author, "");

  const byType = parseFdx(`<FinalDraft><TitlePage><Content>
<Paragraph Type="Title"><Text>EL TREN</Text></Paragraph>
<Paragraph Type="Author"><Text>Luis Prueba</Text></Paragraph>
</Content></TitlePage><Content><Paragraph Type="Scene Heading"><Text>INT. A - DÍA</Text></Paragraph></Content></FinalDraft>`);
  assert.deepEqual([byType.title, byType.author], ["EL TREN", "Luis Prueba"]);
  const byCredit = parseFdx(`<FinalDraft><TitlePage><Content>
<Paragraph><Text>EL TREN</Text></Paragraph><Paragraph><Text>Written by</Text></Paragraph><Paragraph><Text>Marta Prueba</Text></Paragraph>
</Content></TitlePage><Content><Paragraph Type="Scene Heading"><Text>INT. A - DÍA</Text></Paragraph></Content></FinalDraft>`);
  assert.deepEqual([byCredit.title, byCredit.author], ["EL TREN", "Marta Prueba"]);

  const blocks = importScreenplay("a.fountain", "INT. COCINA - NOCHE\n\nLucía espera.\n").blocks;
  const project = buildStudioProjectFromTrama(blocks, "La cena", undefined, "Ana Prueba");
  assert.equal(project.work.writer, "Ana Prueba");
  // Un autor vacío no borra el que el proyecto ya tenía.
  assert.equal(buildStudioProjectFromTrama(blocks, "La cena", project, "").work.writer, "Ana Prueba");
});

test("el guion de ejemplo está limpio y llega al proyecto con sus tres escenas", async () => {
  const { createExampleScreenplay } = await import("./exampleScreenplay.js");
  const { deriveCharacters, deriveScenes } = await import("./screenplayRules.js");
  const example = createExampleScreenplay();
  assert.deepEqual(reviewFormat(example.blocks), []);
  assert.equal(deriveScenes(example.blocks).length, 3);
  assert.deepEqual(deriveCharacters(example.blocks).map((c) => c.name), ["LUCÍA", "MADRE", "TONI"]);
  assert.deepEqual([...sceneNumbering(example.blocks).values()].map((n) => n.code), ["1A", "2A", "3A"]);
  assert.equal(layoutScreenplay(example.blocks).length, 2); // una página y un poco más
  const project = buildStudioProjectFromTrama(example.blocks, example.title);
  assert.equal(project.scenes.length, 3);
  assert.equal(project.scenes[1].intExt, "INT./EXT.");
  assert.equal(project.locations.filter((l) => l.status === "active").length, 2); // salón y coche
  assert.equal(project.scenes[2].storyDay, "2");
  assert.deepEqual(project.scenes.map((scene) => scene.pageEighths), [4, 3, 2]);
});

test("secuencias: sin marcar sigue 1A, 2A, 3A; «sigue la anterior» da 2A, 2B y el título llega al proyecto", () => {
  const scene = (id, extra = {}) => ({ id, type: "scene-heading", text: `INT. ${id.toUpperCase()} - DÍA`, ...extra });
  const codes = (blocks) => [...sceneNumbering(blocks).values()].map((item) => item.code);
  assert.deepEqual(codes([scene("a"), scene("b"), scene("c")]), ["1A", "2A", "3A"]);
  assert.deepEqual(codes([scene("a"), scene("b", { joinPrevious: true }), scene("c", { joinPrevious: true }), scene("d")]), ["1A", "1B", "1C", "2A"]);
  // Marcar la primera escena no hace nada; una escena con secuencia a mano manda sobre la marca.
  assert.deepEqual(codes([scene("a", { joinPrevious: true }), scene("b", { joinPrevious: true })]), ["1A", "1B"]);
  assert.deepEqual(codes([scene("a"), scene("b", { sequence: "5", joinPrevious: true }), scene("c", { joinPrevious: true })]), ["1A", "5A", "5B"]);
  // Una letra escrita a mano se respeta y la siguiente continúa desde ella.
  assert.deepEqual(codes([scene("a"), scene("b", { joinPrevious: true, letter: "C" }), scene("c", { joinPrevious: true })]), ["1A", "1C", "1D"]);
  assert.equal(nextLetter("Z"), "AA");
  assert.equal(nextLetter("AZ"), "BA");

  const blocks = [scene("a", { sequenceTitle: "La cena" }), scene("b", { joinPrevious: true }), scene("c")];
  const info = sceneNumbering(blocks);
  const [first, second, third] = [...info.values()];
  assert.deepEqual([first.startsSequence, second.startsSequence, third.startsSequence], [true, false, true]);
  assert.deepEqual([first.sequenceSize, second.sequenceSize, third.sequenceSize], [2, 2, 1]);
  assert.equal(second.sequenceTitle, "La cena");

  const project = buildStudioProjectFromTrama(blocks, "Obra");
  assert.deepEqual(project.sequences.map((sequence) => [sequence.number, sequence.title, sequence.provisional]), [["1", "La cena", false], ["2", "", true]]);
  assert.deepEqual(project.scenes.map((s) => sceneCode(project, s)), ["1A", "1B", "2A"]);
  // El guion guarda las marcas y se recupera igual.
  const saved = project.modules.TRAMA.screenplay.blocks;
  assert.equal(saved[1].joinPrevious, true);
  assert.equal(saved[0].sequenceTitle, "La cena");
  assert.deepEqual(codes(saved), ["1A", "1B", "2A"]);
});

test("un proyecto empezado en SET trae sus secuencias con título y escenas 3A, 3B", () => {
  const { project } = importModuleData(createStudioProject({ title: "La cena" }), "SET", {
    sequences: [{ ref: "q", number: "3", title: "El robo" }],
    locations: [{ ref: "l", name: "Cocina" }],
    scenes: [
      { ref: "s1", sequenceRef: "q", letter: "A", locationRef: "l", intExt: "INT.", timeOfDay: "NOCHE" },
      { ref: "s2", sequenceRef: "q", letter: "B", locationRef: "l", intExt: "INT.", timeOfDay: "DÍA" },
    ],
  });
  const blocks = blocksFromProject(project).filter((block) => block.type === "scene-heading");
  assert.deepEqual(blocks.map((block) => block.sequenceTitle ?? ""), ["El robo", ""]);
  assert.deepEqual([...sceneNumbering(blocks).values()].map((item) => item.code), ["3A", "3B"]);
});

test("cambiar el título o el agrupado de una secuencia no cambia los ids", () => {
  const scene = (id, extra = {}) => ({ id, type: "scene-heading", text: `INT. ${id.toUpperCase()} - DÍA`, ...extra });
  const first = buildStudioProjectFromTrama([scene("a"), scene("b")], "Obra");
  const ids = first.scenes.map((s) => s.id);
  const sequenceIds = first.sequences.map((s) => s.id);
  // Juntar la segunda escena a la primera y ponerle título: mismas escenas, la 2.ª pasa a 1B.
  const second = buildStudioProjectFromTrama([scene("a", { sequenceTitle: "Mañana" }), scene("b", { joinPrevious: true })], "Obra", first);
  const active = (list) => list.filter((item) => item.status !== "missing");
  assert.deepEqual(active(second.scenes).map((s) => s.id), ids);
  assert.deepEqual(active(second.scenes).map((s) => sceneCode(second, s)), ["1A", "1B"]);
  assert.equal(active(second.sequences).length, 1);
  assert.equal(second.sequences.find((s) => s.id === sequenceIds[0]).title, "Mañana");
  assert.equal(second.sequences.find((s) => s.id === sequenceIds[1]).status, "missing"); // la 2 ya no existe, no se borra
});

test("exportar: Fountain y .fdx se vuelven a importar igual (tipos, textos, título y autor)", async () => {
  const { createExampleScreenplay } = await import("./exampleScreenplay.js");
  const { blocksToFountain } = await import("./exporters/fountainExporter.js");
  const { blocksToFdx } = await import("./exporters/fdxExporter.js");
  const { blocks } = createExampleScreenplay();
  const same = (back) => {
    assert.deepEqual(back.blocks.map((b) => [b.type, b.text]), blocks.map((b) => [b.type, b.text]));
    assert.deepEqual([back.title, back.author], ["La cena & más", "Ana <Prueba>"]);
  };

  const fountain = blocksToFountain(blocks, "La cena & más", "Ana <Prueba>");
  assert.match(fountain, /^Title: La cena & más\nCredit: Escrito por\nAuthor: Ana <Prueba>\n/);
  assert.match(fountain, /^INT\. SALÓN - NOCHE \[\[TRAMA: día=1; secuencia=La cena\]\] #1A#$/m);
  assert.match(fountain, /^> CORTE A:$/m);
  same(parseFountain(fountain));

  const fdx = blocksToFdx(blocks, "La cena & más", "Ana <Prueba>");
  assert.match(fdx, /<Paragraph Type="Scene Heading" Number="1A">/);
  assert.match(fdx, /La cena &amp; más/);
  same(parseFdx(fdx));
});

test("exportar a Fountain fuerza lo que se confundiría con otra cosa", async () => {
  const { blocksToFountain } = await import("./exporters/fountainExporter.js");
  const text = blocksToFountain([
    { id: "h", type: "scene-heading", text: "FLASHBACK EN EL PATIO" },
    { id: "a", type: "action", text: "INT. es lo que lee Lucía en el cartel." },
    { id: "c", type: "character", text: "123" },
    { id: "d", type: "dialogue", text: "Hola." },
    { id: "s", type: "shot", text: "Primer plano" },
  ], "X");
  assert.match(text, /^\.FLASHBACK EN EL PATIO #1A#$/m);
  assert.match(text, /^!INT\. es lo que lee Lucía en el cartel\.$/m);
  assert.match(text, /^@123\nHola\.$/m);
  assert.match(text, /^!PRIMER PLANO \[\[TRAMA: plano\]\]$/m);
  const back = parseFountain(text);
  assert.equal(back.blocks[0].text, "FLASHBACK EN EL PATIO");
  assert.equal(back.blocks[1].type, "action");
});

test("modo incrustado: guarda en el almacén solo lo de TRAMA y respeta lo que otras secciones escribieron", async () => {
  const { createProjectStore, memoryBackend } = await import("../../../core/shared-data/projectStore.js");
  const { saveScreenplayToStore } = await import("./embedded.js");
  const store = createProjectStore(memoryBackend());
  const created = await store.createProject({ title: "La cena" });
  // SET llega primero con una escena y su planta.
  const withSet = importModuleData(await store.getProject(created.id), "SET", {
    sequences: [{ ref: "q", number: "1", title: "La cena" }],
    locations: [{ ref: "l", name: "Salón" }],
    scenes: [{ ref: "s", sequenceRef: "q", letter: "A", locationRef: "l", intExt: "INT.", timeOfDay: "NOCHE" }],
    data: { plans: [1] },
  }).project;
  await store.saveProject(withSet);

  // TRAMA entra: parte de las escenas de SET y las adopta sin duplicarlas.
  const loaded = await store.getProject(created.id);
  const blocks = blocksFromProject(loaded);
  const base = { project: loaded, baseWork: loaded.work };
  blocks.push({ id: "n", type: "scene-heading", text: "EXT. CALLE - NOCHE" });
  blocks.push({ id: "m", type: "action", text: "Llueve." });
  const first = await saveScreenplayToStore(store, created.id, { blocks, title: "La cena", author: "Ana Prueba", base });
  assert.equal(first.work.writer, "Ana Prueba");
  assert.equal(first.scenes.filter((scene) => scene.status === "active").length, 2);
  assert.deepEqual(first.modules.SET, { plans: [1] });

  // Mientras tanto, ORDEN escribe su apartado y la carcasa cambia el título de la obra.
  const stored = await store.getProject(created.id);
  await store.saveProject({ ...stored, work: { ...stored.work, title: "La cena (v2)" }, modules: { ...stored.modules, ORDEN: { days: [1, 2] } } });

  // TRAMA vuelve a guardar con su copia vieja: no pisa ni el título ni ORDEN.
  blocks.push({ id: "o", type: "action", text: "Más lluvia." });
  const second = await saveScreenplayToStore(store, created.id, { blocks, title: "La cena", author: "Ana Prueba", base: { project: first, baseWork: first.work } });
  assert.equal(second.work.title, "La cena (v2)");
  assert.deepEqual(second.modules.ORDEN, { days: [1, 2] });
  assert.deepEqual(second.modules.SET, { plans: [1] });
  assert.equal(second.modules.TRAMA.screenplay.blocks.at(-1).text, "Más lluvia.");
  await assert.rejects(() => saveScreenplayToStore(store, "no-existe", { blocks, title: "X", base }), /No existe/);
});

test("fichas de personaje: por id en modules.BIBLIA; renombrar no las rompe; las huérfanas se conservan", async () => {
  const { renameCharacterInBlocks } = await import("./screenplayRules.js");
  const { bibleFromProject, characterIdsOf, emptySheet } = await import("./studioExport.js");
  const script = [
    { id: "h", type: "scene-heading", text: "INT. SALÓN - NOCHE" },
    { id: "c1", type: "character", text: "LUCÍA" },
    { id: "d1", type: "dialogue", text: "Hola." },
    { id: "c2", type: "character", text: "LUCÍA (V.O.)" },
    { id: "d2", type: "dialogue", text: "Adiós." },
    { id: "c3", type: "character", text: "TONI" },
    { id: "d3", type: "dialogue", text: "Eh." },
  ];
  const sheet = { ...emptySheet(), age: "30", goal: "Que Toni hable" };
  const first = buildStudioProjectFromTrama(script, "Obra", undefined, "", { bible: { lucia: sheet, toni: emptySheet() } });
  const lucia = first.characters.find((c) => c.name === "LUCÍA");
  assert.deepEqual(first.modules.BIBLIA.sheets, { [lucia.id]: sheet }); // la ficha vacía de Toni no se guarda
  assert.deepEqual(bibleFromProject(first), { lucia: sheet });

  // Renombrar LUCÍA → INÉS: mismo id, la ficha sigue ahí y solo cambian los bloques de personaje.
  const renamed = renameCharacterInBlocks(script, "LUCÍA", "inés");
  assert.equal(renamed.changed, 2);
  assert.deepEqual(renamed.blocks.filter((b) => b.type === "character").map((b) => b.text), ["INÉS", "INÉS (V.O.)", "TONI"]);
  const second = buildStudioProjectFromTrama(renamed.blocks, "Obra", first, "", { characterIds: { ...characterIdsOf(first), ines: lucia.id }, bible: { ines: sheet } });
  assert.equal(second.characters.filter((c) => c.status !== "missing").length, 2);
  assert.equal(second.characters.find((c) => c.id === lucia.id).name, "INÉS");
  assert.deepEqual(second.modules.BIBLIA.sheets, { [lucia.id]: sheet });
  assert.deepEqual(bibleFromProject(second), { ines: sheet });

  // Si el personaje desaparece del guion, su ficha se conserva (el personaje queda `missing`).
  const third = buildStudioProjectFromTrama(script.slice(0, 1).concat(script.slice(5)), "Obra", second, "", { characterIds: characterIdsOf(second), bible: {} });
  assert.equal(third.characters.find((c) => c.id === lucia.id).status, "missing");
  assert.deepEqual(third.modules.BIBLIA.sheets, { [lucia.id]: sheet });
});

test("fichas de personaje: un personaje creado en SET recibe su ficha por id y el almacén las conserva", async () => {
  const { bibleFromProject, emptySheet } = await import("./studioExport.js");
  const { createProjectStore, memoryBackend } = await import("../../../core/shared-data/projectStore.js");
  const { saveScreenplayToStore } = await import("./embedded.js");
  const store = createProjectStore(memoryBackend());
  const created = await store.createProject({ title: "La cena" });
  const withSet = importModuleData(await store.getProject(created.id), "SET", {
    characters: [{ ref: "p", name: "Toni" }],
    sequences: [{ ref: "q", number: "1" }],
    locations: [{ ref: "l", name: "Salón" }],
    scenes: [{ ref: "s", sequenceRef: "q", letter: "A", locationRef: "l", intExt: "INT.", timeOfDay: "NOCHE" }],
  }).project;
  await store.saveProject(withSet);
  const loaded = await store.getProject(created.id);
  const blocks = [...blocksFromProject(loaded), { id: "c", type: "character", text: "TONI" }, { id: "d", type: "dialogue", text: "Hola." }];
  const toniId = loaded.characters[0].id;
  const sheet = { ...emptySheet(), personality: "Callado" };
  const saved = await saveScreenplayToStore(store, created.id, { blocks, title: "La cena", author: "", base: { project: loaded, baseWork: loaded.work }, characterIds: { toni: toniId }, bible: { toni: sheet } });
  assert.equal(saved.characters.filter((c) => c.status !== "missing").length, 1); // sin duplicar a Toni
  assert.deepEqual(saved.modules.BIBLIA.sheets, { [toniId]: sheet });
  // Otra sección guarda después: BIBLIA sigue ahí.
  const stored = await store.getProject(created.id);
  await store.saveProject({ ...stored, modules: { ...stored.modules, ORDEN: { days: [1] } } });
  const again = await saveScreenplayToStore(store, created.id, { blocks, title: "La cena", author: "", base: { project: saved, baseWork: saved.work }, characterIds: { toni: toniId }, bible: { toni: sheet } });
  assert.deepEqual(again.modules.BIBLIA.sheets, { [toniId]: sheet });
  assert.deepEqual(again.modules.ORDEN, { days: [1] });
  assert.deepEqual(bibleFromProject(again), { toni: sheet });
});

test("partir bloques: los tramos de una línea suman el texto exacto", () => {
  const samples = ["", "uno", "uno dos tres cuatro cinco seis", "a  b   c", "x".repeat(150), "línea uno\n\nlínea tres con varias palabras más", " espacio inicial y final "];
  for (const text of samples) {
    for (const width of [5, 12, 33, 57]) {
      const ranges = wrapLinesDetailed(text, width);
      assert.deepEqual(ranges.map((r) => r.text), wrapLines(text, width));
      const joined = ranges.map((r, i) => text.slice(r.start, ranges[i + 1]?.start ?? text.length)).join("");
      assert.equal(joined, text, `${JSON.stringify(text)} a ${width}`);
    }
  }
  const block = { type: "dialogue", text: "uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince" };
  const total = wrapLines(block.text, 33).length;
  for (let cut = 1; cut < total; cut += 1) {
    assert.equal(fragmentText(block, 0, cut) + fragmentText(block, cut, total), block.text);
  }
});

test("partir bloques: el diálogo se corta con (MÁS) y (CONT.), mínimo 2 líneas a cada lado", () => {
  const filler = (n) => Array.from({ length: n }, (_, i) => ({ id: `f${i}`, type: "action", text: "relleno" })); // 1 línea + 1 hueco = 2 filas
  const speech = "palabra ".repeat(60).trim(); // 60 palabras de 7 letras: ~10 líneas de 33
  const blocks = [...filler(22), { id: "c", type: "character", text: "LUCÍA" }, { id: "d", type: "dialogue", text: speech }];
  const pages = layoutScreenplay(blocks);
  assert.equal(pages.length, 2);
  const [firstDialogue] = pages[0].entries.filter((e) => e.block.id === "d");
  const secondDialogue = pages[1].entries.find((e) => e.block.id === "d");
  const total = wrapLines(speech, 33).length;
  assert.ok(firstDialogue.more && !firstDialogue.contCue);
  assert.equal(secondDialogue.contCue, "LUCÍA (CONT.)");
  assert.ok(firstDialogue.lines >= 2 && secondDialogue.lines >= 2);
  assert.equal(firstDialogue.lines + secondDialogue.lines, total);
  assert.equal(secondDialogue.from, firstDialogue.to);
  assert.ok(pages[0].usedLines <= 55 && pages[1].usedLines <= 55);
  // El personaje se queda con el principio de su diálogo.
  assert.ok(pages[0].entries.some((e) => e.block.id === "c"));
  assert.equal(fragmentText(secondDialogue.block, 0, secondDialogue.from) + fragmentText(secondDialogue.block, secondDialogue.from), speech);

  // Un diálogo corto (menos de 4 líneas) no se parte: pasa entero.
  const short = [...filler(26), { id: "c", type: "character", text: "LUCÍA" }, { id: "d", type: "dialogue", text: "palabra ".repeat(12).trim() }];
  const shortPages = layoutScreenplay(short);
  assert.ok(shortPages[1].entries.some((e) => e.block.id === "c") && shortPages[1].entries.every((e) => !e.more && !e.contCue));
});

test("partir bloques: una acción larga se parte sin marcas y el encabezado no se queda solo", () => {
  const filler = Array.from({ length: 24 }, (_, i) => ({ id: `f${i}`, type: "action", text: "relleno" }));
  const long = "palabra ".repeat(80).trim();
  const pages = layoutScreenplay([...filler, { id: "h", type: "scene-heading", text: "INT. A - DÍA" }, { id: "a", type: "action", text: long }]);
  const parts = pages.flatMap((p, i) => p.entries.filter((e) => e.block.id === "a").map((e) => ({ ...e, page: i })));
  assert.ok(parts.length >= 2 && parts.every((part) => !part.more && !part.contCue));
  assert.equal(pages[parts[0].page].entries.some((e) => e.block.id === "h"), true); // el encabezado va con el primer tramo
  assert.ok(parts[0].lines >= 2 && parts.at(-1).lines >= 2);
});

test("partir bloques: invariantes en guiones al azar (todas las líneas, sin pasarse de página)", () => {
  let seed = 7;
  const rand = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
  for (let run = 0; run < 40; run += 1) {
    const blocks = [];
    const count = 5 + rand(40);
    for (let i = 0; i < count; i += 1) {
      const kind = rand(5);
      const words = "palabra ".repeat(1 + rand(70)).trim();
      if (kind === 0) blocks.push({ id: `h${i}`, type: "scene-heading", text: "INT. SITIO - DÍA" });
      else if (kind === 1) blocks.push({ id: `a${i}`, type: "action", text: words });
      else if (kind === 2) blocks.push({ id: `t${i}`, type: "transition", text: "CORTE A:" });
      else {
        blocks.push({ id: `c${i}`, type: "character", text: "ANA" });
        if (rand(3) === 0) blocks.push({ id: `p${i}`, type: "parenthetical", text: "(bajo)" });
        blocks.push({ id: `d${i}`, type: "dialogue", text: words });
      }
    }
    const pages = layoutScreenplay(blocks);
    const seen = new Map();
    pages.forEach((page) => {
      assert.ok(page.usedLines <= 55, `página con ${page.usedLines} filas`);
      assert.equal(page.entries[0].before, 0);
      assert.equal(page.usedLines, page.entries.reduce((s, e) => s + e.rows, 0));
      page.entries.forEach((entry) => {
        const list = seen.get(entry.block.id) ?? [];
        list.push(entry);
        seen.set(entry.block.id, list);
      });
    });
    blocks.forEach((block) => {
      const parts = seen.get(block.id);
      assert.ok(parts, `falta ${block.id}`);
      let from = 0;
      parts.forEach((part, index) => {
        assert.equal(part.from, from);
        from = part.to;
        if (parts.length > 1) assert.ok(part.lines >= 2, "tramo de menos de 2 líneas");
        assert.equal(Boolean(part.more), index < parts.length - 1 && block.type === "dialogue");
      });
      assert.equal(from, wrapLines(block.text, { "scene-heading": 57, action: 57, character: 27, dialogue: 33, parenthetical: 22, transition: 12 }[block.type]).length);
      assert.equal(parts.map((p) => fragmentText(block, p.from, p.to)).join(""), block.text);
    });
  }
});

test("pegar y escribir sobre una selección: tipos adivinados y rangos de varios bloques", async () => {
  const { classifyPastedParagraphs, replaceBlockRange } = await import("./screenplayRules.js");
  const b = (id, type, text) => ({ id, type, text });
  // Tipos de un guion pegado desde Word (un párrafo por línea).
  assert.deepEqual(
    classifyPastedParagraphs(["INT. COCINA - NOCHE", "Lucía pone la mesa.", "LUCÍA", "(en voz baja)", "Llegas tarde.", "TONI", "Ya voy.", "Se sienta.", "CORTE A:"]),
    ["scene-heading", "action", "character", "parenthetical", "dialogue", "character", "dialogue", "action", "transition"],
  );
  assert.deepEqual(classifyPastedParagraphs(["FIN."]), ["action"]);

  const blocks = [b("h", "scene-heading", "INT. A - DÍA"), b("a1", "action", "Uno dos tres."), b("a2", "action", "Cuatro cinco seis."), b("a3", "action", "Siete ocho nueve.")];
  // Escribir una letra sobre una selección de la mitad de a1 a la mitad de a3: ningún bloque fantasma.
  const typed = replaceBlockRange(blocks, { firstId: "a1", lastId: "a3", startOffset: 4, endOffset: 6 }, "X");
  assert.deepEqual(typed.blocks.map((x) => [x.id, x.text]), [["h", "INT. A - DÍA"], ["a1", "Uno Xocho nueve."]]);
  assert.deepEqual(typed.caret, { id: "a1", offset: 5 });
  // Borrar (o cortar) la misma selección.
  assert.equal(replaceBlockRange(blocks, { firstId: "a1", lastId: "a3", startOffset: 4, endOffset: 6 }, "").blocks[1].text, "Uno ocho nueve.");
  // Selección en el sentido contrario (de abajo arriba) da lo mismo.
  assert.deepEqual(replaceBlockRange(blocks, { firstId: "a3", lastId: "a1", startOffset: 6, endOffset: 4 }, "X").blocks, typed.blocks);
  // Seleccionarlo todo y borrar deja un bloque vacío, no ninguno.
  const all = replaceBlockRange(blocks, { firstId: "h", lastId: "a3", startOffset: 0, endOffset: 18 }, "");
  assert.deepEqual(all.blocks.map((x) => x.text), [""]);
  // Una letra en un encabezado se pone en mayúsculas.
  assert.equal(replaceBlockRange(blocks, { firstId: "h", lastId: "h", startOffset: 5, endOffset: 6 }, "z").blocks[0].text, "INT. Z - DÍA");
  assert.equal(replaceBlockRange(blocks, { firstId: "nada", lastId: "a1", startOffset: 0, endOffset: 0 }, "x"), null);

  // Pegar tres párrafos de Word en medio de una acción: uno por bloque, con lo que había detrás al final.
  const word = "Lucía entra.\r\n\r\nLUCÍA\r\nHola.\r\n\r\nSe va.";
  const pasted = replaceBlockRange(blocks, { firstId: "a2", lastId: "a2", startOffset: 7, endOffset: 7 }, word);
  assert.deepEqual(pasted.blocks.map((x) => [x.type, x.text]), [
    ["scene-heading", "INT. A - DÍA"],
    ["action", "Uno dos tres."],
    ["action", "Cuatro Lucía entra."],
    ["character", "LUCÍA"],
    ["dialogue", "Hola."],
    ["action", "Se va.cinco seis."],
    ["action", "Siete ocho nueve."],
  ]);
  assert.equal(pasted.caret.offset, "Se va.".length);
  assert.equal(new Set(pasted.blocks.map((x) => x.id)).size, pasted.blocks.length);

  // Pegar un guion en un bloque vacío usa los tipos adivinados también para el primer párrafo.
  const empty = [b("h", "scene-heading", "INT. A - DÍA"), b("e", "action", "")];
  const script = replaceBlockRange(empty, { firstId: "e", lastId: "e", startOffset: 0, endOffset: 0 }, "EXT. CALLE - DÍA\nLlueve.");
  assert.deepEqual(script.blocks.map((x) => [x.type, x.text]), [["scene-heading", "INT. A - DÍA"], ["scene-heading", "EXT. CALLE - DÍA"], ["action", "Llueve."]]);

  // Enter sobre una selección: borra lo seleccionado y parte el bloque.
  const enter = replaceBlockRange(blocks, { firstId: "a1", lastId: "a2", startOffset: 3, endOffset: 7 }, "\n", { enter: true });
  assert.deepEqual(enter.blocks.map((x) => [x.type, x.text]).slice(1, 3), [["action", "Uno"], ["action", "cinco seis."]]);
});

test("B5: insertar una escena en medio del guion no cambia el id de las demás", () => {
  const scene = (id, place, extra = {}) => [
    { id, type: "scene-heading", text: `INT. ${place} - DÍA`, ...extra },
    { id: `${id}-a`, type: "action", text: `Pasa algo en ${place}.` },
  ];
  const ids = (project) => Object.fromEntries(project.scenes.filter((s) => s.status !== "missing").map((s) => [s.heading, s.id]));

  // Escenas escritas en TRAMA: se reconocen por su referencia (el id del bloque), no por su número.
  const first = buildStudioProjectFromTrama([...scene("a", "CASA"), ...scene("b", "BAR"), ...scene("c", "CALLE")], "Obra");
  const before = ids(first);
  const second = buildStudioProjectFromTrama([...scene("a", "CASA"), ...scene("n", "PARQUE"), ...scene("b", "BAR"), ...scene("c", "CALLE")], "Obra", first);
  const after = ids(second);
  for (const heading of ["INT. CASA - DÍA", "INT. BAR - DÍA", "INT. CALLE - DÍA"]) assert.equal(after[heading], before[heading], heading);
  assert.ok(after["INT. PARQUE - DÍA"] && !Object.values(before).includes(after["INT. PARQUE - DÍA"]));
  assert.equal(Object.keys(after).length, 4);
  const codeOf = Object.fromEntries(second.scenes.filter((s) => s.status !== "missing").map((s) => [s.heading, sceneCode(second, s)]));
  assert.deepEqual(codeOf, { "INT. CASA - DÍA": "1A", "INT. PARQUE - DÍA": "2A", "INT. BAR - DÍA": "3A", "INT. CALLE - DÍA": "4A" });
  assert.equal(second.scenes.filter((s) => s.status === "missing").length, 0);

  // Escenas que vienen de SET: TRAMA envía el id que ya conoce, y una escena nueva en medio no lo toma.
  const { project: fromSet } = importModuleData(createStudioProject({ title: "Obra" }), "SET", {
    sequences: [{ ref: "q1", number: "1" }, { ref: "q2", number: "2" }],
    locations: [{ ref: "l1", name: "Casa" }, { ref: "l2", name: "Bar" }],
    scenes: [
      { ref: "s1", sequenceRef: "q1", letter: "A", locationRef: "l1", intExt: "INT.", timeOfDay: "DÍA" },
      { ref: "s2", sequenceRef: "q2", letter: "A", locationRef: "l2", intExt: "INT.", timeOfDay: "DÍA" },
    ],
  });
  const setIds = fromSet.scenes.map((s) => s.id);
  const loaded = blocksFromProject(fromSet);
  const inserted = [...loaded.slice(0, 2), { id: "nueva", type: "scene-heading", text: "INT. PARQUE - DÍA" }, { id: "nueva-a", type: "action", text: "Algo." }, ...loaded.slice(2)];
  const saved = buildStudioProjectFromTrama(inserted, "Obra", fromSet);
  const byHeading = ids(saved);
  assert.equal(byHeading["INT. CASA - DÍA"], setIds[0]);
  assert.equal(byHeading["INT. BAR - DÍA"], setIds[1]);
  assert.ok(byHeading["INT. PARQUE - DÍA"] && !setIds.includes(byHeading["INT. PARQUE - DÍA"]));
  assert.equal(saved.scenes.filter((s) => s.status !== "missing").length, 3);
});

test("B10: importar un guion dentro de un proyecto conserva las escenas con el mismo encabezado", async () => {
  const { adoptProjectScenes } = await import("./studioExport.js");
  const { project: fromSet } = importModuleData(createStudioProject({ title: "Obra" }), "SET", {
    sequences: [{ ref: "q1", number: "1" }, { ref: "q2", number: "2" }, { ref: "q3", number: "3" }],
    locations: [{ ref: "l1", name: "Casa" }, { ref: "l2", name: "Bar" }, { ref: "l3", name: "Calle" }],
    scenes: [
      { ref: "s1", sequenceRef: "q1", letter: "A", locationRef: "l1", intExt: "INT.", timeOfDay: "DÍA" },
      { ref: "s2", sequenceRef: "q2", letter: "A", locationRef: "l2", intExt: "INT.", timeOfDay: "DÍA" },
      { ref: "s3", sequenceRef: "q3", letter: "A", locationRef: "l3", intExt: "EXT.", timeOfDay: "NOCHE" },
    ],
    data: { plans: ["planta de la casa"] },
  });
  const [casa, bar, calle] = fromSet.scenes.map((scene) => scene.id);
  // Versión nueva del guion en Fountain: la casa y el bar siguen, hay una escena nueva en medio y la calle desaparece.
  const { blocks } = importScreenplay("v2.fountain", "INT. CASA - DÍA\n\nLucía llega.\n\nINT. PARQUE - DÍA\n\nPaseo.\n\nINT. BAR - DÍA\n\nToni espera.\n");
  const adopted = adoptProjectScenes(blocks, fromSet);
  assert.deepEqual([adopted.matched, adopted.unmatched], [2, 1]);
  const saved = buildStudioProjectFromTrama(adopted.blocks, "Obra", fromSet);
  const byHeading = Object.fromEntries(saved.scenes.filter((scene) => scene.status !== "missing").map((scene) => [scene.heading, scene.id]));
  assert.equal(byHeading["INT. CASA - DÍA"], casa);
  assert.equal(byHeading["INT. BAR - DÍA"], bar);
  assert.ok(byHeading["INT. PARQUE - DÍA"] && ![casa, bar, calle].includes(byHeading["INT. PARQUE - DÍA"]));
  // La escena que ya no está se conserva (SET y ORDEN siguen teniendo su planta y su tira): no se borra.
  assert.ok(saved.scenes.some((scene) => scene.id === calle));
  assert.deepEqual(saved.modules.SET, { plans: ["planta de la casa"] });
  // Dos escenas con el mismo encabezado se emparejan en orden.
  const twice = adoptProjectScenes(importScreenplay("x.fountain", "INT. CASA - DÍA\n\nUno.\n\nINT. CASA - DÍA\n\nDos.\n").blocks, buildStudioProjectFromTrama(importScreenplay("y.fountain", "INT. CASA - DÍA\n\nA.\n\nINT. CASA - DÍA\n\nB.\n").blocks, "Obra"));
  assert.equal(twice.matched, 2);
  assert.notEqual(twice.blocks.filter((block) => block.sceneId)[0].sceneId, twice.blocks.filter((block) => block.sceneId)[1].sceneId);
});

test("N7: la ida y vuelta por Fountain y .fdx conserva código de escena, secuencia, día de ficción, planos y personajes sin diálogo", async () => {
  const { blocksToFountain } = await import("./exporters/fountainExporter.js");
  const { blocksToFdx } = await import("./exporters/fdxExporter.js");
  const heading = (id, text, extra = {}) => ({ id, type: "scene-heading", text, ...extra });
  const blocks = [
    heading("h1", "INT. SALÓN - NOCHE", { sequence: "2", letter: "A", storyDay: "3", sequenceTitle: "La cena" }),
    { id: "a1", type: "action", text: "Cenan en silencio." },
    { id: "s1", type: "shot", text: "PRIMER PLANO DE LUCÍA" },
    { id: "c1", type: "character", text: "TONI" },
    { id: "c2", type: "character", text: "LUCÍA (V.O.)" },
    { id: "p2", type: "parenthetical", text: "(baja)" },
    { id: "d2", type: "dialogue", text: "Hola." },
    heading("h2", "EXT. CALLE - NOCHE", { sequence: "2", letter: "B", storyDay: "3", joinPrevious: true }),
    { id: "a2", type: "action", text: "Llueve." },
    heading("h3", "INT. COCHE - DÍA", { sequence: "7", letter: "C" }),
    { id: "a3", type: "action", text: "Arranca." },
  ];
  const fields = (list) => list.filter((b) => b.type === "scene-heading").map((b) => [b.text, b.sequence ?? "", b.letter ?? "", b.storyDay ?? "", b.sequenceTitle ?? "", Boolean(b.joinPrevious)]);
  const expected = fields(blocks);
  for (const [name, back] of [
    ["fountain", parseFountain(blocksToFountain(blocks, "Obra", "Ana"))],
    ["fdx", parseFdx(blocksToFdx(blocks, "Obra", "Ana"))],
  ]) {
    assert.deepEqual(back.blocks.map((b) => [b.type, b.text]), blocks.map((b) => [b.type, b.text]), name);
    assert.deepEqual(fields(back.blocks), expected, name);
    assert.deepEqual([...sceneNumbering(back.blocks).values()].map((n) => n.code), ["2A", "2B", "7C"], name);
  }
  // Una nota de TRAMA no se ve en otras herramientas (es una nota estándar de Fountain) y el código sigue en #…#.
  const text = blocksToFountain(blocks, "Obra");
  assert.match(text, /^INT\. SALÓN - NOCHE \[\[TRAMA: día=3; secuencia=La cena\]\] #2A#$/m);
  assert.match(text, /^@TONI \[\[TRAMA: personaje\]\]$/m);
  assert.match(text, /^!PRIMER PLANO DE LUCÍA \[\[TRAMA: plano\]\]$/m);
  // Un código sin letra (FD numera «5») o raro no rompe nada.
  const plain = parseFdx('<FinalDraft><Content><Paragraph Type="Scene Heading" Number="5"><Text>INT. A - DÍA</Text></Paragraph><Paragraph Type="Scene Heading" Number="A-5"><Text>INT. B - DÍA</Text></Paragraph></Content></FinalDraft>');
  assert.deepEqual([plain.blocks[0].sequence, plain.blocks[0].letter, plain.blocks[1].sequence], ["5", "", undefined]);
});

test("N6: renombrar un personaje conserva su id, guarda el nombre anterior como alias y no duplica la ficha", async () => {
  const { characterIdsOf, emptySheet } = await import("./studioExport.js");
  const script = (name) => [
    { id: "h", type: "scene-heading", text: "INT. SALÓN - NOCHE" },
    { id: "c", type: "character", text: name },
    { id: "d", type: "dialogue", text: "Hola." },
  ];
  const sheet = { ...emptySheet(), age: "30" };
  const first = buildStudioProjectFromTrama(script("LUCIA"), "Obra", undefined, "", { bible: { lucia: sheet } });
  const id = first.characters[0].id;
  // Renombrar a «LUCÍA MARTÍN»; el cambio queda pendiente (por ejemplo, tras recargar sin guardar) y se envía al guardar.
  const second = buildStudioProjectFromTrama(script("LUCÍA MARTÍN"), "Obra", first, "", {
    characterIds: { ...characterIdsOf(first), "lucia martin": id },
    characterAliases: { "lucia martin": ["LUCIA"] },
    bible: { "lucia martin": sheet },
  });
  const active = second.characters.filter((c) => c.status !== "missing");
  assert.equal(active.length, 1);
  assert.deepEqual([active[0].id, active[0].name, active[0].aliases], [id, "LUCÍA MARTÍN", ["LUCIA"]]);
  assert.deepEqual(Object.keys(second.modules.BIBLIA.sheets), [id]);
  // Un guardado posterior, ya sin el renombrado pendiente, no pierde el alias ni cambia el id.
  const third = buildStudioProjectFromTrama(script("LUCÍA MARTÍN"), "Obra", second, "", { characterIds: characterIdsOf(second), bible: { "lucia martin": sheet } });
  assert.deepEqual([third.characters.filter((c) => c.status !== "missing")[0].id, third.characters.find((c) => c.id === id).aliases], [id, ["LUCIA"]]);
  // El alias que coincide con el nombre actual no se guarda (si se vuelve a llamar LUCIA).
  const back = buildStudioProjectFromTrama(script("LUCIA"), "Obra", third, "", { characterIds: { ...characterIdsOf(third), lucia: id }, characterAliases: {}, bible: { lucia: sheet } });
  assert.equal(back.characters.find((c) => c.id === id).name, "LUCIA");
  assert.ok(!back.characters.find((c) => c.id === id).aliases.some((alias) => alias === "LUCIA"));
});

test("X1 y X2: pegar o Enter al principio de un encabezado dejan el encabezado intacto, con su id", async () => {
  const { replaceBlockRange } = await import("./screenplayRules.js");
  const heading = { id: "bar", type: "scene-heading", text: "INT. BAR - NOCHE", sceneId: "scn_bar", sequence: "2", letter: "A", storyDay: "3" };
  const blocks = [
    { id: "x", type: "action", text: "Final de la escena anterior." },
    heading,
    { id: "a", type: "action", text: "Toni espera." },
  ];
  const range = { firstId: "bar", lastId: "bar", startOffset: 0, endOffset: 0 };

  // X1: pegar una escena de Word con el cursor al principio del encabezado.
  const pasted = replaceBlockRange(blocks, range, "INT. CALLE - DÍA\r\nLlueve.\r\nNo puedo más.");
  assert.deepEqual(pasted.blocks.map((b) => [b.type, b.text]), [
    ["action", "Final de la escena anterior."],
    ["scene-heading", "INT. CALLE - DÍA"],
    ["action", "Llueve."],
    ["action", "No puedo más."],
    ["scene-heading", "INT. BAR - NOCHE"],
    ["action", "Toni espera."],
  ]);
  const bar = pasted.blocks.find((b) => b.id === "bar");
  assert.deepEqual(bar, heading); // el mismo bloque, con su id, su sceneId, su secuencia, su letra y su día de ficción
  assert.ok(!pasted.blocks.slice(0, 4).some((b) => b.id === "bar" || b.text.includes("BAR")));
  assert.equal(pasted.blocks.at(-2), bar);
  assert.equal(new Set(pasted.blocks.map((b) => b.id)).size, pasted.blocks.length);
  assert.equal(pasted.caret.id, pasted.blocks[3].id);

  // X2: Enter con el cursor al principio del encabezado: línea vacía nueva ARRIBA (acción) y el encabezado no se mueve.
  const gap = replaceBlockRange(blocks, range, "\n", { enter: true });
  assert.deepEqual(gap.blocks.map((b) => [b.type, b.text]), [
    ["action", "Final de la escena anterior."],
    ["action", ""],
    ["scene-heading", "INT. BAR - NOCHE"],
    ["action", "Toni espera."],
  ]);
  assert.equal(gap.blocks[2], heading);
  assert.deepEqual(gap.caret, { id: "bar", offset: 0 });

  // En una acción, Enter al principio también abre la línea arriba y el texto se queda en su bloque.
  const action = replaceBlockRange(blocks, { firstId: "a", lastId: "a", startOffset: 0, endOffset: 0 }, "\n", { enter: true });
  assert.deepEqual(action.blocks.slice(-2).map((b) => [b.id === "a", b.type, b.text]), [[false, "action", ""], [true, "action", "Toni espera."]]);

  // En medio o al final del encabezado, Enter sigue partiendo el bloque como siempre.
  const middle = replaceBlockRange(blocks, { firstId: "bar", lastId: "bar", startOffset: 8, endOffset: 8 }, "\n", { enter: true });
  assert.deepEqual(middle.blocks.slice(1, 3).map((b) => [b.id === "bar", b.text]), [[true, "INT. BAR"], [false, " - NOCHE"]]);

  // Y con el id del proyecto: el guion con el encabezado intacto mantiene la escena (planta y tira) tras guardar.
  const { project: fromSet } = importModuleData(createStudioProject({ title: "Obra" }), "SET", {
    sequences: [{ ref: "q", number: "1" }],
    locations: [{ ref: "l", name: "Bar" }],
    scenes: [{ ref: "s", sequenceRef: "q", letter: "A", locationRef: "l", intExt: "INT.", timeOfDay: "NOCHE" }],
  });
  const loaded = blocksFromProject(fromSet);
  const barBlock = loaded.find((b) => b.type === "scene-heading");
  const withPaste = replaceBlockRange(loaded, { firstId: barBlock.id, lastId: barBlock.id, startOffset: 0, endOffset: 0 }, "INT. CALLE - DÍA\nLlueve.");
  const saved = buildStudioProjectFromTrama(withPaste.blocks, "Obra", fromSet);
  const barScene = saved.scenes.find((s) => s.status !== "missing" && s.heading === "INT. BAR - NOCHE");
  assert.equal(barScene.id, fromSet.scenes[0].id);
  const withGap = replaceBlockRange(loaded, { firstId: barBlock.id, lastId: barBlock.id, startOffset: 0, endOffset: 0 }, "\n", { enter: true });
  assert.equal(buildStudioProjectFromTrama(withGap.blocks, "Obra", fromSet).scenes.find((s) => s.status !== "missing" && s.heading === "INT. BAR - NOCHE").id, fromSet.scenes[0].id);
});

test("X9: tipos al pegar: INT sin punto, SILENCIO, «1. INT. CASA», y el portapapeles solo HTML", async () => {
  const { classifyPastedParagraphs, htmlToPlainText, replaceBlockRange } = await import("./screenplayRules.js");
  const types = (list, previous = null, known) => classifyPastedParagraphs(list, previous, { known });
  // «INT CASA - DÍA» (sin punto) es un encabezado, y no un personaje seguido de un diálogo.
  assert.deepEqual(types(["INT CASA - DÍA", "Llueve."]), ["scene-heading", "action"]);
  assert.deepEqual(types(["EXT/INT COCHE - NOCHE", "Arranca."]), ["scene-heading", "action"]);
  // Una acción corta en mayúsculas no es un personaje... a no ser que ya lo sea en el guion.
  assert.deepEqual(types(["SILENCIO", "Nadie habla."]), ["action", "action"]);
  assert.deepEqual(types(["FIN", "Créditos."]), ["action", "action"]);
  assert.deepEqual(types(["SILENCIO", "Hola."], null, new Set(["Silencio"])), ["character", "dialogue"]);
  // Un nombre que se repite, o con acotación, sí es un personaje.
  assert.deepEqual(types(["SILENCIO", "(bajo)", "Hola."]), ["character", "parenthetical", "dialogue"]);
  assert.deepEqual(types(["LUCÍA", "Hola.", "TONI", "Qué tal.", "LUCÍA", "Bien."]), ["character", "dialogue", "character", "dialogue", "character", "dialogue"]);
  // «1. INT. CASA» es un encabezado (y se pega sin el número).
  assert.deepEqual(types(["1. INT. CASA - DÍA", "Algo pasa."]), ["scene-heading", "action"]);
  const blocks = [{ id: "e", type: "action", text: "" }];
  const pasted = replaceBlockRange(blocks, { firstId: "e", lastId: "e", startOffset: 0, endOffset: 0 }, "12A) INT CASA - DÍA\nLlueve.\n3. EXT. CALLE - NOCHE\nSilencio.");
  assert.deepEqual(pasted.blocks.map((b) => [b.type, b.text]), [["scene-heading", "INT. CASA - DÍA"], ["action", "Llueve."], ["scene-heading", "EXT. CALLE - NOCHE"], ["action", "Silencio."]]);

  // Un portapapeles con solo HTML (Word, páginas web) se convierte en párrafos.
  const html = "<html><head><style>p{color:red}</style></head><body><p class=MsoNormal>INT. CASA &mdash; <b>NOCHE</b></p><p>Lucía&nbsp;entra &amp; mira.</p><div>L&iacute;nea<br>dos</div></body></html>";
  assert.equal(htmlToPlainText(html), "INT. CASA &mdash; NOCHE\nLucía entra & mira.\nL&iacute;nea\ndos");
  assert.equal(htmlToPlainText("<img src='x.png'>"), "");
  assert.equal(htmlToPlainText(""), "");
});

test("X13: el diálogo doble (^ en Fountain, DualDialogue en .fdx) se conserva al importar, guardar y exportar", async () => {
  const { blocksToFountain } = await import("./exporters/fountainExporter.js");
  const { blocksToFdx } = await import("./exporters/fdxExporter.js");
  const blocks = [
    { id: "h", type: "scene-heading", text: "INT. SALÓN - NOCHE" },
    { id: "c1", type: "character", text: "LUCÍA" },
    { id: "d1", type: "dialogue", text: "Te quiero." },
    { id: "c2", type: "character", text: "TONI", dual: true },
    { id: "p2", type: "parenthetical", text: "(a la vez)" },
    { id: "d2", type: "dialogue", text: "Y yo a ti." },
    { id: "c3", type: "character", text: "MARTA" },
    { id: "d3", type: "dialogue", text: "Qué bonito." },
  ];
  const shape = (list) => list.map((b) => [b.type, b.text, Boolean(b.dual)]);
  // Fountain: «TONI ^»
  const fountain = blocksToFountain(blocks, "Obra");
  assert.match(fountain, /^TONI \^$/m);
  assert.deepEqual(shape(parseFountain(fountain).blocks), shape(blocks));
  // Fountain de otra herramienta (con ^ y sin nota de TRAMA)
  const external = parseFountain("INT. A - DÍA\n\nLUCÍA\nHola.\n\nTONI ^\nAdiós.\n");
  assert.deepEqual(shape(external.blocks), [["scene-heading", "INT. A - DÍA", false], ["character", "LUCÍA", false], ["dialogue", "Hola.", false], ["character", "TONI", true], ["dialogue", "Adiós.", false]]);
  // .fdx: los dos grupos dentro de <DualDialogue>
  const fdx = blocksToFdx(blocks, "Obra");
  assert.match(fdx, /<DualDialogue>[\s\S]*LUCÍA[\s\S]*TONI[\s\S]*<\/DualDialogue>/);
  assert.ok(!/<DualDialogue>[\s\S]*MARTA[\s\S]*<\/DualDialogue>/.test(fdx));
  assert.deepEqual(shape(parseFdx(fdx).blocks), shape(blocks));
  // .fdx de Final Draft: el párrafo sin tipo que envuelve el diálogo doble no se pierde ni deja texto suelto.
  const fromFd = parseFdx(`<FinalDraft><Content>
<Paragraph Type="Scene Heading"><Text>INT. A - DÍA</Text></Paragraph>
<Paragraph><DualDialogue>
<Paragraph Type="Character"><Text>LUCÍA</Text></Paragraph><Paragraph Type="Dialogue"><Text>Hola.</Text></Paragraph>
<Paragraph Type="Character"><Text>TONI</Text></Paragraph><Paragraph Type="Dialogue"><Text>Adiós.</Text></Paragraph>
</DualDialogue></Paragraph>
<Paragraph Type="Action"><Text>Se van.</Text></Paragraph></Content></FinalDraft>`);
  assert.deepEqual(shape(fromFd.blocks), [["scene-heading", "INT. A - DÍA", false], ["character", "LUCÍA", false], ["dialogue", "Hola.", false], ["character", "TONI", true], ["dialogue", "Adiós.", false], ["action", "Se van.", false]]);
  // Al guardar en el proyecto y volver a abrirlo, la marca sigue.
  const project = buildStudioProjectFromTrama(blocks, "Obra");
  assert.deepEqual(shape(blocksFromProject(project)).filter((row) => row[0] === "character"), [["character", "LUCÍA", false], ["character", "TONI", true], ["character", "MARTA", false]]);
});

test("X14: los personajes que salen en la acción sin hablar cuentan en la escena", async () => {
  const { deriveScenes } = await import("./screenplayRules.js");
  const blocks = [
    { id: "h1", type: "scene-heading", text: "INT. SALÓN - NOCHE" },
    { id: "a1", type: "action", text: "Cenan en silencio." },
    { id: "c1", type: "character", text: "LUCÍA" },
    { id: "d1", type: "dialogue", text: "Hola." },
    { id: "c2", type: "character", text: "TONI" },
    { id: "d2", type: "dialogue", text: "Qué tal." },
    { id: "c3", type: "character", text: "MARTA RUIZ" },
    { id: "d3", type: "dialogue", text: "Buenas." },
    { id: "h2", type: "scene-heading", text: "EXT. CALLE - DÍA" },
    { id: "a2", type: "action", text: "Toni camina bajo la lluvia. Pasa junto a Lucia sin saludar. Marta mira desde lejos." },
    { id: "h3", type: "scene-heading", text: "INT. COCHE - DÍA" },
    { id: "a3", type: "action", text: "Un coche vacío. Los tonificantes del salpicadero." },
  ];
  const scenes = deriveScenes(blocks);
  assert.deepEqual(scenes[0].characters, ["LUCÍA", "TONI", "MARTA RUIZ"]); // las que hablan, en su orden
  // Sin hablar en la 2.ª: Toni (por su nombre), Lucía (sin tilde) y Marta (por su nombre de pila).
  assert.deepEqual([...scenes[1].characters].sort(), ["LUCÍA", "MARTA RUIZ", "TONI"]);
  // Palabras enteras: «tonificantes» no es Toni.
  assert.deepEqual(scenes[2].characters, []);
  // Llegan al proyecto: la escena 2 tiene sus tres personajes.
  const project = buildStudioProjectFromTrama(blocks, "Obra");
  const names = new Map(project.characters.map((c) => [c.id, c.name]));
  const second = project.scenes.find((scene) => scene.heading === "EXT. CALLE - DÍA");
  assert.deepEqual(second.characterIds.map((id) => names.get(id)).sort(), ["LUCÍA", "MARTA RUIZ", "TONI"]);
  // Los personajes (y su cuenta de apariciones con diálogo) no cambian.
  assert.deepEqual(deriveCharacters(blocks).map((c) => [c.name, c.count]), [["LUCÍA", 1], ["MARTA RUIZ", 1], ["TONI", 1]]);
  // Dos personajes con el mismo nombre de pila no se confunden por el nombre de pila.
  const twins = deriveScenes([
    { id: "h", type: "scene-heading", text: "INT. A - DÍA" },
    { id: "c1", type: "character", text: "ANA PÉREZ" }, { id: "d1", type: "dialogue", text: "Hola." },
    { id: "c2", type: "character", text: "ANA RUIZ" }, { id: "d2", type: "dialogue", text: "Hola." },
    { id: "h2", type: "scene-heading", text: "INT. B - DÍA" },
    { id: "a", type: "action", text: "Ana entra. Ana Ruiz sonríe." },
  ]);
  assert.deepEqual(twins[1].characters, ["ANA RUIZ"]);
});

test("posibles personajes: casos reales (nombre con edad, SILENCIO, letrero, nombre de dos palabras)", async () => {
  const { detectCandidateNames, deriveCharacters, deriveScenes } = await import("./screenplayRules.js");
  const { screenplayExtrasFromProject } = await import("./studioExport.js");
  const action = (text) => ({ type: "action", text });
  const blocks = [
    { type: "scene-heading", text: "INT. BAR - NOCHE" },
    action("LUCÍA, 30, entra en el bar. Mira a su alrededor."),
    action("Detrás de la barra, DON PEPE seca vasos. SILENCIO."),
    action("Un cartel dice SE ALQUILA. En la puerta, «PROHIBIDO FUMAR»."),
    action("Suena el teléfono: RIIING. De pronto, un GOLPE."),
    action("En la tele, la TV está encendida. Entra un camarero."),
    { type: "scene-heading", text: "EXT. CALLE - DÍA" },
    action("MARTA RUIZ (25) camina deprisa. Detrás, DON PEPE la sigue."),
    action("TONI llega tarde."),
    action("TODO ESTÁ EN SILENCIO Y NADIE HABLA."),
    action("Entra en el BAR de la esquina."),
    { type: "character", text: "TONI" },
    { type: "dialogue", text: "Hola." },
  ];
  const found = detectCandidateNames(blocks);
  const names = found.map((c) => c.name);
  // Las que llevan edad, primero y con su edad; DON PEPE sale (dos veces, en dos escenas).
  assert.deepEqual(names, ["LUCÍA", "MARTA RUIZ", "DON PEPE"]);
  assert.deepEqual(found.slice(0, 2).map((c) => c.age), [30, 25]);
  assert.deepEqual([found[2].count, found[2].sceneCount, found[2].age], [2, 2, null]);
  // No salen: palabras de acción, letreros, sonidos, siglas, gritos, nombres que ya hablan ni una palabra suelta a mitad de frase.
  for (const no of ["SILENCIO", "SE ALQUILA", "PROHIBIDO FUMAR", "RIIING", "GOLPE", "TV", "TONI", "BAR", "TODO ESTÁ EN SILENCIO Y NADIE HABLA"]) assert.ok(!names.includes(no), no);
  // Descartados y confirmados no se vuelven a sugerir.
  assert.deepEqual(detectCandidateNames(blocks, { ignoredNames: ["Don Pepe"] }).map((c) => c.name), ["LUCÍA", "MARTA RUIZ"]);
  assert.deepEqual(detectCandidateNames(blocks, { knownCharacters: ["LUCÍA"] }).map((c) => c.name), ["MARTA RUIZ", "DON PEPE"]);
  // Con edad en paréntesis o «de 30 años».
  assert.equal(detectCandidateNames([action("ANA (31) llega."), action("Luego entra BEA, de 40 años, con un abrigo.")]).map((c) => c.age).join(), "31,40");

  // Confirmar: pasa a ser personaje (con 0 diálogos), cuenta en las escenas donde se la nombra y no cambia el conteo de diálogos.
  const known = { knownCharacters: ["LUCÍA"] };
  assert.deepEqual(deriveCharacters(blocks, known).map((c) => [c.name, c.count]), [["LUCÍA", 0], ["TONI", 1]]);
  assert.deepEqual(deriveCharacters(blocks).map((c) => [c.name, c.count]), [["TONI", 1]]);
  assert.deepEqual(deriveScenes(blocks, known)[0].characters, ["LUCÍA"]);
  assert.deepEqual(deriveScenes(blocks)[0].characters, []);
  assert.deepEqual(deriveScenes(blocks, known)[1].characters, ["TONI"]);

  // Se publica en el contrato con id estable y se guarda la lista en modules.TRAMA.screenplay.
  const first = buildStudioProjectFromTrama(blocks, "Obra", undefined, "", { knownCharacters: ["LUCÍA"], ignoredNames: ["DON PEPE"] });
  const lucia = first.characters.find((c) => c.name === "LUCÍA");
  assert.ok(lucia && lucia.id);
  const barScene = first.scenes.find((scene) => scene.heading === "INT. BAR - NOCHE");
  assert.deepEqual(barScene.characterIds, [lucia.id]);
  assert.deepEqual(screenplayExtrasFromProject(first), { knownCharacters: ["LUCÍA"], ignoredNames: ["DON PEPE"], sceneNumbering: "", numberLock: null, notes: [], story: { idea: "", logline: "", synopsis: "", treatment: "", pdfInclude: ["logline", "synopsis", "treatment"] }, cards: {}, threads: [], drafts: [], revision: { on: false, current: "azul", marks: {}, history: [] }, structure: { template: null, beats: [] }, timeline: { order: {}, notFlashback: [] }, relations: { links: [], layout: {} }, tags: [] });
  assert.equal(first.modules.TRAMA.screenplay.blocks.filter((b) => b.type === "character").length, 1);
  // Al volver a guardar o reabrir, el personaje conserva su id; y si empieza a hablar, no se duplica.
  const second = buildStudioProjectFromTrama(blocks, "Obra", first, "", { knownCharacters: ["LUCÍA"], ignoredNames: ["DON PEPE"], characterIds: { lucia: lucia.id } });
  assert.equal(second.characters.filter((c) => c.name === "LUCÍA").length, 1);
  assert.equal(second.characters.find((c) => c.name === "LUCÍA").id, lucia.id);
  const speaking = [...blocks, { id: "c9", type: "character", text: "LUCÍA" }, { id: "d9", type: "dialogue", text: "Hola." }];
  const third = buildStudioProjectFromTrama(speaking, "Obra", second, "", { knownCharacters: ["LUCÍA"], characterIds: { lucia: lucia.id } });
  assert.equal(third.characters.filter((c) => c.name === "LUCÍA" && c.status !== "missing").length, 1);
  assert.equal(third.characters.find((c) => c.name === "LUCÍA").id, lucia.id);
  assert.deepEqual(deriveCharacters(speaking, { knownCharacters: ["LUCÍA"] }).map((c) => [c.name, c.count]), [["LUCÍA", 1], ["TONI", 1]]);
});

test("H3: una línea de Word pegada al principio de un encabezado va encima; una palabra suelta se une", async () => {
  const { replaceBlockRange } = await import("./screenplayRules.js");
  const blocks = [{ id: "a", type: "action", text: "Hola." }, { id: "h", type: "scene-heading", text: "INT. BAR - NOCHE" }];
  const at0 = { firstId: "h", lastId: "h", startOffset: 0, endOffset: 0 };
  const whole = replaceBlockRange(blocks, at0, "Marta entra.\n");
  assert.deepEqual(whole.blocks.map((b) => [b.type, b.text]), [["action", "Hola."], ["action", "Marta entra."], ["scene-heading", "INT. BAR - NOCHE"]]);
  assert.equal(whole.blocks[2].id, "h");
  const loose = replaceBlockRange(blocks, at0, "Marta");
  assert.equal(loose.blocks[1].text, "MARTAINT. BAR - NOCHE");
});

test("H4: personajes en la acción: palabras corrientes, minúsculas y nombres compuestos", async () => {
  const { deriveScenes } = await import("./screenplayRules.js");
  const talk = (name) => [{ id: `c${name}`, type: "character", text: name }, { id: `d${name}`, type: "dialogue", text: "Hola." }];
  const blocks = [
    { id: "h1", type: "scene-heading", text: "INT. CASA - DÍA" },
    { id: "a1", type: "action", text: "Se apaga la luz. Una rosa en la mesa. Ana mira. Juan Pablo entra." },
    { id: "h2", type: "scene-heading", text: "EXT. CALLE - DÍA" },
    { id: "a2", type: "action", text: "Hace sol. Entonces Rosa sonríe. LUZ corre." },
    { id: "h3", type: "scene-heading", text: "INT. BAR - NOCHE" },
    ...talk("LUZ"), ...talk("ROSA"), ...talk("ANA"), ...talk("JUAN"), ...talk("JUAN PABLO"),
  ];
  const [first, second] = deriveScenes(blocks);
  // luz/rosa en minúsculas no cuentan (aunque hablen más abajo, hablan en la escena 1); JUAN no se cuenta dentro de JUAN PABLO
  assert.ok(first.characters.includes("ANA"));
  assert.ok(first.characters.includes("JUAN PABLO"));
  assert.ok(!first.characters.includes("JUAN") && !first.characters.includes("LUZ") && !first.characters.includes("ROSA"));
  assert.ok(second.characters.includes("ROSA"));
  assert.ok(second.characters.includes("LUZ"));
  const quiet = deriveScenes([
    { id: "h", type: "scene-heading", text: "INT. CASA - DÍA" },
    { id: "a", type: "action", text: "Se apaga la luz. Una rosa en la mesa. Rosa llega." },
    ...talk("LUZ"), ...talk("ROSA"),
  ].filter((b) => !["cLUZ", "dLUZ", "cROSA", "dROSA"].includes(b.id) || false));
  assert.deepEqual(quiet[0].characters, []);
  const only = deriveScenes([
    { id: "h", type: "scene-heading", text: "INT. CASA - DÍA" },
    { id: "a", type: "action", text: "Se apaga la luz. Una rosa en la mesa." },
    { id: "h2", type: "scene-heading", text: "EXT. CALLE - DÍA" }, ...talk("LUZ"), ...talk("ROSA"),
  ]);
  assert.deepEqual(only[0].characters, []);
});

test("H6: no se sugieren números, lugares ya usados ni términos técnicos de guion", async () => {
  const { detectCandidateNames } = await import("./screenplayRules.js");
  const action = (text) => ({ type: "action", text });
  const found = detectCandidateNames([
    { type: "scene-heading", text: "INT. MADRID - DÍA" },
    action("MADRID, 1985. Una calle."),
    action("INSERTO: un reloj. POV de Ana. MONTAJE de fotos. CONTINÚA el paseo. PLANO DETALLE de la mano. ZOOM IN."),
    action("LUCÍA, 30, entra. Detrás, MARTA (28) la mira."),
  ]).map((c) => [c.name, c.age]);
  assert.deepEqual(found, [["LUCÍA", 30], ["MARTA", 28]]);
});

test("Numeración: sin números, escenas y secuencias; bloqueada, la escena insertada toma la letra siguiente", async () => {
  const { effectiveNumbering, screenplayExtrasFromProject } = await import("./studioExport.js");
  const { importScreenplay } = await import("./importers.js");
  const { blocksToFountain } = await import("./exporters/fountainExporter.js");
  const { blocksToFdx } = await import("./exporters/fdxExporter.js");
  const head = (id, text) => ({ id, type: "scene-heading", text });
  const base = [head("h1", "INT. A - DÍA"), head("h2", "INT. B - DÍA"), head("h3", "INT. C - DÍA")];
  const labels = (blocks, options) => [...sceneNumbering(blocks, options).values()].map((entry) => entry.label);

  // Cómo se enseña
  assert.deepEqual(labels(base, { mode: "sequences" }), ["1A", "2A", "3A"]);
  assert.deepEqual(labels(base, { mode: "scenes" }), ["1", "2", "3"]);
  assert.deepEqual(labels(base, { mode: "none" }), ["", "", ""]);
  assert.equal(effectiveNumbering("", base), "scenes");
  assert.equal(effectiveNumbering("", [{ ...base[0], sequenceTitle: "El robo" }]), "sequences");
  assert.equal(effectiveNumbering("none", base), "none");

  // Sin bloquear, al insertar una escena en medio todo se renumera como hoy
  const inserted = [base[0], head("nueva", "INT. N - DÍA"), base[1], base[2]];
  assert.deepEqual(labels(inserted, { mode: "scenes" }), ["1", "2", "3", "4"]);

  // Bloqueada: las demás conservan su número; la nueva toma la secuencia de la anterior con la letra siguiente
  const lock = { numbers: Object.fromEntries([...sceneNumbering(base).entries()].map(([id, entry]) => [id, [entry.sequence, entry.letter]])) };
  assert.deepEqual(labels(inserted, { mode: "scenes", lock }), ["1", "1A", "2", "3"]);
  assert.deepEqual(labels(inserted, { mode: "sequences", lock }), ["1A", "1B", "2A", "3A"]);
  // Dos inserciones seguidas no repiten letra, y una que cae junto a otra con letra no la pisa
  const twice = [base[0], head("n1", "INT. N1 - DÍA"), head("n2", "INT. N2 - DÍA"), base[1], base[2]];
  assert.deepEqual(labels(twice, { mode: "sequences", lock }), ["1A", "1B", "1C", "2A", "3A"]);
  const afterB = [base[0], base[1], head("n3", "INT. N3 - DÍA"), base[2]];
  assert.deepEqual(labels(afterB, { mode: "sequences", lock }), ["1A", "2A", "2B", "3A"]);
  // El código interno (secuencia y letra) no cambia con el modo
  assert.deepEqual([...sceneNumbering(inserted, { mode: "none", lock }).values()].map((e) => e.code), ["1A", "1B", "2A", "3A"]);

  // Exportación al contrato: work.sceneNumbering y la numeración bloqueada se guardan y se recuperan
  const project = buildStudioProjectFromTrama(inserted, "Obra", undefined, "", { sceneNumbering: "scenes", numberLock: lock });
  assert.equal(project.work.sceneNumbering, "scenes");
  const extras = screenplayExtrasFromProject(project);
  assert.equal(extras.sceneNumbering, "scenes");
  assert.deepEqual(extras.numberLock, lock);
  const letters = project.scenes.slice().sort((a, b) => a.order - b.order).map((scene) => scene.letter);
  assert.deepEqual(letters, ["A", "B", "A", "A"]);

  // Fountain y .fdx: el número como se enseña; sin números, ninguno; y el número interno vuelve al importar
  const fountain = blocksToFountain(inserted, "Obra", "", { mode: "scenes", lock });
  assert.match(fountain, /INT\. N - DÍA[^\n]*codigo=1B[^\n]* #1A#/);
  assert.match(fountain, /INT\. A - DÍA #1#/);
  assert.doesNotMatch(blocksToFountain(inserted, "Obra", "", { mode: "none", lock }), /#\w+#/);
  assert.doesNotMatch(blocksToFdx(inserted, "Obra", "", { mode: "none", lock }), /Number=/);
  const back = importScreenplay("x.fountain", fountain).blocks.filter((b) => b.type === "scene-heading");
  assert.deepEqual([...sceneNumbering(back).values()].map((e) => e.code), ["1A", "1B", "2A", "3A"]);
  const backFdx = importScreenplay("x.fdx", blocksToFdx(inserted, "Obra", "", { mode: "scenes", lock })).blocks.filter((b) => b.type === "scene-heading");
  assert.deepEqual([...sceneNumbering(backFdx).values()].map((e) => e.code), ["1A", "1B", "2A", "3A"]);
});

test("voiceOnlyRefs: quien en una escena solo habla en off (V.O., O.S.) no cuenta como presente", async () => {
  const { deriveScenes } = await import("./screenplayRules.js");
  const { createExampleScreenplay } = await import("./exampleScreenplay.js");
  const b = (type, text, id) => ({ id: id ?? `${type}-${text}`, type, text });
  const blocks = [
    b("scene-heading", "INT. SALÓN - NOCHE", "s1"),
    b("action", "Lucía come. Toni mira el móvil."),
    b("character", "LUCÍA", "c1"), b("dialogue", "Hola.", "d1"),
    b("character", "MADRE (V.O.)", "c2"), b("dialogue", "Hijo, ven.", "d2"),
    b("character", "TONI (O.S.)", "c3"), b("dialogue", "Voy.", "d3"),
    b("scene-heading", "EXT. CALLE - DÍA", "s2"),
    b("character", "MADRE", "c4"), b("dialogue", "Aquí estoy.", "d4"),
    b("character", "MADRE (V.O.)", "c5"), b("dialogue", "Y también oigo.", "d5"),
    b("character", "TONI (V.O.)", "c6"), b("dialogue", "Soy yo.", "d6"),
  ];
  const [one, two] = deriveScenes(blocks);
  // En la 1: MADRE solo en off; TONI, nombrado en la acción, está aunque su réplica sea O.S.
  assert.deepEqual(one.voiceOnly, ["MADRE"]);
  // En la 2: MADRE habla con y sin off (está); TONI solo en off y sin nombrarse
  assert.deepEqual(two.voiceOnly, ["TONI"]);

  const project = buildStudioProjectFromTrama(blocks, "Obra");
  const idOf = (name) => project.characters.find((c) => c.name === name).id;
  const scenes = project.scenes.slice().sort((x, y) => x.order - y.order);
  assert.deepEqual(scenes[0].voiceOnlyIds, [idOf("MADRE")]);
  assert.deepEqual(scenes[1].voiceOnlyIds, [idOf("TONI")]);

  // Ejemplo común: MADRE (V.O.) en la 2A
  const example = createExampleScreenplay();
  const built = buildStudioProjectFromTrama(example.blocks, example.title);
  const madre = built.characters.find((c) => c.name === "MADRE").id;
  const second = built.scenes.slice().sort((x, y) => x.order - y.order)[1];
  assert.ok(second.voiceOnlyIds.includes(madre));
});

test("Buscar y reemplazar: coincidencias, mayúsculas, reemplazar uno o todos y renombrar menciones", async () => {
  const { findMatches, replaceMatch, replaceAllMatches, renameMentions, countMentions } = await import("./searchTools.js");
  const b = (id, type, text) => ({ id, type, text });
  const blocks = [
    b("h", "scene-heading", "INT. CASA - DÍA"),
    b("a", "action", "Lucía abre la puerta. LUCÍA mira la casa; la casa está vacía."),
    b("c", "character", "LUCÍA"), b("d", "dialogue", "Lucía no está. ¿Y Lucíana?"),
  ];
  assert.equal(findMatches(blocks, "casa").length, 3);
  assert.equal(findMatches(blocks, "casa", { matchCase: true }).length, 2);
  assert.equal(findMatches(blocks, "").length, 0);
  // reemplazar uno: los bloques en mayúsculas siguen en mayúsculas
  const first = replaceMatch(blocks, findMatches(blocks, "casa")[0], "cabaña");
  assert.equal(first.blocks[0].text, "INT. CABAÑA - DÍA");
  assert.equal(first.caret.offset, 5 + "CABAÑA".length);
  // reemplazar todo, también varias en un mismo bloque; y se puede deshacer porque no se toca el original
  const all = replaceAllMatches(blocks, "casa", "cabaña");
  assert.equal(all.count, 3);
  assert.equal(all.blocks[1].text, "Lucía abre la puerta. LUCÍA mira la cabaña; la cabaña está vacía.");
  assert.equal(blocks[1].text.includes("cabaña"), false);
  // renombrar menciones: palabras enteras y respetando mayúsculas; no toca el bloque del personaje
  assert.equal(countMentions(blocks, "LUCÍA"), 3);
  const renamed = renameMentions(blocks, "LUCÍA", "MARTA");
  assert.equal(renamed.count, 3);
  assert.equal(renamed.blocks[1].text, "Marta abre la puerta. MARTA mira la casa; la casa está vacía.");
  assert.equal(renamed.blocks[3].text, "Marta no está. ¿Y Lucíana?");
  assert.equal(renamed.blocks[2].text, "LUCÍA");
});

test("Renombrar un personaje no cambia su id y puede cambiar también las menciones", async () => {
  const { renameCharacterInBlocks } = await import("./screenplayRules.js");
  const { renameMentions } = await import("./searchTools.js");
  const blocks = [
    { id: "h", type: "scene-heading", text: "INT. CASA - DÍA" },
    { id: "a", type: "action", text: "Lucía llega." },
    { id: "c", type: "character", text: "LUCÍA (V.O.)" }, { id: "d", type: "dialogue", text: "Hola." },
  ];
  const first = buildStudioProjectFromTrama(blocks, "Obra");
  const id = first.characters.find((c) => c.name === "LUCÍA").id;
  let next = renameCharacterInBlocks(blocks, "LUCÍA", "MARTA").blocks;
  next = renameMentions(next, "LUCÍA", "MARTA").blocks;
  assert.deepEqual(next.map((x) => x.text), ["INT. CASA - DÍA", "Marta llega.", "MARTA (V.O.)", "Hola."]);
  const second = buildStudioProjectFromTrama(next, "Obra", first, "", { characterIds: { marta: id }, characterAliases: { marta: ["LUCÍA"] } });
  assert.equal(second.characters.find((c) => c.name === "MARTA").id, id);
});

test("Notas: se guardan en modules.TRAMA, vuelven al abrir el .mordi, SET y ORDEN no las pierden y salen con página y escena", async () => {
  const { createNote, locateNote, notesWithPlaces, notesForPdf, sanitizeNotes, sortNotes } = await import("./notes.js");
  const { screenplayExtrasFromProject } = await import("./studioExport.js");
  const { saveScreenplayToStore } = await import("./embedded.js");
  const { importModuleData } = await import("../../../core/shared-data/studioProject.js");
  const { writeProjectFile, readProjectFile } = await import("../../../core/shared-data/projectFile.js");
  const example = (await import("./exampleScreenplay.js")).createExampleScreenplay();
  const blocks = example.blocks;
  const heading = blocks.find((b) => b.type === "scene-heading");
  const action = blocks.find((b) => b.type === "action");
  const quote = action.text.split(" ").slice(1, 4).join(" ");
  const n1 = createNote({ blockId: action.id, quote, color: "rosa", body: "¿Se ve el reloj?" });
  const n2 = createNote({ blockId: heading.id, body: "Aclarar el momento del día" });
  n2.resolved = true;

  // Datos: se publican en modules.TRAMA.screenplay.notes y se leen igual
  let project = buildStudioProjectFromTrama(blocks, example.title, undefined, "", { notes: [n1, n2] });
  assert.equal(project.modules.TRAMA.screenplay.notes.length, 2);
  assert.deepEqual(screenplayExtrasFromProject(project).notes, [n1, n2]);
  // Otra app (SET) escribe lo suyo: las notas siguen ahí
  project = importModuleData(project, "SET", { data: { plants: [] } }).project;
  assert.deepEqual(screenplayExtrasFromProject(project).notes.map((n) => n.id), [n1.id, n2.id]);
  // Guardar y abrir el archivo .mordi
  const reopened = readProjectFile(writeProjectFile(project, { app: "TRAMA", appVersion: "test" })).project;
  assert.deepEqual(screenplayExtrasFromProject(reopened).notes, [n1, n2]);
  // Guardar desde la aplicación única (almacén): también viaja
  let stored = project;
  const store = { getProject: async () => stored, saveProject: async (p) => { stored = p; return p; } };
  const saved = await saveScreenplayToStore(store, project.id, { blocks, title: example.title, author: "", base: null, characterIds: {}, characterAliases: {}, bible: {}, notes: [n1], sceneNumbering: "scenes" });
  assert.deepEqual(screenplayExtrasFromProject(saved).notes.map((n) => n.id), [n1.id]);
  assert.equal(saved.work.sceneNumbering, "scenes");

  // Sitio: página y escena (con el número tal como se enseña)
  const info = sceneNumbering(blocks, { mode: "sequences" });
  const placed = sortNotes(notesWithPlaces([n2, n1], blocks, layoutScreenplay(blocks), info), blocks);
  assert.deepEqual(placed.map((n) => n.id), [n2.id, n1.id]);
  assert.equal(placed[0].page, 1);
  assert.equal(placed[1].sceneLabel, "1A");
  const pdf = notesForPdf(placed, blocks);
  assert.equal(pdf[1].color, "Rosa");
  assert.equal(pdf[0].resolved, true);
  assert.match(pdf[1].scene, /^1A · /);

  // Si cambia el texto o se borra el bloque, la nota no se pierde: se busca el fragmento o queda sin sitio
  assert.equal(locateNote(n1, blocks.filter((b) => b.id !== action.id))?.blockId ?? null, blocks.find((b) => b !== action && b.text.includes(quote))?.blockId ?? null);
  assert.equal(locateNote({ ...n2, blockId: "no-existe" }, blocks), null);
  // Lo mal formado se descarta al leer
  assert.deepEqual(sanitizeNotes([{ id: "a", color: "negro", body: 5 }, { nope: 1 }, null, { id: "a" }]), [{ id: "a", blockId: "", quote: "", color: "amarillo", body: "5", author: "", kind: "propia", resolved: false, createdAt: "" }]);
});

test("Informes con «La cena»: cuadran con el guion (réplicas, palabras, escenas, localizaciones, día/noche, duración)", async () => {
  const { buildReports, dayOrNight, interiorOrExterior, formatDuration, formatPages, minutesOf } = await import("./reports.js");
  const { buildReportsPdf } = await import("./exporters/reportsPdf.js");
  const example = (await import("./exampleScreenplay.js")).createExampleScreenplay();
  const blocks = example.blocks;
  const report = buildReports(blocks);

  // Escenas y duración: la suma de las escenas es el total, y una página ≈ un minuto
  const eighths = [...sceneMeasures(blocks).values()].reduce((total, m) => total + m.pageEighths, 0);
  assert.equal(report.totals.scenes, blocks.filter((b) => b.type === "scene-heading").length);
  assert.equal(report.totals.eighths, eighths);
  assert.equal(report.totals.minutes, eighths / 8);
  assert.equal(report.totals.pages, eighths / 8); // una sola medida de páginas: la de los octavos
  assert.equal(report.totals.sheets, layoutScreenplay(blocks).length);
  assert.equal(formatPages(report.totals), "1,1 páginas (2 hojas)");
  assert.equal(report.scenes.reduce((total, s) => total + s.eighths, 0) / 8, report.totals.pages);
  assert.equal(report.scenes.reduce((total, s) => total + s.eighths, 0), eighths);

  // Personajes: las réplicas son los bloques de personaje y las palabras, las de sus diálogos
  const cues = blocks.filter((b) => b.type === "character").length;
  assert.equal(report.characters.reduce((total, c) => total + c.cues, 0), cues);
  const words = blocks.filter((b) => b.type === "dialogue").reduce((total, b) => total + b.text.trim().split(/\s+/).length, 0);
  assert.equal(report.characters.reduce((total, c) => total + c.words, 0), words);
  const lucia = report.characters.find((c) => c.name === "LUCÍA");
  assert.ok(lucia.cues >= 2 && lucia.words > 5);
  // Presencia y primera aparición salen de las escenas del guion
  const { deriveScenes } = await import("./screenplayRules.js");
  const scenes = deriveScenes(blocks);
  report.characters.forEach((c) => {
    assert.deepEqual(c.presence, scenes.map((s) => s.characters.includes(c.name)), c.name);
    assert.equal(c.scenes, c.presence.filter(Boolean).length);
    assert.equal(c.first.sceneId, scenes.find((s) => s.characters.includes(c.name)).id);
  });
  assert.equal(lucia.first.label, "1A");
  assert.equal(lucia.first.page, 1);

  // Localizaciones, día/noche e INT/EXT suman las escenas
  const sum = (list) => list.reduce((total, row) => total + row.scenes, 0);
  assert.equal(sum(report.locations), report.totals.scenes);
  assert.equal(sum(report.dayNight), report.totals.scenes);
  assert.equal(sum(report.settings), report.totals.scenes);
  assert.equal(report.locations.find((l) => l.name === "SALÓN").scenes, 2);
  // El momento tal como está escrito: la 3A (AMANECER) sale como Amanecer, no como Día
  assert.deepEqual(report.dayNight.map((r) => r.name), ["Amanecer", "Noche"]);
  assert.equal(report.scenes[2].time, "AMANECER");
  assert.equal(report.dayNight.find((r) => r.name === "Amanecer").scenes, 1);
  assert.ok(report.settings.some((r) => r.name === "INT.") && report.settings.some((r) => r.name === "INT./EXT."));

  // Ayudas
  assert.equal(dayOrNight("AMANECER"), "Día");
  assert.equal(dayOrNight("NOCHE"), "Noche");
  assert.equal(dayOrNight(""), "Sin indicar");
  assert.equal(interiorOrExterior("EXT./INT."), "INT./EXT.");
  assert.equal(formatDuration(minutesOf(10)), "1 min");
  assert.equal(formatDuration(65), "1 h 05 min");

  // PDF con cabecera y pie comunes: se genera, con todas las secciones y la numeración «n / N»
  const doc = buildReportsPdf(report, { title: "La cena", production: "El Mordisquito Films", direction: "Juan" });
  assert.ok(doc.getNumberOfPages() >= 1);
  const raw = doc.output();
  assert.ok(raw.startsWith("%PDF"));
});

test("Voz de un personaje: todas sus réplicas en orden, con escena y extensión, y corregirlas cambia el guion", async () => {
  const { characterCues } = await import("./reports.js");
  const { normalizeTextForType } = await import("./screenplayRules.js");
  const example = (await import("./exampleScreenplay.js")).createExampleScreenplay();
  const blocks = example.blocks;
  const lucia = characterCues(blocks, "LUCÍA");
  // tantas réplicas como bloques de personaje de LUCÍA, en el orden del guion
  const own = blocks.filter((b) => b.type === "character" && /^LUCÍA\b/.test(b.text));
  assert.deepEqual(lucia.map((c) => c.id), own.map((b) => b.id));
  assert.ok(lucia.every((c) => c.sceneLabel && c.sceneTitle && c.parts.length >= 1));
  assert.equal(lucia[0].parts.map((p) => p.type).join(), "parenthetical,dialogue");
  assert.equal(lucia[0].sceneLabel, "1A");
  // la voz en off lleva su extensión
  const madre = characterCues(blocks, "MADRE");
  assert.equal(madre[0].extension, "V.O.");
  assert.equal(characterCues(blocks, "NADIE").length, 0);
  // corregir una réplica: el cambio se hace en el bloque del guion y las demás no se tocan
  const edit = lucia[1].parts.find((p) => p.type === "dialogue");
  const changed = blocks.map((b) => (b.id === edit.id ? { ...b, text: normalizeTextForType("dialogue", "  Te lo dije   ayer. ") } : b));
  assert.equal(characterCues(changed, "LUCÍA")[1].parts.find((p) => p.type === "dialogue").text, "Te lo dije ayer.");
  assert.deepEqual(changed.filter((b) => b.id !== edit.id), blocks.filter((b) => b.id !== edit.id));
});

test("Historia: logline, sinopsis y tratamiento se guardan, vuelven al abrir el .mordi y SET y ORDEN no los pierden", async () => {
  const { emptyStory, sanitizeStory, loglineGuide, countWords, approxPages, treatmentFromScenes, parseBlocks, parseInline, wrapSelection, toggleHeading } = await import("./storyDocs.js");
  const { buildStoryPdf } = await import("./exporters/storyPdf.js");
  const { screenplayExtrasFromProject } = await import("./studioExport.js");
  const { mergeOwnModule } = await import("../../../core/shared-data/mergeModule.js");
  const { importModuleData } = await import("../../../core/shared-data/studioProject.js");
  const { writeProjectFile, readProjectFile } = await import("../../../core/shared-data/projectFile.js");
  const example = (await import("./exampleScreenplay.js")).createExampleScreenplay();
  const story = { ...emptyStory(), idea: "Una cena que no empieza.", logline: "Lucía espera a Toni en una cena donde él debe decirle algo que lleva días callando antes de que llegue la madre de él y todo lo que conocen cambie para siempre.", synopsis: "Una página de sinopsis.\n\nOtro párrafo con **negrita** y *cursiva*.", treatment: "# 1A · INT. SALÓN\n\nCenan.", pdfInclude: ["logline", "treatment"] };
  const project = buildStudioProjectFromTrama(example.blocks, example.title, undefined, "", { story });
  assert.deepEqual(project.modules.TRAMA.story, story);
  assert.deepEqual(screenplayExtrasFromProject(project).story, story);
  // otra app escribe lo suyo y lo de TRAMA sigue ahí
  const fromSet = importModuleData(project, "SET", { data: { plants: [] } }).project;
  assert.deepEqual(screenplayExtrasFromProject(fromSet).story, story);
  const merged = mergeOwnModule(project, { ...fromSet, modules: { ...fromSet.modules, TRAMA: { screenplay: { blocks: [] } } } }, "SET", { baseWork: project.work });
  assert.deepEqual(merged.modules.TRAMA.story, story);
  // el archivo
  assert.deepEqual(screenplayExtrasFromProject(readProjectFile(writeProjectFile(project, { app: "TRAMA", appVersion: "t" })).project).story, story);
  assert.deepEqual(sanitizeStory({ logline: 5, pdfInclude: ["idea", "nada", "idea"] }), { ...emptyStory(), pdfInclude: ["idea"] });

  // Logline: contador y guía suave (nunca bloquea)
  assert.equal(countWords(story.logline) >= 25 && countWords(story.logline) <= 50, true);
  assert.match(loglineGuide(0), /25 y 50/);
  assert.match(loglineGuide(10), /ahora tiene 10/);
  assert.match(loglineGuide(60), /ajustar/);
  assert.match(loglineGuide(30), /dentro de lo habitual/);
  assert.equal(approxPages(250), 1);

  // «Empezar el tratamiento desde la escaleta»: un título y un párrafo por escena
  const text = treatmentFromScenes([{ label: "1A", title: "INT. SALÓN - NOCHE", summary: "Cenan." }, { label: "2A", title: "EXT. COCHE - NOCHE", summary: "Conduce." }]);
  assert.deepEqual(parseBlocks(text), [
    { type: "heading", text: "1A · INT. SALÓN - NOCHE" }, { type: "paragraph", text: "Cenan." },
    { type: "heading", text: "2A · EXT. COCHE - NOCHE" }, { type: "paragraph", text: "Conduce." },
  ]);
  assert.deepEqual(parseInline("a **b** y *c*").map((p) => [p.text, p.bold, p.italic]), [["a ", false, false], ["b", true, false], [" y ", false, false], ["c", false, true]]);
  assert.deepEqual(wrapSelection("hola mundo", 0, 4, "**"), { text: "**hola** mundo", start: 2, end: 6 });
  assert.equal(wrapSelection("**hola** mundo", 0, 8, "**").text, "hola mundo");
  assert.equal(toggleHeading("uno\ndos", 5).text, "uno\n# dos");

  // PDF: portada y solo los documentos marcados
  assert.equal(buildStoryPdf(story, { title: "La cena", author: "Juan" }, []).getNumberOfPages(), 1);
  assert.equal(buildStoryPdf(story, { title: "La cena", author: "Juan" }).getNumberOfPages(), 1 + 2);
  assert.equal(buildStoryPdf(story, { title: "La cena", author: "Juan" }, ["idea", "logline", "synopsis", "treatment"]).getNumberOfPages(), 1 + 4);
});

test("Tarjetas: mover una escena cambia el orden en el guion sin tocar ids, respeta el bloqueo y se deshace; la nueva sale como escena; el resumen llega al contrato", async () => {
  const { moveScene, newSceneAfter, cardOf, cardSummary, sanitizeCards, sanitizeThreads, newThreadId } = await import("./cards.js");
  const { buildCardsPdf } = await import("./exporters/cardsPdf.js");
  const { screenplayExtrasFromProject } = await import("./studioExport.js");
  const example = (await import("./exampleScreenplay.js")).createExampleScreenplay();
  const blocks = example.blocks;
  const [h1, h2, h3] = blocks.filter((b) => b.type === "scene-heading").map((h) => h.id);
  const order = (list) => list.filter((b) => b.type === "scene-heading").map((b) => b.id);
  const sceneBlocks = (list, id) => {
    const i = list.findIndex((b) => b.id === id);
    const out = [list[i]];
    for (let k = i + 1; k < list.length && list[k].type !== "scene-heading"; k += 1) out.push(list[k]);
    return out.map((b) => b.id);
  };

  // La 3A delante de la 2A: se mueven su encabezado y todos sus bloques, y los ids siguen siendo los mismos
  const moved = moveScene(blocks, h3, h2);
  assert.deepEqual(order(moved), [h1, h3, h2]);
  assert.equal(moved.length, blocks.length);
  assert.deepEqual(new Set(moved.map((b) => b.id)), new Set(blocks.map((b) => b.id)));
  assert.deepEqual(sceneBlocks(moved, h3), sceneBlocks(blocks, h3));
  // Ctrl+Z (o volver a moverla) deja el guion como estaba
  assert.deepEqual(moveScene(moved, h2, h3).map((b) => b.id), blocks.map((b) => b.id));
  assert.equal(moveScene(blocks, h1, h1), null);
  assert.equal(moveScene(blocks, "no-existe", h1), null);
  assert.deepEqual(order(moveScene(blocks, h1, null)), [h2, h3, h1]);

  // Con la numeración bloqueada, 1A, 2A y 3A conservan sus números aunque cambie el orden; sin bloquear, se renumera
  const lock = { numbers: Object.fromEntries([...sceneNumbering(blocks).entries()].map(([id, e]) => [id, [e.sequence, e.letter]])) };
  assert.deepEqual([...sceneNumbering(moved, { lock }).entries()].map(([id, e]) => [id, e.code]), [[h1, "1A"], [h3, "3A"], [h2, "2A"]]);
  assert.deepEqual([...sceneNumbering(moved).values()].map((e) => e.code), ["1A", "2A", "3A"]);

  // Los ids del contrato no cambian: la escena sigue siendo la misma (con su planta y su plan) en otro sitio
  const first = buildStudioProjectFromTrama(blocks, example.title);
  const withIds = blocksFromProject(first);
  const headings = withIds.filter((b) => b.type === "scene-heading");
  const second = buildStudioProjectFromTrama(moveScene(withIds, headings[2].id, headings[1].id), example.title, first);
  const active = (project) => project.scenes.filter((s) => s.status !== "missing");
  const byHeading = (project) => Object.fromEntries(active(project).map((s) => [s.heading, s.id]));
  assert.deepEqual(byHeading(second), byHeading(first));
  const orderOf = (project) => active(project).sort((a, b) => a.order - b.order).map((s) => s.heading);
  assert.deepEqual(orderOf(second), [orderOf(first)[0], orderOf(first)[2], orderOf(first)[1]]);

  // Tarjeta nueva: su encabezado en el guion y, al guardar, una escena nueva
  const created = newSceneAfter(blocks, h1, "");
  assert.deepEqual(order(created.blocks), [h1, created.sceneId, h2, h3]);
  assert.equal(created.blocks.find((b) => b.id === created.sceneId).type, "scene-heading");
  const atStart = newSceneAfter(blocks, null);
  assert.equal(atStart.blocks.findIndex((b) => b.id === atStart.sceneId), 0);
  assert.equal(active(buildStudioProjectFromTrama(created.blocks, example.title, first)).length, 4);

  // Resumen: el escrito en la tarjeta llega a scene.summary; vacío, vuelve la primera acción
  const cards = { [h2]: { summary: "Toni conduce bajo la lluvia.", status: "escrita", threadId: "t1" }, [h1]: { summary: "   ", status: "", threadId: null } };
  const threads = [{ id: "t1", name: "A · Lucía y Toni", color: "azul" }];
  const withCards = buildStudioProjectFromTrama(blocks, example.title, first, "", { cards, threads });
  const summaryOf = (project, id) => project.scenes.find((s) => s.heading === blocks.find((b) => b.id === id).text).summary;
  assert.equal(summaryOf(withCards, h2), "Toni conduce bajo la lluvia.");
  assert.equal(summaryOf(withCards, h1), summaryOf(first, h1));
  assert.ok(summaryOf(first, h1).length > 3);
  assert.equal(cardSummary(cards, h2, "x"), "Toni conduce bajo la lluvia.");
  assert.equal(cardSummary(cards, h1, "primera"), "primera");
  // Guardado: tarjetas (por id de escena) y tramas vuelven; la tarjeta de una escena que desaparece se queda guardada
  assert.deepEqual(screenplayExtrasFromProject(withCards).cards[h2], cards[h2]);
  assert.deepEqual(screenplayExtrasFromProject(withCards).threads, threads);
  const keep = { ...cards, [h3]: { summary: "Se queda guardada", status: "idea", threadId: null } };
  const lacking = blocks.filter((b) => !sceneBlocks(blocks, h3).includes(b.id));
  assert.equal(screenplayExtrasFromProject(buildStudioProjectFromTrama(lacking, example.title, withCards, "", { cards: keep, threads })).cards[h3].summary, "Se queda guardada");
  // Estado por omisión y datos mal formados
  assert.equal(cardOf({}, { id: h1 }, blocks).status, "escrita");
  assert.equal(cardOf({}, { id: created.sceneId }, created.blocks).status, "idea");
  assert.deepEqual(sanitizeCards({ a: { status: "rara", threadId: 7, summary: 3 }, b: null }), { a: { summary: "", status: "", threadId: null } });
  assert.deepEqual(sanitizeThreads([{ id: "x", name: "N", color: "magenta" }, { id: "x" }, {}]), [{ id: "x", name: "N", color: "gris" }]);
  assert.match(newThreadId(), /^trm_/);

  // PDF de tarjetas: 6 por página
  const item = (n) => ({ label: String(n), title: `INT. ESCENA ${n} - DÍA`, summary: "Algo ocurre. ".repeat(20), status: "idea", threadName: "A", threadColor: "azul", pages: "1", characters: ["LUCÍA", "TONI"] });
  const pagesFor = (count) => buildCardsPdf(Array.from({ length: count }, (_, i) => item(i + 1)), { title: "La cena" }).getNumberOfPages();
  assert.deepEqual([pagesFor(6), pagesFor(7), pagesFor(13)], [1, 2, 3]);
});

test("Notas en la página: repasar en el orden del guion, ocultar resueltas o todas, y el fragmento se encuentra donde se creó", async () => {
  const { createNote, locateNote, notesWithPlaces, sortNotes, stepNote, visibleNotes, sanitizeNotes } = await import("./notes.js");
  const example = (await import("./exampleScreenplay.js")).createExampleScreenplay();
  const blocks = example.blocks;
  const actions = blocks.filter((b) => b.type === "action");
  const mk = (block, extra = {}) => createNote({ blockId: block.id, quote: block.text.slice(0, 6), start: 0, ...extra });
  const n3 = mk(actions[2]);
  const n1 = mk(actions[0], { color: "rosa" });
  const n2 = mk(actions[1]);
  n2.resolved = true;
  const placed = sortNotes(notesWithPlaces([n3, n1, n2], blocks, layoutScreenplay(blocks), sceneNumbering(blocks)), blocks);
  assert.deepEqual(placed.map((n) => n.id), [n1.id, n2.id, n3.id]);

  // Ocultar resueltas o todas
  assert.deepEqual(visibleNotes(placed, "all").map((n) => n.id), [n1.id, n2.id, n3.id]);
  assert.deepEqual(visibleNotes(placed, "pending").map((n) => n.id), [n1.id, n3.id]);
  assert.deepEqual(visibleNotes(placed, "none"), []);

  // Nota siguiente y anterior recorren las notas en el orden del guion, con vuelta
  const list = visibleNotes(placed, "all");
  assert.equal(stepNote(list, n1.id, 1).id, n2.id);
  assert.equal(stepNote(list, n3.id, 1).id, n1.id);
  assert.equal(stepNote(list, n1.id, -1).id, n3.id);
  assert.equal(stepNote(list, n3.id, -1).id, n2.id);
  // Sin nota abierta, se parte del cursor: la siguiente desde ahí y la anterior antes de ahí
  assert.equal(stepNote(list, null, 1, blocks, actions[1].id).id, n2.id);
  assert.equal(stepNote(list, null, -1, blocks, actions[1].id).id, n1.id);
  assert.equal(stepNote(list, null, 1, blocks, blocks.at(-1).id).id, n1.id);
  assert.equal(stepNote([], null, 1, blocks, null), null);
  // Recorrer todas, una por una, las visita todas sin repetir
  const seen = [];
  let current = null;
  for (let i = 0; i < list.length; i += 1) {
    current = stepNote(list, current?.id ?? null, 1, blocks, blocks[0].id);
    seen.push(current.id);
  }
  assert.deepEqual(seen, list.map((n) => n.id));

  // El fragmento: si el texto aparece dos veces en el bloque, vale el sitio donde se creó (start)
  const twice = { id: "b", type: "action", text: "ya ya llegó" };
  const second = createNote({ blockId: "b", quote: "ya", start: 3 });
  assert.equal(locateNote(second, [twice]).start, 3);
  assert.equal(locateNote({ ...second, start: 7 }, [twice]).start, 0); // ya no está ahí: la primera aparición
  assert.equal(sanitizeNotes([second])[0].start, 3);
  assert.equal(sanitizeNotes([{ id: "z", start: -4 }])[0].start, undefined);
});

test("Colores de las tramas: son los de etiqueta del design-system (variable CSS en pantalla, mismo hexadecimal en el PDF)", async () => {
  const { THREAD_COLORS, threadCss, threadHex } = await import("./cards.js");
  const { readFileSync } = await import("node:fs");
  const tokens = readFileSync(new URL("../../../design-system/tokens.css", import.meta.url), "utf8");
  assert.equal(THREAD_COLORS.length, 8);
  THREAD_COLORS.forEach((color) => {
    const declared = tokens.match(new RegExp(`--etiqueta-${color.key}:\\s*(#[0-9a-fA-F]{6})`))?.[1];
    assert.ok(declared, `falta --etiqueta-${color.key} en tokens.css`);
    assert.equal(color.hex.toLowerCase(), declared.toLowerCase());
    assert.equal(threadCss(color.key), `var(--etiqueta-${color.key})`);
    assert.equal(threadHex(color.key), color.hex);
  });
  assert.equal(threadCss("desconocido"), "var(--etiqueta-gris)");
});

test("PDF de TRAMA: solo usan letras que la fuente estándar sabe dibujar y la cabecera no pega el título a la productora", async () => {
  const { sanitizeForPdf, winAnsiSafe, isWinAnsi } = await import("./exporters/pdfText.js");
  const { buildReportsPdf } = await import("./exporters/reportsPdf.js");
  const { buildCardsPdf } = await import("./exporters/cardsPdf.js");
  const { buildStoryPdf } = await import("./exporters/storyPdf.js");
  const { buildReports } = await import("./reports.js");
  const { emptyStory } = await import("./storyDocs.js");
  const example = (await import("./exampleScreenplay.js")).createExampleScreenplay();
  const work = { title: "La cena", production: "El Mordisquito Films", direction: "Juan" };

  // Las letras de WinAnsi (acentos, ñ, «», ·, –, —, …) pasan; ≈, flechas y símbolos raros se cambian
  assert.equal(winAnsiSafe("Pág. 1 · «Lucía» – 30… ñ ü ¿¡"), "Pág. 1 · «Lucía» – 30… ñ ü ¿¡");
  assert.equal(winAnsiSafe("una página ≈ un minuto → fin"), "una página ~ un minuto -> fin");
  assert.deepEqual(sanitizeForPdf("a✨b"), { text: "a?b", replaced: 1 });
  assert.equal(isWinAnsi("≈"), false);

  // Nuestros propios textos no dependen de ningún reemplazo: ninguna letra fuera de WinAnsi en estos PDF
  const report = buildReports(example.blocks);
  const reports = buildReportsPdf(report, work);
  const cards = buildCardsPdf([{ label: "1A", title: "INT. SALÓN - NOCHE", summary: "Cenan. ".repeat(60), status: "escrita", threadName: "A · Lucía", threadColor: "azul", pages: "1-2", characters: ["LUCÍA", "TONI"] }], work);
  const story = buildStoryPdf({ ...emptyStory(), logline: "Una frase.", synopsis: "Otra «frase» – con … y ñ.", treatment: "# 1A · INT. SALÓN\n\nCenan." }, { title: "La cena", author: "Juan" }, ["logline", "synopsis", "treatment"]);
  assert.equal(reports.__pdfReplaced, 0);
  assert.equal(cards.__pdfReplaced, 0);
  assert.equal(story.__pdfReplaced, 0);

  // Lo que escribe el usuario también sale sin romperse (se cuenta, pero no descuadra)
  const hostile = buildCardsPdf([{ label: "1", title: "ESCENA ≈ → ✨", summary: "Texto ≈ raro", status: "idea", threadName: "", threadColor: null, pages: "1", characters: [] }], work);
  assert.ok(hostile.__pdfReplaced > 0);
  const raw = hostile.output();
  assert.ok([...raw].every((char) => char.codePointAt(0) < 256));

  // Cabecera común: el título se mide en negrita (como se dibuja), así que la productora no queda pegada
  const header = (documentName) => {
    const doc = buildReportsPdf({ ...report, scenes: [], characters: [], locations: [], settings: [], dayNight: [], totals: { scenes: 0, pages: 0, sheets: 0, eighths: 0, minutes: 0 } }, { ...work, title: "WWWW Muy Largo" });
    return doc;
  };
  const doc = header();
  const normal = doc.setFont("helvetica", "normal").setFontSize(7.5).getTextWidth("WWWW Muy Largo");
  const bold = doc.setFont("helvetica", "bold").setFontSize(7.5).getTextWidth("WWWW Muy Largo");
  assert.ok(bold > normal, "la negrita es más ancha: medir en normal deja la productora pegada");
  const source = (await import("node:fs")).readFileSync(new URL("./exporters/reportsPdf.js", import.meta.url), "utf8");
  assert.match(source, /const titleWidth = doc\.getTextWidth\(title\);[^]*?M \+ titleWidth/);
  assert.ok(source.indexOf("const titleWidth") < source.indexOf('doc.text(title, M, 6.5)'));
});

test("Versiones: guardar, comparar palabra a palabra, recuperar sin perder ids, y que vuelvan al abrir el .mordi sin que SET y ORDEN las pierdan", async () => {
  const { createDraft, diffBlocks, wordDiff, blocksOfDraft, sanitizeDrafts, draftsTooBig, draftsSize, formatBytes } = await import("./drafts.js");
  const { screenplayExtrasFromProject } = await import("./studioExport.js");
  const { mergeOwnModule } = await import("../../../core/shared-data/mergeModule.js");
  const { importModuleData } = await import("../../../core/shared-data/studioProject.js");
  const { writeProjectFile, readProjectFile } = await import("../../../core/shared-data/projectFile.js");
  const example = (await import("./exampleScreenplay.js")).createExampleScreenplay();
  const blocks = example.blocks;

  // Primer borrador; luego se cambia una réplica de Lucía y se borra una línea de acción de la 1A
  const draft = createDraft({ name: "Primer borrador", blocks, title: example.title, author: "Juan" });
  assert.equal(draft.scenes, 3);
  assert.equal(draft.pages, layoutScreenplay(blocks).length);
  assert.equal(draft.auto, false);
  assert.equal(createDraft({ blocks, name: "  " }).name.length > 3, true); // sin nombre: la fecha
  const firstScene = blocks.slice(0, blocks.findIndex((b, i) => i > 0 && b.type === "scene-heading"));
  const cue = firstScene.find((b, i) => b.type === "dialogue" && firstScene[i - 1]?.type === "parenthetical");
  const action = firstScene.filter((b) => b.type === "action").at(-1);
  const edited = blocks.filter((b) => b.id !== action.id).map((b) => (b.id === cue.id ? { ...b, text: "¿Vas a decirlo ya?" } : b));
  const diff = diffBlocks(draft.blocks, edited);
  assert.deepEqual(diff.rows.filter((r) => r.status !== "same").map((r) => [r.id, r.status]), [[cue.id, "changed"], [action.id, "removed"]]);
  assert.equal(diff.summary.changedScenes, 1);
  assert.equal(diff.summary.newScenes, 0);
  assert.equal(diff.summary.changedCues, 1);
  assert.match(diff.text, /^1 escena cambiada/);
  // Palabra a palabra dentro del bloque: lo quitado y lo añadido, y lo demás igual
  const words = diff.rows.find((r) => r.id === cue.id).parts;
  assert.ok(words.some((p) => p.kind === "del") && words.some((p) => p.kind === "add") && words.some((p) => p.kind === "same"));
  assert.deepEqual(wordDiff("uno dos tres", "uno tres cuatro").map((p) => [p.kind, p.text.trim()]), [["same", "uno"], ["del", "dos"], ["same", "tres"], ["add", "cuatro"]]);
  assert.equal(diffBlocks(draft.blocks, blocks).text, "Sin cambios");
  // Escena nueva y eliminada
  const withNew = [...blocks, { id: "nuevo-h", type: "scene-heading", text: "INT. PATIO - DÍA" }, { id: "nuevo-a", type: "action", text: "Hace sol." }];
  assert.equal(diffBlocks(draft.blocks, withNew).summary.newScenes, 1);
  const fewer = blocks.slice(0, blocks.findIndex((b, i) => i > 0 && b.type === "scene-heading"));
  assert.equal(diffBlocks(draft.blocks, fewer).summary.removedScenes, 2);

  // Recuperar: los bloques vuelven iguales y con sus ids; las escenas siguen siendo las mismas para SET y ORDEN
  const first = buildStudioProjectFromTrama(blocks, example.title);
  const withIds = blocksFromProject(first);
  const saved = createDraft({ name: "Con ids", blocks: withIds, title: example.title });
  const changed = withIds.filter((b) => b.id !== withIds.find((x) => x.type === "action").id);
  const restored = blocksOfDraft(saved);
  assert.deepEqual(restored.map((b) => [b.id, b.text]), withIds.map((b) => [b.id, b.text]));
  const active = (project) => project.scenes.filter((s) => s.status !== "missing");
  const second = buildStudioProjectFromTrama(restored, example.title, buildStudioProjectFromTrama(changed, example.title, first));
  assert.deepEqual(Object.fromEntries(active(second).map((s) => [s.heading, s.id])), Object.fromEntries(active(first).map((s) => [s.heading, s.id])));
  // La copia no comparte objetos con el guion
  restored[0].text = "OTRA COSA";
  assert.notEqual(saved.blocks[0].text, "OTRA COSA");

  // Guardado: versiones en modules.TRAMA.drafts; vuelven al abrir el .mordi; SET y ORDEN no las pierden
  const auto = createDraft({ name: "Antes de recuperar «Primer borrador»", blocks, auto: true });
  const project = buildStudioProjectFromTrama(blocks, example.title, undefined, "", { drafts: [draft, auto] });
  assert.deepEqual(project.modules.TRAMA.drafts.map((d) => d.name), ["Primer borrador", "Antes de recuperar «Primer borrador»"]);
  assert.deepEqual(screenplayExtrasFromProject(project).drafts, [draft, auto]);
  const fromSet = importModuleData(project, "SET", { data: { plants: [] } }).project;
  assert.deepEqual(screenplayExtrasFromProject(fromSet).drafts.map((d) => d.id), [draft.id, auto.id]);
  const merged = mergeOwnModule(project, { ...fromSet, modules: { ...fromSet.modules, TRAMA: { screenplay: { blocks: [] } } } }, "SET", { baseWork: project.work });
  assert.deepEqual(merged.modules.TRAMA.drafts.map((d) => d.id), [draft.id, auto.id]);
  assert.deepEqual(screenplayExtrasFromProject(readProjectFile(writeProjectFile(project, { app: "TRAMA", appVersion: "t" })).project).drafts, [draft, auto]);
  assert.deepEqual(sanitizeDrafts([{ id: "x", blocks: [{ id: "b", type: "action", text: 3 }, null] }, { id: "x", blocks: [] }, { blocks: [] }]).map((d) => [d.id, d.name, d.blocks.length]), [["x", "Versión", 1]]);

  // Tamaño: se avisa pasados 5 MB solo en versiones
  assert.equal(draftsTooBig([draft]), false);
  assert.equal(draftsTooBig([{ blocks: [{ text: "x".repeat(6 * 1024 * 1024) }] }]), true);
  assert.ok(draftsSize([draft]) > 500);
  assert.match(formatBytes(6.4 * 1024 * 1024), /^6,4 MB$/);
});

test("Modo revisión: marca lo que cambia con la tanda actual, el PDF lleva asterisco y «Revisión azul» solo donde hay cambios, y «Limpiar marcas» las quita", async () => {
  const { markChanges, clearMarks, emptyRevision, sanitizeRevision, latestColor, revisionHeader, revisionList, REVISION_COLORS } = await import("./revision.js");
  const { buildScriptPdf } = await import("./exporters/pdfExporter.js");
  const { screenplayExtrasFromProject } = await import("./studioExport.js");
  const { importModuleData } = await import("../../../core/shared-data/studioProject.js");
  const { writeProjectFile, readProjectFile } = await import("../../../core/shared-data/projectFile.js");
  const example = (await import("./exampleScreenplay.js")).createExampleScreenplay();
  const blocks = example.blocks;
  const cueBlock = blocks.find((b) => b.type === "dialogue");
  const day = new Date("2026-12-03T12:00:00Z");

  // Tandas: Azul, Rosa, Amarillo, Verde, Dorado y Blanco 2.ª
  assert.deepEqual(REVISION_COLORS.map((c) => c.label), ["Azul", "Rosa", "Amarillo", "Verde", "Dorado", "Blanco 2.ª"]);
  // Apagado: no marca nada
  const off = emptyRevision();
  const edited = blocks.map((b) => (b.id === cueBlock.id ? { ...b, text: `${b.text} Otra vez.` } : b));
  assert.equal(markChanges(blocks, edited, off, day), off);
  // Encendido (azul): solo el bloque cambiado; uno nuevo con texto también; uno nuevo vacío no; mover no marca
  const on = { ...off, on: true, current: "azul" };
  const marked = markChanges(blocks, edited, on, day);
  assert.deepEqual(marked.marks, { [cueBlock.id]: "azul" });
  assert.deepEqual(marked.history.map((h) => h.color), ["azul"]);
  assert.equal(markChanges(edited, edited, marked, day), marked);
  const more = markChanges(edited, [...edited, { id: "n1", type: "action", text: "Algo nuevo." }, { id: "n2", type: "action", text: "  " }], marked, day);
  assert.deepEqual(Object.keys(more.marks).sort(), [cueBlock.id, "n1"].sort());
  assert.deepEqual(markChanges(blocks, [blocks[1], blocks[0], ...blocks.slice(2)], on, day), on);
  // Otra tanda: marca con la nueva y la lista de revisiones crece
  const pink = markChanges(edited, edited.map((b) => (b.id === blocks[1].id ? { ...b, text: "Cambiada." } : b)), { ...marked, current: "rosa" }, day);
  assert.equal(pink.marks[blocks[1].id], "rosa");
  assert.deepEqual(pink.history.map((h) => h.color), ["azul", "rosa"]);
  assert.equal(latestColor(pink, [cueBlock.id, blocks[1].id]), "rosa");
  assert.equal(latestColor(pink, [cueBlock.id]), "azul");
  assert.equal(latestColor(pink, ["nada"]), null);
  assert.match(revisionHeader(marked, "azul"), /^Revisión azul · \d{1,2} dic 2026$/);
  assert.match(revisionList(pink)[1], /^Rosa \(/);
  // Limpiar marcas
  assert.deepEqual(clearMarks(pink).marks, {});
  assert.deepEqual(clearMarks(pink).history, []);
  assert.equal(clearMarks(pink).on, true);
  assert.deepEqual(sanitizeRevision({ on: 1, current: "morado", marks: { a: "rosa", b: "x" }, history: [{ color: "azul" }, { color: "zz" }] }), { on: true, current: "azul", marks: { a: "rosa" }, history: [{ color: "azul", date: "" }] });

  // Se guardan en modules.TRAMA.revision, vuelven al abrir el .mordi y SET no las pierde
  const project = buildStudioProjectFromTrama(edited, example.title, undefined, "", { revision: marked });
  assert.deepEqual(screenplayExtrasFromProject(project).revision, marked);
  const fromSet = importModuleData(project, "SET", { data: { plants: [] } }).project;
  assert.deepEqual(screenplayExtrasFromProject(fromSet).revision, marked);
  assert.deepEqual(screenplayExtrasFromProject(readProjectFile(writeProjectFile(project, { app: "TRAMA", appVersion: "t" })).project).revision, marked);

  // PDF: asterisco en la línea cambiada, «Revisión azul» solo en la página con cambios y la lista en la portada
  const pages = layoutScreenplay(edited);
  const withMarks = (doc) => doc.internal.pages.slice(1).map((p) => p.join("\n"));
  const clean = withMarks(buildScriptPdf(edited, "La cena", { revision: emptyRevision() }));
  assert.ok(clean.every((p) => !/Revisi.{1,5}n azul/.test(p) && !p.includes("(*) Tj")));
  const doc = buildScriptPdf(edited, "La cena", { revision: marked });
  const out = withMarks(doc);
  const expected = pages.map((page) => page.entries.some((entry) => entry.block.id === cueBlock.id));
  assert.equal(doc.getNumberOfPages(), pages.length + 1);
  expected.forEach((has, index) => {
    const text = out[index + 1];
    assert.equal(/Revisi.{1,5}n azul/.test(text), has, `cabecera de la página ${index + 1}`);
    assert.equal(text.includes("(*) Tj"), has, `asterisco de la página ${index + 1}`);
  });
  assert.ok(expected.some(Boolean));
  assert.ok(/Revisiones: Azul/.test(out[0]));
  assert.ok(!/Revisiones/.test(clean[0]));
});

test("Marca de agua: sale en todas las páginas menos la portada, debajo del texto del guion, y no se guarda en el proyecto", async () => {
  const { buildScriptPdf } = await import("./exporters/pdfExporter.js");
  const { buildStoryPdf } = await import("./exporters/storyPdf.js");
  const { emptyStory } = await import("./storyDocs.js");
  const example = (await import("./exampleScreenplay.js")).createExampleScreenplay();
  const mark = "Copia para Festival de Málaga · Ana Gil";
  const pagesOf = (doc) => doc.internal.pages.slice(1).map((p) => p.join("\n"));
  const count = (text) => (text.match(/Copia para Festival de M/g) ?? []).length;

  const doc = buildScriptPdf(example.blocks, "La cena", { author: "Juan", watermark: mark, notes: [{ page: 1, scene: "1A", quote: "", body: "Una nota", color: "Rosa", resolved: false }] });
  const pages = pagesOf(doc);
  assert.ok(pages.length >= 3);
  assert.equal(count(pages[0]), 0); // la portada, sin marca
  pages.slice(1).forEach((text, index) => assert.equal(count(text), 2, `página ${index + 2}: en diagonal y en el pie`));
  // Se dibuja antes que el texto del guion: el guion queda por encima y se lee
  assert.ok(pages[1].indexOf("Copia para Festival") < pages[1].indexOf("INT. SAL"));
  assert.match(pages[1], /45|0\.7071/); // girada (matriz de rotación a 45 grados)
  // Sin marca, nada
  assert.ok(pagesOf(buildScriptPdf(example.blocks, "La cena", {})).every((text) => count(text) === 0));
  // La de Historia: también, sin portada
  const story = buildStoryPdf({ ...emptyStory(), logline: "Una frase." }, { title: "La cena", author: "Juan", watermark: mark }, ["logline"]);
  const storyPages = pagesOf(story);
  assert.deepEqual(storyPages.map(count), [0, 2]);
  // No se guarda: ningún dato del proyecto la lleva
  const project = buildStudioProjectFromTrama(example.blocks, example.title);
  assert.equal(JSON.stringify(project).includes("Festival"), false);
});

test("Marca de agua: el texto girado queda centrado en la hoja y sus cuatro esquinas dentro de los márgenes, con un texto corto y con uno largo", async () => {
  const { watermarkGeometry, guardDoc } = await import("./exporters/pdfText.js");
  const { jsPDF } = await import("jspdf");
  const doc = guardDoc(new jsPDF({ unit: "mm", format: "a4" }));
  const texts = [
    "Copia para Festival de Málaga · Ana Gil",
    "Ana",
    "Copia confidencial para la comisión de lectura del Festival Internacional de Cine de Málaga · Ana Gil Martínez · no copiar ni difundir",
    "MUY LARGO ".repeat(8),
  ];
  texts.forEach((text) => {
    const g = watermarkGeometry(doc, text);
    // Las cuatro esquinas del texto girado, dentro de la hoja con margen
    g.corners.forEach((corner) => {
      assert.ok(corner.x >= g.margin - 0.01 && corner.x <= 210 - g.margin + 0.01, `x ${corner.x.toFixed(1)} fuera (${text.slice(0, 20)})`);
      assert.ok(corner.y >= g.margin - 0.01 && corner.y <= 297 - g.margin + 0.01, `y ${corner.y.toFixed(1)} fuera (${text.slice(0, 20)})`);
    });
    // El centro del texto es el centro de la hoja
    const cx = g.corners.reduce((sum, c) => sum + c.x, 0) / 4;
    const cy = g.corners.reduce((sum, c) => sum + c.y, 0) / 4;
    assert.ok(Math.abs(cx - 105) < 0.01 && Math.abs(cy - 148.5) < 0.01, `centro (${cx.toFixed(1)}, ${cy.toFixed(1)})`);
    // Sube hacia la derecha: empieza abajo a la izquierda del centro
    assert.ok(g.start.x < 105 && g.start.y > 148.5 - g.height);
    assert.equal(g.angle, 45);
    assert.ok(g.size >= 4 && g.size <= 46);
  });
  // El corto no se hace gigante y el largo se reduce
  assert.equal(watermarkGeometry(doc, "Ana").size, 46);
  assert.ok(watermarkGeometry(doc, texts[2]).size < watermarkGeometry(doc, texts[0]).size);
  // El PDF lleva el texto en el punto de inicio calculado (no pegado al borde)
  const { buildScriptPdf } = await import("./exporters/pdfExporter.js");
  const example = (await import("./exampleScreenplay.js")).createExampleScreenplay();
  const page = buildScriptPdf(example.blocks, "La cena", { watermark: texts[0] }).internal.pages[2].join("\n");
  const g = watermarkGeometry(doc, texts[0]);
  const num = "(-?[0-9.]+)";
  const at = page.match(new RegExp(`${[num, num, num, num, num, num].join(" ")} Tm\n\\(Copia para Festival`));
  assert.ok(at, "la marca está en la página con matriz de giro");
  assert.ok(Math.abs(Number.parseFloat(at[1]) - Math.SQRT1_2) < 0.001 && Math.abs(Number.parseFloat(at[3]) + Math.SQRT1_2) < 0.001, "girada 45 grados");
  // Y empieza justo donde dice la geometría (en puntos: x · 72/25,4; y desde abajo), no pegada al borde
  assert.ok(Math.abs(Number.parseFloat(at[5]) - (g.start.x * 72) / 25.4) < 0.5);
  assert.ok(Math.abs(Number.parseFloat(at[6]) - ((297 - g.start.y) * 72) / 25.4) < 0.5);
  assert.ok(g.start.x > 20 && g.start.x < 105);
});

test("Estructura: plantillas, momentos en escenas, actos, mapa con guía y que cambiar de plantilla no borra nada", async () => {
  const S = await import("./structure.js");
  const { screenplayExtrasFromProject } = await import("./studioExport.js");
  const { mergeOwnModule } = await import("../../../core/shared-data/mergeModule.js");
  const { importModuleData } = await import("../../../core/shared-data/studioProject.js");
  const { writeProjectFile, readProjectFile } = await import("../../../core/shared-data/projectFile.js");
  const example = (await import("./exampleScreenplay.js")).createExampleScreenplay();
  const blocks = example.blocks;
  const [s1, s2, s3] = blocks.filter((b) => b.type === "scene-heading").map((b) => b.id);

  // Las plantillas: Tres actos (7), Save the Cat (15) y Viaje del héroe (12), en español y en su orden
  assert.deepEqual(S.STRUCTURE_OPTIONS.map((o) => o.label), ["Ninguna", "Tres actos", "Save the Cat", "Viaje del héroe", "Personalizada"]);
  assert.equal(S.beatsOf({ template: "tres-actos", beats: [] }).length, 7);
  assert.equal(S.beatsOf({ template: "save-the-cat", beats: [] }).length, 15);
  assert.equal(S.beatsOf({ template: "viaje-heroe", beats: [] }).length, 12);
  assert.deepEqual(S.beatsOf({ template: "tres-actos", beats: [] }).map((b) => b.name), ["Planteamiento", "Primer punto de giro", "Nudo", "Punto medio", "Segundo punto de giro", "Clímax", "Desenlace"]);
  assert.deepEqual(S.beatsOf(S.emptyStructure()), []); // por defecto, Ninguna

  // Tres actos con el Primer punto de giro en la 2A: etiqueta en la 2A y «ACTO II» delante de la 2A
  let structure = S.setTemplate(S.emptyStructure(), "tres-actos");
  structure = S.setBeatScene(structure, "giro1", s2);
  assert.deepEqual(S.beatNamesByScene(structure).get(s2), ["Primer punto de giro"]);
  const acts = S.actBreaks(structure, [s1, s2, s3]);
  assert.equal(acts.get(s1), "ACTO I");
  assert.equal(acts.get(s2), "ACTO II");
  assert.equal(acts.has(s3), false);
  assert.equal(S.actBreaks(S.setTemplate(structure, "save-the-cat"), [s1, s2, s3]).size, 0);

  // El mapa lo coloca en su página, con la guía suave (nunca un aviso)
  const measures = sceneMeasures(blocks);
  const scenes = [s1, s2, s3].map((id) => ({ id, eighths: measures.get(id).pageEighths, page: Number.parseInt(measures.get(id).pageRange, 10) }));
  const map = S.structureMap(structure, scenes);
  assert.equal(map.items.length, 1);
  assert.equal(map.items[0].sceneId, s2);
  assert.equal(map.items[0].page, scenes[1].page);
  assert.deepEqual(map.items[0].guide, [20, 25]);
  assert.match(map.items[0].text, /^En tu guion, primer punto de giro cae en la pág\. \d+ \(\d+ %\)\. Suele estar hacia el 20-25 %\.$/);
  assert.equal(map.scenes.length, 3);
  assert.ok(Math.abs(map.scenes.reduce((sum, s) => sum + s.size, 0) - 100) < 0.001);
  // El Viaje del héroe va sin porcentajes
  const journey = S.setBeatScene(S.setTemplate(S.emptyStructure(), "viaje-heroe"), "mundo", s1);
  assert.equal(S.structureMap(journey, scenes).items[0].guide, null);
  assert.doesNotMatch(S.structureMap(journey, scenes).items[0].text, /Suele/);

  // Cambiar de plantilla y volver conserva lo puesto; lo de otras plantillas queda «sin usar»
  const cat = S.setBeatScene(S.setTemplate(structure, "save-the-cat"), "catalizador", s2);
  assert.deepEqual(S.unusedBeats(cat), [{ template: "tres-actos", label: "Tres actos", count: 1 }]);
  const back = S.setTemplate(cat, "tres-actos");
  assert.equal(S.beatsOf(back).find((b) => b.key === "giro1").sceneId, s2);
  assert.equal(S.beatsOf(S.setTemplate(back, "save-the-cat")).find((b) => b.key === "catalizador").sceneId, s2);
  // Un momento puede quedar sin escena; varios pueden estar en la misma
  assert.equal(S.beatsOf(S.setBeatScene(back, "giro1", null)).find((b) => b.key === "giro1").sceneId, null);
  assert.deepEqual(S.beatNamesByScene(S.setBeatScene(back, "nudo", s2)).get(s2), ["Primer punto de giro", "Nudo"]);
  // Personalizada: momentos con el nombre que se quiera
  let custom = S.setTemplate(S.emptyStructure(), "personalizada");
  custom = S.addCustomBeat(custom, "Mi giro");
  const beat = S.beatsOf(custom)[0];
  assert.equal(beat.name, "Mi giro");
  custom = S.setBeatScene(custom, beat.key, s3);
  custom = S.renameCustomBeat(custom, beat.id, "El giro de Toni");
  assert.deepEqual(S.beatNamesByScene(custom).get(s3), ["El giro de Toni"]);
  assert.equal(S.beatsOf(S.removeCustomBeat(custom, beat.id)).length, 0);

  // Guardar y abrir el .mordi; SET y ORDEN no lo pierden
  const project = buildStudioProjectFromTrama(blocks, example.title, undefined, "", { structure: cat });
  assert.deepEqual(screenplayExtrasFromProject(project).structure, S.sanitizeStructure(cat));
  const fromSet = importModuleData(project, "SET", { data: { plants: [] } }).project;
  assert.deepEqual(screenplayExtrasFromProject(fromSet).structure, S.sanitizeStructure(cat));
  const merged = mergeOwnModule(project, { ...fromSet, modules: { ...fromSet.modules, TRAMA: { screenplay: { blocks: [] } } } }, "SET", { baseWork: project.work });
  assert.deepEqual(merged.modules.TRAMA.structure, S.sanitizeStructure(cat));
  assert.deepEqual(screenplayExtrasFromProject(readProjectFile(writeProjectFile(project, { app: "TRAMA", appVersion: "t" })).project).structure, S.sanitizeStructure(cat));
  assert.deepEqual(S.sanitizeStructure({ template: "inventada", beats: [{ id: "a", template: "nada" }, { id: "b", template: "tres-actos", key: "giro1", name: "X", sceneId: 4 }] }), { template: null, beats: [{ id: "b", template: "tres-actos", key: "giro1", name: "X", sceneId: null }] });
  // Sin nada puesto, no se guarda nada
  assert.equal(buildStudioProjectFromTrama(blocks, example.title).modules.TRAMA.structure, undefined);
});

test("Línea de tiempo: orden del guion y de la historia, cruces, flashback, «Sin día» y ordenar dentro del día sin tocar el guion", async () => {
  const T = await import("./timeline.js");
  const { screenplayExtrasFromProject } = await import("./studioExport.js");
  const { mergeOwnModule } = await import("../../../core/shared-data/mergeModule.js");
  const { importModuleData } = await import("../../../core/shared-data/studioProject.js");
  const { writeProjectFile, readProjectFile } = await import("../../../core/shared-data/projectFile.js");
  const { deriveScenes } = await import("./screenplayRules.js");
  const example = (await import("./exampleScreenplay.js")).createExampleScreenplay();
  const blocks = example.blocks;
  const headings = blocks.filter((b) => b.type === "scene-heading");
  const withDays = (days) => blocks.map((b) => (b.type === "scene-heading" ? { ...b, storyDay: days[headings.findIndex((h) => h.id === b.id)] } : b));
  const scenesOf = (list) => {
    const derived = deriveScenes(list);
    return derived.map((scene) => ({ id: scene.id, storyDay: list.find((b) => b.id === scene.id).storyDay, time: scene.time }));
  };
  const [s1, s2, s3] = headings.map((h) => h.id);

  // Momentos del día, en el orden pedido; «Más tarde» va después de la anterior
  assert.deepEqual(T.TIME_OF_DAY, ["Madrugada", "Amanecer", "Mañana", "Mediodía", "Día", "Tarde", "Atardecer", "Noche", "Medianoche"]);
  assert.deepEqual(["MADRUGADA", "AMANECER", "MAÑANA", "MEDIODÍA", "DÍA", "TARDE", "ATARDECER", "NOCHE", "MEDIANOCHE"].map(T.timeRank), [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(T.timeRank("CUALQUIER COSA"), 4);
  assert.equal(T.dayNumber("2"), 2);
  assert.equal(T.dayNumber("0"), 0);
  assert.equal(T.dayNumber(""), null);
  assert.equal(T.dayNumber("lunes"), null);

  // 1A y 2A en el día 1 y la 3A en el día 2: no hay cruces
  const ok = T.buildTimeline(scenesOf(withDays(["1", "1", "2"])));
  assert.deepEqual(ok.script, [s1, s2, s3]);
  assert.deepEqual(ok.story, [s1, s2, s3]);
  assert.deepEqual(ok.crossings, []);
  assert.deepEqual(ok.flashbacks, []);
  assert.deepEqual(ok.days.map((d) => [d.day, d.scenes.length]), [[1, 2], [2, 1]]);

  // La 3A en el día 0: las líneas se cruzan y la 3A sale como «Flashback»
  const jump = T.buildTimeline(scenesOf(withDays(["1", "1", "0"])));
  assert.deepEqual(jump.story, [s3, s1, s2]);
  assert.deepEqual(jump.crossings, [[s1, s3], [s2, s3]]);
  assert.deepEqual(jump.flashbacks, [s3]);
  // La etiqueta se puede quitar y volver a poner
  const removed = T.setFlashback(T.emptyTimeline(), s3, false);
  assert.deepEqual(T.buildTimeline(scenesOf(withDays(["1", "1", "0"])), removed).flashbacks, []);
  assert.deepEqual(T.buildTimeline(scenesOf(withDays(["1", "1", "0"])), T.setFlashback(removed, s3, true)).flashbacks, [s3]);

  // Una escena sin día sale en «Sin día», no entra en las filas y se le puede poner el día
  const missing = T.buildTimeline(scenesOf(withDays(["1", "", "2"])));
  assert.deepEqual(missing.noDay, [s2]);
  assert.deepEqual(missing.script, [s1, s3]);
  assert.equal(T.buildTimeline(scenesOf(withDays(["1", "1", "2"]))).noDay.length, 0);

  // Dentro de un mismo día y momento, ordenar solo cambia el orden de la historia: no mueve nada en el guion
  const sameNight = withDays(["1", "1", "1"]).map((b) => (b.type === "scene-heading" ? { ...b, text: b.text.replace(/ - .*$/, " - NOCHE") } : b));
  const scenes = scenesOf(sameNight);
  assert.deepEqual(T.buildTimeline(scenes).story, [s1, s2, s3]);
  assert.deepEqual(T.canMoveInStory(scenes, T.emptyTimeline(), s2), { before: true, after: true });
  assert.deepEqual(T.canMoveInStory(scenes, T.emptyTimeline(), s1), { before: false, after: true });
  const moved = T.moveInStory(scenes, T.emptyTimeline(), s3, -1);
  assert.deepEqual(T.buildTimeline(scenes, moved).story, [s1, s3, s2]);
  assert.deepEqual(T.buildTimeline(scenes, T.moveInStory(scenes, moved, s3, -1)).story, [s3, s1, s2]);
  assert.equal(T.moveInStory(scenes, T.emptyTimeline(), s1, -1).order[s1], undefined); // en el borde: no cambia
  assert.deepEqual(T.buildTimeline(scenes, moved).script, [s1, s2, s3]); // el guion, igual
  assert.equal(sameNight.map((b) => b.id).join(), blocks.map((b) => b.id).join());
  // Momentos distintos no se mezclan: la de la noche no pasa por delante de la del amanecer
  const mixed = scenesOf(withDays(["1", "1", "1"])); // 1A noche, 2A noche, 3A amanecer
  assert.deepEqual(T.buildTimeline(mixed).story, [s3, s1, s2]);
  assert.deepEqual(T.canMoveInStory(mixed, T.emptyTimeline(), s3), { before: false, after: false });

  // «Más tarde» va después de la escena anterior del mismo día
  const later = T.buildTimeline([
    { id: "a", storyDay: "1", time: "NOCHE" },
    { id: "b", storyDay: "1", time: "AMANECER" },
    { id: "c", storyDay: "1", time: "MÁS TARDE" },
  ]);
  assert.deepEqual(later.story, ["b", "c", "a"]);

  // Guardar y abrir el .mordi; SET y ORDEN no lo pierden
  const timeline = moved;
  const project = buildStudioProjectFromTrama(blocks, example.title, undefined, "", { timeline });
  assert.deepEqual(screenplayExtrasFromProject(project).timeline, T.sanitizeTimeline(timeline));
  const fromSet = importModuleData(project, "SET", { data: { plants: [] } }).project;
  assert.deepEqual(screenplayExtrasFromProject(fromSet).timeline, T.sanitizeTimeline(timeline));
  const merged = mergeOwnModule(project, { ...fromSet, modules: { ...fromSet.modules, TRAMA: { screenplay: { blocks: [] } } } }, "SET", { baseWork: project.work });
  assert.deepEqual(merged.modules.TRAMA.timeline, T.sanitizeTimeline(timeline));
  assert.deepEqual(screenplayExtrasFromProject(readProjectFile(writeProjectFile(project, { app: "TRAMA", appVersion: "t" })).project).timeline, T.sanitizeTimeline(timeline));
  assert.deepEqual(T.sanitizeTimeline({ order: { a: 1, b: "x" }, notFlashback: ["z", "z", 3] }), { order: { a: 1 }, notFlashback: ["z"] });
});

test("Relaciones: por id de personaje, sobreviven a renombrar y a que el personaje desaparezca, vuelven al abrir el .mordi y el PDF del mapa sale en una página", async () => {
  const R = await import("./relations.js");
  const { buildRelationsPdf } = await import("./exporters/relationsPdf.js");
  const { screenplayExtrasFromProject } = await import("./studioExport.js");
  const { importModuleData, nameKey } = await import("../../../core/shared-data/studioProject.js");
  const { writeProjectFile, readProjectFile } = await import("../../../core/shared-data/projectFile.js");
  const { deriveScenes } = await import("./screenplayRules.js");
  const example = (await import("./exampleScreenplay.js")).createExampleScreenplay();
  const blocks = example.blocks;

  // Lucía y Toni como pareja; la Madre a Toni como «madre de», con flecha
  const relations = {
    links: [
      { id: "r1", from: "lucia", to: "toni", type: "pareja", label: "pareja", mutual: true },
      { id: "r2", from: "madre", to: "toni", type: "familia", label: "madre de", mutual: false },
    ],
    layout: { lucia: { x: 200, y: 300 } },
  };
  const project = buildStudioProjectFromTrama(blocks, example.title, undefined, "", { relations });
  const id = (name) => project.characters.find((c) => c.name === name).id;
  const saved = project.modules.BIBLIA.relations;
  assert.deepEqual(saved.links.map((l) => [l.id, l.from, l.to, l.type, l.label, l.mutual]), [["r1", id("LUCÍA"), id("TONI"), "pareja", "pareja", true], ["r2", id("MADRE"), id("TONI"), "familia", "madre de", false]]);
  assert.deepEqual(saved.layout, { [id("LUCÍA")]: { x: 200, y: 300 } });
  // Vuelven al abrir: de id a nombre, igual que se pusieron
  assert.deepEqual(screenplayExtrasFromProject(project).relations, relations);
  assert.deepEqual(screenplayExtrasFromProject(readProjectFile(writeProjectFile(project, { app: "TRAMA", appVersion: "t" })).project).relations, relations);
  // SET encima no las pierde
  assert.deepEqual(screenplayExtrasFromProject(importModuleData(project, "SET", { data: { plants: [] } }).project).relations, relations);
  // Las fichas (modules.BIBLIA.sheets) conviven con ellas
  const withSheet = buildStudioProjectFromTrama(blocks, example.title, project, "", { relations, bible: { toni: { age: "32", physical: "", personality: "", goal: "", relations: "", notes: "", image: "" } } });
  assert.ok(withSheet.modules.BIBLIA.sheets[id("TONI")]);
  assert.equal(withSheet.modules.BIBLIA.relations.links.length, 2);

  // Renombrar a Toni conserva sus relaciones (siguen por id)
  const renamedBlocks = blocks.map((b) => (b.type === "character" && /^TONI/.test(b.text) ? { ...b, text: "TONIO" } : b));
  const renamed = R.renameInRelations(relations, "toni", "tonio");
  assert.deepEqual(renamed.links.map((l) => [l.from, l.to]), [["lucia", "tonio"], ["madre", "tonio"]]);
  const afterRename = buildStudioProjectFromTrama(renamedBlocks, example.title, project, "", { relations: renamed, characterIds: { tonio: id("TONI") }, characterAliases: { tonio: ["TONI"] } });
  assert.equal(afterRename.characters.find((c) => c.name === "TONIO").id, id("TONI"));
  assert.deepEqual(afterRename.modules.BIBLIA.relations.links.map((l) => [l.from, l.to]), saved.links.map((l) => [l.from, l.to]));

  // Si un personaje desaparece (sin diálogos ni menciones), sus relaciones se guardan y vuelven con él
  const madreBlock = blocks.findIndex((b) => b.type === "character" && /^MADRE/.test(b.text));
  const noMadre = blocks.filter((_, index) => index !== madreBlock && index !== madreBlock + 1).map((b) => ({ ...b, text: b.text.replace(/Mamá|madre/gi, "alguien") }));
  const without = buildStudioProjectFromTrama(noMadre, example.title, project, "", { relations });
  assert.equal(without.characters.find((c) => c.name === "MADRE")?.status, "missing");
  assert.equal(without.modules.BIBLIA.relations.links.some((l) => l.id === "r2"), true, "la relación de la Madre se guarda");
  assert.equal(without.modules.BIBLIA.relations.links.find((l) => l.id === "r2").from, id("MADRE"));
  const reopened = screenplayExtrasFromProject(without).relations;
  assert.deepEqual(reopened.links.map((l) => l.id), ["r1", "r2"]); // el documento las conserva (el mapa solo dibuja a quien está)
  const back = buildStudioProjectFromTrama(blocks, example.title, without, "", { relations: reopened });
  assert.deepEqual(screenplayExtrasFromProject(back).relations.links.map((l) => [l.id, l.from, l.to]), relations.links.map((l) => [l.id, l.from, l.to])); // vuelve con ella
  assert.equal(back.characters.find((c) => c.name === "MADRE").id, id("MADRE"));

  // Datos mal formados, sitios y flechas
  assert.deepEqual(R.sanitizeRelations({ links: [{ id: "a", from: "x", to: "x" }, { id: "b", from: "x", to: "y", type: "rara" }, { from: "x", to: "y" }], layout: { x: { x: 1, y: "no" }, z: { x: 5.55, y: 6 } } }), { links: [{ id: "b", from: "x", to: "y", type: "otra", label: "", mutual: true }], layout: { z: { x: 5.6, y: 6 } } });
  assert.deepEqual(R.RELATION_TYPES.map((t) => t.key), ["familia", "pareja", "amistad", "conflicto", "trabajo", "otra"]);
  assert.ok(R.RELATION_TYPES.every((t) => t.css.startsWith("var(--etiqueta-")));
  const keys = ["a", "b", "c", "d"];
  const placed = R.layoutFor(keys, { b: { x: 1, y: 2 } });
  assert.deepEqual(placed.b, { x: 1, y: 2 });
  keys.forEach((k) => assert.ok(placed[k].x > 0 && placed[k].x < 1000 && placed[k].y > 0 && placed[k].y < 600));
  assert.deepEqual(R.movePoint({ x: 995, y: 5 }, 40, -40), { x: 970, y: 30 });
  // Escenas compartidas y la línea de la ficha
  const scenes = deriveScenes(blocks);
  assert.equal(R.sharedScenes(scenes, "LUCÍA", "TONI") >= 1, true);
  assert.equal(R.sharedScenes(scenes, "LUCÍA", "NADIE"), 0);
  const nameOf = (key) => ({ lucia: "Lucía", toni: "Toni", madre: "Madre" })[key];
  assert.equal(R.relationsLine(relations.links, "toni", nameOf), "Lucía: pareja · ← Madre: madre de");
  assert.equal(R.relationsLine(relations.links, "madre", nameOf), "Toni: madre de");
  assert.equal(R.relationsLine(relations.links, "lucia", nameOf), "Toni: pareja");

  // PDF del mapa: una página, con la cabecera y el pie, sin letras fuera de la fuente estándar
  const characters = ["LUCÍA", "TONI", "MADRE"].map((name) => ({ key: nameKey(name), name }));
  const pdf = buildRelationsPdf(characters, relations, { title: "La cena", production: "El Mordisquito Films" }, { weighted: true, scenes });
  assert.equal(pdf.getNumberOfPages(), 1);
  assert.equal(pdf.__pdfReplaced, 0);
  const text = pdf.internal.pages[1].join("\n");
  assert.match(text, /Mapa de relaciones/);
  assert.match(text, /madre de/);
  assert.match(text, /1 \/ 1/);
});

test("Mapa de relaciones: el texto de cada relación lleva un fondo de papel que corta la línea; sin texto, nada", async () => {
  const { buildRelationsPdf } = await import("./exporters/relationsPdf.js");
  const characters = [{ key: "a", name: "Ana" }, { key: "b", name: "Beto" }];
  const relations = { links: [{ id: "1", from: "a", to: "b", type: "pareja", label: "madre de", mutual: true }, { id: "2", from: "b", to: "a", type: "otra", label: "", mutual: true }], layout: {} };
  const page = (options) => buildRelationsPdf(characters, relations, { title: "x" }, options).internal.pages[1].join("\n");
  // Sin escenas compartidas: solo la relación con texto lleva fondo blanco, y va justo antes del texto
  const plain = page({});
  assert.equal((plain.match(/^1. g$/gm) ?? []).length, 1);
  assert.match(plain, /re\nf\nBT\n[^]*?\(madre de\) Tj/);
  assert.ok(plain.lastIndexOf("1. g") < plain.indexOf("(madre de) Tj"));
  // Con el grosor por escenas compartidas, las dos llevan texto («0 escenas») y las dos tienen fondo
  assert.equal((page({ weighted: true, scenes: [] }).match(/^1. g$/gm) ?? []).length, 2);
});

test("Etiquetas del desglose: «vela» como atrezo y «camisa» de Toni como vestuario dan el desglose por escena, sin repetidos, con otras apariciones, quitar y guardar", async () => {
  const G = await import("./tags.js");
  const { BREAKDOWN_CATEGORIES } = await import("../../../core/shared-data/breakdownCategories.js");
  const { screenplayExtrasFromProject } = await import("./studioExport.js");
  const { mergeOwnModule } = await import("../../../core/shared-data/mergeModule.js");
  const { importModuleData } = await import("../../../core/shared-data/studioProject.js");
  const { writeProjectFile, readProjectFile } = await import("../../../core/shared-data/projectFile.js");
  const example = (await import("./exampleScreenplay.js")).createExampleScreenplay();
  const original = example.blocks;
  const firstHeading = original[0];
  const velaBlock = original.find((b) => b.type === "action" && b.text.includes("una vela"));
  // «La camisa de Toni»: una línea de acción más en la 1A
  const shirt = { id: "camisa-a", type: "action", text: "Toni lleva una camisa arrugada." };
  const blocks = original.flatMap((b) => (b.id === velaBlock.id ? [b, shirt] : [b]));
  const at = (block, text) => ({ blockId: block.id, start: block.text.indexOf(text), quote: text });

  // Las categorías salen del core (no se copian) y la etiqueta usa su clave
  assert.equal(BREAKDOWN_CATEGORIES.length, 13);
  assert.equal(G.breakdownCategory("props").label, "Accesorios y atrezo");
  assert.equal(G.defaultTagName("una pistola vieja"), "Pistola vieja"); // sin el artículo, como el core

  const vela = G.createTag({ ...at(velaBlock, "vela"), category: "props", name: "" });
  assert.equal(vela.name, "Vela"); // por defecto, el texto con mayúscula inicial
  const camisa = G.createTag({ ...at(shirt, "camisa"), category: "wardrobe", name: "Camisa", character: "toni", qty: "1" });
  assert.equal(G.createTag({ ...at(velaBlock, "vela"), category: "props", name: "x", character: "toni" }).character, null); // el personaje solo va en vestuario, maquillaje y peluquería
  const project = buildStudioProjectFromTrama(blocks, example.title, undefined, "", { tags: [vela, camisa] });
  const idOf = (name) => project.characters.find((c) => c.name === name).id;
  const scene1 = project.scenes.find((s) => s.heading === firstHeading.text).id;
  const trama = project.modules.TRAMA;
  assert.deepEqual(trama.breakdown[scene1].map((e) => [e.key, e.category, e.name, e.characterId, e.qty, e.tagIds]), [
    ["props|vela|", "props", "Vela", null, null, [vela.id]],
    [`wardrobe|camisa|${idOf("TONI")}`, "wardrobe", "Camisa", idOf("TONI"), 1, [camisa.id]],
  ]);
  assert.equal(Object.keys(trama.breakdown).length, 1);
  assert.deepEqual(trama.tags.map((t) => [t.id, t.category, t.characterId]), [[vela.id, "props", null], [camisa.id, "wardrobe", idOf("TONI")]]);

  // Etiquetar también las otras apariciones: «vela» llega a la 3A (y no se repite donde ya está)
  const others = G.otherOccurrences(blocks, vela, [vela]);
  assert.equal(others.length, 1);
  const lastBlock = blocks.find((b) => b.id === others[0].blockId);
  assert.match(lastBlock.text, /^La vela, apagada/);
  const extra = G.tagOthers(blocks, vela, [vela]);
  assert.equal(extra.length, 1);
  assert.deepEqual([extra[0].category, extra[0].name], ["props", "Vela"]);
  assert.equal(G.otherOccurrences(blocks, vela, [vela, ...extra]).length, 0);
  const thirdHeading = blocks.filter((b) => b.type === "scene-heading").at(-1);
  const both = buildStudioProjectFromTrama(blocks, example.title, project, "", { tags: [vela, camisa, ...extra] });
  const scene3 = both.scenes.find((s) => s.heading === thirdHeading.text).id;
  assert.deepEqual(both.modules.TRAMA.breakdown[scene3].map((e) => [e.name, e.category, e.tagIds]), [["Vela", "props", [extra[0].id]]]);
  // Quitar la etiqueta de la 3A la saca del desglose (y la escena sin elementos desaparece)
  const removed = buildStudioProjectFromTrama(blocks, example.title, both, "", { tags: [vela, camisa] });
  assert.equal(removed.modules.TRAMA.breakdown[scene3], undefined);
  assert.equal(removed.modules.TRAMA.breakdown[scene1].length, 2);
  // Quitarlas todas: no queda nada guardado
  const none = buildStudioProjectFromTrama(blocks, example.title, removed, "", { tags: [] });
  assert.equal(none.modules.TRAMA.tags, undefined);
  assert.equal(none.modules.TRAMA.breakdown, undefined);

  // Sin repetidos: el mismo elemento (aunque cambien mayúsculas, espacios y tildes) cuenta una vez y las cantidades se suman
  const again = G.createTag({ ...at(velaBlock, "vela"), start: velaBlock.text.indexOf("vela") + 1, quote: "ela", category: "props", name: "  VELA ", qty: 2 });
  const duplicated = G.createTag({ ...at(velaBlock, "vela"), category: "props", name: "Vela", qty: 3 });
  const sum = buildStudioProjectFromTrama(blocks, example.title, undefined, "", { tags: [duplicated, again] }).modules.TRAMA.breakdown;
  const items = Object.values(sum)[0];
  assert.equal(items.length, 1);
  assert.deepEqual([items[0].qty, items[0].tagIds.length], [5, 2]);
  // Otra categoría o otro personaje: elementos distintos
  const props = G.createTag({ ...at(velaBlock, "vela"), category: "set", name: "Vela" });
  assert.equal(Object.values(buildStudioProjectFromTrama(blocks, example.title, undefined, "", { tags: [duplicated, props] }).modules.TRAMA.breakdown)[0].length, 2);

  // Si el texto cambia, se busca la cita; si desaparece, la etiqueta ya no está en el desglose (ORDEN la verá como «ya no está»)
  const moved = blocks.map((b) => (b.id === velaBlock.id ? { ...b, text: `Hay ${b.text}` } : b));
  assert.deepEqual(G.locateTag(vela, moved), { blockId: velaBlock.id, start: moved.find((b) => b.id === velaBlock.id).text.indexOf("vela") });
  const gone = blocks.map((b) => (b.id === velaBlock.id ? { ...b, text: "Una mesa para dos." } : b));
  assert.equal(G.locateTag(vela, gone), null);
  assert.equal(Object.values(buildStudioProjectFromTrama(gone, example.title, undefined, "", { tags: [vela] }).modules.TRAMA.breakdown ?? {}).length, 0);
  // Clic encima: la etiqueta que cubre un sitio
  const placed = G.tagsWithPlaces([vela, camisa], blocks);
  assert.equal(G.tagAt(placed, velaBlock.id, vela.start + 2)?.id, vela.id);
  assert.equal(G.tagAt(placed, velaBlock.id, 0), null);
  // El panel Desglose: por escena y por categoría
  const grouped = G.tagsByScene(G.tagsWithPlaces([camisa, vela, ...extra], blocks), blocks);
  assert.deepEqual(grouped.map((g) => g.categories.map((c) => c.category.key)), [["wardrobe", "props"], ["props"]]);

  // Renombrar a Toni conserva el personaje de la etiqueta (por id); guardar y abrir el .mordi; SET y ORDEN no lo pierden
  assert.equal(G.renameInTags([camisa], "toni", "tonio")[0].character, "tonio");
  const extras = screenplayExtrasFromProject(project);
  assert.deepEqual(extras.tags.map((t) => [t.id, t.character]), [[vela.id, null], [camisa.id, "toni"]]);
  assert.deepEqual(screenplayExtrasFromProject(readProjectFile(writeProjectFile(project, { app: "TRAMA", appVersion: "t" })).project).tags, extras.tags);
  const fromOrden = importModuleData(project, "ORDEN", { data: { plan: {} } }).project;
  assert.deepEqual(screenplayExtrasFromProject(fromOrden).tags, extras.tags);
  assert.deepEqual(fromOrden.modules.TRAMA.breakdown, trama.breakdown);
  const merged = mergeOwnModule(project, { ...fromOrden, modules: { ...fromOrden.modules, TRAMA: { screenplay: { blocks: [] } } } }, "ORDEN", { baseWork: project.work });
  assert.deepEqual(merged.modules.TRAMA.breakdown, trama.breakdown);
  assert.deepEqual(G.sanitizeTags([{ id: "a", blockId: "b", category: "rara", character: 5, qty: "x" }, { id: "a", blockId: "b" }, { blockId: "b" }]), [{ id: "a", blockId: "b", start: 0, quote: "", category: "props", name: "", character: null, qty: null }]);
});

test("Etiquetas: «una vela» propone «Vela», y «vela» y «la vela» en la misma escena cuentan como un solo elemento", async () => {
  const G = await import("./tags.js");
  const example = (await import("./exampleScreenplay.js")).createExampleScreenplay();
  const blocks = example.blocks;
  const block = blocks.find((b) => b.type === "action" && b.text.includes("una vela"));
  assert.equal(G.defaultTagName("una vela"), "Vela");
  assert.equal(G.defaultTagName("La vela"), "Vela");
  assert.equal(G.defaultTagName("vela"), "Vela");
  assert.equal(G.createTag({ blockId: block.id, start: block.text.indexOf("una vela"), quote: "una vela", category: "props", name: "" }).name, "Vela");
  // «vela» y «la vela» (con o sin artículo, de una u otra forma) en la misma escena: un solo elemento
  const one = G.createTag({ blockId: block.id, start: block.text.indexOf("vela"), quote: "vela", category: "props", name: "vela", qty: 1 });
  const two = G.createTag({ blockId: block.id, start: block.text.indexOf("una vela"), quote: "una vela", category: "props", name: "la vela", qty: 2 });
  const three = G.createTag({ blockId: block.id, start: block.text.indexOf("una vela"), quote: "una vela", category: "props", name: "Una vela" });
  const breakdown = Object.values(buildStudioProjectFromTrama(blocks, example.title, undefined, "", { tags: [one, two, three] }).modules.TRAMA.breakdown)[0];
  assert.equal(breakdown.length, 1);
  assert.deepEqual([breakdown[0].qty, breakdown[0].tagIds.length], [3, 3]);
});

test("Etiquetas: el texto de las otras apariciones va en singular con 1 y en plural con 2 o más", async () => {
  const { othersLabel } = await import("./tags.js");
  assert.equal(othersLabel(1), "Etiquetar también la otra aparición");
  assert.equal(othersLabel(2), "Etiquetar también las otras 2 apariciones");
  assert.equal(othersLabel(7), "Etiquetar también las otras 7 apariciones");
  assert.equal(othersLabel(1, true), "Aplicar también a la otra aparición");
  assert.equal(othersLabel(3, true), "Aplicar también a las otras 3 apariciones");
});

test("FDX: el Title de la escena queda libre (no lleva «TRAMA:») y lo propio de TRAMA va en TramaData; los .fdx antiguos se siguen leyendo", async () => {
  const { blocksToFdx } = await import("./exporters/fdxExporter.js");
  const heading = (id, text, extra = {}) => ({ id, type: "scene-heading", text, ...extra });
  const blocks = [
    heading("h1", "INT. SALÓN - NOCHE", { sequence: "2", letter: "A", storyDay: "3", sequenceTitle: "La cena" }),
    { id: "a1", type: "action", text: "Cenan." },
    heading("h2", "EXT. CALLE - NOCHE", { sequence: "2", letter: "B", storyDay: "3", joinPrevious: true }),
    { id: "a2", type: "action", text: "Llueve." },
  ];
  const fields = (list) => list.filter((b) => b.type === "scene-heading").map((b) => [b.text, b.sequence ?? "", b.letter ?? "", b.storyDay ?? "", b.sequenceTitle ?? "", Boolean(b.joinPrevious)]);
  for (const numbering of [{}]) {
    const fdx = blocksToFdx(blocks, "Obra", "Ana", numbering);
    assert.doesNotMatch(fdx, /TRAMA:/);
    assert.doesNotMatch(fdx, /\bTitle="/); // solo la portada usa Type="Title"
    assert.match(fdx, /<SceneProperties TramaData="día=3; secuencia=La cena"\/>/);
    assert.deepEqual(fields(parseFdx(fdx).blocks), fields(blocks));
  }
  // Un .fdx antiguo, con «TRAMA: …» en el Title, se lee igual
  const old = parseFdx(`<FinalDraft><Content><Paragraph Type="Scene Heading" Number="2A"><SceneProperties Title="TRAMA: día=3; secuencia=La cena; sigue"/><Text>INT. SALÓN - NOCHE</Text></Paragraph></Content></FinalDraft>`);
  assert.deepEqual(fields(old.blocks), [["INT. SALÓN - NOCHE", "2", "A", "3", "La cena", true]]);
  // Un Title normal (de otro programa) no son datos de TRAMA: es el título corto de la escena
  const other = parseFdx(`<FinalDraft><Content><Paragraph Type="Scene Heading"><SceneProperties Title="Lucía &amp; Toni espera"/><Text>INT. SALÓN - NOCHE</Text></Paragraph></Content></FinalDraft>`);
  assert.deepEqual(fields(other.blocks), [["INT. SALÓN - NOCHE", "", "", "", "", false]]);
  assert.equal(other.blocks[0].shortTitle, "Lucía & Toni espera");
  // Ida y vuelta del título corto: va en Title, sin «TRAMA:», y los datos propios siguen en TramaData
  const titled = blocks.map((b) => (b.id === "h1" ? { ...b, shortTitle: "Lucía espera" } : b));
  const fdxTitled = blocksToFdx(titled, "Obra", "Ana");
  assert.match(fdxTitled, /<SceneProperties Title="Lucía espera" TramaData="día=3; secuencia=La cena"\/>/);
  assert.doesNotMatch(fdxTitled, /Title="TRAMA/);
  const back = parseFdx(fdxTitled);
  assert.deepEqual(fields(back.blocks), fields(titled));
  assert.deepEqual(back.blocks.filter((b) => b.type === "scene-heading").map((b) => b.shortTitle ?? ""), ["Lucía espera", ""]);
});

test("Las cinco vistas agrupan las vistas de antes: cada una tiene casa y cada vista principal tiene su vista por defecto", async () => {
  const { VIEWS, SUB_VIEWS, groupOfView, defaultViewOf } = await import("./views.js");
  assert.deepEqual(VIEWS.map((v) => v.key), ["historia", "tarjetas", "guion", "revisar", "desglose"]);
  const internal = ["guion", "escaleta", "personajes", "historia", "versiones", "informes", "desglose", "notas"];
  const groups = Object.fromEntries(internal.map((v) => [v, groupOfView(v)]));
  assert.deepEqual(groups, { guion: "guion", escaleta: "tarjetas", personajes: "historia", historia: "historia", versiones: "revisar", informes: "revisar", desglose: "desglose", notas: "revisar" });
  VIEWS.forEach((v) => assert.equal(groupOfView(defaultViewOf(v.key)), v.key));
  Object.entries(SUB_VIEWS).forEach(([main, list]) => list.forEach(([key]) => assert.equal(groupOfView(key), main)));
});

test("Tiempos de la barra de estado: un octavo de página son 7,5 s, «m:ss», dónde estás y total, y la ayuda de teclas según el bloque", async () => {
  const T = await import("./timing.js");
  const { sceneMeasures } = await import("./studioExport.js");
  const { TYPE_LABELS } = await import("./screenplayRules.js");
  assert.equal(T.formatClock(0), "0:00");
  assert.equal(T.formatClock(75), "1:15");
  assert.equal(T.formatClock(3725), "1:02:05");
  assert.equal(T.sceneSeconds(8), 60);
  const example = (await import("./exampleScreenplay.js")).createExampleScreenplay();
  const measures = sceneMeasures(example.blocks);
  const total = [...measures.values()].reduce((sum, m) => sum + T.sceneSeconds(m.pageEighths), 0);
  const first = T.timePosition(example.blocks, measures, example.blocks[0].id);
  assert.equal(first.at, 0);
  assert.equal(first.total, total);
  const last = T.timePosition(example.blocks, measures, example.blocks.at(-1).id);
  assert.ok(last.at > first.at && last.at <= total);
  assert.equal(T.keyHelp("character", TYPE_LABELS.es), "Intro: Diálogo · Tab: Encabezado · Ctrl+0…9: tipo de bloque");
  assert.equal(T.typeForDigit(0), "scene-heading");
  assert.equal(T.typeForDigit(6), "shot");
  assert.equal(T.typeForDigit(7), "lyrics");
  assert.equal(T.typeForDigit(8), null);
});

test("Título corto de la escena: TRAMA lo publica en scenes.title, vuelve al abrir el proyecto y vacío no publica nada", async () => {
  const { blocksFromProject, screenplayExtrasFromProject } = await import("./studioExport.js");
  const example = (await import("./exampleScreenplay.js")).createExampleScreenplay();
  assert.deepEqual(example.blocks.filter((b) => b.type === "scene-heading").map((b) => b.shortTitle), ["Lucía espera", "La llamada", "Alguien llama"]);
  const blocks = example.blocks.map(({ shortTitle, ...b }, i) => (i === 0 ? { ...b, shortTitle: "  Lucía espera " } : b));
  const project = buildStudioProjectFromTrama(blocks, example.title, undefined, "");
  const active = project.scenes.filter((s) => s.status === "active");
  assert.equal(active[0].title, "Lucía espera");
  assert.equal(active[1].title, "");
  assert.equal(blocksFromProject(project)[0].shortTitle, "Lucía espera");
  assert.equal(blocksFromProject(project).filter((b) => b.shortTitle).length, 1);
  void screenplayExtrasFromProject;
});

test("Mapa del guion: carriles de actos, secuencias y escenas a la misma escala, páginas, cursor y objetivo de páginas por acto", async () => {
  const M = await import("./scriptMap.js");
  const scenes = [
    { id: "a", label: "1A", title: "Lucía espera", eighths: 8, color: "red", sequence: "1", sequenceTitle: "La cena" },
    { id: "b", label: "1B", title: "La llamada", eighths: 24, color: "blue", sequence: "1" },
    { id: "c", label: "2A", title: "Alguien llama", eighths: 8, color: "red", sequence: "2", sequenceTitle: "La mañana" },
  ];
  const map = M.buildScriptMap(scenes, { actStarts: new Map([["a", "ACTO I"], ["b", "ACTO II"]]), sequences: true });
  assert.equal(map.eighths, 40);
  assert.equal(map.pages, 5);
  assert.deepEqual(map.scenes.map((s) => [s.id, Math.round(s.start), Math.round(s.size)]), [["a", 0, 20], ["b", 20, 60], ["c", 80, 20]]);
  assert.deepEqual(map.acts.map((a) => [a.name, Math.round(a.start), Math.round(a.size)]), [["Acto I", 0, 20], ["Acto II", 20, 80]]);
  assert.deepEqual(map.sequences.map((q) => [q.name, Math.round(q.size), q.scenes]), [["La cena", 80, 2], ["La mañana", 20, 1]]);
  assert.deepEqual(map.ticks.map((t) => t.label), ["1", "2", "3", "4", "5"]);
  assert.equal(Math.round(map.ticks[1].percent), 20);
  assert.deepEqual(M.realPages(map.acts[1]), { from: 2, to: 5 });
  // Sin actos ni secuencias: un solo nivel
  const flat = M.buildScriptMap(scenes);
  assert.deepEqual([flat.acts.length, flat.sequences.length, flat.scenes.length], [0, 0, 3]);
  // El cursor cae dentro de su escena, según lo escrito antes
  const blocks = [
    { id: "a", type: "scene-heading", text: "INT. A - DÍA" }, { id: "a1", type: "action", text: "x".repeat(40) }, { id: "a2", type: "action", text: "y".repeat(40) },
    { id: "b", type: "scene-heading", text: "INT. B - DÍA" }, { id: "b1", type: "action", text: "z" },
  ];
  assert.equal(M.cursorPercent(map, blocks, "a"), 0);
  const mid = M.cursorPercent(map, blocks, "a2");
  assert.ok(mid > 5 && mid < 20);
  assert.ok(M.cursorPercent(map, blocks, "b1") >= 20);
  assert.equal(M.cursorPercent(map, blocks, "nada"), null);
  // Objetivo de páginas: solo Tres actos; la guía acaba el I hacia el 22,5 % y el II hacia el 75 %
  assert.deepEqual(M.actTargets("tres-actos", 30), [{ from: 1, to: 7 }, { from: 8, to: 23 }, { from: 24, to: 30 }]);
  assert.equal(M.actTargets("save-the-cat", 30), null);
  assert.equal(M.pagesText(1, 7), "págs. 1-7");
  assert.equal(M.pagesText(3, 3), "pág. 3");
  // En un guion de dos páginas no salen rangos al revés
  M.actTargets("tres-actos", 2).forEach((range) => assert.ok(range.from <= range.to));
  // Muchas páginas: las marcas no se amontonan
  assert.ok(M.buildScriptMap([{ id: "z", eighths: 800 }]).ticks.length <= 17);
});

test("Ejemplo «La cena»: trae dos tramas con color y la estructura Tres actos, y por eso salen los actos en el mapa", async () => {
  const { createExampleScreenplay } = await import("./exampleScreenplay.js");
  const { actBreaks } = await import("./structure.js");
  const { buildScriptMap } = await import("./scriptMap.js");
  const example = createExampleScreenplay();
  const heads = example.blocks.filter((b) => b.type === "scene-heading").map((b) => b.id);
  const colorOf = (id) => example.threads.find((t) => t.id === example.cards[id].threadId).color;
  assert.deepEqual(example.threads.map((t) => [t.name, t.color]), [["A · Lucía y Toni", "rojo"], ["B · La madre", "azul"]]);
  assert.deepEqual(heads.map(colorOf), ["rojo", "azul", "rojo"]);
  assert.equal(example.structure.template, "tres-actos");
  const acts = actBreaks(example.structure, heads);
  assert.deepEqual([...acts.values()], ["ACTO I", "ACTO II", "ACTO III"]);
  const map = buildScriptMap(heads.map((id) => ({ id, eighths: 8 })), { actStarts: acts });
  assert.deepEqual(map.acts.map((a) => a.name), ["Acto I", "Acto II", "Acto III"]);
});

test("Esquema en la página: la nota entre líneas se ve pero no cuenta en las páginas, no se imprime ni se exporta, y los niveles marcan el margen", async () => {
  const { insertNoteLines, blockLevels, actRowText } = await import("./outline.js");
  const { layoutScreenplay } = await import("./screenplayFormat.js");
  const { buildScriptPdf } = await import("./exporters/pdfExporter.js");
  const { blocksToFdx } = await import("./exporters/fdxExporter.js");
  const { blocksToFountain } = await import("./exporters/fountainExporter.js");
  const { blocksToText } = await import("./exporters/txtExporter.js");
  const { sceneMeasures } = await import("./studioExport.js");
  const { isPrintable } = await import("./screenplayRules.js");
  const example = (await import("./exampleScreenplay.js")).createExampleScreenplay();
  const blocks = example.blocks;
  const withNote = blocks.flatMap((b, i) => (i === 1 ? [b, { id: "nota-1", type: "note-line", text: "SECRETO-DE-LA-NOTA no se imprime" }, { id: "nota-2", type: "note-line", text: "otra" }] : [b]));
  const lines = (pages) => pages.map((p) => [p.usedLines, p.entries.map((e) => e.block.id).join()]);
  assert.deepEqual(lines(layoutScreenplay(withNote)), lines(layoutScreenplay(blocks)));
  assert.equal(isPrintable(withNote[2]), false);
  // En pantalla sí están, detrás de su bloque y en orden
  const pages = insertNoteLines(layoutScreenplay(withNote), withNote);
  const ids = pages.flatMap((p) => p.entries.map((e) => e.block.id));
  assert.deepEqual(ids.slice(ids.indexOf(blocks[1].id), ids.indexOf(blocks[1].id) + 3), [blocks[1].id, "nota-1", "nota-2"]);
  assert.equal(pages.flatMap((p) => p.entries).filter((e) => e.block.type === "note-line").length, 2);
  // Una nota al principio del guion va la primera
  const first = insertNoteLines(layoutScreenplay([{ id: "n0", type: "note-line", text: "x" }, ...blocks]), [{ id: "n0", type: "note-line", text: "x" }, ...blocks]);
  assert.equal(first[0].entries[0].block.id, "n0");
  // Ni el PDF, ni el .fdx, ni Fountain, ni el texto, ni la medida de ORDEN sacan la nota
  const pdf = buildScriptPdf(withNote, "Obra", {}).output();
  assert.ok(!String(pdf).includes("SECRETO-DE-LA-NOTA"));
  assert.equal(buildScriptPdf(withNote, "Obra", {}).getNumberOfPages(), buildScriptPdf(blocks, "Obra", {}).getNumberOfPages());
  [blocksToFdx(withNote, "Obra"), blocksToFountain(withNote, "Obra"), blocksToText(withNote, "Obra")].forEach((text) => assert.ok(!text.includes("SECRETO-DE-LA-NOTA") && !text.includes("otra")));
  assert.deepEqual([...sceneMeasures(withNote).values()].map((m) => m.pageEighths), [...sceneMeasures(blocks).values()].map((m) => m.pageEighths));
  // Niveles del margen: escena, acto y secuencia de cada bloque
  const heads = blocks.filter((b) => b.type === "scene-heading").map((b) => b.id);
  const levels = blockLevels(blocks, { actStarts: new Map([[heads[0], "ACTO I"], [heads[1], "ACTO II"], [heads[2], "ACTO III"]]), sequenceOf: (id) => (id === heads[2] ? "s2" : "s1") });
  assert.deepEqual([levels.get(heads[0]).act, levels.get(heads[1]).act, levels.get(heads[2]).act], [1, 2, 3]);
  assert.equal(levels.get(blocks[1].id).scene, heads[0]);
  assert.equal(levels.get(heads[2]).sequence, "s2");
  assert.equal(blockLevels(blocks).get(heads[0]).act, null);
  assert.equal(actRowText("ACTO I · ACTO II", ["Primer punto de giro"]), "ACTO II · Primer punto de giro");
  assert.equal(actRowText("ACTO I"), "ACTO I");
});

test("Personajes en escena y Letra se imprimen y se exportan: PDF con italic, .fdx (Cast List / TramaType), Fountain (~) y la vuelta", async () => {
  const { blocksToFdx } = await import("./exporters/fdxExporter.js");
  const { blocksToFountain } = await import("./exporters/fountainExporter.js");
  const { blocksToText } = await import("./exporters/txtExporter.js");
  const { buildScriptPdf } = await import("./exporters/pdfExporter.js");
  const { layoutScreenplay } = await import("./screenplayFormat.js");
  const blocks = [
    { id: "h", type: "scene-heading", text: "INT. SALÓN - NOCHE" },
    { id: "c", type: "cast", text: "LUCÍA, TONI" },
    { id: "a", type: "action", text: "Suena una canción." },
    { id: "l", type: "lyrics", text: "Ya no queda nadie en la mesa" },
  ];
  const types = (list) => list.map((b) => [b.type, b.text]);
  assert.deepEqual(types(parseFdx(blocksToFdx(blocks, "Obra")).blocks), types(blocks));
  assert.match(blocksToFdx(blocks, "Obra"), /Type="Cast List"/);
  assert.deepEqual(types(parseFountain(blocksToFountain(blocks, "Obra")).blocks), types(blocks));
  assert.match(blocksToFountain(blocks, "Obra"), /^~ Ya no queda nadie en la mesa$/m);
  assert.match(blocksToText(blocks, "Obra"), /Ya no queda nadie/);
  // La letra se alinea como un diálogo (33 columnas) y se imprime; el PDF no falla con la cursiva
  const entries = layoutScreenplay(blocks)[0].entries;
  assert.deepEqual(entries.map((e) => e.block.type), ["scene-heading", "cast", "action", "lyrics"]);
  assert.ok(buildScriptPdf(blocks, "Obra", {}).getNumberOfPages() >= 2);
  // «Personajes en escena» sale en mayúsculas
  assert.equal((await import("./screenplayRules.js")).normalizeTextForType("cast", "lucía, toni"), "LUCÍA, TONI");
});

test("Notas con autor y tipo (Profesor, Dirección, Producción, Propia): se guardan, se leen de un archivo viejo como Propia y las del profesor van en rojo; la ficha suma el arco", async () => {
  const N = await import("./notes.js");
  const { SHEET_FIELDS, ARC_FIELDS, emptySheet, isEmptySheet } = await import("./studioExport.js");
  const note = N.createNote({ blockId: "b", quote: "x", body: "Más seco", author: "  Marta ", kind: "profesor" });
  assert.deepEqual([note.author, note.kind], ["Marta", "profesor"]);
  assert.equal(N.createNote({ blockId: "b", kind: "rara" }).kind, "propia");
  assert.deepEqual(N.NOTE_KINDS.map((k) => k.label), ["Propia", "Profesor", "Dirección", "Producción"]);
  assert.equal(N.noteKindLabel("direccion"), "Dirección");
  assert.equal(N.noteCss({ kind: "profesor", color: "azul" }), "var(--red)");
  assert.equal(N.noteCss({ kind: "propia", color: "azul" }), "#a9c9ee");
  // Un archivo viejo (sin autor ni tipo) se lee como Propia; lo guardado conserva autor y tipo
  const [old] = N.sanitizeNotes([{ id: "a", blockId: "b", body: "hola" }]);
  assert.deepEqual([old.author, old.kind], ["", "propia"]);
  assert.deepEqual(N.sanitizeNotes([note]).map((n) => [n.author, n.kind]), [["Marta", "profesor"]]);
  // La ficha del personaje: el arco se guarda como el resto de campos y una ficha con solo arco no está vacía
  ARC_FIELDS.forEach((field) => assert.ok(SHEET_FIELDS.includes(field)));
  assert.equal(isEmptySheet({ ...emptySheet(), conflict: "Le quiere pero no quiere esperar" }), false);
  assert.equal(isEmptySheet(emptySheet()), true);
});

test("Duración: la lista de escenas, la barra de estado y el mapa salen de la misma cuenta y coinciden siempre", async () => {
  const T = await import("./timing.js");
  const { sceneMeasures } = await import("./studioExport.js");
  const { buildScriptMap } = await import("./scriptMap.js");
  const { deriveScenes } = await import("./screenplayRules.js");
  const example = (await import("./exampleScreenplay.js")).createExampleScreenplay().blocks;
  // Un guion largo, con una escena vacía y un diálogo larguísimo que se parte entre páginas
  const long = [
    ...example,
    { id: "vacia", type: "scene-heading", text: "" },
    { id: "h9", type: "scene-heading", text: "EXT. CALLE - DÍA" },
    ...Array.from({ length: 70 }, (_, i) => ({ id: `a${i}`, type: i % 2 ? "action" : "dialogue", text: `Línea ${i} de una escena larga que ocupa bastante sitio en la página.` })),
  ];
  for (const blocks of [example, long]) {
    const measures = sceneMeasures(blocks);
    const scenes = deriveScenes(blocks);
    const ids = scenes.map((s) => s.id);
    const d = T.sceneDurations(ids, measures);
    // Suma de las duraciones que enseña la lista = total de la lista = total de la barra de estado = total del mapa
    assert.equal([...d.per.values()].reduce((s, v) => s + v, 0), d.total);
    assert.equal(T.timePosition(blocks, measures, blocks[0].id).total, d.total);
    const map = buildScriptMap(ids.map((id) => ({ id, eighths: measures.get(id)?.pageEighths ?? 0 })));
    assert.equal(T.sceneSeconds(map.eighths), d.total - 0);
    assert.equal(T.formatClock(T.sceneSeconds(map.eighths)), T.formatClock(d.total));
  }
});
