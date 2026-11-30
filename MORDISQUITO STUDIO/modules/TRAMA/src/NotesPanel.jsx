import { useEffect, useRef } from "react";
import { Check, MapPin, Trash2 } from "lucide-react";
import { NOTE_COLORS } from "./notes.js";

// Pestaña «Notas»: lista de las notas del guion, con su color y su texto. Cada una lleva a su sitio, se marca como
// resuelta o se borra. Las notas no forman parte del guion: solo salen en el PDF si se pide.
export default function NotesPanel({
  notes,
  focusId,
  filter,
  includeInPdf,
  onFilter,
  onIncludeInPdf,
  onChange,
  onDelete,
  onGo,
  onAddForScene,
  onAddForLine,
}) {
  const open = notes.filter((note) => !note.resolved).length;
  const shown = notes.filter((note) => (filter === "open" ? !note.resolved : filter === "resolved" ? note.resolved : true));
  const focusRef = useRef(null);

  useEffect(() => {
    if (!focusId) return;
    const field = focusRef.current?.querySelector("textarea");
    field?.focus();
    focusRef.current?.scrollIntoView({ block: "nearest" });
  }, [focusId]);

  return (
    <div className="notes-panel">
      <div className="notes-head">
        <div className="notes-actions">
          <button className="quiet-button" onClick={onAddForLine} title="Nota pegada a la línea donde estás escribiendo">
            Nota en la línea
          </button>
          <button className="quiet-button" onClick={onAddForScene} title="Nota pegada a la escena donde estás">
            Nota en la escena
          </button>
        </div>
        <p className="notes-hint">
          Para pegar una nota a un fragmento: selecciónalo en el guion y pulsa Ctrl+Alt+N.
        </p>
        <div className="notes-filter" role="group" aria-label="Qué notas ver">
          {[["all", `Todas (${notes.length})`], ["open", `Pendientes (${open})`], ["resolved", `Resueltas (${notes.length - open})`]].map(([key, text]) => (
            <button key={key} className={filter === key ? "tool-tab active" : "tool-tab"} onClick={() => onFilter(key)}>
              {text}
            </button>
          ))}
        </div>
        <label className="notes-pdf">
          <input type="checkbox" checked={includeInPdf} onChange={(event) => onIncludeInPdf(event.target.checked)} />
          <span>Incluir las notas al final del PDF (con su página y su escena)</span>
        </label>
      </div>

      {notes.length === 0 && <p className="empty-note">Aún no hay notas. Sirven para apuntar dudas, cambios o comentarios sin tocar el guion.</p>}
      {notes.length > 0 && shown.length === 0 && <p className="empty-note">No hay notas en esta lista.</p>}

      <ol className="notes-list">
        {shown.map((note) => (
          <li
            key={note.id}
            ref={note.id === focusId ? focusRef : null}
            className={note.resolved ? "note resolved" : "note"}
            style={{ "--note-color": NOTE_COLORS.find((color) => color.key === note.color)?.css }}
          >
            <div className="note-meta">
              <span className="note-where">
                {note.place ? `${note.page ? `Pág. ${note.page}` : ""}${note.sceneLabel || note.sceneTitle ? ` · ${[note.sceneLabel && `ESC. ${note.sceneLabel}`, note.sceneTitle].filter(Boolean).join(" · ")}` : ""}` : "Sin sitio en el guion"}
              </span>
              <div className="note-colors" role="group" aria-label="Color de la nota">
                {NOTE_COLORS.map((color) => (
                  <button
                    key={color.key}
                    className={note.color === color.key ? "note-swatch active" : "note-swatch"}
                    style={{ background: color.css }}
                    title={color.label}
                    aria-label={color.label}
                    aria-pressed={note.color === color.key}
                    onClick={() => onChange(note.id, { color: color.key })}
                  />
                ))}
              </div>
            </div>
            {note.quote && <blockquote className="note-quote">«{note.quote}»</blockquote>}
            <textarea
              rows={3}
              value={note.body}
              placeholder="Escribe la nota"
              aria-label="Texto de la nota"
              onChange={(event) => onChange(note.id, { body: event.target.value })}
            />
            <div className="note-actions">
              <button className="quiet-button" onClick={() => onGo(note)} disabled={!note.place} title="Ir al guion, donde está la nota">
                <MapPin size={14} />
                Ir
              </button>
              <button className={note.resolved ? "quiet-button active" : "quiet-button"} onClick={() => onChange(note.id, { resolved: !note.resolved })} aria-pressed={note.resolved}>
                <Check size={14} />
                {note.resolved ? "Resuelta" : "Marcar como resuelta"}
              </button>
              <button className="icon-button" title="Borrar la nota" aria-label="Borrar la nota" onClick={() => onDelete(note.id)}>
                <Trash2 size={15} />
              </button>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
