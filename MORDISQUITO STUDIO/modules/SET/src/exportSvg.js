const SVG_NS = "http://www.w3.org/2000/svg";

// Rasterizing an SVG containing foreignObject taints the canvas in Chromium.
// Convert scene text to native SVG before PNG/JPG or print export.
export function prepareSvgForExport(svg) {
  const document = svg.ownerDocument;
  svg.querySelectorAll("image[data-export-href]").forEach((image) => {
    image.setAttribute("href", image.getAttribute("data-export-href"));
    image.removeAttribute("data-export-href");
  });
  const context = document.createElement("canvas").getContext("2d");
  svg.querySelectorAll("foreignObject").forEach((foreign, index) => {
    const content = foreign.querySelector(".canvas-text-content");
    if (!content) { foreign.remove(); return; }
    const width = Number(foreign.getAttribute("width"));
    const height = Number(foreign.getAttribute("height"));
    const x = Number(foreign.getAttribute("x"));
    const y = Number(foreign.getAttribute("y"));
    const fontSize = parseFloat(content.style.fontSize) || 24;
    const font = content.style.fontFamily || "Manrope";
    // Los nombres de estancia van en mayúsculas espaciadas, como en el lienzo.
    const roomName = content.classList.contains("is-room-name");
    const weight = roomName ? 600 : Number(content.style.fontWeight) || 400;
    context.font = `${weight} ${fontSize}px ${font}`;
    const lines = [];
    (roomName ? (content.textContent || "").toUpperCase() : content.textContent || "").split("\n").forEach((paragraph) => {
      let line = "";
      paragraph.split(/(\s+)/).forEach((word) => {
        if (line && context.measureText(line + word).width > width) {
          lines.push(line.trimEnd());
          line = word.trimStart();
        } else line += word;
      });
      lines.push(line);
    });
    const group = document.createElementNS(SVG_NS, "g");
    const clip = document.createElementNS(SVG_NS, "clipPath");
    clip.id = `export-text-${index}`;
    const rect = document.createElementNS(SVG_NS, "rect");
    Object.entries({ x, y, width, height }).forEach(([key, value]) => rect.setAttribute(key, value));
    clip.append(rect);
    group.append(clip);
    const text = document.createElementNS(SVG_NS, "text");
    const align = content.style.textAlign;
    const textX = align === "left" ? x : align === "right" ? x + width : x + width / 2;
    text.setAttribute("clip-path", `url(#${clip.id})`);
    text.style.cssText = `fill:${content.style.color || "#111111"};stroke:none;font-family:${font};font-size:${fontSize}px;letter-spacing:${roomName ? "0.18em" : "normal"};font-weight:${weight};opacity:${content.style.opacity || 1}`;
    text.setAttribute("text-anchor", align === "left" ? "start" : align === "right" ? "end" : "middle");
    const lineHeight = fontSize * 1.15;
    lines.forEach((line, lineIndex) => {
      const span = document.createElementNS(SVG_NS, "tspan");
      span.setAttribute("x", textX);
      span.setAttribute("y", y + (height - lines.length * lineHeight) / 2 + fontSize + lineIndex * lineHeight);
      span.textContent = line;
      text.append(span);
    });
    group.append(text);
    foreign.replaceWith(group);
  });
  svg.querySelectorAll(".image-crop-overlay, .graphic-draft, .graphic-draft-line, .drawing-path-editor, .wall-object.is-draft, .position-path-draft").forEach((element) => element.remove());
  svg.querySelectorAll(".type-image").forEach((group) => {
    const clip = group.querySelector("clipPath");
    if (clip) group.querySelector("image")?.setAttribute("clip-path", `url(#${clip.id})`);
  });
}
