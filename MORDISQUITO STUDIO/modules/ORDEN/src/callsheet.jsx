import React from "react";
import { actorOf, crew, setActor } from "./contract.js";
import { dayExtrasText } from "./desglose.js";
import { exportActorCallsPdf } from "./actorCallPdf.js";
import { generalCallOf, lightWarnings, dayEnd, daySchedule, itemPages, castCallRows, dayLocations, dayPages, formatEighths, numberedCast, sceneInfo, scenePages, updateCall, updateProduction } from "./plan.js";

// Filas editables (contactos, créditos, citación del equipo…): cada campo es una columna.
export function RowsEditor({ rows, fields, onChange, addLabel }) {
  const set = (index, key, value) => onChange(rows.map((row, at) => (at === index ? { ...row, [key]: value } : row)));
  return (
    <div className="rows">
      {rows.map((row, index) => (
        <div key={index} className="row">
          {fields.map((field) => (
            <input key={field.key} type={field.type ?? "text"} placeholder={field.label} value={row[field.key] ?? ""}
              style={{ flex: field.flex ?? 1 }} onChange={(event) => set(index, field.key, event.target.value)} />
          ))}
          <button className="x" title="Quitar" onClick={() => onChange(rows.filter((_, at) => at !== index))}>×</button>
        </div>
      ))}
      <button className="add" onClick={() => onChange([...rows, {}])}>+ {addLabel}</button>
    </div>
  );
}

export function Field({ label, children, wide }) {
  return <label className={`field ${wide ? "wide" : ""}`}><span>{label}</span>{children}</label>;
}

// La pestaña Producción está en production.jsx.

export const locationNumber = (project, name) => {
  const index = project.locations.findIndex((location) => location.name === name);
  return index < 0 ? "" : `L${index + 1}`;
};

// Orden del día de una jornada: horarios, entorno, escenas con hora, citación de actores y equipo.
export function CallSheetView({ project, plan, dayId, onSelectDay, onChange, onChangeProject }) {
  if (!plan.days.length) return <p className="hint pad">Crea jornadas en el plan de rodaje para preparar sus órdenes del día.</p>;
  const index = Math.max(0, plan.days.findIndex((day) => day.id === dayId));
  const day = plan.days[index];
  const call = day.call;
  const set = (fields) => onChange(updateCall(plan, day.id, fields));
  // Si la jornada tiene hora de inicio, el fin de jornada sale de inicio + duración salvo que se escriba otro.
  // La citación general sale de la hora de inicio de la jornada si no se escribe otra (M22).
  const computed = { wrap: dayEnd(plan, day), generalCall: day.start };
  const time = (key, label) => (
    <Field label={label}><input type="time" value={call[key] || computed[key] || ""} title={!call[key] && computed[key] ? (key === "generalCall" ? "Heredada de la hora de inicio de la jornada" : "Calculado: inicio + duración de la jornada") : undefined}
      onChange={(event) => set({ [key]: event.target.value })} /></Field>
  );
  const cast = castCallRows(project, plan, day);
  // Aviso: el actor queda listo después de que empiece su primera escena.
  const late = (row) => Boolean(row.firstTime && row.call.ready && row.call.ready > row.firstTime);
  const castNumbers = new Map(numberedCast(project).map(({ character, number }) => [character.id, number]));
  const setCastCall = (characterId, fields) => set({ castCalls: { ...call.castCalls, [characterId]: { ...call.castCalls[characterId], ...fields } } });
  const schedule = daySchedule(plan, day).times;
  // Equipo técnico (Producción) que aún no está citado en esta jornada.
  const crewToCall = crew(project).filter((item) => item.name.trim())
    .map((item) => ({ label: [item.role, item.name.trim()].filter(Boolean).join(" — ") }))
    .filter((item) => !call.crew.some((row) => row.role === item.label));
  const extrasSuggestion = dayExtrasText(project, plan, day, (id) => sceneInfo(project, id).code);
  const others = plan.days.flatMap((item) => (item.id === day.id ? [] : item.sceneIds));

  return (
    <div className="sheet">
      <nav className="day-picker">
        {plan.days.map((item, at) => (
          <button key={item.id} className={item.id === day.id ? "on" : ""} onClick={() => onSelectDay(item.id)}>
            Orden nº {at + 1}{item.date ? ` · ${new Date(`${item.date}T12:00:00`).toLocaleDateString("es-ES", { day: "numeric", month: "short" })}` : ""}
          </button>
        ))}
      </nav>
      <p className="muted">
        Jornada {index + 1} · {day.date ? new Date(`${day.date}T12:00:00`).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" }) : "sin fecha (ponla en el plan)"} · {day.sceneIds.length} esc. · {formatEighths(dayPages(project, plan, day)) || "0"} págs. · {dayLocations(project, day).join(" / ") || "sin localización"}
      </p>

      <section>
        <h2>Horario de la jornada</h2>
        <div className="fields">
          {time("generalCall", "Citación general")}{time("ready", "Listos")}{time("lunch", "Comida")}
          {time("snack", "Bocata")}{time("dinner", "Cena")}{time("wrap", "Fin de jornada")}
        </div>
      </section>

      <section>
        <h2>Lugar y previsión</h2>
        <div className="fields">
          <Field label="Punto de encuentro" wide><input value={call.meetingPoint} onChange={(event) => set({ meetingPoint: event.target.value })} /></Field>
          {time("sunrise", "Amanecer")}{time("sunset", "Anochecer")}
          <Field label="Previsión meteorológica" wide><input value={call.weather} placeholder="Nubes y claros, 19 °C / 13 °C" onChange={(event) => set({ weather: event.target.value })} /></Field>
        </div>
        {lightWarnings(project, plan, day).map((warning) => <p key={warning} className="warn-text">⚠ {warning}</p>)}
        {(!call.sunrise || !call.sunset || !day.start) && <p className="hint">Con amanecer, anochecer y la hora de inicio de la jornada (en el plan), ORDEN avisa de los exteriores que se quedan sin luz.</p>}
      </section>

      <section>
        <h2>Escenas en orden de rodaje</h2>
        <table className="grid">
          <thead><tr><th>Hora</th><th>Esc.</th><th>Efecto</th><th>Págs.</th><th>Set — sinopsis</th><th>Pers.</th><th>Loc.</th></tr></thead>
          <tbody>
            {day.sceneIds.map((id) => {
              const info = sceneInfo(project, id);
              const item = day.items.find((entry) => entry.type === "scene" && entry.sceneId === id);
              return (
                <tr key={id}>
                  <td><input type="time" value={call.times[id] || schedule[item.id] || ""} title={call.times[id] ? "Hora escrita a mano" : "Hora calculada desde el inicio de la jornada"} onChange={(event) => set({ times: { ...call.times, [id]: event.target.value } })} /></td>
                  <td><b>{info.code}</b></td>
                  <td>{[info.intExt, info.timeOfDay].filter(Boolean).join("/")}</td>
                  <td>{formatEighths(itemPages(project, plan, item))}</td>
                  <td><b>{info.location || info.heading}</b>{info.summary && <small>{info.summary}</small>}</td>
                  <td>{info.characters.map((character) => castNumbers.get(character.id)).join(", ")}</td>
                  <td>{locationNumber(project, info.location)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <Field label="Escena de reserva (por si falla algo)" wide>
          <select value={call.reserveSceneId} onChange={(event) => set({ reserveSceneId: event.target.value })}>
            <option value="">Ninguna</option>
            {others.map((id) => { const info = sceneInfo(project, id); return <option key={id} value={id}>{info.code} · {info.location || info.heading}</option>; })}
          </select>
        </Field>
      </section>

      <section>
        <h2>Citación de actores</h2>
        <table className="grid">
          <thead><tr><th title="Quién se cita en esta orden. Los personajes que solo son voz en off no se citan por defecto">Citar</th><th>Nº</th><th>Personaje</th><th>Actor / actriz</th><th>Escenas</th><th title="Hora a la que empieza su primera escena, según el horario de la jornada">1.ª escena</th><th title="Empieza · Continúa · Descansa · Termina">ECDT</th><th>Recogida</th><th>Vest./Maq./Pel.</th><th>Listos</th><th>Fin</th><th /></tr></thead>
          <tbody>
            {cast.map((row) => (
              <tr key={row.character.id} className={row.cited ? "" : "sin-citar"}>
                <td><input type="checkbox" checked={row.cited} onChange={(event) => setCastCall(row.character.id, { cite: event.target.checked })}
                  title={row.voiceOnly ? "Solo voz en off (V.O.) en sus escenas de hoy: no se cita por defecto" : "Quitar o poner en la citación (y en el PDF)"} /></td>
                <td>{row.castNumber}</td>
                <td><b>{row.character.name}</b>{row.voiceOnly && <small> V.O.</small>}</td>
                <td><input value={row.actor} placeholder="—" onChange={(event) => onChangeProject(setActor(project, row.character.id, event.target.value))} /></td>
                <td>{row.scenes.join(", ")}</td>
                <td className={late(row) ? "warn-text" : ""} title={late(row) ? `Listo a las ${row.call.ready}, después de que empiece su primera escena` : undefined}><b>{row.firstTime || "—"}</b>{late(row) && " ⚠"}</td>
                <td><b>{row.status}</b></td>
                {["pickup", "makeup", "ready", "end"].map((key) => (
                  <td key={key}><input type="time" value={row.call[key] ?? ""} onChange={(event) => setCastCall(row.character.id, { [key]: event.target.value })} /></td>
                ))}
                <td><button className="link" title="PDF de citación solo para este actor, para enviárselo" onClick={() => exportActorCallsPdf(project, plan, day.id, [row.character.id])}>Citación</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!cast.length && <p className="hint">Ningún personaje en las escenas de esta jornada.</p>}
        {cast.length > 0 && (
          <p className="hint">
            Cada actor se cita a su hora: la columna «1.ª escena» dice cuándo entra a rodar{day.start ? "" : " (pon la hora de inicio de la jornada en el plan para verla)"}.{" "}
            <button className="link" onClick={() => exportActorCallsPdf(project, plan, day.id)}>Citaciones individuales (PDF, una hoja por actor)</button>
          </p>
        )}
        <Field label="Figuración" wide>
          <textarea rows={2} value={call.extras} placeholder={extrasSuggestion || "11 hombres, 9 mujeres jóvenes (25-30 años) · citación 12:00"} onChange={(event) => set({ extras: event.target.value })} />
        </Field>
        {extrasSuggestion && !call.extras && <p className="hint">Sugerencia del desglose (en gris): <button className="link" onClick={() => set({ extras: extrasSuggestion })}>Usar el desglose</button> y editarla. Si lo dejas vacío, el PDF usa la del desglose.</p>}
      </section>

      <section>
        <h2>Citación del equipo técnico</h2>
        <RowsEditor rows={call.crew} addLabel="Puesto" onChange={(crew) => set({ crew })}
          fields={[{ key: "role", label: "Puesto (Director, Script, Eléctricos…)", flex: 2 }, { key: "time", label: "Hora", type: "time" }]} />
        {crewToCall.length > 0 && (
          <p className="hint">
            <button className="link" onClick={() => set({ crew: [...call.crew, ...crewToCall.map((item) => ({ role: item.label, time: generalCallOf(day) }))] })}>
              Citar a todo el equipo ({crewToCall.length})
            </button>
            {" "}a la hora de la citación general; luego ajusta la hora de cada uno.
          </p>
        )}
      </section>

      <section>
        <h2>Notas al equipo</h2>
        <textarea rows={4} value={call.teamNotes} placeholder="Una nota por línea" onChange={(event) => set({ teamNotes: event.target.value })} />
      </section>
    </div>
  );
}
