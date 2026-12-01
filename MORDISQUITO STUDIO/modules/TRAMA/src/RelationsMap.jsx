import { useRef, useState } from "react";
import { FileDown, Plus, Trash2 } from "lucide-react";
import { nameKey } from "../../../core/shared-data/studioProject.js";
import { MAP_SIZE, RELATION_TYPES, layoutFor, movePoint, newRelationId, relationType, sharedScenes } from "./relations.js";

const RADIUS = 34;

// Mapa de relaciones: cada personaje es un círculo (con su imagen, si su ficha la tiene) que se arrastra; las relaciones se
// crean arrastrando desde el punto de un personaje hasta otro, o con «Nueva relación». Cada una tiene un tipo con color,
// un texto corto y, si se quiere, una flecha. Con teclado: Tab para elegir un personaje y las flechas para moverlo.
export default function RelationsMap({ characters, relations, bible, scenes, onChange, onExportPdf }) {
  const svgRef = useRef(null);
  const [drag, setDrag] = useState(null); // { key, x, y } moviendo un personaje
  const [connect, setConnect] = useState(null); // { from, x, y } creando una relación
  const [weighted, setWeighted] = useState(false);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({ from: "", to: "", type: "pareja", label: "", mutual: true });

  const keys = characters.map((character) => nameKey(character.name));
  const nameOf = (key) => characters.find((character) => nameKey(character.name) === key)?.name ?? key;
  const saved = relations?.layout ?? {};
  const base = layoutFor(keys, saved);
  const place = (key) => (drag?.key === key ? { x: drag.x, y: drag.y } : base[key]);
  const links = (relations?.links ?? []).filter((link) => keys.includes(link.from) && keys.includes(link.to));

  const commit = (next, options) => onChange({ links: relations?.links ?? [], layout: saved, ...next }, options);
  const commitLayout = (key, point) => commit({ layout: { ...layoutFor(keys, saved), [key]: point } }, { history: false });

  // Coordenadas del puntero en el sistema del mapa (0-1000 × 0-600).
  function toMap(event) {
    const svg = svgRef.current;
    const matrix = svg.getScreenCTM();
    const point = svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const mapped = point.matrixTransform(matrix.inverse());
    return { x: mapped.x, y: mapped.y };
  }

  function startMove(event, key) {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const at = toMap(event);
    const current = base[key];
    setSelected(key);
    setDrag({ key, x: current.x, y: current.y, dx: at.x - current.x, dy: at.y - current.y });
  }
  function moving(event) {
    if (!drag) return;
    const at = toMap(event);
    const point = movePoint({ x: at.x - drag.dx, y: at.y - drag.dy }, 0, 0);
    setDrag({ ...drag, x: point.x, y: point.y });
  }
  function endMove() {
    if (!drag) return;
    commitLayout(drag.key, { x: drag.x, y: drag.y });
    setDrag(null);
  }

  function startConnect(event, key) {
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    const at = toMap(event);
    setConnect({ from: key, x: at.x, y: at.y });
  }
  function connecting(event) {
    if (!connect) return;
    const at = toMap(event);
    setConnect({ ...connect, x: at.x, y: at.y });
  }
  function endConnect(event) {
    if (!connect) return;
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest?.("[data-node]")?.getAttribute("data-node");
    if (target && target !== connect.from) addLink({ from: connect.from, to: target, type: "otra", label: "", mutual: true });
    setConnect(null);
  }

  function addLink(link) {
    const created = { id: newRelationId(), ...link };
    commit({ links: [...(relations?.links ?? []), created] });
    return created;
  }
  const updateLink = (id, patch) => commit({ links: (relations?.links ?? []).map((link) => (link.id === id ? { ...link, ...patch } : link)) });
  const removeLink = (id) => commit({ links: (relations?.links ?? []).filter((link) => link.id !== id) });

  function keyDown(event, key) {
    const step = event.shiftKey ? 40 : 10;
    const delta = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
    if (!delta) return;
    event.preventDefault();
    commitLayout(key, movePoint(base[key], delta[0], delta[1]));
  }

  // Dos relaciones entre los mismos personajes no se tapan: la segunda se curva un poco.
  const sameBefore = (link, index) => links.slice(0, index).filter((other) => [other.from, other.to].sort().join() === [link.from, link.to].sort().join()).length;

  function lineOf(link, index) {
    const a = place(link.from);
    const b = place(link.to);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.hypot(dx, dy) || 1;
    const ux = dx / length;
    const uy = dy / length;
    const offset = sameBefore(link, index) * 22;
    const px = -uy * offset;
    const py = ux * offset;
    const start = { x: a.x + ux * RADIUS + px, y: a.y + uy * RADIUS + py };
    const end = { x: b.x - ux * (RADIUS + (link.mutual ? 0 : 6)) + px, y: b.y - uy * (RADIUS + (link.mutual ? 0 : 6)) + py };
    const shared = sharedScenes(scenes, nameOf(link.from), nameOf(link.to));
    const text = [link.label.trim(), weighted ? `${shared} ${shared === 1 ? "escena" : "escenas"}` : ""].filter(Boolean).join(" · ");
    return { text, start, end, mid: { x: (start.x + end.x) / 2 + px * 0.4, y: (start.y + end.y) / 2 + py * 0.4 }, width: weighted ? 1.5 + Math.min(shared, 6) * 1.4 : 2.2, shared };
  }

  return (
    <div className="relations-map">
      <div className="relations-bar">
        <label className="relations-weight">
          <input type="checkbox" checked={weighted} onChange={(event) => setWeighted(event.target.checked)} />
          <span>Grosor según las escenas que comparten</span>
        </label>
        <button className="quiet-button" onClick={() => onExportPdf({ weighted })} title="El mapa en un PDF de una página, con la cabecera y el pie comunes">
          <FileDown size={14} />
          Exportar el mapa a PDF
        </button>
      </div>

      {characters.length < 2 ? (
        <p className="empty-note">Hacen falta al menos dos personajes para dibujar relaciones.</p>
      ) : (
        <svg
          ref={svgRef}
          className="relations-svg"
          viewBox={`0 0 ${MAP_SIZE.width} ${MAP_SIZE.height}`}
          role="group"
          aria-label="Mapa de relaciones entre personajes. Tab para elegir un personaje y flechas para moverlo"
          style={{ fontFamily: "var(--fuente-interfaz, Manrope, Arial, sans-serif)" }}
          onPointerMove={(event) => {
            moving(event);
            connecting(event);
          }}
          onPointerUp={(event) => {
            endMove();
            endConnect(event);
          }}
        >
          <defs>
            {RELATION_TYPES.map((type) => (
              <marker key={type.key} id={`arrow-${type.key}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0 0 L10 5 L0 10 z" fill={type.css} />
              </marker>
            ))}
            {characters.map((character) => (
              <clipPath key={nameKey(character.name)} id={`clip-${nameKey(character.name).replace(/[^a-z0-9]/g, "_")}`}>
                <circle cx={place(nameKey(character.name)).x} cy={place(nameKey(character.name)).y} r={RADIUS - 2} />
              </clipPath>
            ))}
          </defs>

          {links.map((link, index) => {
            const line = lineOf(link, index);
            const type = relationType(link.type);
            return (
              <g key={link.id}>
                <line
                  x1={line.start.x}
                  y1={line.start.y}
                  x2={line.end.x}
                  y2={line.end.y}
                  stroke={type.css}
                  strokeWidth={line.width}
                  markerEnd={link.mutual ? undefined : `url(#arrow-${type.key})`}
                />
                {line.text && (
                  <>
                    {/* Fondo de papel, un poco más ancho que las letras, para que el texto corte la línea y se lea limpio */}
                    <rect x={line.mid.x - (line.text.length * 6.9 + 12) / 2} y={line.mid.y - 10} width={line.text.length * 6.9 + 12} height="20" rx="3" fill="var(--papel-claro, #faf8f3)" />
                    <text x={line.mid.x} y={line.mid.y + 4.5} textAnchor="middle" fontSize="13" fill="var(--tinta, #111)">{line.text}</text>
                  </>
                )}
              </g>
            );
          })}

          {connect && <line x1={place(connect.from).x} y1={place(connect.from).y} x2={connect.x} y2={connect.y} stroke="var(--piedra, #6f6f6f)" strokeWidth="2" strokeDasharray="6 4" />}

          {characters.map((character) => {
            const key = nameKey(character.name);
            const at = place(key);
            const image = bible[key]?.image;
            return (
              <g
                key={key}
                data-node={key}
                tabIndex={0}
                role="button"
                aria-label={`${character.name}. Flechas para moverlo, Mayús con las flechas para moverlo más`}
                className={selected === key ? "relation-node selected" : "relation-node"}
                onPointerDown={(event) => startMove(event, key)}
                onFocus={() => setSelected(key)}
                onKeyDown={(event) => keyDown(event, key)}
              >
                <circle cx={at.x} cy={at.y} r={RADIUS} fill="var(--papel-claro, #faf8f3)" stroke="var(--tinta, #111)" strokeWidth={selected === key ? 3.5 : 1.6} />
                {image ? (
                  <image href={image} x={at.x - RADIUS + 2} y={at.y - RADIUS + 2} width={(RADIUS - 2) * 2} height={(RADIUS - 2) * 2} clipPath={`url(#clip-${key.replace(/[^a-z0-9]/g, "_")})`} preserveAspectRatio="xMidYMid slice" />
                ) : (
                  <text x={at.x} y={at.y + 8} textAnchor="middle" fontSize="24" fontWeight="700" fill="var(--piedra, #6f6f6f)">{character.name.slice(0, 1)}</text>
                )}
                <text x={at.x} y={at.y + RADIUS + 18} textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--tinta, #111)" stroke="var(--papel-claro, #faf8f3)" strokeWidth="4" paintOrder="stroke">{character.name}</text>
                <circle className="relation-handle" cx={at.x + RADIUS - 4} cy={at.y + RADIUS - 4} r="9" fill="var(--mordisco, #8b2e23)" onPointerDown={(event) => startConnect(event, key)}>
                  <title>Arrastra hasta otro personaje para crear una relación</title>
                </circle>
              </g>
            );
          })}
        </svg>
      )}

      <div className="relations-legend" aria-label="Tipos de relación">
        {RELATION_TYPES.map((type) => (
          <span key={type.key}><i style={{ background: type.css }} />{type.label}</span>
        ))}
      </div>

      <fieldset className="relation-new">
        <legend>Nueva relación</legend>
        <select aria-label="De" value={form.from} onChange={(event) => setForm({ ...form, from: event.target.value })}>
          <option value="">De…</option>
          {characters.map((character) => <option key={character.name} value={nameKey(character.name)}>{character.name}</option>)}
        </select>
        <select aria-label="A" value={form.to} onChange={(event) => setForm({ ...form, to: event.target.value })}>
          <option value="">A…</option>
          {characters.map((character) => <option key={character.name} value={nameKey(character.name)}>{character.name}</option>)}
        </select>
        <select aria-label="Tipo de relación" value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })}>
          {RELATION_TYPES.map((type) => <option key={type.key} value={type.key}>{type.label}</option>)}
        </select>
        <input aria-label="Texto de la relación" value={form.label} placeholder="madre de, pareja, le debe dinero…" onChange={(event) => setForm({ ...form, label: event.target.value })} />
        <label className="relation-arrow">
          <input type="checkbox" checked={!form.mutual} onChange={(event) => setForm({ ...form, mutual: !event.target.checked })} />
          <span>Con flecha (solo de A a B)</span>
        </label>
        <button
          className="quiet-button"
          disabled={!form.from || !form.to || form.from === form.to}
          onClick={() => {
            addLink({ from: form.from, to: form.to, type: form.type, label: form.label.trim(), mutual: form.mutual });
            setForm({ ...form, label: "" });
          }}
        >
          <Plus size={14} />
          Añadir
        </button>
      </fieldset>

      <ul className="relation-list">
        {links.length === 0 && <li className="empty-note">Aún no hay relaciones. Arrastra desde el punto rojo de un personaje hasta otro, o usa «Nueva relación».</li>}
        {links.map((link) => (
          <li key={link.id}>
            <b>{nameOf(link.from)} {link.mutual ? "↔" : "→"} {nameOf(link.to)}</b>
            <select aria-label="Tipo" value={link.type} onChange={(event) => updateLink(link.id, { type: event.target.value })}>
              {RELATION_TYPES.map((type) => <option key={type.key} value={type.key}>{type.label}</option>)}
            </select>
            <input aria-label="Texto de la relación" value={link.label} placeholder="Texto corto" onChange={(event) => updateLink(link.id, { label: event.target.value })} />
            <label>
              <input type="checkbox" checked={!link.mutual} onChange={(event) => updateLink(link.id, { mutual: !event.target.checked })} />
              <span>Flecha</span>
            </label>
            <button className="icon-button" aria-label="Quitar la relación" title="Quitar la relación" onClick={() => removeLink(link.id)}>
              <Trash2 size={14} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
