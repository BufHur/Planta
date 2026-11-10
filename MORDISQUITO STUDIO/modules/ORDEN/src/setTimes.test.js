// Tiempos desde el guion técnico de SET: con planos como los que publica SET (shots con sceneId,
// setupMinutes, shootMinutes y el resto de campos), ORDEN sugiere el tiempo de cada escena, y la
// jornada y la orden del día solo lo usan cuando la persona lo acepta.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { readProjectFile } from "../../../core/shared-data/projectFile.js";
import { sceneShots, suggestedMinutes } from "./contract.js";
import { castCallRows, createDay, dayBudget, dayEnd, daySchedule, emptyPlan, normalizePlan, setSceneMinutes, updateDay } from "./plan.js";

const base = readProjectFile(fs.readFileSync(new URL("./fixtures/la-cena-set.mordi", import.meta.url), "utf8")).project;
const sceneId = base.scenes[0].id;

// Planos del guion técnico, como los guardaría SET.
const shot = (number, setupMinutes, shootMinutes, fields = {}) => ({
  id: `sht_${number}`, sceneId, number: String(number), description: `Plano ${number}`, size: "PM", movement: "Fijo", order: number,
  setupMinutes, shootMinutes, angle: "Normal", equipment: "Trípode", lens: "35mm", fps: "24 fps", sound: "Pértiga", notes: "",
  origin: { module: "SET", ref: `p${number}` }, provisional: false, status: "active", ...fields,
});

const withShots = (shots) => ({
  ...base,
  characters: [{ id: "chr_lucia", name: "LUCÍA", aliases: [], status: "active" }],
  scenes: base.scenes.map((scene) => ({ ...scene, characterIds: ["chr_lucia"] })),
  shots,
});

test("la sugerencia suma preparación y rodaje de los planos de SET de esa escena", () => {
  const project = withShots([
    shot(1, 20, 10), shot(2, 5, 5), shot(3, null, 15),
    shot(4, 30, 30, { status: "missing" }), // borrado en SET: no cuenta
    shot(5, 60, 60, { sceneId: "otra_escena" }), // de otra escena: no cuenta
  ]);
  assert.deepEqual(suggestedMinutes(project, sceneId), { minutes: 55, shots: 3, timed: 3 });
  // null es «aún sin decidir en SET», no 0: sin ningún tiempo no hay sugerencia, y si faltan
  // planos por cronometrar la suma lo dice (timed < shots).
  assert.equal(suggestedMinutes(withShots([shot(1, null, null), shot(2, null, null)]), sceneId), null);
  assert.deepEqual(sceneShots(withShots([shot(1, null, null), shot(2, null, null)]), sceneId).shots.length, 2);
  assert.deepEqual(suggestedMinutes(withShots([shot(1, 10, 5), shot(2, null, null)]), sceneId), { minutes: 15, shots: 2, timed: 1 });
});

test("la jornada y la orden del día usan el tiempo solo cuando se acepta", () => {
  const project = withShots([shot(1, 20, 10), shot(2, 15, 15)]);
  let plan = { ...emptyPlan(), days: [createDay({ sceneIds: [sceneId] }), createDay({ sceneIds: [] })] };
  plan = normalizePlan(updateDay(plan, plan.days[0].id, { start: "08:00", hours: 8 }));
  const day = () => plan.days[0];

  // Sin aceptar: la escena no ocupa tiempo y la jornada sigue entera.
  assert.equal(dayBudget(plan, day()).used, 0);
  assert.equal(daySchedule(plan, day()).end, "08:00");

  // La persona acepta la sugerencia de SET (1 h).
  plan = normalizePlan(setSceneMinutes(plan, sceneId, suggestedMinutes(project, sceneId).minutes));
  assert.equal(dayBudget(plan, day()).used, 60);
  assert.equal(daySchedule(plan, day()).end, "09:00");
  assert.equal(dayEnd(plan, day()), "16:00");
  const [lucia] = castCallRows(project, plan, day());
  assert.equal(lucia.character.name, "LUCÍA");
  assert.equal(lucia.firstTime, "08:00");

  // Si SET cambia sus planos después, lo aceptado no cambia solo: la sugerencia vuelve a aparecer.
  const changed = withShots([shot(1, 40, 20), shot(2, 15, 15)]);
  assert.equal(dayBudget(plan, day()).used, 60);
  assert.equal(suggestedMinutes(changed, sceneId).minutes, 90);
});
