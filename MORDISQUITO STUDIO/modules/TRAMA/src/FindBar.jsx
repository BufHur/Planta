import { useEffect, useRef } from "react";
import { ChevronDown, ChevronUp, X } from "lucide-react";

// Barra de «Buscar y reemplazar» (Ctrl+F / Ctrl+H). La búsqueda recorre todo el guion; las coincidencias se
// marcan en la página sin quitar el foco de esta barra, así que Intro / Mayús+Intro pasan a la siguiente / anterior.
export default function FindBar({ find, total, onChange, onStep, onReplace, onReplaceAll, onClose, focusToken }) {
  const searchRef = useRef(null);
  useEffect(() => {
    searchRef.current?.focus();
    searchRef.current?.select();
  }, [focusToken]);

  const position = total ? `${Math.min(find.index, total - 1) + 1} de ${total}` : find.query ? "Sin resultados" : "";

  return (
    <div className="find-bar" role="search" aria-label="Buscar y reemplazar">
      <div className="find-row">
        <input
          ref={searchRef}
          className="find-input"
          value={find.query}
          placeholder="Buscar en el guion"
          aria-label="Buscar"
          onChange={(event) => onChange({ query: event.target.value, index: 0 })}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              onStep(event.shiftKey ? -1 : 1);
            }
            if (event.key === "Escape") onClose();
          }}
        />
        <span className="find-count" aria-live="polite">{position}</span>
        <button className="icon-button" title="Anterior (Mayús+Intro)" onClick={() => onStep(-1)} disabled={!total}>
          <ChevronUp size={16} />
        </button>
        <button className="icon-button" title="Siguiente (Intro)" onClick={() => onStep(1)} disabled={!total}>
          <ChevronDown size={16} />
        </button>
        <label className="find-check">
          <input type="checkbox" checked={find.matchCase} onChange={(event) => onChange({ matchCase: event.target.checked, index: 0 })} />
          <span>Distinguir mayúsculas</span>
        </label>
        <button className="icon-button" title="Cerrar (Esc)" onClick={onClose}>
          <X size={16} />
        </button>
      </div>
      <div className="find-row">
        <input
          className="find-input"
          value={find.replacement}
          placeholder="Reemplazar por"
          aria-label="Reemplazar por"
          onChange={(event) => onChange({ replacement: event.target.value })}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              onReplace();
            }
            if (event.key === "Escape") onClose();
          }}
        />
        <button className="quiet-button" onClick={onReplace} disabled={!total}>Reemplazar</button>
        <button className="quiet-button" onClick={onReplaceAll} disabled={!total}>Reemplazar todo{total ? ` (${total})` : ""}</button>
      </div>
    </div>
  );
}
