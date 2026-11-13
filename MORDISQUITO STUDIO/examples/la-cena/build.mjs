// Genera el proyecto de ejemplo común «La cena.mordi» con el propio código de cada app:
// el ejemplo de SET (planta y guion técnico), el guion de TRAMA y un plan de ORDEN. Así el
// ejemplo es exactamente lo que las apps producen, y sirve de prueba de que se entienden.
//
// Uso (desde MORDISQUITO STUDIO):  node examples/la-cena/build.mjs
// Vuelve a ejecutarlo si cambia el ejemplo de alguna app.

import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { readProjectFile, writeProjectFile } from "../../core/shared-data/projectFile.js";
import { setModuleData } from "../../core/shared-data/studioProject.js";
import { createExampleProject } from "../../modules/SET/src/exampleProject.js";
import { newProjectText } from "../../modules/SET/src/mordiFile.js";
import { createExampleScreenplay } from "../../modules/TRAMA/src/exampleScreenplay.js";
import { buildStudioProjectFromTrama } from "../../modules/TRAMA/src/studioExport.js";
import { emptyPlan, normalizePlan, proposeByLocation, setSceneMinutes, updateCall, updateDay } from "../../modules/ORDEN/src/plan.js";
import { setActor, setLocationFields } from "../../modules/ORDEN/src/contract.js";

export const EXAMPLE_FILE = fileURLToPath(new URL("./La cena.mordi", import.meta.url));
// Id del archivo. La aplicación única le da a cada copia su propio id al abrirla (marcada con
// `exampleOf`), para que dos copias del ejemplo nunca se tomen por el mismo proyecto.
const EXAMPLE_ID = "prj_ejemplo_la_cena";

// Tiempos de cada plano de SET (preparación y rodaje, en minutos), como los decidiría la persona.
const SHOT_TIMES = { "CAM 1": [30, 20], "CAM 2": [20, 15], "CAM 3": [15, 15] };

export function buildExample() {
  // 1. SET: su ejemplo, con los tiempos del guion técnico ya decididos.
  const setProject = createExampleProject();
  setProject.objects = setProject.objects.map((object) => {
    const times = object.type === "camera" ? SHOT_TIMES[object.name] : null;
    return times ? { ...object, shotSetupMinutes: times[0], shotShootMinutes: times[1] } : object;
  });
  let project = readProjectFile(newProjectText(setProject)).project;
  const salon = project.scenes[0];

  // 2. TRAMA: su guion de ejemplo. La primera escena es la del salón que dibujó SET (1A):
  //    TRAMA la adopta sin cambiarle el id, así la planta y los planos siguen enlazados.
  const { blocks } = createExampleScreenplay();
  blocks[0] = { ...blocks[0], sceneId: salon.id, sequence: "1", letter: "A" };
  project = buildStudioProjectFromTrama(blocks, "La cena", project, "El Mordisquito Films");
  project = {
    ...project,
    id: EXAMPLE_ID,
    work: { ...project.work, title: "La cena", writer: "El Mordisquito Films", production: "El Mordisquito Films", direction: "" },
  };

  // 3. ORDEN: una jornada por localización, con los tiempos de SET aceptados, reparto y direcciones.
  const scenes = project.scenes.filter((scene) => scene.status !== "missing");
  const shotMinutes = (sceneId) => project.shots
    .filter((shot) => shot.sceneId === sceneId && shot.status !== "missing")
    .reduce((sum, shot) => sum + (shot.setupMinutes ?? 0) + (shot.shootMinutes ?? 0), 0);
  let plan = proposeByLocation(project, emptyPlan());
  scenes.forEach((scene) => {
    plan = setSceneMinutes(plan, scene.id, shotMinutes(scene.id) || 45);
  });
  plan.days.forEach((day, index) => {
    plan = updateDay(plan, day.id, { date: `2026-12-${String(5 + index).padStart(2, "0")}`, start: "08:00" });
  });
  const character = (name) => project.characters.find((item) => item.name === name && item.status !== "missing");
  [["LUCÍA", "Marta Pérez"], ["TONI", "Daniel Ruiz"]].forEach(([name, actor]) => {
    if (character(name)) project = setActor(project, character(name).id, actor);
  });
  const location = (name) => project.locations.find((item) => item.name.toUpperCase() === name && item.status !== "missing");
  if (location("SALÓN")) project = setLocationFields(project, location("SALÓN").id, { address: "Calle del Ejemplo 1, 2.º B", kind: "natural" });

  // La orden del día de cada jornada, rellena para que se vea completa en el ejemplo (H8).
  const days = plan.days;
  // Se cita a quien sale en las escenas del día, salvo a quien en todas ellas solo es una voz
  // fuera de plano (voiceOnlyIds, lo marca TRAMA): la madre al teléfono no va al rodaje.
  const castOf = (day) => {
    const dayScenes = day.items.map((item) => scenes.find((scene) => scene.id === item.sceneId)).filter(Boolean);
    const ids = [...new Set(dayScenes.flatMap((scene) => scene.characterIds ?? []))];
    return ids.filter((id) => !dayScenes.filter((scene) => scene.characterIds.includes(id)).every((scene) => (scene.voiceOnlyIds ?? []).includes(id)));
  };
  days.forEach((day, index) => {
    const indoor = index === 0;
    plan = updateCall(plan, day.id, {
      generalCall: "08:00", ready: "09:00", lunch: "14:00", wrap: "18:00",
      meetingPoint: indoor ? "Calle del Ejemplo 1 (portal)" : "Parking de la calle del Ejemplo",
      sunrise: "08:21", sunset: "17:52", weather: "Nublado, 9 °C",
      castCalls: Object.fromEntries(castOf(day).map((id) => [id, { pickup: "07:30", makeup: "08:00", ready: "09:00", end: "18:00" }])),
    });
    if (indoor) {
      plan = updateDay(plan, day.id, { notes: "1A (noche) y 3A (amanecer) se ruedan de día en el salón: ventanas tapadas con negros y luz artificial (interior oscurecido)." });
    }
  });
  project = setModuleData(project, "ORDEN", normalizePlan(plan));

  // Fichas de personaje de TRAMA, para que la pestaña Personajes no salga vacía (H8).
  const sheets = {};
  if (character("LUCÍA")) sheets[character("LUCÍA").id] = { age: "30", physical: "Pelo recogido, ropa de casa.", personality: "Directa, cansada de esperar.", goal: "Que Toni hable con su madre antes de mañana.", relations: "Pareja de Toni.", notes: "" };
  if (character("TONI")) sheets[character("TONI").id] = { age: "32", physical: "Camisa arrugada, no ha cenado.", personality: "Evita los conflictos.", goal: "Ganar tiempo.", relations: "Pareja de Lucía. Hijo de MADRE.", notes: "" };
  project = setModuleData(project, "BIBLIA", { sheets });

  return project;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  fs.writeFileSync(EXAMPLE_FILE, writeProjectFile(buildExample(), { app: "STUDIO" }));
  console.log(`Ejemplo escrito en ${EXAMPLE_FILE}`);
}
