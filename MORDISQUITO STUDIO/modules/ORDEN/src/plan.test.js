import test from "node:test";
import assert from "node:assert/strict";
import { createStudioProject } from "../../../core/shared-data/studioProject.js";
import { castCalendar, formatEighths, parseEighths, createDay, emptyPlan, moveScene, normalizePlan, proposeByLocation, stripTone, unscheduledByLocation } from "./plan.js";

function sample() {
  const project = createStudioProject({ title: "Prueba" });
  project.sequences = [{ id: "seq_1", number: "1", order: 0 }, { id: "seq_2", number: "2", order: 1 }];
  project.locations = [{ id: "loc_a", name: "Cocina" }, { id: "loc_b", name: "Calle" }];
  project.characters = [{ id: "chr_a", name: "ANA" }, { id: "chr_b", name: "LUIS" }];
  project.scenes = [
    { id: "s1", sequenceId: "seq_1", letter: "A", locationId: "loc_a", intExt: "INT", timeOfDay: "DÍA", characterIds: ["chr_a"], order: 0 },
    { id: "s2", sequenceId: "seq_1", letter: "B", locationId: "loc_b", intExt: "EXT", timeOfDay: "NOCHE", characterIds: ["chr_b"], order: 1 },
    { id: "s3", sequenceId: "seq_2", letter: "A", locationId: "loc_a", intExt: "INT", timeOfDay: "DÍA", characterIds: ["chr_a", "chr_b"], order: 0 },
    { id: "s4", sequenceId: "seq_2", letter: "B", locationId: "loc_a", status: "missing", characterIds: [], order: 1 },
  ];
  return project;
}

test("propone una jornada por localización con las escenas vigentes", () => {
  const plan = proposeByLocation(sample(), emptyPlan());
  assert.deepEqual(plan.days.map((day) => day.sceneIds), [["s1", "s3"], ["s2"]]);
  assert.equal(unscheduledByLocation(sample(), plan).length, 0);
});

test("mover una escena la saca de su jornada anterior", () => {
  const a = createDay({ sceneIds: ["s1", "s3"] });
  const b = createDay({ sceneIds: ["s2"] });
  const plan = moveScene({ ...emptyPlan(), days: [a, b] }, "s3", b.id, 0);
  assert.deepEqual(plan.days.map((day) => day.sceneIds), [["s1"], ["s3", "s2"]]);
  assert.deepEqual(moveScene(plan, "s3", null).days[1].sceneIds, ["s2"]);
});

test("una escena no puede estar en dos jornadas", () => {
  const plan = normalizePlan({ days: [{ id: "d1", sceneIds: ["s1"] }, { id: "d2", sceneIds: ["s1", "s2"] }] });
  assert.deepEqual(plan.days.map((day) => day.sceneIds), [["s1"], ["s2"]]);
});

test("calendario de personajes y tono de tira", () => {
  const project = sample();
  const plan = proposeByLocation(project, emptyPlan());
  assert.deepEqual(castCalendar(project, plan).map((row) => [row.character.name, row.days]), [["ANA", [1]], ["LUIS", [1, 2]]]);
  assert.equal(stripTone({ intExt: "EXT", timeOfDay: "NOCHE" }), "ext-night");
  assert.equal(stripTone({ intExt: "INT", timeOfDay: "DÍA" }), "int-day");
});

test("octavos de página", () => {
  assert.equal(parseEighths("1 2/8"), 10);
  assert.equal(parseEighths("3/8"), 3);
  assert.equal(parseEighths("2"), 16);
  assert.equal(formatEighths(10), "1 2/8");
  assert.equal(formatEighths(16), "2");
  assert.equal(formatEighths(3), "3/8");
});

test("E/C/D/T de cada personaje", async () => {
  const { workStatus, createDay: day } = await import("./plan.js");
  const project = sample();
  const plan = { ...emptyPlan(), days: [day({ sceneIds: ["s1"] }), day({ sceneIds: ["s2"] }), day({ sceneIds: ["s3"] })] };
  assert.deepEqual([1, 2, 3].map((n) => workStatus(project, plan, "chr_a", n)), ["E", "D", "T"]);
  assert.deepEqual([1, 2, 3].map((n) => workStatus(project, plan, "chr_b", n)), ["", "E", "T"]);
  const single = { ...emptyPlan(), days: [day({ sceneIds: ["s2"] })] };
  assert.equal(workStatus(project, single, "chr_b", 1), "E/T");
});

test("abreviatura de interior/exterior", async () => {
  const { shortIntExt } = await import("./plan.js");
  assert.deepEqual(["INT.", "EXT", "INT/EXT", "INT./EXT.", "EXT./INT.", "EXT/INT"].map(shortIntExt), ["INT", "EXT", "I/E", "I/E", "E/I", "E/I"]);
});

test("tiempos, descansos y fechas automáticas", async () => {
  const { parseDuration, formatDuration, addBreak, autoDates, breakDates, updateSchedule, dayWarnings, setSceneMinutes } = await import("./plan.js");
  assert.deepEqual(["90", "1:30", "1h30", "1h", "45m", "", "x"].map(parseDuration), [90, 90, 90, 60, 45, 0, 0]);
  assert.deepEqual([90, 60, 45, 0].map(formatDuration), ["1h30", "1h", "45m", ""]);
  let plan = { ...emptyPlan(), days: [createDay({ date: "2026-11-06" }), createDay(), createDay()] };
  plan = addBreak(plan, plan.days[1].id, "rest");
  let dated = autoDates(plan);
  assert.deepEqual(dated.days.map((day) => day.date), ["2026-11-06", "2026-11-07", "2026-11-09"]);
  assert.deepEqual(breakDates(dated, dated.days[1]), ["2026-11-08"]);
  dated = autoDates(updateSchedule(plan, { skipWeekends: true }));
  assert.deepEqual(dated.days.map((day) => day.date), ["2026-11-06", "2026-11-09", "2026-11-11"]);
  const long = setSceneMinutes({ ...plan, days: [createDay({ sceneIds: ["s1"] })] }, "s1", 11 * 60);
  assert.deepEqual(dayWarnings(long, long.days[0]), ["sin fecha", "1h de más en una jornada de 10 h"]);
});

test("colores de tira distinguibles en gris", async () => {
  const { TONES } = await import("./plan.js");
  assert.equal(stripTone({ intExt: "EXT", timeOfDay: "ATARDECER" }), "dusk");
  assert.equal(stripTone({ intExt: "INT", timeOfDay: "AMANECER" }), "dawn");
  const greys = TONES.map(({ rgb: [r, g, b] }) => 0.299 * r + 0.587 * g + 0.114 * b);
  greys.slice(1).forEach((grey, index) => assert.ok(greys[index] - grey >= 25, `${TONES[index + 1].key} demasiado parecido en gris`));
});

test("partes de una escena INT/EXT, barras y horario de la jornada", async () => {
  const { splitItem, moveItem, itemPart, itemPages, itemMinutes, addBanner, daySchedule, dayPages, dayMinutes, updateDay, updateItem, setSceneMinutes, sceneParts } = await import("./plan.js");
  const project = { scenes: [{ id: "s1", pageEighths: 11 }, { id: "s2", pageEighths: 8 }] };
  let plan = setSceneMinutes({ ...emptyPlan(), days: [createDay({ sceneIds: ["s1", "s2"] }), createDay()] }, "s1", 90);
  plan = splitItem(plan, plan.days[0].items[0].id);
  assert.deepEqual(plan.days[0].items.map((item) => item.sceneId), ["s1", "s1", "s2"]);
  const second = plan.days[0].items[1];
  plan = moveItem(plan, second.id, plan.days[1].id, 0);
  assert.deepEqual(plan.days.map((day) => day.sceneIds), [["s1", "s2"], ["s1"]]);
  const [first, last] = sceneParts(plan, "s1").map((part) => part.item);
  assert.deepEqual([itemPart(plan, first), itemPart(plan, last)], [{ n: 1, of: 2 }, { n: 2, of: 2 }]);
  assert.deepEqual([itemPages(project, plan, first), itemPages(project, plan, last)], [6, 5]);
  assert.deepEqual([itemMinutes(plan, first), itemMinutes(plan, last)], [45, 45]);
  plan = updateItem(plan, last.id, { eighths: 3 });
  assert.equal(itemPages(project, plan, sceneParts(plan, "s1")[0].item), 8);
  assert.equal(dayPages(project, plan, plan.days[0]), 16);
  let banner;
  ({ plan, itemId: banner } = addBanner(plan, plan.days[0].id, "meal", 1));
  plan = updateDay(plan, plan.days[0].id, { start: "08:00" });
  const { times, end } = daySchedule(plan, plan.days[0]);
  assert.deepEqual(plan.days[0].items.map((item) => times[item.id]), ["08:00", "08:45", "09:45"]);
  assert.equal(end, "09:45");
  assert.equal(dayMinutes(plan, plan.days[0]), 105);
  assert.equal(moveItem(plan, banner, null).days[0].items.length, 2);
  const joined = moveScene(plan, "s1", plan.days[1].id);
  assert.equal(sceneParts(joined, "s1").length, 1);
});

test("bolsa de horas de la jornada: la comida cuenta dentro y cada jornada tiene su duración", async () => {
  const { dayBudget, dayEnd, dayHoursOf, addBanner, updateDay, setSceneMinutes } = await import("./plan.js");
  let plan = setSceneMinutes({ ...emptyPlan(), days: [createDay({ sceneIds: ["s1"] })] }, "s1", 90);
  plan = addBanner(plan, plan.days[0].id, "meal").plan;
  assert.equal(dayHoursOf(plan, plan.days[0]), 10);
  plan = updateDay(plan, plan.days[0].id, { hours: 8, start: "08:00" });
  assert.deepEqual(dayBudget(plan, plan.days[0]), { total: 480, used: 150, left: 330 });
  assert.equal(dayEnd(plan, plan.days[0]), "16:00");
  plan = updateDay(plan, plan.days[0].id, { hours: 12 });
  assert.equal(dayEnd(plan, plan.days[0]), "20:00");
});

test("calendario de actores: E, C, D, T por jornada y totales", async () => {
  const { castDayOutOfDays } = await import("./plan.js");
  const project = sample();
  const plan = { ...emptyPlan(), days: [createDay({ sceneIds: ["s1"] }), createDay({ sceneIds: ["s2"] }), createDay({ sceneIds: ["s3"] })] };
  const rows = castDayOutOfDays(project, plan);
  assert.ok(rows.length > 0);
  rows.forEach((row) => {
    assert.equal(row.statuses.length, 3);
    assert.equal(row.total, row.worked + row.rest);
    assert.ok(row.statuses.filter(Boolean)[0].startsWith("E"));
  });
});

test("aviso de luz para exteriores según amanecer y anochecer", async () => {
  const { lightWarnings, updateDay, updateCall, setSceneMinutes } = await import("./plan.js");
  const project = {
    scenes: [{ id: "a", intExt: "EXT", timeOfDay: "DÍA", characterIds: [] }, { id: "b", intExt: "EXT", timeOfDay: "NOCHE", characterIds: [] }, { id: "c", intExt: "INT", timeOfDay: "DÍA", characterIds: [] }],
    sequences: [], locations: [], characters: [],
  };
  let plan = { ...emptyPlan(), days: [createDay({ sceneIds: ["c", "a", "b"] })] };
  plan = setSceneMinutes(setSceneMinutes(setSceneMinutes(plan, "a", 120), "b", 60), "c", 300);
  const dayId = plan.days[0].id;
  assert.deepEqual(lightWarnings(project, plan, plan.days[0]), []);
  plan = updateCall(updateDay(plan, dayId, { start: "12:00" }), dayId, { sunrise: "07:30", sunset: "18:30" });
  const warnings = lightWarnings(project, plan, plan.days[0]);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /EXT día\) 17:00–19:00: anochece a las 18:30/);
  plan = updateDay(plan, dayId, { start: "08:00" });
  assert.match(lightWarnings(project, plan, plan.days[0])[0], /EXT noche\) 15:00–16:00: aún es de día/);
});

test("ordenar una jornada por localización o por luz sin mover las barras", async () => {
  const { sortDayScenes, addBanner } = await import("./plan.js");
  const project = {
    sequences: [], characters: [], locations: [{ id: "L1", name: "CASA" }, { id: "L2", name: "CALLE" }],
    scenes: [
      { id: "a", locationId: "L1", timeOfDay: "NOCHE", characterIds: [] },
      { id: "b", locationId: "L2", timeOfDay: "DÍA", characterIds: [] },
      { id: "c", locationId: "L1", timeOfDay: "DÍA", characterIds: [] },
    ],
  };
  let plan = { ...emptyPlan(), days: [createDay({ sceneIds: ["a", "b", "c"] })] };
  plan = addBanner(plan, plan.days[0].id, "meal", 1).plan;
  const order = (next) => next.days[0].items.map((item) => item.sceneId ?? item.type);
  assert.deepEqual(order(sortDayScenes(project, plan, plan.days[0].id, "location")), ["a", "meal", "c", "b"]);
  assert.deepEqual(order(sortDayScenes(project, plan, plan.days[0].id, "light")), ["c", "meal", "b", "a"]);
});

test("cada actor con la hora de su primera escena del día", async () => {
  const { castCallRows, updateDay, setSceneMinutes } = await import("./plan.js");
  const project = sample();
  let plan = { ...emptyPlan(), days: [createDay({ sceneIds: ["s1", "s2", "s3"] })] };
  plan = updateDay(setSceneMinutes(setSceneMinutes(plan, "s1", 60), "s2", 90), plan.days[0].id, { start: "08:00" });
  const rows = castCallRows(project, normalizePlan(plan), normalizePlan(plan).days[0]);
  assert.ok(rows.length > 0);
  rows.forEach((row) => assert.match(row.firstTime, /^\d{2}:\d{2}$/));
  const times = { s1: "08:00", s2: "09:00", s3: "10:30" };
  rows.forEach((row) => assert.equal(row.firstTime, times[row.items[0].sceneId]));
});

test("la orden del día hereda la hora de inicio y no cita por defecto a quien solo es voz en off", async () => {
  const { castCallRows, citedCastRows, generalCallOf, wrapOf, updateDay, updateCall } = await import("./plan.js");
  const project = sample();
  project.scenes[0].voiceOnlyIds = [...project.scenes[0].characterIds]; // todos solo en off en s1
  let plan = normalizePlan({ ...emptyPlan(), days: [createDay({ sceneIds: ["s1", "s2"] })] });
  const day = () => plan.days[0];
  // Citación general: vacía → la hora de inicio; escrita → la escrita.
  assert.equal(generalCallOf(day()), "");
  plan = updateDay(plan, day().id, { start: "08:00", hours: 8 });
  assert.equal(generalCallOf(day()), "08:00");
  assert.equal(wrapOf(plan, day()), "16:00");
  plan = updateCall(plan, day().id, { generalCall: "07:30", wrap: "17:00" });
  assert.equal(generalCallOf(day()), "07:30");
  assert.equal(wrapOf(plan, day()), "17:00");
  // Voz en off: solo se excluye a quien lo es en TODAS sus escenas del día.
  const all = castCallRows(project, plan, day());
  const onlyVoice = all.filter((row) => row.voiceOnly).map((row) => row.character.id);
  assert.ok(all.every((row) => row.cited === !row.voiceOnly));
  assert.deepEqual(citedCastRows(project, plan, day()).map((row) => row.character.id), all.filter((row) => !row.voiceOnly).map((row) => row.character.id));
  assert.ok(all.some((row) => !row.voiceOnly) || onlyVoice.length === all.length);
  // La persona puede cambiarlo a mano: citar a un V.O. o no citar a otro.
  if (onlyVoice.length) {
    plan = updateCall(plan, day().id, { castCalls: { [onlyVoice[0]]: { cite: true } } });
    assert.ok(citedCastRows(project, plan, day()).some((row) => row.character.id === onlyVoice[0]));
  }
  const first = citedCastRows(project, plan, day())[0];
  plan = updateCall(plan, day().id, { castCalls: { ...day().call.castCalls, [first.character.id]: { cite: false } } });
  assert.ok(!citedCastRows(project, plan, day()).some((row) => row.character.id === first.character.id));
});
