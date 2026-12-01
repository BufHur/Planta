import { useRef, useState } from "react";
import { Bold, FileDown, Heading, Italic } from "lucide-react";
import { STORY_DOCS, approxPages, countWords, loglineGuide, toggleHeading, wrapSelection } from "./storyDocs.js";

// Pestaña «Historia»: los documentos previos al guion. Texto sencillo: párrafos con una línea en blanco entre ellos,
// «# Título», **negrita** y *cursiva* (los botones ponen las marcas). Nada bloquea: las guías son solo avisos.
export default function StoryPanel({ story, scenesCount, onChange, onInclude, onStartTreatment, onExportPdf, watermark = "", onWatermark = () => {}, current: controlled, onCurrent, hideTabs = false }) {
  const [own, setOwn] = useState("idea");
  // El documento puede elegirse desde fuera (la lista del panel izquierdo de Historia); si no, lo elige ella misma.
  const current = controlled ?? own;
  const setCurrent = onCurrent ?? setOwn;
  const area = useRef(null);
  const entry = STORY_DOCS.find((item) => item.key === current);
  const text = story[current] ?? "";
  const words = countWords(text);
  const included = story.pdfInclude ?? [];

  function edit(transform) {
    const field = area.current;
    if (!field) return;
    const result = transform(field.value, field.selectionStart, field.selectionEnd);
    onChange(current, result.text);
    window.requestAnimationFrame(() => {
      field.focus();
      field.setSelectionRange(result.start ?? result.position, result.end ?? result.position);
    });
  }

  return (
    <div className="story-panel">
      <div className="story-tabs" role="tablist" aria-label="Documentos de la historia" hidden={hideTabs}>
        {STORY_DOCS.map((item) => (
          <button
            key={item.key}
            role="tab"
            aria-selected={current === item.key}
            className={current === item.key ? "tool-tab active" : "tool-tab"}
            onClick={() => setCurrent(item.key)}
          >
            {item.title}
            {(story[item.key] ?? "").trim() ? <span className="story-dot" aria-label="con texto" /> : null}
          </button>
        ))}
      </div>

      <p className="story-hint">{entry.hint}</p>

      <div className="story-toolbar" role="toolbar" aria-label="Formato del texto">
        <button className="quiet-button" title="Negrita (pone ** alrededor de lo seleccionado)" onMouseDown={(event) => event.preventDefault()} onClick={() => edit((value, start, end) => wrapSelection(value, start, end, "**"))}>
          <Bold size={14} />
        </button>
        <button className="quiet-button" title="Cursiva (pone * alrededor de lo seleccionado)" onMouseDown={(event) => event.preventDefault()} onClick={() => edit((value, start, end) => wrapSelection(value, start, end, "*"))}>
          <Italic size={14} />
        </button>
        <button className="quiet-button" title="Convertir la línea en título (o quitarlo)" onMouseDown={(event) => event.preventDefault()} onClick={() => edit((value, start) => toggleHeading(value, start))}>
          <Heading size={14} />
          Título
        </button>
        <span className="story-count" aria-live="polite">
          {words} {words === 1 ? "palabra" : "palabras"} · ~{approxPages(words).toLocaleString("es-ES")} {approxPages(words) === 1 ? "página" : "páginas"}
        </span>
      </div>

      {current === "logline" && <p className="story-guide">{loglineGuide(words)}</p>}

      {current === "treatment" && !text.trim() && scenesCount > 0 && (
        <div className="story-start">
          <button className="quiet-button" onClick={onStartTreatment}>
            Empezar el tratamiento desde la escaleta
          </button>
          <small>Crea un párrafo por escena, con su encabezado y su resumen, para que lo desarrolles. No se sincroniza después.</small>
        </div>
      )}

      <textarea
        ref={area}
        className="story-text"
        value={text}
        rows={current === "logline" ? 4 : 18}
        placeholder={`Escribe aquí: ${entry.title.toLowerCase()}`}
        aria-label={entry.title}
        spellCheck
        onChange={(event) => onChange(current, event.target.value)}
      />

      <fieldset className="story-pdf">
        <legend>PDF de la historia</legend>
        <p>Lleva la portada del guion y los documentos que marques, en Courier como el guion.</p>
        <div className="story-pdf-docs">
          {STORY_DOCS.map((item) => (
            <label key={item.key}>
              <input
                type="checkbox"
                checked={included.includes(item.key)}
                onChange={(event) => onInclude(event.target.checked ? [...included.filter((key) => key !== item.key), item.key] : included.filter((key) => key !== item.key))}
              />
              <span>{item.title}</span>
            </label>
          ))}
        </div>
        <label className="story-watermark">
          <span>Marca de agua (opcional)</span>
          <input value={watermark} maxLength={80} placeholder="Copia para Festival de Málaga · Ana Gil" onChange={(event) => onWatermark(event.target.value)} />
        </label>
        <button className="quiet-button" onClick={onExportPdf}>
          <FileDown size={15} />
          Exportar PDF de la historia
        </button>
      </fieldset>
    </div>
  );
}
