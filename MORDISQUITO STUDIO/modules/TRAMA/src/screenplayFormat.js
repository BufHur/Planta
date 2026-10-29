export const SCREENPLAY_PAGE = {
  maxLines: 48,
  sceneHeadingGapLines: 3,
};

export function paginateBlocks(blocks) {
  const pages = [[]];
  let currentLines = 0;

  buildPaginationUnits(blocks).forEach((unit) => {
    const startsWithScene = unit.blocks[0]?.type === "scene-heading";
    const gapLines =
      startsWithScene && currentLines > 0 ? SCREENPLAY_PAGE.sceneHeadingGapLines : 0;
    const requiredLines = unit.lines + gapLines;

    if (currentLines > 0 && currentLines + requiredLines > SCREENPLAY_PAGE.maxLines) {
      pages.push([]);
      currentLines = 0;
    }

    pages[pages.length - 1].push(...unit.blocks);
    currentLines += unit.lines + (currentLines > 0 && startsWithScene ? gapLines : 0);
  });

  return pages;
}

export function buildPaginationUnits(blocks) {
  const units = [];
  let index = 0;

  while (index < blocks.length) {
    const block = blocks[index];

    if (block.type === "scene-heading") {
      const grouped = [block];
      const next = blocks[index + 1];
      if (next?.type === "action" && next.text.trim()) {
        grouped.push(next);
      }
      units.push(createUnit(grouped));
      index += grouped.length;
      continue;
    }

    if (block.type === "character") {
      const grouped = [block];
      let lookahead = index + 1;
      if (blocks[lookahead]?.type === "parenthetical") {
        grouped.push(blocks[lookahead]);
        lookahead += 1;
      }
      if (blocks[lookahead]?.type === "dialogue") {
        grouped.push(blocks[lookahead]);
        lookahead += 1;
      }
      units.push(createUnit(grouped));
      index = lookahead;
      continue;
    }

    units.push(createUnit([block]));
    index += 1;
  }

  return units;
}

export function estimateBlockLines(block) {
  const length = Math.max(block.text.length, 1);
  if (block.type === "dialogue") return Math.ceil(length / 34) + 1;
  if (block.type === "action") return Math.ceil(length / 58) + 1;
  if (block.type === "parenthetical") return Math.ceil(length / 28) + 1;
  return 2;
}

function createUnit(blocks) {
  return {
    blocks,
    lines: blocks.reduce((total, block) => total + estimateBlockLines(block), 0),
  };
}

