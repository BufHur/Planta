import React from "react";
import { BREAKDOWN_CATEGORIES, formatEighths, numberedCast, sceneBreakdown, sceneInfo, scenePages, scenesInPlanOrder, updateBreakdown } from "./plan.js";

// Desglose: lista de escenas en orden de rodaje y, a la derecha, la hoja de la escena elegida.
export function BreakdownView({ project, plan, sceneId, onSelectScene, onChange }) {
  const order = scenesInPlanOrder(project, plan);
  if (!order.length) return <p className="hint pad">Este proyecto aún no tiene escenas. Escríbelas en TRAMA.</p>;
  const current = order.find((item) => item.id === sceneId) ?? order[0];
  const info = sceneInfo(project, current.id);
  const breakdown = sceneBreakdown(plan, current.id);
  const castNumbers = new Map(numberedCast(project).map(({ character, number }) => [character.id, number]));

  return (
    <div className="breakdown">
      <aside className="scene-list">
        {order.map(({ id, dayNumber }) => {
          const item = sceneInfo(project, id);
          const filled = Object.values(sceneBreakdown(plan, id)).some((value) => value?.trim());
          return (
            <button key={id} className={id === current.id ? "on" : ""} onClick={() => onSelectScene(id)}>
              <b>{item.code}</b> {item.location || item.heading}
              <small>{dayNumber ? `Jornada ${dayNumber}` : "Sin jornada"}{filled ? " · ✓" : ""}</small>
            </button>
          );
        })}
      </aside>
      <div className="sheet">
        <h2>Escena {info.code} · {info.location || info.heading}</h2>
        <p className="muted">
          {[info.intExt, info.timeOfDay].filter(Boolean).join(" / ")} · {formatEighths(scenePages(project, current.id)) || "sin"} págs. · {current.dayNumber ? `Jornada ${current.dayNumber}` : "sin jornada"}
        </p>
        {info.summary && <p>{info.summary}</p>}
        <section>
          <h2>Reparto (del guion)</h2>
          <p>{info.characters.map((character) => `${castNumbers.get(character.id) ?? ""}. ${character.name}`).join(" · ") || "Sin personajes"}</p>
        </section>
        <div className="fields">
          {BREAKDOWN_CATEGORIES.map((category) => (
            <label key={category.key} className="field wide">
              <span>{category.label}</span>
              <textarea rows={2} placeholder="Un elemento por línea" value={breakdown[category.key] ?? ""}
                onChange={(event) => onChange(updateBreakdown(plan, current.id, { [category.key]: event.target.value }))} />
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}
