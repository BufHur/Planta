import { useEffect, useRef } from "react";
import { Check, Trash2 } from "lucide-react";
import { NOTE_COLORS, NOTE_KINDS, noteCss, noteKindLabel } from "./notes.js";

// Notas en el margen derecho de la página, a la altura de su fragmento, como los comentarios de un procesador de texto.
// Cerrada: el color y el texto recortado. Abierta (clic): se escribe y se corrige ahí mismo; Enter o clic fuera la
// guardan, Esc la cierra (y si está vacía, la quita).
export const NOTE_HEIGHT = { closed: 56, open: 168 };

export default function MarginNotes({ items, activeId, focusId, onOpen, onClose, onChange, onDelete }) {
  return (
    <div className="margin-notes" aria-label="Notas de esta página">
      {items.map(({ note, top }) => (
        <MarginNote
          key={note.id}
          note={note}
          top={top}
          open={note.id === activeId}
          focus={note.id === focusId}
          onOpen={() => onOpen(note.id)}
          onClose={() => onClose(note.id)}
          onChange={(patch, options) => onChange(note.id, patch, options)}
          onDelete={() => onDelete(note.id)}
        />
      ))}
    </div>
  );
}

function MarginNote({ note, top, open, focus, onOpen, onClose, onChange, onDelete }) {
  const area = useRef(null);
  const color = noteCss(note);

  useEffect(() => {
    if (open && focus) {
      area.current?.focus();
      const length = area.current?.value.length ?? 0;
      area.current?.setSelectionRange(length, length);
    }
  }, [open, focus]);

  return (
    <div
      className={`margin-note${open ? " open" : ""}${note.resolved ? " resolved" : ""}`}
      style={{ top, "--note-color": color }}
      data-note-id={note.id}
    >
      {!open ? (
        <button className="margin-note-summary" onClick={onOpen} title={note.body || "Nota vacía"}>
          <span className="margin-note-who">{[note.author, noteKindLabel(note.kind)].filter(Boolean).join(" · ")}</span>
          {note.quote && <span className="margin-note-quote">«{note.quote}»</span>}
          <span>{note.body || "Nota vacía"}</span>
        </button>
      ) : (
        <>
          {note.quote && <div className="margin-note-quote">«{note.quote}»</div>}
          <div className="margin-note-who-edit">
            <input value={note.author ?? ""} placeholder="Autor" aria-label="Autor de la nota" maxLength={60} onChange={(event) => onChange({ author: event.target.value }, { history: false })} onKeyDown={(event) => event.key === "Enter" && (event.preventDefault(), event.currentTarget.blur())} />
            <select value={note.kind ?? "propia"} aria-label="Tipo de nota" onChange={(event) => onChange({ kind: event.target.value })}>
              {NOTE_KINDS.map((kind) => <option key={kind.key} value={kind.key}>{kind.label}</option>)}
            </select>
          </div>
          <textarea
            ref={area}
            rows={3}
            value={note.body}
            placeholder="Escribe la nota"
            aria-label="Texto de la nota"
            onChange={(event) => onChange({ body: event.target.value }, { history: false })}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                onClose();
              }
              if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                onClose();
              }
            }}
          />
          <div className="margin-note-actions">
            <div className="note-colors" role="group" aria-label="Color de la nota">
              {NOTE_COLORS.map((item) => (
                <button
                  key={item.key}
                  className={note.color === item.key ? "note-swatch active" : "note-swatch"}
                  style={{ background: item.css }}
                  title={item.label}
                  aria-label={item.label}
                  aria-pressed={note.color === item.key}
                  onClick={() => onChange({ color: item.key })}
                />
              ))}
            </div>
            <button className={note.resolved ? "quiet-button active" : "quiet-button"} onClick={() => onChange({ resolved: !note.resolved })} aria-pressed={note.resolved}>
              <Check size={13} />
              {note.resolved ? "Resuelta" : "Resolver"}
            </button>
            <button className="icon-button" title="Borrar la nota" aria-label="Borrar la nota" onClick={onDelete}>
              <Trash2 size={14} />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
