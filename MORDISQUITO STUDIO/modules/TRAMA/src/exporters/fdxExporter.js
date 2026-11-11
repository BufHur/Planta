import { sceneNumbering } from "../studioExport.js";
import { downloadText } from "./download.js";

// Exporta a Final Draft (.fdx), que también abren Celtx, WriterDuet, Fade In y Arc Studio.
const FDX_TYPES = {
  "scene-heading": "Scene Heading",
  action: "Action",
  character: "Character",
  dialogue: "Dialogue",
  parenthetical: "Parenthetical",
  transition: "Transition",
  shot: "Shot",
};

export function blocksToFdx(blocks, title, author = "") {
  const codes = sceneNumbering(blocks);
  const paragraphs = blocks
    .filter((block) => String(block.text ?? "").trim())
    .map((block) => {
      const type = FDX_TYPES[block.type] ?? "Action";
      const number = block.type === "scene-heading" && codes.has(block.id) ? ` Number="${escapeXml(codes.get(block.id).code)}"` : "";
      // Lo propio de TRAMA (día de ficción, título de secuencia, «sigue») va en SceneProperties/Title.
      const parts = [];
      if (block.type === "scene-heading") {
        if (String(block.storyDay ?? "").trim()) parts.push(`día=${clean(block.storyDay)}`);
        if (String(block.sequenceTitle ?? "").trim()) parts.push(`secuencia=${clean(block.sequenceTitle)}`);
        if (block.joinPrevious) parts.push("sigue");
      }
      const properties = parts.length ? `\n      <SceneProperties Title="${escapeXml(`TRAMA: ${parts.join("; ")}`)}"/>` : "";
      return `    <Paragraph Type="${type}"${number}>${properties}\n      <Text>${escapeXml(String(block.text).trim())}</Text>\n    </Paragraph>`;
    });

  const titlePage = [
    `      <Paragraph Type="Title"><Text>${escapeXml(String(title ?? "").trim())}</Text></Paragraph>`,
    ...(String(author ?? "").trim()
      ? [
          `      <Paragraph Type="Credit"><Text>Escrito por</Text></Paragraph>`,
          `      <Paragraph Type="Author"><Text>${escapeXml(String(author).trim())}</Text></Paragraph>`,
        ]
      : []),
  ];

  return [
    `<?xml version="1.0" encoding="UTF-8" standalone="no" ?>`,
    `<FinalDraft DocumentType="Script" Template="No" Version="1">`,
    `  <Content>`,
    ...paragraphs,
    `  </Content>`,
    `  <TitlePage>`,
    `    <Content>`,
    ...titlePage,
    `    </Content>`,
    `  </TitlePage>`,
    `</FinalDraft>`,
    ``,
  ].join("\n");
}

export function downloadFdx(blocks, title, author = "") {
  downloadText(blocksToFdx(blocks, title, author), `${title || "guion"}.fdx`, "application/xml");
}

const clean = (value) => String(value ?? "").replace(/[;=]/g, " ").replace(/\s+/g, " ").trim();

function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
