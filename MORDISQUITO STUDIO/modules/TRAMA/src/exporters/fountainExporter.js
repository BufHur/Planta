import { needsInternalCode, sceneNumbering } from "../studioExport.js";
import { downloadText } from "./download.js";
import { printableBlocks } from "../printable.js";

// Exporta a Fountain (texto plano que abren Highland, Slugline, Beat, Fade In…).
// Portada con Title / Credit / Author; cada encabezado lleva su número de escena (#1A#).
// Lo que Fountain podría confundir (una acción que empieza por INT., un nombre sin mayúsculas…)
// se fuerza con los marcadores propios de Fountain: ! (acción), . (encabezado), @ (personaje), > (transición).

const SCENE_START = /^(INT|EXT|EST|INT\.?\s*\/\s*EXT|I\s*\/\s*E)[.\s]/i;
const SPECIAL_START = /^[@~=#>.!]/;

// Lo propio de TRAMA que no tiene sitio en Fountain va en una nota: [[TRAMA: día=2; secuencia=La cena; sigue]].
function tramaNote(parts) {
  return parts.length ? ` [[TRAMA: ${parts.join("; ")}]]` : "";
}
const clean = (value) => String(value ?? "").replace(/[;=\[\]]/g, " ").replace(/\s+/g, " ").trim();

// numbering: { mode, lock } — cómo se numera el guion (ver sceneNumbering); sin números, el encabezado va sin #número#.
export function blocksToFountain(allBlocks, title, author = "", numbering = {}) {
  const blocks = printableBlocks(allBlocks);
  const codes = sceneNumbering(blocks, numbering);
  const lines = [`Title: ${oneLine(title) || "Sin título"}`];
  if (oneLine(author)) {
    lines.push("Credit: Escrito por", `Author: ${oneLine(author)}`);
  }
  lines.push("", "");

  const out = [];
  let previousType = null;
  blocks.forEach((block, blockIndex) => {
    const text = String(block.text ?? "").replace(/\r/g, "").trim();
    if (!text) return;
    const inDialogue = ["character", "parenthetical", "dialogue"].includes(previousType);
    const continuesSpeech = (block.type === "parenthetical" || block.type === "dialogue") && inDialogue;
    if (out.length && !continuesSpeech) out.push("");
    switch (block.type) {
      case "scene-heading": {
        const heading = text.toUpperCase();
        const info = codes.get(block.id);
        const code = info?.label;
        const parts = [];
        if (clean(block.storyDay)) parts.push(`día=${clean(block.storyDay)}`);
        if (clean(block.sequenceTitle)) parts.push(`secuencia=${clean(block.sequenceTitle)}`);
        if (block.joinPrevious) parts.push("sigue");
        // El número interno (secuencia y letra), si lo que se enseña es otra cosa, para recuperarlo al importar.
        if (info && needsInternalCode(info)) parts.push(`codigo=${info.code}`);
        out.push(`${SCENE_START.test(heading) ? "" : "."}${heading}${tramaNote(parts)}${code ? ` #${code}#` : ""}`);
        break;
      }
      case "character": {
        const name = text.toUpperCase();
        // Un personaje sin diálogo detrás no sería personaje en Fountain: se marca para recuperarlo.
        const following = blocks.slice(blockIndex + 1).find((item) => String(item.text ?? "").trim());
        const alone = !following || !["dialogue", "parenthetical"].includes(following.type);
        out.push(`${alone || !/[A-ZÁÉÍÓÚÑÜ]/.test(name) || SPECIAL_START.test(name) ? "@" : ""}${name}${block.dual ? " ^" : ""}${alone ? tramaNote(["personaje"]) : ""}`);
        break;
      }
      case "parenthetical":
        out.push(text.startsWith("(") ? text : `(${text})`);
        break;
      case "dialogue":
        out.push(...text.split("\n").map((line) => line.trim() || " "));
        break;
      case "transition":
        out.push(`> ${text.toUpperCase().replace(/^>\s*/, "")}`);
        break;
      case "cast":
        out.push(`!${text.toUpperCase()}${tramaNote(["reparto"])}`);
        break;
      case "lyrics":
        out.push(...text.split("\n").map((line) => `~ ${line.trim()}`));
        break;
      case "shot":
        out.push(`!${text.toUpperCase()}${tramaNote(["plano"])}`);
        break;
      default: {
        // Acción: cada línea tal cual; se fuerza con ! si Fountain la tomaría por otra cosa.
        const paragraph = text.split("\n").map((line) => line.trimEnd());
        if (SCENE_START.test(paragraph[0]) || SPECIAL_START.test(paragraph[0])) paragraph[0] = `!${paragraph[0]}`;
        out.push(...paragraph);
      }
    }
    previousType = block.type;
  });
  return `${lines.join("\n")}${out.join("\n")}\n`;
}

export function downloadFountain(blocks, title, author = "", numbering = {}) {
  downloadText(blocksToFountain(blocks, title, author, numbering), `${title || "guion"}.fountain`, "text/plain");
}

function oneLine(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}
