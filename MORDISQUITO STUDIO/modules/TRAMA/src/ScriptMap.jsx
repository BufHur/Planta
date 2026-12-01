import { ChevronDown, ChevronUp } from "lucide-react";

// Mapa del guion en carriles: páginas, actos, secuencias y escenas a la misma escala. Cada escena lleva el color de su trama; la
// raya roja es donde estás; un clic en una escena va a ella; se oculta con la flecha. Con un solo nivel (sin actos ni
// secuencias) quedan solo las páginas y las escenas, en filas finas.
export default function ScriptMap({ map, cursor, activeId, open, onToggle, onGo, totalText = "" }) {
  if (map.scenes.length === 0) return null;
  const lanes = [
    ["Páginas", "ruler"],
    ...(map.acts.length ? [["Actos", "acts"]] : []),
    ...(map.sequences.length ? [["Secuencias", "sequences"]] : []),
    ["Escenas", "scenes"],
  ];
  const place = (entry) => ({ left: `${entry.start}%`, width: `calc(${entry.size}% - 2px)` });
  return (
    <section className={open ? "script-map" : "script-map closed"} aria-label="Mapa del guion">
      {open ? (
        <>
          <div className="map-labels">
            {lanes.map(([text, key]) => <span key={key} className={`map-label ${key}`}>{text}</span>)}
          </div>
          <div className="map-lanes">
            <div className="map-lane map-ruler">
              {map.ticks.map((tick) => <span key={tick.label} style={{ left: `${tick.percent}%` }}>{tick.label}</span>)}
              {totalText && <span className="map-total" title="Duración total aproximada">Duración total {totalText}</span>}
            </div>
            {map.acts.length > 0 && (
              <div className="map-lane">
                {map.acts.map((act) => <div key={act.id} className="map-span act" style={place(act)} title={act.name}>{act.name}</div>)}
              </div>
            )}
            {map.sequences.length > 0 && (
              <div className="map-lane">
                {map.sequences.map((sequence) => <div key={sequence.id} className="map-span sequence" style={place(sequence)} title={sequence.name}>{sequence.name}</div>)}
              </div>
            )}
            <div className="map-lane">
              {map.scenes.map((scene) => (
                <button
                  key={scene.id}
                  className={scene.id === activeId ? "map-span scene selected" : "map-span scene"}
                  style={{ ...place(scene), background: scene.color || "var(--muted)" }}
                  title={`${scene.label ? `Escena ${scene.label} · ` : ""}${scene.title}`}
                  onClick={() => onGo(scene.id)}
                >
                  {[scene.label, scene.title].filter(Boolean).join(" · ")}
                </button>
              ))}
            </div>
            {cursor !== null && <div className="map-cursor" style={{ left: `${cursor}%` }} aria-hidden="true" />}
          </div>
        </>
      ) : (
        <span className="map-closed-note">Mapa del guion oculto</span>
      )}
      <button className="map-toggle" onClick={onToggle} title={open ? "Ocultar el mapa" : "Ver el mapa del guion"} aria-label={open ? "Ocultar el mapa del guion" : "Ver el mapa del guion"} aria-expanded={open}>
        {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>
    </section>
  );
}
