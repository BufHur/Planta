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
  selectedId = null,
  onSelect = () => {},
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

  // Los actos, uno al lado del otro (columnas); dentro de cada acto, sus secuencias una debajo de otra y las tarjetas en fila.
  // Sin actos queda una sola columna.
  function renderGroups(list, renderCard) {
    const groups = [];
    list.forEach((item) => {
      if (item.act || groups.length === 0) groups.push({ act: item.act || "", seqs: [] });
      const group = groups.at(-1);
      if (group.seqs.length === 0 || (grouped && item.sequenceHeader)) group.seqs.push({ header: grouped ? item.sequenceHeader : "", items: [] });
      group.seqs.at(-1).items.push(item);
    });
    return groups.map((group, groupIndex) => {
      const info = group.act ? lanes.acts.find((act) => act.name.toLowerCase() === group.act.split("·").pop().trim().toLowerCase()) : null;
      return (
        <section key={groupIndex} className={group.act ? "cards-act-col" : "cards-act-col plain"}>
          {group.act && (
            <div className="cards-act">
              {group.act}
              {info && <small>{info.target ? ` · Objetivo: ${info.target}` : ""} · En tu guion: {info.real}{info.over ? " · se pasa del objetivo" : ""}</small>}
            </div>
          )}
          {group.seqs.map((seq, seqIndex) => (
            <div key={seqIndex} className="cards-seq">
              {seq.header && <div className="cards-sequence">{seq.header}</div>}
              <div className="cards-row">
                {seq.items.map((item) => <Fragment key={item.id}>{renderCard(item)}</Fragment>)}
              </div>
            </div>
          ))}
        </section>
      );
    });
  }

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

      <div className="cards-columns">
        {renderGroups(shown, (item) => {
          const position = items.findIndex((entry) => entry.id === item.id);
          return (
            <article
              className={`scene-card compact${dragId === item.id ? " dragging" : ""}${overId === item.id ? " over" : ""}${selectedId === item.id ? " selected" : ""}`}
              draggable={!filtering}
              tabIndex={0}
              aria-label={`Escena ${item.label || ""} ${item.shortTitle || item.title}`}
              onClick={(event) => {
                if (event.target.closest("button")) return;
                onSelect(item.id);
              }}
              onKeyDown={(event) => {
                if (event.target !== event.currentTarget) return;
                if (event.key === "Enter") onOpen(item.id);
                if (event.key === " ") {
                  event.preventDefault();
                  onSelect(item.id);
                }
              }}
              onDragStart={(event) => {
                setDragId(item.id);
                event.dataTransfer.effectAllowed = "move";
                event.dataTransfer.setData("text/plain", item.id);
              }}
              onDragEnd={() => {
                setDragId(null);
                setOverId(null);
              }}
              onDoubleClick={() => onOpen(item.id)}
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
                {item.status && <span className={`card-status s-${item.status}`}>{CARD_STATUSES.find((status) => status.key === item.status)?.label}</span>}
              </div>
              <h4 className="card-short-title">{item.shortTitle || item.title}</h4>
              {item.shortTitle && <div className="card-heading">{item.title}</div>}
              {item.beatNames?.length > 0 && <div className="beat-chips">{item.beatNames.map((name) => <em key={name} className="beat-chip">{name}</em>)}</div>}
              <p className={item.ownSummary || item.firstAction ? "card-summary-text" : "card-summary-text empty"}>{item.ownSummary || item.firstAction || "Sin resumen"}</p>
              <div className="card-foot">
                <small>{[item.characters.join(", "), item.duration].filter(Boolean).join(" · ")}</small>
              </div>
              <div className="card-actions">
                <button className="icon-button" disabled={filtering || position <= 0} onClick={() => onMove(item.id, items[position - 1].id)} title="Mover antes: esta escena pasa delante de la anterior" aria-label="Mover antes">
                  <ChevronLeft size={15} />
                </button>
                <button className="icon-button" disabled={filtering || position >= items.length - 1} onClick={() => onMove(item.id, items[position + 2]?.id ?? null)} title="Mover después: esta escena pasa detrás de la siguiente" aria-label="Mover después">
                  <ChevronRight size={15} />
                </button>
                <button className="quiet-button" onClick={() => onOpen(item.id)} title="Ir a la escena en el guion (doble clic)">Abrir</button>
                <button className="quiet-button" onClick={() => onNew(item.id)} title="Una escena nueva justo después de esta">
                  <Plus size={13} />
                  Después
                </button>
              </div>
            </article>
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
