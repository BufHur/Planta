import { Fragment, useState } from "react";
import { ChevronLeft, ChevronRight, FileDown, Plus, StickyNote, Trash2, Undo2 } from "lucide-react";
import { CARD_STATUSES, THREAD_COLORS, newThreadId, threadCss } from "./cards.js";

// Escaleta en tarjetas (corcho): una por escena. Arrastrar una tarjeta mueve la escena entera en el guion; doble clic
// (o «Abrir») lleva a ella. Cada tarjeta lleva su resumen, su estado y, si quiere, una trama con color.
export default function CardsBoard({
  items,
  threads,
  filter,
  grouped,
  onFilter,
  onCardChange,
  onTitleChange,
  onMove,
  onNew,
  onOpen,
  onThreads,
  onPrint,
  onUndo,
  beats = [],
  onBeat = () => {},
  lanes = { acts: [], sequences: [] },
  onShortTitle = () => {},
}) {
  const [dragId, setDragId] = useState(null);
  const [overId, setOverId] = useState(null);
  const filtering = filter !== "all";
  const shown = items.filter((item) => (filter === "all" ? true : filter === "none" ? !item.threadId : item.threadId === filter));

  function drop(targetId) {
    const moving = dragId;
    setDragId(null);
    setOverId(null);
    if (moving && moving !== targetId && !filtering) onMove(moving, targetId);
  }

  const dropProps = (targetId) => ({
    onDragOver: (event) => {
      if (!dragId || filtering) return;
      event.preventDefault();
      setOverId(targetId ?? "end");
    },
    onDragLeave: () => setOverId((current) => (current === (targetId ?? "end") ? null : current)),
    onDrop: (event) => {
      event.preventDefault();
      drop(targetId);
    },
  });

  return (
    <div className="cards-board">
      <div className="cards-bar">
        <label className="cards-filter">
          <span>Trama</span>
          <select value={filter} onChange={(event) => onFilter(event.target.value)} aria-label="Ver solo una trama">
            <option value="all">Todas</option>
            {threads.map((thread) => <option key={thread.id} value={thread.id}>{thread.name || "Sin nombre"}</option>)}
            <option value="none">Sin trama</option>
          </select>
        </label>
        <button className="quiet-button" onClick={() => onNew(null)} title="Una escena nueva al principio del guion, con su encabezado y nada más">
          <Plus size={14} />
          Nueva tarjeta
        </button>
        <button className="quiet-button" onClick={onUndo} title="Deshacer el último cambio (Ctrl+Z)">
          <Undo2 size={14} />
          Deshacer
        </button>
        <button className="quiet-button" onClick={onPrint} title="Las tarjetas en un PDF, 6 por página, para recortarlas">
          <FileDown size={14} />
          Imprimir tarjetas
        </button>
      </div>

      <details className="threads-box">
        <summary>Tramas ({threads.length})</summary>
        <ul className="threads-list">
          {threads.length === 0 && <li className="empty-note">Una trama es un hilo de la historia con su color: «A · Lucía y Toni», «B · La madre».</li>}
          {threads.map((thread) => (
            <li key={thread.id}>
              <div className="thread-colors" role="group" aria-label="Color de la trama">
                {THREAD_COLORS.map((color) => (
                  <button
                    key={color.key}
                    className={thread.color === color.key ? "thread-swatch active" : "thread-swatch"}
                    style={{ background: color.css }}
                    title={color.label}
                    aria-label={color.label}
                    aria-pressed={thread.color === color.key}
                    onClick={() => onThreads(threads.map((item) => (item.id === thread.id ? { ...item, color: color.key } : item)))}
                  />
                ))}
              </div>
              <input
                value={thread.name}
                placeholder="Nombre de la trama"
                aria-label="Nombre de la trama"
                onChange={(event) => onThreads(threads.map((item) => (item.id === thread.id ? { ...item, name: event.target.value } : item)))}
              />
              <button className="icon-button" title="Borrar la trama (las tarjetas se quedan sin trama)" aria-label="Borrar la trama" onClick={() => onThreads(threads.filter((item) => item.id !== thread.id))}>
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ul>
        {threads.length < THREAD_COLORS.length && (
          <button
            className="quiet-button"
            onClick={() => {
              const used = new Set(threads.map((thread) => thread.color));
              const color = THREAD_COLORS.find((item) => !used.has(item.key))?.key ?? "gris";
              onThreads([...threads, { id: newThreadId(), name: "", color }]);
            }}
          >
            <Plus size={14} />
            Añadir trama
          </button>
        )}
      </details>

      {filtering && <p className="cards-note">Con una trama filtrada no se pueden mover las tarjetas: elige «Todas» para reordenar.</p>}
      {items.length === 0 && <p className="empty-note">Aún no hay escenas. Crea la primera tarjeta o escribe un encabezado en el guion.</p>}

      {(lanes.acts.length > 0 || lanes.sequences.length > 0) && (
        <div className="cards-lanes">
          {lanes.acts.length > 0 && (
            <div className="cards-lane">
              <span className="cards-lane-label">Actos</span>
              <div className="cards-lane-row">
                {lanes.acts.map((act) => (
                  <div key={act.id} className="lane-card act">
                    <h4>{act.name}</h4>
                    {act.target && <div className="lane-goal">Objetivo: {act.target}</div>}
                    <small>En tu guion: {act.real}{act.over ? " · se pasa del objetivo" : ""}</small>
                  </div>
                ))}
              </div>
            </div>
          )}
          {lanes.sequences.length > 0 && (
            <div className="cards-lane">
              <span className="cards-lane-label">Secuencias</span>
              <div className="cards-lane-row">
                {lanes.sequences.map((sequence) => (
                  <div key={sequence.id} className="lane-card sequence">
                    <h4>{sequence.name}</h4>
                    <small>{sequence.scenes} {sequence.scenes === 1 ? "escena" : "escenas"} · {sequence.real}</small>
                  </div>
                ))}
              </div>
            </div>
          )}
          <span className="cards-lane-label">Escenas</span>
        </div>
      )}

      <div className="cards-grid">
        {shown.map((item) => {
          const position = items.findIndex((entry) => entry.id === item.id);
          return (
          <Fragment key={item.id}>
            {item.act && <div className="cards-act" role="separator">{item.act}</div>}
            {grouped && item.sequenceHeader && <div className="cards-sequence">{item.sequenceHeader}</div>}
            <article
              className={`scene-card${dragId === item.id ? " dragging" : ""}${overId === item.id ? " over" : ""}`}
              draggable={!filtering}
              onDragStart={(event) => {
                setDragId(item.id);
                event.dataTransfer.effectAllowed = "move";
                event.dataTransfer.setData("text/plain", item.id);
              }}
              onDragEnd={() => {
                setDragId(null);
                setOverId(null);
              }}
              onDoubleClick={(event) => {
                if (event.target.closest("input, textarea, select, button")) return;
                onOpen(item.id);
              }}
              {...dropProps(item.id)}
            >
              {item.threadId && <span className="card-thread" style={{ background: threadCss(item.threadColor) }} title={item.threadName || "Trama"} />}
              <div className="card-top">
                <b className="card-number">
                  {item.label ? `ESC. ${item.label}` : "ESC."}
                  {item.openNotes > 0 && (
                    <span className="card-notes" title={`${item.openNotes} ${item.openNotes === 1 ? "nota sin resolver" : "notas sin resolver"}`} aria-label={`${item.openNotes} notas sin resolver`}>
                      <StickyNote size={11} />
                      {item.openNotes}
                    </span>
                  )}
                </b>
                <select
                  className={`card-status s-${item.status}`}
                  value={item.status}
                  aria-label="Estado de la escena"
                  onChange={(event) => onCardChange(item.id, { status: event.target.value })}
                >
                  {CARD_STATUSES.map((status) => <option key={status.key} value={status.key}>{status.label}</option>)}
                </select>
              </div>
              <input
                className="card-short"
                value={item.shortTitle ?? ""}
                placeholder="Título corto"
                aria-label="Título corto de la escena"
                onChange={(event) => onShortTitle(item.id, event.target.value)}
              />
              <input
                className="card-title"
                value={item.title}
                placeholder="INT. LUGAR - DÍA"
                aria-label="Encabezado de la escena"
                onChange={(event) => onTitleChange(item.id, event.target.value)}
              />
              {item.beatNames?.length > 0 && <div className="beat-chips">{item.beatNames.map((name) => <em key={name} className="beat-chip">{name}</em>)}</div>}
              <textarea
                className="card-summary"
                rows={3}
                value={item.ownSummary}
                placeholder={item.firstAction || "Resumen de la escena"}
                aria-label="Resumen de la escena"
                onChange={(event) => onCardChange(item.id, { summary: event.target.value })}
              />
              {beats.length > 0 && (
                <select value="" aria-label="Poner un momento de la estructura en esta escena" onChange={(event) => event.target.value && onBeat(event.target.value, item.id)}>
                  <option value="">Momento de la estructura…</option>
                  {beats.map((beat) => <option key={beat.id} value={beat.key}>{beat.name}{beat.sceneId === item.id ? " ✓" : ""}</option>)}
                </select>
              )}
              <div className="card-foot">
                <select
                  value={item.threadId ?? ""}
                  aria-label="Trama de la escena"
                  onChange={(event) => onCardChange(item.id, { threadId: event.target.value || null })}
                >
                  <option value="">Sin trama</option>
                  {threads.map((thread) => <option key={thread.id} value={thread.id}>{thread.name || "Sin nombre"}</option>)}
                </select>
                <small>{[item.pages ? `pág. ${item.pages}` : "", item.characters.join(", ")].filter(Boolean).join(" · ")}</small>
              </div>
              <div className="card-actions">
                <button className="icon-button" disabled={filtering || position <= 0} onClick={() => onMove(item.id, items[position - 1].id)} title="Mover antes: esta escena pasa delante de la anterior" aria-label="Mover antes">
                  <ChevronLeft size={15} />
                </button>
                <button className="icon-button" disabled={filtering || position >= items.length - 1} onClick={() => onMove(item.id, items[position + 2]?.id ?? null)} title="Mover después: esta escena pasa detrás de la siguiente" aria-label="Mover después">
                  <ChevronRight size={15} />
                </button>
                <button className="quiet-button" onClick={() => onOpen(item.id)}>Abrir</button>
                <button className="quiet-button" onClick={() => onNew(item.id)} title="Una escena nueva justo después de esta">
                  <Plus size={13} />
                  Después
                </button>
              </div>
            </article>
          </Fragment>
          );
        })}
        {!filtering && items.length > 0 && (
          <div className={`card-end${overId === "end" ? " over" : ""}`} {...dropProps(null)}>
            Suelta aquí para dejar la escena al final
          </div>
        )}
      </div>
    </div>
  );
}
