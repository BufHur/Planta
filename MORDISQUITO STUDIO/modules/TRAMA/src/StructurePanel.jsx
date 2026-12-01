import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { STRUCTURE_OPTIONS, STRUCTURE_TEMPLATES, unusedBeats } from "./structure.js";

// Los ocho colores de etiqueta del design-system, por orden, para distinguir los momentos en el mapa y en la lista.
const COLORS = ["rojo", "ocre", "verde", "azul", "violeta", "rosa", "turquesa", "gris"].map((name) => `var(--etiqueta-${name})`);
export const beatColor = (index) => COLORS[index % COLORS.length];

// «Estructura» de la Escaleta: plantilla (Ninguna por defecto), momentos puestos en escenas y el mapa del guion en páginas.
// Todo con teclado: el selector, los menús de escena y los marcadores del mapa (Tab y Enter).
export default function StructurePanel({ structure, beats, scenes, map, onTemplate, onBeat, onAddCustom, onRenameBeat, onRemoveBeat, onOpenScene }) {
  const [hint, setHint] = useState("");
  const template = structure?.template ?? "";
  const unused = unusedBeats(structure);
  const placed = new Map((map?.items ?? []).map((item) => [item.key, item]));

  return (
    <section className="structure-panel" aria-label="Estructura de la historia">
      <div className="structure-bar">
        <label>
          <span>Estructura</span>
          <select value={template} onChange={(event) => onTemplate(event.target.value || null)} aria-label="Plantilla de estructura">
            {STRUCTURE_OPTIONS.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}
          </select>
        </label>
        {unused.length > 0 && (
          <small className="structure-unused">
            Sin usar (guardados): {unused.map((item) => `${item.label} (${item.count})`).join(", ")}
          </small>
        )}
      </div>

      {template && (
        <>
          <StructureMap map={map} beats={beats} onHint={setHint} onOpenScene={onOpenScene} />
          <p className="structure-hint" role="status" aria-live="polite">{hint || (template === "viaje-heroe" ? "El Viaje del héroe va solo en orden, sin porcentajes." : "Pasa por encima de un momento para ver dónde cae en tu guion y dónde suele estar. Es solo una guía.")}</p>

          <ol className="beats-list">
            {beats.map((beat, index) => {
              const info = placed.get(beat.key);
              return (
                <li key={beat.id} className="beat">
                  <i className="beat-dot" style={{ background: beatColor(index) }} aria-hidden="true" />
                  {template === "personalizada" ? (
                    <input className="beat-name" value={beat.name} aria-label="Nombre del momento" onChange={(event) => onRenameBeat(beat.id, event.target.value)} />
                  ) : (
                    <b className="beat-name">{beat.name}</b>
                  )}
                  <select
                    value={beat.sceneId ?? ""}
                    aria-label={`Escena de «${beat.name}»`}
                    onChange={(event) => onBeat(beat.key, event.target.value || null)}
                  >
                    <option value="">Sin escena</option>
                    {scenes.map((scene) => <option key={scene.id} value={scene.id}>{scene.label ? `${scene.label} · ` : ""}{scene.title || "Escena sin título"}</option>)}
                  </select>
                  <small>{info ? `pág. ${info.page} (${info.percent} %)${info.guide ? ` · suele: ${info.guide[0] === info.guide[1] ? `${info.guide[0]} %` : `${info.guide[0]}-${info.guide[1]} %`}` : ""}` : ""}</small>
                  {template === "personalizada" && (
                    <button className="icon-button" title="Quitar el momento" aria-label="Quitar el momento" onClick={() => onRemoveBeat(beat.id)}>
                      <Trash2 size={14} />
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
          {template === "personalizada" && (
            <button className="quiet-button" onClick={onAddCustom}>
              <Plus size={14} />
              Añadir momento
            </button>
          )}
          {template !== "personalizada" && STRUCTURE_TEMPLATES[template] && <small className="structure-note">Plantilla de {STRUCTURE_TEMPLATES[template].label}: {beats.length} momentos. Cambiar de plantilla no borra lo que hayas puesto.</small>}
        </>
      )}
    </section>
  );
}

// El guion entero en una barra horizontal (en páginas) con cada momento en su sitio y, en Tres actos y Save the Cat, una marca
// suave de dónde suele caer. Los marcadores se pueden recorrer con Tab y abrir con Enter.
function StructureMap({ map, beats, onHint, onOpenScene }) {
  if (!map) return null;
  const W = 1000;
  const x = (percent) => 20 + (percent / 100) * (W - 40);
  const colorOf = (key) => beatColor(beats.findIndex((beat) => beat.key === key));
  const guided = map.items.filter((item) => item.guide);

  return (
    <svg className="structure-map" viewBox={`0 0 ${W} 120`} role="group" aria-label="Mapa de estructura del guion" style={{ fontFamily: "var(--fuente-interfaz, Manrope, Arial, sans-serif)" }}>
      {map.scenes.map((scene, index) => (
        <rect key={scene.id} x={x(scene.start)} y="50" width={Math.max(1, (scene.size / 100) * (W - 40))} height="26" fill={index % 2 ? "var(--papel-hondo, #eae4db)" : "var(--papel-claro, #faf8f3)"} stroke="var(--linea, rgba(17,17,17,0.2))" />
      ))}
      {[0, 25, 50, 75, 100].map((tick) => (
        <g key={tick}>
          <line x1={x(tick)} x2={x(tick)} y1="76" y2="84" stroke="var(--piedra, #6f6f6f)" />
          <text x={x(tick)} y="98" textAnchor="middle" fontSize="12" fill="var(--piedra, #6f6f6f)">{tick} %</text>
        </g>
      ))}
      {guided.map((item) => (
        <rect key={`g-${item.key}`} x={x(item.guide[0]) - 3} y="46" width={Math.max(6, ((item.guide[1] - item.guide[0]) / 100) * (W - 40) + 6)} height="34" fill={colorOf(item.key)} opacity="0.18" rx="3" />
      ))}
      {map.items.map((item) => (
        <g
          key={item.key}
          tabIndex={0}
          role="button"
          aria-label={item.text}
          className="structure-marker"
          onMouseEnter={() => onHint(item.text)}
          onFocus={() => onHint(item.text)}
          onMouseLeave={() => onHint("")}
          onBlur={() => onHint("")}
          onClick={() => onOpenScene(item.sceneId)}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              onOpenScene(item.sceneId);
            }
          }}
        >
          <line x1={x(item.position)} x2={x(item.position)} y1="30" y2="76" stroke={colorOf(item.key)} strokeWidth="2.5" />
          <circle cx={x(item.position)} cy="26" r="11" fill={colorOf(item.key)} />
          <text x={x(item.position)} y="30" textAnchor="middle" fontSize="12" fontWeight="700" fill="#fff">{beats.findIndex((beat) => beat.key === item.key) + 1}</text>
          <title>{item.text}</title>
        </g>
      ))}
    </svg>
  );
}
