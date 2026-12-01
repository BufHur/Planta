import { createBlock, normalizeTextForType } from "./screenplayRules.js";

// Guiones escritos en otras herramientas, convertidos en bloques de TRAMA.
// - .fdx: Final Draft (también lo exportan Celtx, WriterDuet, Fade In, Arc Studio…).
// - .fountain: texto plano con la convención Fountain (Highland, Slugline, Beat…).
// Devuelven { title, blocks }. Lo que no es guion (notas, sinopsis, secciones) se descarta.

const FDX_TYPES = {
  "scene heading": "scene-heading",
  action: "action",
  general: "action",
  character: "character",
  dialogue: "dialogue",
  parenthetical: "parenthetical",
  transition: "transition",
  shot: "shot",
  "cast list": "cast",
};

// Datos propios de TRAMA que viajan en una nota (Fountain: [[TRAMA: día=2; secuencia=La cena; sigue]]) o en
// SceneProperties/TramaData (.fdx; antes en Title): día de ficción, título de la secuencia, «sigue la anterior», plano y
// personaje sin diálogo. Otras herramientas ignoran la nota.
export function parseTramaMeta(raw) {
  const meta = {};
  String(raw ?? "").replace(/^\s*TRAMA\s*:\s*/i, "").split(";").forEach((part) => {
    const [key, ...rest] = part.split("=");
    const name = key.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (!name) return;
    meta[name] = rest.length ? rest.join("=").trim() : true;
  });
  return meta;
}

// Código de escena «7C» → secuencia 7, letra C; más lo que trae la nota de TRAMA.
function sceneFields(code, meta, shortTitle = "") {
  const fields = {};
  const match = String(code ?? "").trim().match(/^(\d+)([A-Za-z]*)$/);
  if (match) {
    fields.sequence = match[1];
    fields.letter = match[2].toUpperCase();
  }
  // El número interno que guardó TRAMA, cuando lo que se enseñaba era otro (p. ej. «2» o «2A» para la 2B).
  const internal = typeof meta?.codigo === "string" ? meta.codigo.trim().match(/^(\d+)([A-Za-z]+)$/) : null;
  if (internal) {
    fields.sequence = internal[1];
    fields.letter = internal[2].toUpperCase();
  }
  if (meta?.dia) fields.storyDay = String(meta.dia);
  if (meta?.secuencia) fields.sequenceTitle = String(meta.secuencia);
  if (meta?.sigue) fields.joinPrevious = true;
  if (shortTitle) fields.shortTitle = shortTitle;
  return fields;
}

export function parseFdx(xml) {
  const text = String(xml ?? "");
  if (!/<FinalDraft[\s>]/i.test(text)) throw new Error("El archivo no parece un guion de Final Draft (.fdx).");
  const raw = text.match(/<Content>([\s\S]*?)<\/Content>/i)?.[1] ?? text;
  // Diálogo doble: los dos grupos van dentro de <DualDialogue>, que envuelve a un párrafo sin tipo. Se abre el
  // envoltorio y se marca el personaje del segundo grupo.
  const content = raw.replace(/<Paragraph\b[^>]*>\s*<DualDialogue\b[^>]*>([\s\S]*?)<\/DualDialogue>\s*<\/Paragraph>/gi, (all, inner) => {
    let characters = 0;
    return inner.replace(/<Paragraph\b([^>]*\bType="Character"[^>]*)>/gi, (open, attrs) => (++characters === 2 ? `<Paragraph ${attrs} Dual="Yes">` : open));
  });
  const blocks = [];
  for (const match of content.matchAll(/<Paragraph\b([^>]*)>([\s\S]*?)<\/Paragraph>/gi)) {
    let type = FDX_TYPES[(match[1].match(/\bType="([^"]*)"/i)?.[1] ?? "").toLowerCase()];
    if (!type) continue;
    if (type === "action" && /\bTramaType="lyrics"/i.test(match[1])) type = "lyrics";
    const value = [...match[2].matchAll(/<Text\b[^>]*>([\s\S]*?)<\/Text>/gi)].map((part) => decodeXml(part[1])).join("");
    if (!value.trim()) continue;
    const block = createBlock(type, normalizeTextForType(type, value));
    if (type === "character" && /\bDual="Yes"/i.test(match[1])) block.dual = true;
    if (type === "scene-heading") {
      const code = match[1].match(/\bNumber="([^"]*)"/i)?.[1] ?? "";
      // Lo propio de TRAMA: atributo TramaData; los .fdx antiguos lo traían en Title como «TRAMA: …». Un Title normal de
      // otro programa es el nombre de la escena y TRAMA no tiene dónde guardarlo (el título es el encabezado): se ignora.
      const data = match[2].match(/<SceneProperties\b[^>]*\bTramaData="([^"]*)"/i)?.[1];
      const title = match[2].match(/<SceneProperties\b[^>]*\bTitle="([^"]*)"/i)?.[1];
      const meta = data ? parseTramaMeta(decodeXml(data)) : title && /^\s*TRAMA\s*:/i.test(decodeXml(title)) ? parseTramaMeta(decodeXml(title)) : null;
      // Un Title normal (el de otro programa, o el nuestro) es el título corto de la escena.
      const plainTitle = title && !/^\s*TRAMA\s*:/i.test(decodeXml(title)) ? decodeXml(title).replace(/\s+/g, " ").trim() : "";
      Object.assign(block, sceneFields(decodeXml(code), meta, plainTitle));
    }
    blocks.push(block);
  }
  const { title, author } = fdxTitlePage(text);
  return { title, author, blocks };
}

// Portada de Final Draft: párrafos de <TitlePage>. El título y el autor se reconocen por el tipo
// del párrafo (Title, Author) y, si no lo traen, por «Written by / Escrito por» y el texto que le sigue.
function fdxTitlePage(xml) {
  const page = xml.match(/<TitlePage>([\s\S]*?)<\/TitlePage>/i)?.[1] ?? "";
  const items = [...page.matchAll(/<Paragraph\b([^>]*)>([\s\S]*?)<\/Paragraph>/gi)]
    .map((match) => ({
      type: match[1].match(/\bType="([^"]*)"/i)?.[1] ?? "",
      value: [...match[2].matchAll(/<Text\b[^>]*>([\s\S]*?)<\/Text>/gi)].map((part) => decodeXml(part[1])).join("").trim(),
    }))
    .filter((item) => item.value);
  const isCredit = (value) => /^(written by|escrito por|guion de|by|por|de)$/i.test(value.replace(/[:.]/g, "").trim());
  const byType = (pattern) => items.find((item) => pattern.test(item.type));
  const creditAt = items.findIndex((item) => isCredit(item.value));
  const title = (byType(/^title$/i) ?? items.find((item) => !isCredit(item.value)))?.value ?? "";
  const author = (byType(/^(author|writer)s?$/i) ?? (creditAt !== -1 ? items[creditAt + 1] : null))?.value ?? "";
  return { title, author };
}

const SCENE_START = /^(INT|EXT|EST|INT\.?\/EXT|I\/E)[.\s]/i;
const TRANSITION = /^[A-ZÁÉÍÓÚÑ\s]+(TO|A):$/;

export function parseFountain(source) {
  let text = String(source ?? "").replace(/\r\n?/g, "\n").replace(/^﻿/, "");
  // La nota de TRAMA se guarda al final de su línea antes de quitar las notas, para leerla después.
  text = text.replace(/[ \t]*\[\[\s*TRAMA\s*:\s*([^\]]*?)\s*\]\]([^\n]*)/g, (all, meta, rest) => `${rest} ⟦${meta}⟧`);
  text = text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\[\[[\s\S]*?\]\]/g, "");
  const { title, author, body } = splitTitlePage(text);
  const lines = body.split("\n");
  const blocks = [];
  const add = (type, value) => {
    let meta = null;
    let rest = value.replace(/\s*⟦([^⟧]*)⟧\s*$/, (all, raw) => {
      meta = parseTramaMeta(raw);
      return "";
    });
    let code = "";
    if (type === "scene-heading") {
      rest = rest.replace(/\s+#([^#]+)#\s*$/, (all, found) => {
        code = found;
        return "";
      });
    }
    const clean = rest.replace(/\*+|_+/g, "").trim();
    if (!clean) return;
    const finalType = type === "action" && meta?.plano ? "shot" : type === "action" && meta?.reparto ? "cast" : type;
    const block = createBlock(finalType, normalizeTextForType(finalType, clean));
    if (type === "scene-heading") Object.assign(block, sceneFields(code, meta));
    blocks.push(block);
  };
  let index = 0;
  while (index < lines.length) {
    const line = lines[index].trim();
    const before = index === 0 || !lines[index - 1].trim();
    const next = lines[index + 1]?.trim() ?? "";
    if (!line || line.startsWith("#") || line.startsWith("=")) {
      index += 1;
      continue;
    }
    if (before && (line.startsWith(".") && !line.startsWith("..") || SCENE_START.test(line))) {
      add("scene-heading", line.replace(/^\./, ""));
      index += 1;
      continue;
    }
    if (before && /⟦[^⟧]*\bpersonaje\b[^⟧]*⟧\s*$/.test(line)) {
      add("character", line.replace(/^@/, "").replace(/\s*\^\s*(?=⟦)/, " "));
      index += 1;
      continue;
    }
    if (before && !next && (line.startsWith(">") && !line.endsWith("<") || TRANSITION.test(line))) {
      add("transition", line.replace(/^>/, ""));
      index += 1;
      continue;
    }
    const forcedCharacter = line.startsWith("@");
    // «^» al final del nombre: diálogo doble (habla a la vez que el personaje anterior).
    const dual = /\^\s*(?:⟦[^⟧]*⟧)?\s*$/.test(line);
    const name = line.replace(/^@/, "").replace(/\s*\^\s*(?=⟦|$)/, "");
    if (before && next && (forcedCharacter || (name === name.toUpperCase() && /[A-ZÁÉÍÓÚÑ]/.test(name)))) {
      add("character", name);
      if (dual && blocks.at(-1)?.type === "character") blocks.at(-1).dual = true;
      index += 1;
      while (index < lines.length && lines[index].trim()) {
        const speech = lines[index].trim();
        add(speech.startsWith("(") && speech.endsWith(")") ? "parenthetical" : "dialogue", speech);
        index += 1;
      }
      continue;
    }
    const paragraph = [];
    while (index < lines.length && lines[index].trim()) {
      paragraph.push(lines[index].trim().replace(/^!/, ""));
      index += 1;
    }
    // «~ letra»: una canción en Fountain.
    const lyric = paragraph.length > 0 && paragraph.every((item) => item.startsWith("~"));
    add(lyric ? "lyrics" : "action", paragraph.map((item) => (lyric ? item.replace(/^~\s*/, "") : item)).join(" "));
  }
  return { title, author, blocks: mergeDialogue(blocks) };
}

// En Fountain un diálogo de varias líneas llega partido: se une en un solo bloque.
function mergeDialogue(blocks) {
  return blocks.reduce((result, block) => {
    const last = result.at(-1);
    if (last?.type === "dialogue" && block.type === "dialogue") last.text = `${last.text} ${block.text}`;
    else result.push(block);
    return result;
  }, []);
}

function splitTitlePage(text) {
  const firstBreak = text.indexOf("\n\n");
  const head = firstBreak === -1 ? text : text.slice(0, firstBreak);
  if (!/^\s*Title\s*:/im.test(head) || !/^[A-Za-z ]+:/.test(head.trim())) return { title: "", author: "", body: text };
  // Un campo de la portada puede seguir en las líneas con sangría que le siguen.
  const field = (name) => head
    .match(new RegExp(`^\\s*(?:${name})\\s*:\\s*(.*(?:\\n[ \\t]+.*)*)`, "im"))?.[1]
    .replace(/\s+/g, " ").replace(/[*_]/g, "").trim() ?? "";
  return { title: field("Title"), author: field("Authors?|Writers?"), body: firstBreak === -1 ? "" : text.slice(firstBreak + 2) };
}

function decodeXml(value) {
  return String(value)
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(Number.parseInt(code, 16)))
    .replace(/&amp;/g, "&");
}

// Elige el importador por la extensión del archivo.
export function importScreenplay(fileName, text) {
  const name = String(fileName ?? "").toLowerCase();
  const result = name.endsWith(".fdx") ? parseFdx(text) : parseFountain(text);
  if (!result.blocks.length) throw new Error("No se ha encontrado ningún guion en el archivo.");
  return { ...result, title: result.title || String(fileName ?? "").replace(/\.[^.]+$/, ""), author: result.author ?? "" };
}
