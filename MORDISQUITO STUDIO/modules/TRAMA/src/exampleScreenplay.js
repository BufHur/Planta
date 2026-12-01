// Guion de ejemplo que se abre en un clic: «La cena», la misma historia que el ejemplo de SET
// (Lucía y Toni cenan en un salón). Tres escenas cortas, a propósito, para enseñar de un vistazo
// lo que TRAMA hace: encabezados con INT./EXT. y momento del día, acción, diálogos con acotación,
// voz en off, transiciones, una localización que se repite (el salón) y secuencias numeradas.
import { createBlock } from "./screenplayRules.js";
import { newThreadId } from "./cards.js";

export const EXAMPLE_TITLE = "LA CENA";

export function createExampleScreenplay() {
  const heading = (text, sequenceTitle, storyDay, shortTitle) => ({ ...createBlock("scene-heading", text), sequence: "", letter: "", storyDay, ...(sequenceTitle ? { sequenceTitle } : {}), ...(shortTitle ? { shortTitle } : {}) });
  const action = (text) => createBlock("action", text);
  const character = (text) => createBlock("character", text);
  const dialogue = (text) => createBlock("dialogue", text);
  const parenthetical = (text) => createBlock("parenthetical", text);
  const transition = (text) => createBlock("transition", text);

  const blocks = [
    heading("INT. SALÓN - NOCHE", "La cena", "1", "Lucía espera"),
    action("Un salón pequeño. Una mesa para dos y una vela casi gastada. La ventana, entreabierta, deja entrar el ruido de la calle."),
    action("LUCÍA (30) cena despacio. TONI (32) no ha tocado su plato."),
    character("LUCÍA"),
    parenthetical("(sin mirarlo)"),
    dialogue("¿Vas a decírselo?"),
    action("Toni aparta la mirada. Juega con el tenedor."),
    character("LUCÍA"),
    dialogue("Mañana viene. Tienes hasta entonces."),
    character("TONI"),
    dialogue("No es tan fácil."),
    action("Lucía deja los cubiertos. Se levanta y camina hacia la ventana."),
    character("LUCÍA"),
    parenthetical("(de espaldas)"),
    dialogue("Nunca lo es."),
    transition("CORTE A:"),

    heading("INT./EXT. COCHE DE TONI - NOCHE", "", "1", "La llamada"),
    action("Toni conduce bajo la lluvia. En el retrovisor, la ventana del salón sigue encendida."),
    action("Suena el móvil. En la pantalla: MAMÁ. Toni duda y contesta."),
    character("MADRE (V.O.)"),
    dialogue("¿Ya se lo has dicho?"),
    character("TONI"),
    dialogue("Mañana, mamá."),
    action("Cuelga. Los limpiaparabrisas van y vienen."),
    transition("CORTE A:"),

    heading("INT. SALÓN - AMANECER", "", "2", "Alguien llama"),
    action("La vela, apagada. Dos platos sin recoger. Lucía duerme en el sofá, vestida. Alguien llama a la puerta."),
    character("LUCÍA"),
    parenthetical("(a sí misma)"),
    dialogue("Ya está aquí."),
    transition("CORTE A NEGRO:"),
  ];
  // Dos tramas con color (A «Lucía y Toni» en las escenas 1 y 3, B «La madre» en la 2) y la estructura de Tres actos, para que se vean
  // los colores en el mapa y en la lista y salga el carril de actos.
  const [first, second, third] = blocks.filter((block) => block.type === "scene-heading").map((block) => block.id);
  const threadA = { id: newThreadId(), name: "A · Lucía y Toni", color: "rojo" };
  const threadB = { id: newThreadId(), name: "B · La madre", color: "azul" };
  const card = (threadId) => ({ summary: "", status: "", threadId });
  const beat = (key, name, sceneId) => ({ id: `tres-actos:${key}`, template: "tres-actos", key, name, sceneId });
  return {
    title: EXAMPLE_TITLE,
    author: "",
    blocks,
    threads: [threadA, threadB],
    cards: { [first]: card(threadA.id), [second]: card(threadB.id), [third]: card(threadA.id) },
    structure: { template: "tres-actos", beats: [beat("planteamiento", "Planteamiento", first), beat("giro1", "Primer punto de giro", second), beat("giro2", "Segundo punto de giro", third), beat("desenlace", "Desenlace", third)] },
  };
}
