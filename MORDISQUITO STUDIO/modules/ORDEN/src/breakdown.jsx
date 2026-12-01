import React, { useState } from "react";
import { sceneParts, formatEighths, numberedCast, sceneInfo, scenesInPlanOrder, sheetNumber, shortIntExt } from "./plan.js";
import { canWriteField, scenePages, writeFields } from "./contract.js";
import { detachFromScript, dropElement, isFromScript } from "./fromScript.js";
import { CATEGORIES, FX_TYPES, SOURCES, addElement, hasSheet, removeElement, sceneSheet, setSheetNotes, sourcingSummary, updateElement } from "./desglose.js";

const formatDate = (value) => (value ? new Date(`${value}T12:00:00`).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" }) : "—");
const rgb = (values) => `rgb(${values.join(", ")})`;

// Desglose: lista de escenas en orden de rodaje y, a la derecha, la hoja de la escena elegida
// (como la plantilla «Desglose de guion») o el resumen de lo que hay que conseguir.
export function BreakdownView({ project, plan, sceneId, onSelectScene, onChange, onChangeProject }) {
  const [mode, setMode] = useState("sheet"); // sheet | summary
  const order = scenesInPlanOrder(project, plan);
  if (!order.length) return <div className="ms-vacio"><h2>Aún no hay escenas</h2><p>Créalas en el plan de rodaje o escribe el guion en TRAMA.</p></div>;
  const current = order.find((item) => item.id === sceneId) ?? order[0];

  return (
    <div className="breakdown">
      <aside className="scene-list ms-panel">
        <div className="ms-pestanas">
          <button className={mode === "sheet" ? "activa" : ""} onClick={() => setMode("sheet")}>Hojas</button>
          <button className={mode === "summary" ? "activa" : ""} onClick={() => setMode("summary")}>Conseguir</button>
        </div>
        <ul className="lista">
          {order.map(({ id, dayNumber }) => {
            const item = sceneInfo(project, id);
            return (
              <li key={id} className={mode === "sheet" && id === current.id ? "activa" : ""} onClick={() => { setMode("sheet"); onSelectScene(id); }}>
                <b>#{sheetNumber(project, id)} · {item.code}</b> {item.location || item.heading}
                <small>{dayNumber ? `Jornada ${dayNumber}` : "Sin jornada"}{hasSheet(plan, id) ? " · ✓ desglosada" : ""}</small>
              </li>
            );
          })}
        </ul>
      </aside>
      {mode === "sheet"
        ? <Sheet project={project} plan={plan} sceneId={current.id} dayNumber={current.dayNumber} onChange={onChange} onChangeProject={onChangeProject} />
        : <Summary project={project} plan={plan} order={order} onOpen={(id) => { setMode("sheet"); onSelectScene(id); }} />}
    </div>
  );
}

// Hoja de desglose de una escena.
function Sheet({ project, plan, sceneId, dayNumber, onChange, onChangeProject }) {
  const info = sceneInfo(project, sceneId);
  const sheet = sceneSheet(plan, sceneId);
  const castNumbers = new Map(numberedCast(project).map(({ character, number }) => [character.id, number]));
  // Día de ficción y páginas del guion: campos de la escena del contrato que ORDEN puede rellenar.
  const sceneField = (key, label, placeholder) => (
    <label className="ms-campo">
      <span>{label}</span>
      <input value={info.scene?.[key] ?? ""} placeholder={placeholder} disabled={!canWriteField("scenes", info.scene, key)}
        title={canWriteField("scenes", info.scene, key) ? undefined : "Viene del guion: se corrige en TRAMA"}
        onChange={(event) => onChangeProject(writeFields(project, "scenes", sceneId, { [key]: event.target.value }))} />
    </label>
  );

  return (
    <div className="sheet hoja">
      <header className="hoja-cabecera">
        <div><span className="ms-rotulo">Hoja de desglose</span><h2>#{sheetNumber(project, sceneId)} · Escena {info.code}</h2></div>
        <span className="muted">Actualizada: {formatDate(sheet.sheetDate)}</span>
      </header>
      <div className="hoja-datos">
        <div><span className="ms-rotulo">I/E</span><b>{shortIntExt(info.intExt) || "—"}</b></div>
        <div><span className="ms-rotulo">Decorado</span><b>{info.location || info.heading || "—"}</b></div>
        <div><span className="ms-rotulo">D/N</span><b>{info.timeOfDay || "—"}</b></div>
        <div><span className="ms-rotulo">Páginas</span><b>{formatEighths(scenePages(project, sceneId)) || "—"}</b></div>
        <div><span className="ms-rotulo">Jornada</span><b>{dayNumber || "—"}</b></div>
        {sceneField("pageRange", "Pág. guion", "3-4")}
        {sceneField("storyDay", "Día de ficción", "1")}
      </div>
      {info.summary && <p className="hoja-descripcion">{info.summary}</p>}
      <section className="categoria">
        <h3><i style={{ background: rgb([139, 46, 35]) }} />Personajes</h3>
        <p>{info.characters.map((character) => `${character.name} (${castNumbers.get(character.id) ?? "—"})`).join(" · ") || "Sin personajes"}</p>
      </section>
      <div className="categorias">
        {CATEGORIES.map((category) => (
          <Category key={category.key} project={project} plan={plan} sceneId={sceneId} category={category} info={info}
            elements={sheet.elements.filter((element) => element.category === category.key)} onChange={onChange} />
        ))}
      </div>
      <label className="ms-campo">
        <span>Notas</span>
        <textarea rows={3} value={sheet.notes} placeholder="Nota 1: Revisar en detalle la decoración. Nota 2: Decidir la pista de música."
          onChange={(event) => onChange(setSheetNotes(plan, sceneId, event.target.value))} />
      </label>
    </div>
  );
}

// Una categoría de la hoja: sus elementos, cada uno con los campos que pide la categoría.
function Category({ project, plan, sceneId, category, info, elements, onChange }) {
  const update = (id, fields) => onChange(updateElement(plan, sceneId, id, fields));
  const characters = info.characters.length ? info.characters : project.characters;
  return (
    <section className="categoria">
      <h3><i style={{ background: rgb(category.rgb) }}>{category.mark === "■" ? "" : category.mark}</i>{category.label}</h3>
      {elements.map((element) => (
        <div key={element.id} className={`elemento ${element.goneFromScript ? "ya-no" : ""}`}>
          {isFromScript(element) && <span className="marca-guion" title="Viene del guion (etiquetado en TRAMA): su nombre, categoría y personaje se actualizan desde el guion" aria-label="del guion">G</span>}
          {category.fields.includes("character") && (
            <select value={element.characterId} disabled={isFromScript(element) && !element.goneFromScript} title={isFromScript(element) ? "Viene del guion" : "Personaje"} onChange={(event) => update(element.id, { characterId: event.target.value })} title="Personaje">
              <option value="">Personaje…</option>
              {characters.map((character) => <option key={character.id} value={character.id}>{character.name}</option>)}
            </select>
          )}
          <input className="nombre" value={element.name} placeholder={category.hint} readOnly={isFromScript(element) && !element.goneFromScript} title={isFromScript(element) && !element.goneFromScript ? "Viene del guion: se cambia en TRAMA, o con «Separar del guion»" : undefined} onChange={(event) => update(element.id, { name: event.target.value })} />
          {category.fields.includes("qty") && (
            <input className="cantidad" type="number" min="0" value={element.qty ?? ""} placeholder="Cant." title="Cantidad"
              onChange={(event) => update(element.id, { qty: event.target.value === "" ? null : Number(event.target.value) })} />
          )}
          {category.fields.includes("source") && (
            <select value={element.source} onChange={(event) => update(element.id, { source: event.target.value })} title="Procedencia">
              <option value="">Procedencia…</option>
              {SOURCES.map((source) => <option key={source}>{source}</option>)}
            </select>
          )}
          {category.fields.includes("fxType") && (
            <select value={element.fxType} onChange={(event) => update(element.id, { fxType: event.target.value })} title="Tipo de efecto">
              <option value="">FX / VFX</option>
              {FX_TYPES.map((type) => <option key={type}>{type}</option>)}
            </select>
          )}
          {element.goneFromScript ? (
            <span className="aviso-guion">
              <b>Ya no está en el guion</b>
              <button className="link" onClick={() => onChange(dropElement(plan, sceneId, element.id))}>Quitar</button>
              <button className="link" onClick={() => onChange(detachFromScript(plan, sceneId, element.id))}>Mantener</button>
            </span>
          ) : (
            <>
              {isFromScript(element) && <button className="link" title="Pasa a ser de ORDEN del todo y deja de cambiar con el guion" onClick={() => onChange(detachFromScript(plan, sceneId, element.id))}>Separar del guion</button>}
              <button className="x" title="Quitar" onClick={() => onChange(dropElement(plan, sceneId, element.id))}>×</button>
            </>
          )}
        </div>
      ))}
      <button className="add" onClick={() => onChange(addElement(plan, sceneId, category.key).plan)}>+ Añadir</button>
    </section>
  );
}

// Qué hay que conseguir para todo el rodaje, por procedencia (alquilar, comprar, pedir prestado…).
function Summary({ project, plan, order, onOpen }) {
  // Una escena repartida en partes cuenta en todas sus jornadas (p. ej. un alquiler).
  const rows = sourcingSummary(plan, order.flatMap(({ id }) => {
    const parts = sceneParts(plan, id);
    return parts.length ? parts.map((part) => ({ id, dayNumber: part.dayIndex + 1 })) : [{ id, dayNumber: 0 }];
  }));
  const label = Object.fromEntries(CATEGORIES.map((category) => [category.key, category.label]));
  if (!rows.length) return <div className="sheet"><div className="ms-vacio"><h2>Nada que conseguir todavía</h2><p>Marca la procedencia de los elementos en las hojas de desglose (propio, prestado, alquilado, comprado o fabricado).</p></div></div>;
  return (
    <div className="sheet">
      <h2>Qué hay que conseguir</h2>
      <table className="grid">
        <thead><tr><th>Procedencia</th><th>Elemento</th><th>Cant.</th><th>Categoría</th><th>Escenas</th><th>Jornadas</th></tr></thead>
        <tbody>
          {rows.map((row) => (
            <tr key={`${row.source}|${row.category}|${row.name}`}>
              <td><b>{row.source}</b></td>
              <td>{row.name}{row.gaps && <small className="warn-text">⚠ Alquilado en jornadas no seguidas</small>}</td>
              <td>{row.qty || ""}</td>
              <td>{label[row.category]}</td>
              <td>{row.sceneIds.map((id) => <button key={id} className="link" onClick={() => onOpen(id)}>{sceneInfo(project, id).code}</button>)}</td>
              <td>{row.days.join(", ") || "sin jornada"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
