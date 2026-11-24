import React, { useRef } from "react";
import { ImagePlus, X } from "lucide-react";
import {
  acceptWarning, continuityWarnings, unacceptWarning, patchShot, shotData, shotRefOf, addAsset, addManualProp, addPlanProps, characterData, copyCharacter, missingPlanProps, patchProp, propIsOnPlan, removeProp, copySources, ordenSuggestions, overBudget, patchCharacter, patchScene,
  pruneAssets, sceneData, sceneName, continuityBytes,
} from "./continuity";
import { reducePhoto } from "./continuityPhoto";
import { shotListRows } from "./equipment";

// Pestaña «Continuidad» (raccord) de la escena abierta: docs/RACCORD-EN-SET.md. Sencillo por
// defecto: una ficha por personaje con lo que cambia entre planos. SET sugiere; la persona decide.
const FIELDS = [
  ["wardrobe", "Vestuario", "Camisa azul, vaquero"],
  ["hair", "Peinado", "Pelo recogido"],
  ["makeup", "Maquillaje", "Herida en la ceja izquierda"],
  ["props", "En las manos", "Vaso medio lleno"],
  ["state", "Estado", "Mojado, cansado…"],
];

export function PhotoStrip({ ids, assets, onAdd, onRemove, label = "Añadir foto" }) {
  const input = useRef(null);
  return (
    <div className="continuity-photos">
      {ids.map((id) => assets[id] && (
        <span key={id} className="continuity-photo">
          <img src={assets[id]} alt="Foto de referencia" />
          <button type="button" aria-label="Quitar foto" onClick={() => onRemove(id)}><X size={11} /></button>
        </span>
      ))}
      <button type="button" className="continuity-add-photo" onClick={() => input.current?.click()}><ImagePlus size={14} /> {label}</button>
      <input ref={input} className="visually-hidden" type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple onChange={async (event) => {
        const files = [...(event.target.files ?? [])];
        event.target.value = "";
        for (const file of files) {
          try { onAdd(await reducePhoto(file)); } catch { /* una foto que no se puede leer se ignora */ }
        }
      }} />
    </div>
  );
}

export default function ContinuityPanel({ studio, continuity, sceneId, planId, objects = [], onChange, onNotice, onExportPdf }) {
  const scene = studio.scenes.find((item) => item.id === sceneId);
  if (!scene) return <div className="continuity-panel"><p className="property-hint">Esta escena aún no está en el proyecto.</p></div>;
  const data = sceneData(continuity, sceneId);
  const characters = (scene.characterIds ?? [])
    .map((id) => studio.characters.find((character) => character.id === id))
    .filter((character) => character && character.status !== "missing");
  const update = (updater) => onChange((current) => pruneAssets(updater(current)));
  const addPhoto = (target, dataUrl) => onChange((current) => {
    const { continuity: withAsset, id } = addAsset(current, dataUrl);
    const next = target(withAsset, id);
    if (overBudget(next)) onNotice?.("El proyecto pasa de 20 MB por las fotos de continuidad: quita alguna o redúcelas.");
    return next;
  });
  const shotRows = shotListRows(objects, []);
  const warnings = continuityWarnings(studio, continuity, sceneId);
  const open = warnings.filter((warning) => !warning.accepted);
  const accepted = warnings.filter((warning) => warning.accepted);
  const warningsOf = (characterId) => open.filter((warning) => warning.characterId === characterId);
  const when = [scene.intExt, scene.timeOfDay].filter(Boolean).join(" ");

  return (
    <div className="continuity-panel">
      <header className="continuity-head">
        <strong>{sceneName(studio, scene)}</strong>
        <span>{scene.storyDay ? `Día ${scene.storyDay}` : "Sin día de ficción"}{when ? ` · ${when}` : ""}</span>
        {!scene.storyDay && <small className="property-hint">El día de ficción lo pone TRAMA en el guion; sin él, SET no sabe qué escenas son seguidas.</small>}
      </header>
      {(open.length > 0 || accepted.length > 0) && (
        <section className="continuity-warnings" aria-label="Avisos de continuidad">
          {open.map((warning) => (
            <div key={warning.key} className={`continuity-warning is-${warning.kind}`}>
              <span>{warning.message}</span>
              <button type="button" onClick={() => update((current) => acceptWarning(current, sceneId, warning.key))}>{warning.kind === "missing" ? "No hace falta" : "Cambio intencionado"}</button>
            </div>
          ))}
          {accepted.length > 0 && (
            <details>
              <summary>{accepted.length} {accepted.length === 1 ? "aviso dado por bueno" : "avisos dados por buenos"}</summary>
              {accepted.map((warning) => (
                <div key={warning.key} className="continuity-warning is-accepted">
                  <span>{warning.message}</span>
                  <button type="button" onClick={() => update((current) => unacceptWarning(current, sceneId, warning.key))}>Volver a avisar</button>
                </div>
              ))}
            </details>
          )}
        </section>
      )}
      <label className="field full">
        <span>Notas de la escena</span>
        <div><textarea rows={2} value={data.notes} placeholder="Lo que hay que tener en cuenta en toda la escena" onChange={(event) => update((current) => patchScene(current, sceneId, { notes: event.target.value }))} /></div>
      </label>

      <h3 className="continuity-title">Personajes</h3>
      {!characters.length && <p className="property-hint">Esta escena no tiene personajes en el guion.</p>}
      {characters.map((character) => {
        const ficha = characterData(continuity, sceneId, character.id);
        const sources = copySources(studio, continuity, sceneId, character.id);
        const suggestions = ordenSuggestions(studio, sceneId, character.id);
        const source = ficha.sameAs ? studio.scenes.find((item) => item.id === ficha.sameAs) : null;
        return (
          <section key={character.id} className="continuity-card">
            <h4>{character.name}{warningsOf(character.id).length > 0 && <span className="continuity-flag" title="Hay un aviso para este personaje">●</span>}</h4>
            {sources.length > 0 && (
              <label className="field full">
                <span>Igual que en…</span>
                <div>
                  <select value="" onChange={(event) => { if (event.target.value) update((current) => copyCharacter(current, sceneId, character.id, event.target.value)); }}>
                    <option value="">Copiar de otra escena del mismo día</option>
                    {sources.map((other) => <option key={other.id} value={other.id}>{sceneName(studio, other)}</option>)}
                  </select>
                </div>
              </label>
            )}
            {source && <small className="property-hint">Copiado de {sceneName(studio, source)}; puedes cambiarlo.</small>}
            {FIELDS.map(([key, label, placeholder]) => (
              <label key={key} className="field full">
                <span>{label}</span>
                <div>
                  <input value={ficha[key]} placeholder={placeholder} onChange={(event) => update((current) => patchCharacter(current, sceneId, character.id, { [key]: event.target.value, sameAs: ficha.sameAs }))} />
                </div>
                {key === "wardrobe" && suggestions.wardrobe.length > 0 && !ficha.wardrobe && (
                  <div className="continuity-suggest">En el desglose: {suggestions.wardrobe.map((name) => <button key={name} type="button" onClick={() => update((current) => patchCharacter(current, sceneId, character.id, { wardrobe: name }))}>{name}</button>)}</div>
                )}
                {key === "makeup" && suggestions.makeup.length > 0 && !ficha.makeup && (
                  <div className="continuity-suggest">En el desglose: {suggestions.makeup.map((name) => <button key={name} type="button" onClick={() => update((current) => patchCharacter(current, sceneId, character.id, { makeup: name }))}>{name}</button>)}</div>
                )}
              </label>
            ))}
            <PhotoStrip
              ids={ficha.photos}
              assets={continuity.assets}
              onAdd={(dataUrl) => addPhoto((withAsset, id) => patchCharacter(withAsset, sceneId, character.id, { photos: [...characterData(withAsset, sceneId, character.id).photos, id] }), dataUrl)}
              onRemove={(id) => update((current) => patchCharacter(current, sceneId, character.id, { photos: characterData(current, sceneId, character.id).photos.filter((photo) => photo !== id) }))}
            />
          </section>
        );
      })}
      <h3 className="continuity-title">Atrezo de la escena</h3>
      {data.props.length === 0 && <p className="property-hint">Anota cómo está cada objeto al empezar y al terminar la escena: «vela entera» → «vela por la mitad».</p>}
      {data.props.map((prop) => (
        <section key={prop.id} className="continuity-card continuity-prop">
          <div className="continuity-prop-head">
            <input value={prop.name} placeholder="Objeto" aria-label="Nombre del objeto" onChange={(event) => update((current) => patchProp(current, sceneId, prop.id, { name: event.target.value }))} />
            <button type="button" className="continuity-remove" aria-label={`Quitar ${prop.name || "objeto"}`} onClick={() => update((current) => removeProp(current, sceneId, prop.id))}><X size={12} /></button>
          </div>
          {!propIsOnPlan(prop, objects) && <small className="property-hint">Este objeto ya no está en la planta.</small>}
          <div className="continuity-prop-states">
            <label><span>Al empezar</span><input value={prop.start} placeholder="Vela entera" onChange={(event) => update((current) => patchProp(current, sceneId, prop.id, { start: event.target.value }))} /></label>
            <label><span>Al terminar</span><input value={prop.end} placeholder="Por la mitad" onChange={(event) => update((current) => patchProp(current, sceneId, prop.id, { end: event.target.value }))} /></label>
          </div>
        </section>
      ))}
      <div className="continuity-actions">
        {missingPlanProps(continuity, sceneId, objects).length > 0 && (
          <button type="button" className="save-copy" onClick={() => update((current) => addPlanProps(current, sceneId, objects))}>Traer los objetos de la planta ({missingPlanProps(continuity, sceneId, objects).length})</button>
        )}
        <button type="button" className="save-copy" onClick={() => update((current) => addManualProp(current, sceneId))}>Añadir objeto a mano</button>
      </div>
      <h3 className="continuity-title">Por plano</h3>
      {shotRows.length === 0 && <p className="property-hint">Los planos son las cámaras de la planta: añade una cámara y aparecerá aquí.</p>}
      {shotRows.map((row) => {
        const ref = shotRefOf(planId, row.id);
        const shot = shotData(continuity, sceneId, ref);
        return (
          <section key={row.id} className="continuity-card">
            <h4>{row.number ? `Plano ${row.number}` : row.name}{row.number && row.name ? ` · ${row.name}` : ""}{row.size ? ` · ${row.size}` : ""}</h4>
            <label className="field full">
              <span>Nota de raccord</span>
              <div><textarea rows={2} value={shot.notes} placeholder="Qué hace cada personaje al cortar, hacia dónde mira, qué se oye" onChange={(event) => update((current) => patchShot(current, sceneId, ref, { notes: event.target.value }))} /></div>
            </label>
            <PhotoStrip
              ids={shot.photos}
              assets={continuity.assets}
              onAdd={(dataUrl) => addPhoto((withAsset, id) => patchShot(withAsset, sceneId, ref, { photos: [...shotData(withAsset, sceneId, ref).photos, id] }), dataUrl)}
              onRemove={(id) => update((current) => patchShot(current, sceneId, ref, { photos: shotData(current, sceneId, ref).photos.filter((photo) => photo !== id) }))}
            />
          </section>
        );
      })}
      <h3 className="continuity-title">Hoja de continuidad</h3>
      <div className="continuity-actions">
        <button type="button" className="save-copy" onClick={() => onExportPdf?.("scene")}>PDF de esta escena</button>
        {scene.storyDay && <button type="button" className="save-copy" onClick={() => onExportPdf?.("day")}>PDF del día {scene.storyDay}</button>}
      </div>
      {continuityBytes(continuity) > 0 && <small className="property-hint">Fotos de continuidad: {(continuityBytes(continuity) / 1048576).toFixed(1)} MB de 20 MB.</small>}
    </div>
  );
}
