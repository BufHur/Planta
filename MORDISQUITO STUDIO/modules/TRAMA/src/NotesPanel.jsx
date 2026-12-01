import { Check, MapPin } from "lucide-react";
import { useState } from "react";
import { NOTE_KINDS, noteCss, noteKindLabel } from "./notes.js";

// Pestaña «Notas»: el índice de las notas del guion. Las notas se escriben y se corrigen en el margen de la página;
// aquí se ven todas juntas, se marcan como resueltas y cada una lleva a su sitio.
export default function NotesPanel({ notes, filter, includeInPdf, onFilter, onIncludeInPdf, onResolve, onGo, onAddForScene, onAddForLine }) {
  const open = notes.filter((note) => !note.resolved).length;
  const [kind, setKind] = useState("all");
  const byKind = notes.filter((note) => kind === "all" || (note.kind ?? "propia") === kind);
  const shown = byKind.filter((note) => (filter === "open" ? !note.resolved : filter === "resolved" ? note.resolved : true));

  return (
    <div className="notes-panel">
      <div className="notes-head">
        <p className="notes-hint">
          Las notas se escriben en el margen de la página: selecciona un fragmento y pulsa Ctrl+Alt+N. Aquí las ves todas y saltas a cada una.
        </p>
        <div className="notes-actions">
          <button className="quiet-button" onClick={onAddForLine} title="Nota pegada a la línea donde estás escribiendo, en el margen de la página">
            Nota en la línea
          </button>
          <button className="quiet-button" onClick={onAddForScene} title="Nota pegada a la escena donde estás, en el margen de la página">
            Nota en la escena
          </button>
        </div>
        <div className="notes-filter" role="group" aria-label="Qué notas ver">
          {[["all", `Todas (${notes.length})`], ["open", `Pendientes (${open})`], ["resolved", `Resueltas (${notes.length - open})`]].map(([key, text]) => (
            <button key={key} className={filter === key ? "tool-tab active" : "tool-tab"} onClick={() => onFilter(key)}>
              {text}
            </button>
          ))}
        </div>
        <label className="notes-kind">
          <span>De quién</span>
          <select value={kind} onChange={(event) => setKind(event.target.value)} aria-label="Ver las notas por tipo">
            <option value="all">Todas</option>
            {NOTE_KINDS.map((item) => <option key={item.key} value={item.key}>{item.label} ({notes.filter((note) => (note.kind ?? "propia") === item.key).length})</option>)}
          </select>
        </label>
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
            className={note.resolved ? "note resolved index" : "note index"}
            style={{ "--note-color": noteCss(note) }}
          >
            <div className="note-meta">
              <span className={note.kind === "profesor" ? "note-who profesor" : "note-who"}>{[note.author, noteKindLabel(note.kind)].filter(Boolean).join(" · ")}</span>
              <span className="note-where">
                {note.place ? `${note.page ? `Pág. ${note.page}` : ""}${note.sceneLabel || note.sceneTitle ? ` · ${[note.sceneLabel && `ESC. ${note.sceneLabel}`, note.sceneTitle].filter(Boolean).join(" · ")}` : ""}` : "Sin sitio en el guion"}
              </span>
            </div>
            {note.quote && <blockquote className="note-quote">«{note.quote}»</blockquote>}
            <p className="note-body">{note.body || "Nota vacía"}</p>
            <div className="note-actions">
              <button className="quiet-button" onClick={() => onGo(note)} disabled={!note.place} title="Ir a la nota en la página del guion">
                <MapPin size={14} />
                Ir a la nota
              </button>
              <button className={note.resolved ? "quiet-button active" : "quiet-button"} onClick={() => onResolve(note.id, !note.resolved)} aria-pressed={note.resolved}>
                <Check size={14} />
                {note.resolved ? "Resuelta" : "Marcar como resuelta"}
              </button>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
