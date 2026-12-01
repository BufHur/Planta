// Cabecera y pie comunes de los PDF de MORDISQUITO STUDIO (ver design-system/README.md):
// - cabecera: obra · productora · documento, con el logo de la productora si existe;
// - pie: dirección · fecha · página «n / N».
// Solo tinta y grises, para que se lea impreso en blanco y negro. Se dibuja al final, sobre
// todas las páginas ya hechas.

const INK = [17, 17, 17];
const MUTED = [111, 111, 111];
const LINE = [212, 203, 192];

const today = () => new Date().toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" });

// Formato de imagen que entiende jsPDF a partir de un data URL («data:image/png;…» → «PNG»).
const imageFormat = (dataUrl) => (String(dataUrl).match(/^data:image\/(png|jpe?g|webp)/i)?.[1] ?? "").toUpperCase().replace("JPG", "JPEG");

export function drawFrame(doc, project, documentName, { margin = 12, note = "" } = {}) {
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const { work } = project;
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    // Cabecera
    let right = width - margin;
    const format = work.logo && imageFormat(work.logo);
    if (format) {
      try {
        doc.addImage(work.logo, format, right - 14, 2.2, 14, 5.6, undefined, "FAST");
        right -= 17;
      } catch {
        // Un logo que jsPDF no entiende no debe impedir el PDF.
      }
    }
    doc.setFont("helvetica", "bold").setFontSize(7.5).setTextColor(...INK);
    const title = work.title || "Sin título";
    doc.text(title, margin, 6.5);
    if (work.production) {
      // El título se dibuja en negrita: se mide en negrita (aún está activa) antes de pasar a la letra normal.
      const titleWidth = doc.getTextWidth(title);
      doc.setFont("helvetica", "normal").setTextColor(...MUTED);
      doc.text(` · ${work.production}`, margin + titleWidth, 6.5);
    }
    doc.setFont("helvetica", "bold").setTextColor(...INK).text(documentName.toUpperCase(), right, 6.5, { align: "right" });
    doc.setDrawColor(...LINE).setLineWidth(0.2).line(margin, 8.2, width - margin, 8.2);
    // Pie
    doc.setFont("helvetica", "normal").setFontSize(7).setTextColor(...MUTED);
    if (note) doc.text(note, margin, height - 9.5, { maxWidth: width - 2 * margin });
    doc.text([work.direction && `Dirección: ${work.direction}`, today()].filter(Boolean).join(" · "), margin, height - 5.5);
    doc.text(`${page} / ${pages}`, width - margin, height - 5.5, { align: "right" });
  }
}
