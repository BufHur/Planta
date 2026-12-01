import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Pencil, RotateCcw, Save, Trash2 } from "lucide-react";
import { draftsTooBig, formatBytes, formatDraftDate, draftsSize } from "./drafts.js";

// Pestaña «Versiones»: copias con nombre del guion («Primer borrador», «Versión para el productor»). Se ven en solo
// lectura, se comparan palabra a palabra (con otra versión o con el guion actual) y se recuperan sin miedo: antes de
// recuperar, el guion actual se guarda como versión automática. Solo versiona el guion; no las plantas ni el plan.
export default function VersionsPanel({ drafts, current, onSave, onView, onCompare, onRecover, onRename, onDelete }) {
  const ordered = [...drafts].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const size = draftsSize(drafts);

  return (
    <div className="versions-panel">
      <div className="versions-head">
        <button className="quiet-button" onClick={onSave}>
          <Save size={14} />
          Guardar versión…
        </button>
        <p className="versions-hint">
          Guarda una copia del guion con un nombre. Después puedes verla, compararla con el guion actual o con otra versión, o volver a ella.
          Las versiones son solo del guion: las plantas, el plan y el presupuesto no se versionan aquí.
        </p>
        <p className="versions-now">Guion actual: {current.scenes} {current.scenes === 1 ? "escena" : "escenas"} · {current.pages} {current.pages === 1 ? "página" : "páginas"}</p>
      </div>

      {draftsTooBig(drafts) && (
        <p className="versions-warning" role="alert">
          Las versiones ocupan {formatBytes(size)} dentro del proyecto: es mucho para un guion. Borra las que ya no necesites.
        </p>
      )}

      {ordered.length === 0 && <p className="empty-note">Aún no hay versiones guardadas.</p>}

      <ol className="versions-list">
        {ordered.map((draft) => (
          <li key={draft.id} className={draft.auto ? "version auto" : "version"}>
            <div className="version-main">
              <b>{draft.name}</b>
              {draft.auto && <span className="version-auto">automática</span>}
              <small>
                {formatDraftDate(draft.createdAt)} · {draft.scenes} {draft.scenes === 1 ? "escena" : "escenas"} · {draft.pages} {draft.pages === 1 ? "página" : "páginas"}
              </small>
            </div>
            <div className="version-actions">
              <button className="quiet-button" onClick={() => onView(draft.id)}>Ver</button>
              <button className="quiet-button" onClick={() => onCompare(draft.id, "current")}>Comparar con el actual</button>
              <select
                value=""
                aria-label={`Comparar «${draft.name}» con otra versión`}
                onChange={(event) => event.target.value && onCompare(draft.id, event.target.value)}
              >
                <option value="">Comparar con…</option>
                {ordered.filter((other) => other.id !== draft.id).map((other) => <option key={other.id} value={other.id}>{other.name}</option>)}
              </select>
              <button className="quiet-button" onClick={() => onRecover(draft.id)} title="El guion vuelve a esta versión; antes se guarda el actual como versión automática">
                <RotateCcw size={13} />
                Recuperar
              </button>
              <button className="icon-button" title="Renombrar" aria-label="Renombrar" onClick={() => onRename(draft.id)}>
                <Pencil size={14} />
              </button>
              <button className="icon-button" title="Borrar la versión" aria-label="Borrar la versión" onClick={() => onDelete(draft.id)}>
                <Trash2 size={14} />
              </button>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

const TYPE_LABEL = { "scene-heading": "heading", action: "action", character: "character", dialogue: "dialogue", parenthetical: "parenthetical", transition: "transition", shot: "shot" };

// Una versión en solo lectura o la comparación de dos: el guion con lo añadido subrayado en verde y lo quitado tachado
// en rojo, palabra a palabra dentro de cada bloque. `rows`: [{ id, type, status, parts: [{ text, kind }] }].
export function VersionViewer({ mode, title, otherTitle, rows, summaryText, onBack }) {
  const changes = rows.map((row, index) => (row.status === "same" ? -1 : index)).filter((index) => index >= 0);
  const [at, setAt] = useState(-1);
  const box = useRef(null);

  useEffect(() => setAt(-1), [rows]);

  function go(direction) {
    if (!changes.length) return;
    const next = at < 0 ? (direction > 0 ? 0 : changes.length - 1) : (at + direction + changes.length) % changes.length;
    setAt(next);
    box.current?.querySelector(`[data-row="${changes[next]}"]`)?.scrollIntoView({ block: "center" });
  }

  return (
    <div className="version-viewer" ref={box}>
      <div className="version-banner" role="status">
        <span>
          {mode === "compare"
            ? <>Comparando «{title}» con {otherTitle} · <b>{summaryText}</b></>
            : <>Estás viendo «{title}» (solo lectura)</>}
        </span>
        <button className="quiet-button" onClick={onBack}>Volver al guion actual</button>
      </div>
      {mode === "compare" && (
        <div className="version-nav">
          <span className="version-legend"><ins>añadido</ins> · <del>quitado</del></span>
          <button className="quiet-button" onClick={() => go(-1)} disabled={!changes.length}>
            <ChevronUp size={14} />
            Cambio anterior
          </button>
          <span className="version-count" aria-live="polite">{changes.length ? `${at >= 0 ? at + 1 : "–"} / ${changes.length}` : "Sin cambios"}</span>
          <button className="quiet-button" onClick={() => go(1)} disabled={!changes.length}>
            Cambio siguiente
            <ChevronDown size={14} />
          </button>
        </div>
      )}
      <div className="version-page">
        {rows.map((row, index) => (
          <div
            key={`${row.id}-${index}`}
            data-row={index}
            className={`draft-row ${TYPE_LABEL[row.type] ?? "action"} ${row.status}${changes[at] === index ? " current-change" : ""}`}
          >
            {row.parts.map((part, partIndex) =>
              part.kind === "add" ? <ins key={partIndex}>{part.text}</ins> : part.kind === "del" ? <del key={partIndex}>{part.text}</del> : <span key={partIndex}>{part.text}</span>,
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
