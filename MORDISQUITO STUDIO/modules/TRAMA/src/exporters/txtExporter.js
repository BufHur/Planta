const INDENT = {
  "scene-heading": "",
  action: "",
  character: "                    ",
  dialogue: "          ",
  parenthetical: "               ",
  transition: "                              ",
  shot: "",
  cast: "",
  lyrics: "          ",
};

import { printableBlocks } from "../printable.js";

function wrapLine(text, width) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  words.forEach((word) => {
    const next = line ? `${line} ${word}` : word;
    if (next.length > width && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  });
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

export function blocksToText(allBlocks, title, author = "") {
  const blocks = printableBlocks(allBlocks);
  const lines = [
    title.toUpperCase(),
    ...(String(author).trim() ? [`por ${String(author).trim()}`] : []),
    "",
    "",
  ];

  blocks.forEach((block) => {
    const indent = INDENT[block.type] || "";
    const width = block.type === "dialogue" ? 38 : 62;
    const wrapped = wrapLine(block.text, width);
    wrapped.forEach((line) => lines.push(`${indent}${line}`));
    lines.push("");
  });

  return lines.join("\r\n");
}

export function downloadTxt(blocks, title, author = "") {
  const text = blocksToText(blocks, title, author);
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${title || "guion"}.txt`;
  anchor.click();
  URL.revokeObjectURL(url);
}
