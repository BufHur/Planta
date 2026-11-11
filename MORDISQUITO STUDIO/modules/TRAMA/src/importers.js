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
};

export function parseFdx(xml) {
  const text = String(xml ?? "");
  if (!/<FinalDraft[\s>]/i.test(text)) throw new Error("El archivo no parece un guion de Final Draft (.fdx).");
  const content = text.match(/<Content>([\s\S]*?)<\/Content>/i)?.[1] ?? text;
  const blocks = [];
  for (const match of content.matchAll(/<Paragraph\b([^>]*)>([\s\S]*?)<\/Paragraph>/gi)) {
    const type = FDX_TYPES[(match[1].match(/\bType="([^"]*)"/i)?.[1] ?? "").toLowerCase()];
    if (!type) continue;
    const value = [...match[2].matchAll(/<Text\b[^>]*>([\s\S]*?)<\/Text>/gi)].map((part) => decodeXml(part[1])).join("");
    if (!value.trim()) continue;
    blocks.push(createBlock(type, normalizeTextForType(type, value)));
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
  text = text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\[\[[\s\S]*?\]\]/g, "");
  const { title, author, body } = splitTitlePage(text);
  const lines = body.split("\n");
  const blocks = [];
  const add = (type, value) => {
    const clean = value.replace(/\*+|_+/g, "").trim();
    if (clean) blocks.push(createBlock(type, normalizeTextForType(type, clean)));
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
      add("scene-heading", line.replace(/^\./, "").replace(/\s+#[^#]+#\s*$/, ""));
      index += 1;
      continue;
    }
    if (before && !next && (line.startsWith(">") && !line.endsWith("<") || TRANSITION.test(line))) {
      add("transition", line.replace(/^>/, ""));
      index += 1;
      continue;
    }
    const forcedCharacter = line.startsWith("@");
    const name = line.replace(/^@/, "").replace(/\s*\^$/, "");
    if (before && next && (forcedCharacter || (name === name.toUpperCase() && /[A-ZÁÉÍÓÚÑ]/.test(name)))) {
      add("character", name);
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
    add("action", paragraph.join(" "));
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
