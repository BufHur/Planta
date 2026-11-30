// Documentos previos al guion (Historia): idea, logline, sinopsis y tratamiento. Puro: no toca la pantalla.
// Formato de texto sencillo: párrafos separados por una línea en blanco, «# Título» para un título, **negrita** y *cursiva*.

export const STORY_DOCS = [
  { key: "idea", title: "Idea", hint: "Notas libres: de dónde viene la historia, qué quieres contar, imágenes sueltas." },
  { key: "logline", title: "Logline", hint: "La historia en una o dos frases: quién, qué quiere y qué se lo impide." },
  { key: "synopsis", title: "Sinopsis", hint: "La historia en una página, aproximadamente, de principio a fin." },
  { key: "treatment", title: "Tratamiento", hint: "La historia contada escena a escena, en prosa y en presente." },
];

export const LOGLINE_WORDS = [25, 50];
export const WORDS_PER_PAGE = 250; // una página de Courier 12 con párrafos

export function emptyStory() {
  return { idea: "", logline: "", synopsis: "", treatment: "", pdfInclude: ["logline", "synopsis", "treatment"] };
}

export function isEmptyStory(story) {
  return !story || STORY_DOCS.every((doc) => !String(story[doc.key] ?? "").trim());
}

// Lo que se lee de un archivo: solo textos y una lista de documentos válida.
export function sanitizeStory(raw) {
  const base = emptyStory();
  if (!raw || typeof raw !== "object") return base;
  const keys = STORY_DOCS.map((doc) => doc.key);
  STORY_DOCS.forEach((doc) => { base[doc.key] = typeof raw[doc.key] === "string" ? raw[doc.key] : ""; });
  base.pdfInclude = Array.isArray(raw.pdfInclude) ? raw.pdfInclude.filter((key, index, list) => keys.includes(key) && list.indexOf(key) === index) : base.pdfInclude;
  return base;
}

export function countWords(text) {
  return (String(text ?? "").replace(/[*#]/g, " ").match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? []).length;
}

// Páginas aproximadas (una decimal).
export function approxPages(words) {
  return Math.round((words / WORDS_PER_PAGE) * 10) / 10;
}

// Guía del logline: suave, nunca bloquea.
export function loglineGuide(words) {
  const [min, max] = LOGLINE_WORDS;
  if (!words) return `Suele tener entre ${min} y ${max} palabras.`;
  if (words < min) return `Suele tener entre ${min} y ${max} palabras: ahora tiene ${words}.`;
  if (words > max) return `Suele tener entre ${min} y ${max} palabras: ahora tiene ${words}; quizá se pueda ajustar.`;
  return `${words} palabras: dentro de lo habitual (${min} a ${max}).`;
}

// «Empezar el tratamiento desde la escaleta»: un título y un párrafo por escena. scenes: [{ label, title, summary }].
export function treatmentFromScenes(scenes) {
  return scenes
    .map((scene) => `# ${[scene.label, scene.title].filter(Boolean).join(" · ")}\n\n${String(scene.summary ?? "").trim()}`)
    .join("\n\n")
    .trim();
}

// Texto → bloques: [{ type: "heading" | "paragraph", text }].
export function parseBlocks(text) {
  return String(text ?? "")
    .replace(/\r\n?/g, "\n")
    .split(/\n{2,}/)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .flatMap((chunk) => {
      // Un título puede ir pegado a su párrafo: «# Título\nTexto».
      const lines = chunk.split("\n");
      const out = [];
      let paragraph = [];
      const flush = () => {
        if (paragraph.length) out.push({ type: "paragraph", text: paragraph.join(" ").replace(/\s+/g, " ").trim() });
        paragraph = [];
      };
      lines.forEach((line) => {
        const heading = line.match(/^#{1,3}\s+(.*)$/);
        if (heading) {
          flush();
          out.push({ type: "heading", text: heading[1].trim() });
        } else paragraph.push(line.trim());
      });
      flush();
      return out;
    });
}

// Un párrafo → trozos con su estilo: [{ text, bold, italic }].
export function parseInline(line) {
  const parts = [];
  const pattern = /\*\*(.+?)\*\*|\*(.+?)\*/g;
  let last = 0;
  let match;
  while ((match = pattern.exec(line))) {
    if (match.index > last) parts.push({ text: line.slice(last, match.index), bold: false, italic: false });
    parts.push(match[1] !== undefined ? { text: match[1], bold: true, italic: false } : { text: match[2], bold: false, italic: true });
    last = match.index + match[0].length;
  }
  if (last < line.length) parts.push({ text: line.slice(last), bold: false, italic: false });
  return parts.length ? parts : [{ text: "", bold: false, italic: false }];
}

// Envuelve los marcadores alrededor de una selección: ("hola mundo", 0, 4, "**") → "**hola** mundo".
export function wrapSelection(text, start, end, marker) {
  const before = text.slice(0, start);
  const picked = text.slice(start, end);
  const after = text.slice(end);
  if (picked.startsWith(marker) && picked.endsWith(marker) && picked.length >= marker.length * 2) {
    const inner = picked.slice(marker.length, picked.length - marker.length);
    return { text: before + inner + after, start, end: start + inner.length };
  }
  return { text: `${before}${marker}${picked}${marker}${after}`, start: start + marker.length, end: end + marker.length };
}

// Convierte la línea donde está el cursor en título («# ») o la deja como párrafo.
export function toggleHeading(text, position) {
  const lineStart = text.lastIndexOf("\n", Math.max(0, position - 1)) + 1;
  const lineEnd = text.indexOf("\n", position) < 0 ? text.length : text.indexOf("\n", position);
  const line = text.slice(lineStart, lineEnd);
  const next = /^#{1,3}\s/.test(line) ? line.replace(/^#{1,3}\s+/, "") : `# ${line}`;
  return { text: text.slice(0, lineStart) + next + text.slice(lineEnd), position: lineStart + next.length };
}
