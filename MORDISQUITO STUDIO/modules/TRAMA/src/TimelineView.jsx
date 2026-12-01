import { useState } from "react";

// Línea de tiempo de la historia: arriba, el orden del guion; abajo, el orden de la historia (día de ficción y momento del
// día). Una línea une cada escena consigo misma en las dos filas: si se cruzan, hay un salto en el tiempo. Las escenas que
// vuelven atrás llevan la etiqueta «Flashback», que se puede quitar. Las que no tienen día van aparte, a «Sin día».
// Todo se maneja con teclado (Tab para recorrer las escenas, Enter para abrir, y «Antes · Después» en cada una).
const BOX = { w: 104, h: 46, gap: 14, dayGap: 26 };
const TOP_Y = 44;
const BOTTOM_Y = 214;

export default function TimelineView({ scenes, built, wouldBeFlashback, canMove, onOpen, onMove, onFlashback, onSetDay }) {
  const byId = new Map(scenes.map((scene) => [scene.id, scene]));
  const [draft, setDraft] = useState({});
  const flash = new Set(built.flashbacks);
  const restorable = new Set([...wouldBeFlashback].filter((id) => !flash.has(id)));

  // Posiciones: el guion, en fila; la historia, en fila con un hueco entre días.
  const stepX = BOX.w + BOX.gap;
  const topX = new Map(built.script.map((id, index) => [id, 20 + index * stepX]));
  const bottomX = new Map();
  const dayHeads = [];
  let cursor = 20;
  built.days.forEach((day, dayIndex) => {
    if (dayIndex > 0) cursor += BOX.dayGap;
    const start = cursor;
    day.scenes.forEach((id) => {
      bottomX.set(id, cursor);
      cursor += stepX;
    });
    dayHeads.push({ day: day.day, x: start, w: cursor - start - BOX.gap });
  });
  const width = Math.max(640, cursor + 20, 40 + built.script.length * stepX);
  const crossed = new Set(built.crossings.flat());

  const dayText = (value) => `Día ${Number.isInteger(value) ? value : value}`;

  return (
    <div className="timeline-view">
      <p className="timeline-note">
        {built.script.length === 0
          ? "Ninguna escena tiene todavía un día de ficción. Ponlo en «Sin día», aquí abajo, o en el panel «Escena activa»."
          : built.crossings.length
            ? `Hay ${built.crossings.length === 1 ? "1 cruce" : `${built.crossings.length} cruces`}: el guion cuenta la historia con saltos en el tiempo.`
            : "El guion cuenta la historia en orden: las líneas no se cruzan."}
      </p>

      {built.script.length > 0 && (
        <div className="timeline-scroll">
          <svg className="timeline-svg" width={width} height="300" viewBox={`0 0 ${width} 300`} role="group" aria-label="Línea de tiempo: orden del guion arriba y de la historia abajo" style={{ fontFamily: "var(--fuente-interfaz, Manrope, Arial, sans-serif)" }}>
            <text x="20" y="22" fontSize="11" fontWeight="700" letterSpacing="1.5" fill="var(--piedra, #6f6f6f)">ORDEN DEL GUION</text>
            <text x="20" y="178" fontSize="11" fontWeight="700" letterSpacing="1.5" fill="var(--piedra, #6f6f6f)">ORDEN DE LA HISTORIA</text>

            {dayHeads.map((head) => (
              <g key={head.day}>
                <rect x={head.x} y="186" width={head.w} height="18" fill="var(--papel-hondo, #eae4db)" />
                <text x={head.x + head.w / 2} y="199" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="var(--tinta, #111)">{dayText(head.day)}</text>
              </g>
            ))}

            {built.script.map((id) => (
              <line
                key={`l-${id}`}
                x1={topX.get(id) + BOX.w / 2}
                y1={TOP_Y + BOX.h}
                x2={bottomX.get(id) + BOX.w / 2}
                y2={BOTTOM_Y}
                stroke={flash.has(id) ? "var(--etiqueta-ocre)" : crossed.has(id) ? "var(--etiqueta-rojo)" : "var(--piedra, #6f6f6f)"}
                strokeWidth={flash.has(id) || crossed.has(id) ? 2 : 1.2}
                opacity="0.75"
              />
            ))}

            {built.script.map((id) => (
              <SceneBox key={`t-${id}`} scene={byId.get(id)} x={topX.get(id)} y={TOP_Y} flashback={flash.has(id)} onOpen={onOpen} />
            ))}
            {built.story.map((id) => (
              <g key={`b-${id}`}>
                <SceneBox scene={byId.get(id)} x={bottomX.get(id)} y={BOTTOM_Y} flashback={flash.has(id)} onOpen={onOpen} />
                <MiniButton x={bottomX.get(id)} y={BOTTOM_Y + BOX.h + 6} label="Antes" disabled={!canMove(id).before} onPress={() => onMove(id, -1)} icon="left" />
                <MiniButton x={bottomX.get(id) + BOX.w - 30} y={BOTTOM_Y + BOX.h + 6} label="Después" disabled={!canMove(id).after} onPress={() => onMove(id, 1)} icon="right" />
                {flash.has(id) && (
                  <g tabIndex={0} role="button" aria-label={`Quitar la etiqueta Flashback de ${byId.get(id).label || byId.get(id).title}`} className="timeline-chip" onClick={() => onFlashback(id, false)} onKeyDown={(event) => (event.key === "Enter" || event.key === " ") && (event.preventDefault(), onFlashback(id, false))}>
                    <rect x={bottomX.get(id)} y={BOTTOM_Y + BOX.h + 32} width={BOX.w} height="18" rx="9" fill="var(--etiqueta-ocre)" />
                    <text x={bottomX.get(id) + BOX.w / 2} y={BOTTOM_Y + BOX.h + 45} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#fff">Flashback ✕</text>
                  </g>
                )}
                {restorable.has(id) && (
                  <g tabIndex={0} role="button" aria-label={`Volver a marcar Flashback en ${byId.get(id).label || byId.get(id).title}`} className="timeline-chip" onClick={() => onFlashback(id, true)} onKeyDown={(event) => (event.key === "Enter" || event.key === " ") && (event.preventDefault(), onFlashback(id, true))}>
                    <rect x={bottomX.get(id)} y={BOTTOM_Y + BOX.h + 32} width={BOX.w} height="18" rx="9" fill="none" stroke="var(--piedra, #6f6f6f)" />
                    <text x={bottomX.get(id) + BOX.w / 2} y={BOTTOM_Y + BOX.h + 45} textAnchor="middle" fontSize="10" fill="var(--piedra, #6f6f6f)">Marcar Flashback</text>
                  </g>
                )}
              </g>
            ))}
          </svg>
        </div>
      )}

      <section className="timeline-noday" aria-label="Escenas sin día de ficción">
        <h3>Sin día {built.noDay.length ? `(${built.noDay.length})` : ""}</h3>
        {built.noDay.length === 0 && <p className="empty-note">Todas las escenas tienen su día de ficción.</p>}
        <ul>
          {built.noDay.map((id) => {
            const scene = byId.get(id);
            return (
              <li key={id}>
                <button className="link-button" onClick={() => onOpen(id)}>{scene.label ? `ESC. ${scene.label} · ` : ""}{scene.title || "Escena sin título"}</button>
                <input
                  className="noday-input"
                  inputMode="numeric"
                  placeholder="Día"
                  aria-label={`Día de ficción de ${scene.title || "la escena"}`}
                  value={draft[id] ?? ""}
                  onChange={(event) => setDraft((current) => ({ ...current, [id]: event.target.value }))}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && (draft[id] ?? "").trim()) {
                      onSetDay(id, draft[id].trim());
                      setDraft((current) => ({ ...current, [id]: "" }));
                    }
                  }}
                />
                <button
                  className="quiet-button"
                  disabled={!(draft[id] ?? "").trim()}
                  onClick={() => {
                    onSetDay(id, draft[id].trim());
                    setDraft((current) => ({ ...current, [id]: "" }));
                  }}
                >
                  Poner día
                </button>
              </li>
            );
          })}
        </ul>
        <small>Es el mismo campo que «Día de ficción» del panel «Escena activa»: SET lo usa para la continuidad.</small>
      </section>
    </div>
  );
}

function SceneBox({ scene, x, y, flashback, onOpen }) {
  const title = scene.title.length > 15 ? `${scene.title.slice(0, 14)}…` : scene.title;
  return (
    <g
      tabIndex={0}
      role="button"
      className="timeline-scene"
      aria-label={`Escena ${scene.label || ""} ${scene.title}${flashback ? ", flashback" : ""}. Intro para ir a ella en el guion`}
      onClick={() => onOpen(scene.id)}
      onKeyDown={(event) => (event.key === "Enter" || event.key === " ") && (event.preventDefault(), onOpen(scene.id))}
    >
      <rect x={x} y={y} width={BOX.w} height={BOX.h} rx="4" fill="var(--papel-claro, #faf8f3)" stroke={flashback ? "var(--etiqueta-ocre)" : "var(--tinta, #111)"} strokeWidth={flashback ? 2.5 : 1} />
      <text x={x + 8} y={y + 18} fontSize="12" fontWeight="800" fill="var(--tinta, #111)">{scene.label ? `ESC. ${scene.label}` : "ESC."}</text>
      <text x={x + 8} y={y + 35} fontSize="10.5" fill="var(--piedra, #6f6f6f)">{title}</text>
      <title>{scene.title}</title>
    </g>
  );
}

function MiniButton({ x, y, label, disabled, onPress, icon }) {
  return (
    <g
      tabIndex={disabled ? -1 : 0}
      role="button"
      aria-label={label}
      aria-disabled={disabled}
      className={disabled ? "timeline-mini disabled" : "timeline-mini"}
      onClick={() => !disabled && onPress()}
      onKeyDown={(event) => (event.key === "Enter" || event.key === " ") && !disabled && (event.preventDefault(), onPress())}
    >
      <rect x={x} y={y} width="30" height="20" rx="3" fill="var(--papel-hondo, #eae4db)" stroke="var(--linea, rgba(17,17,17,0.25))" />
      <text x={x + 15} y={y + 14} textAnchor="middle" fontSize="12" fill="var(--tinta, #111)">{icon === "left" ? "‹" : "›"}</text>
      <title>{label}</title>
    </g>
  );
}
