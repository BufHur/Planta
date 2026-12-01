import { needsInternalCode, sceneNumbering } from "../studioExport.js";
import { downloadText } from "./download.js";
import { printableBlocks } from "../printable.js";

// Exporta a Final Draft (.fdx), que también abren Celtx, WriterDuet, Fade In y Arc Studio.
const FDX_TYPES = {
  "scene-heading": "Scene Heading",
  action: "Action",
  character: "Character",
  dialogue: "Dialogue",
  parenthetical: "Parenthetical",
  transition: "Transition",
  shot: "Shot",
  cast: "Cast List",
  lyrics: "Action", // Final Draft no tiene «letra»: va como acción y TRAMA la reconoce por TramaType
};

// numbering: { mode, lock } — cómo se numera el guion (ver sceneNumbering); sin números, el encabezado va sin Number.
export function blocksToFdx(allBlocks, title, author = "", numbering = {}) {
  const blocks = printableBlocks(allBlocks);
  const codes = sceneNumbering(blocks, numbering);
  const items = blocks
    .filter((block) => String(block.text ?? "").trim())
    .map((block) => {
      const type = FDX_TYPES[block.type] ?? "Action";
      const number = block.type === "scene-heading" && codes.get(block.id)?.label ? ` Number="${escapeXml(codes.get(block.id).label)}"` : "";
      // Lo propio de TRAMA (día de ficción, título de secuencia, «sigue») va en SceneProperties/TramaData.
      const parts = [];
      if (block.type === "scene-heading") {
        if (String(block.storyDay ?? "").trim()) parts.push(`día=${clean(block.storyDay)}`);
        if (String(block.sequenceTitle ?? "").trim()) parts.push(`secuencia=${clean(block.sequenceTitle)}`);
        if (block.joinPrevious) parts.push("sigue");
        // El número interno (secuencia y letra), si lo que se enseña es otra cosa, para recuperarlo al importar.
        const info = codes.get(block.id);
        if (info && needsInternalCode(info)) parts.push(`codigo=${info.code}`);
      }
      // En «Title» no va nada: otros programas lo usan como nombre de la escena. TRAMA no tiene un título aparte de la
      // escena (es el encabezado), así que va en un atributo propio que Final Draft y KIT Scenarist no enseñan.
      const shortTitle = block.type === "scene-heading" ? String(block.shortTitle ?? "").trim() : "";
      const attributes = `${shortTitle ? ` Title="${escapeXml(shortTitle)}"` : ""}${parts.length ? ` TramaData="${escapeXml(parts.join("; "))}"` : ""}`;
      const properties = attributes ? `\n      <SceneProperties${attributes}/>` : "";
      const own = block.type === "lyrics" ? ` TramaType="lyrics"` : "";
      return { block, xml: `    <Paragraph Type="${type}"${number}${own}>${properties}\n      <Text>${escapeXml(String(block.text).trim())}</Text>\n    </Paragraph>` };
    });

  // Cada personaje con lo que le sigue forma un grupo; el grupo del personaje marcado como doble se junta con
  // el anterior dentro de <DualDialogue>, como lo guarda Final Draft.
  const groups = [];
  items.forEach((item) => {
    const last = groups.at(-1);
    if (last?.speech && ["dialogue", "parenthetical"].includes(item.block.type)) last.items.push(item);
    else groups.push({ speech: item.block.type === "character", dual: item.block.type === "character" && Boolean(item.block.dual), items: [item] });
  });
  const merged = [];
  groups.forEach((group) => {
    const previous = merged.at(-1);
    if (group.dual && previous?.speech && !previous.paired) {
      previous.items.push(...group.items);
      previous.paired = true;
    } else merged.push({ ...group, paired: false });
  });
  const paragraphs = merged.map((group) => {
    const xml = group.items.map((item) => item.xml).join("\n");
    return group.paired ? `    <Paragraph>\n      <DualDialogue>\n${xml}\n      </DualDialogue>\n    </Paragraph>` : xml;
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

export function downloadFdx(blocks, title, author = "", numbering = {}) {
  downloadText(blocksToFdx(blocks, title, author, numbering), `${title || "guion"}.fdx`, "application/xml");
}

const clean = (value) => String(value ?? "").replace(/[;=]/g, " ").replace(/\s+/g, " ").trim();

function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
