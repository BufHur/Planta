import React from "react";
import { actorOf, setActor, setLocationFields } from "./contract.js";
import { HoursPicker } from "./widgets.jsx";
import { dayExtrasText } from "./desglose.js";
import { dayEnd, updateSchedule, daySchedule, itemPages, castCallRows, dayLocations, dayPages, formatEighths, numberedCast, sceneInfo, scenePages, updateCall, updateProduction } from "./plan.js";

// Filas editables (contactos, créditos, citación del equipo…): cada campo es una columna.
function RowsEditor({ rows, fields, onChange, addLabel }) {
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

function Field({ label, children, wide }) {
  return <label className={`field ${wide ? "wide" : ""}`}><span>{label}</span>{children}</label>;
}

// Datos fijos del rodaje: cabecera de equipo, contactos, hospital, reparto y direcciones.
export function ProductionView({ project, plan, onChange, onChangeProject }) {
  const production = plan.production;
  const set = (fields) => onChange(updateProduction(plan, fields));
  const work = (key) => (event) => onChangeProject({ ...project, work: { ...project.work, [key]: event.target.value } });
  return (
    <div className="sheet">
      <section>
        <h2>Película</h2>
        <div className="fields">
          <Field label="Título" wide><input value={project.work.title} onChange={work("title")} /></Field>
          <Field label="Productora" wide><input value={project.work.production} onChange={work("production")} /></Field>
          <Field label="Dirección" wide><input value={project.work.direction} onChange={work("direction")} /></Field>
        </div>
      </section>
      <section>
        <h2>Calendario del rodaje</h2>
        <div className="fields">
          <Field label="Jornada por defecto (la comida cuenta dentro)"><HoursPicker value={plan.schedule.dayHours} onChange={(dayHours) => onChange(updateSchedule(plan, { dayHours }))} /></Field>
          <label className="field"><span>Fechas seguidas</span><span><input type="checkbox" checked={plan.schedule.skipWeekends} onChange={(event) => onChange(updateSchedule(plan, { skipWeekends: event.target.checked }))} /> sin fines de semana</span></label>
        </div>
        <p className="hint">Cada jornada puede tener otra duración: selecciónala en el plan.</p>
      </section>
      <section>
        <h2>Equipo (cabecera de la orden)</h2>
        <RowsEditor rows={production.credits} addLabel="Departamento" onChange={(credits) => set({ credits })}
          fields={[{ key: "department", label: "Departamento (Dirección, Producción, Fotografía…)" }, { key: "names", label: "Nombres", flex: 2 }]} />
      </section>
      <section>
        <h2>Contactos en rodaje</h2>
        <RowsEditor rows={production.contacts} addLabel="Contacto" onChange={(contacts) => set({ contacts })}
          fields={[{ key: "role", label: "Cargo (Jefe de producción…)" }, { key: "name", label: "Nombre" }, { key: "phone", label: "Teléfono", type: "tel" }]} />
      </section>
      <section>
        <h2>Hospital más cercano</h2>
        <textarea rows={2} value={production.hospital} placeholder="Nombre, dirección y teléfono" onChange={(event) => set({ hospital: event.target.value })} />
      </section>
      <section>
        <h2>Reparto</h2>
        {numberedCast(project).map(({ character, number }) => (
          <div key={character.id} className="row">
            <span className="tag">{number}. {character.name}</span>
            <input placeholder="Actor / actriz" value={actorOf(project, character.id)}
              onChange={(event) => onChangeProject(setActor(project, character.id, event.target.value))} />
          </div>
        ))}
      </section>
      <section>
        <h2>Localizaciones</h2>
        {project.locations.map((location, index) => (
          <div key={location.id} className="row">
            <span className="tag">L{index + 1}. {location.name}</span>
            <select value={location.kind} title="Localización natural o estudio (plató)"
              onChange={(event) => onChangeProject(setLocationFields(project, location.id, { kind: event.target.value }))}>
              <option value="">Loc. / Est.</option><option value="natural">Localización</option><option value="estudio">Estudio</option>
            </select>
            <input placeholder="Dirección" value={location.address}
              onChange={(event) => onChangeProject(setLocationFields(project, location.id, { address: event.target.value }))} />
          </div>
        ))}
      </section>
    </div>
  );
}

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
  const computed = { wrap: dayEnd(plan, day) };
  const time = (key, label) => (
    <Field label={label}><input type="time" value={call[key] || computed[key] || ""} title={!call[key] && computed[key] ? "Calculado: inicio + duración de la jornada" : undefined}
      onChange={(event) => set({ [key]: event.target.value })} /></Field>
  );
  const cast = castCallRows(project, plan, day);
  const castNumbers = new Map(numberedCast(project).map(({ character, number }) => [character.id, number]));
  const setCastCall = (characterId, fields) => set({ castCalls: { ...call.castCalls, [characterId]: { ...call.castCalls[characterId], ...fields } } });
  const schedule = daySchedule(plan, day).times;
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
          <thead><tr><th>Nº</th><th>Personaje</th><th>Actor / actriz</th><th>Escenas</th><th title="Empieza · Continúa · Descansa · Termina">ECDT</th><th>Recogida</th><th>Vest./Maq./Pel.</th><th>Listos</th><th>Fin</th></tr></thead>
          <tbody>
            {cast.map((row) => (
              <tr key={row.character.id}>
                <td>{row.castNumber}</td>
                <td><b>{row.character.name}</b></td>
                <td><input value={row.actor} placeholder="—" onChange={(event) => onChangeProject(setActor(project, row.character.id, event.target.value))} /></td>
                <td>{row.scenes.join(", ")}</td>
                <td><b>{row.status}</b></td>
                {["pickup", "makeup", "ready", "end"].map((key) => (
                  <td key={key}><input type="time" value={row.call[key] ?? ""} onChange={(event) => setCastCall(row.character.id, { [key]: event.target.value })} /></td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {!cast.length && <p className="hint">Ningún personaje en las escenas de esta jornada.</p>}
        <Field label="Figuración" wide>
          <textarea rows={2} value={call.extras} placeholder={extrasSuggestion || "11 hombres, 9 mujeres jóvenes (25-30 años) · citación 12:00"} onChange={(event) => set({ extras: event.target.value })} />
        </Field>
        {extrasSuggestion && !call.extras && <p className="hint">Sugerencia del desglose (en gris): <button className="link" onClick={() => set({ extras: extrasSuggestion })}>Usar el desglose</button> y editarla. Si lo dejas vacío, el PDF usa la del desglose.</p>}
      </section>

      <section>
        <h2>Citación del equipo técnico</h2>
        <RowsEditor rows={call.crew} addLabel="Puesto" onChange={(crew) => set({ crew })}
          fields={[{ key: "role", label: "Puesto (Director, Script, Eléctricos…)", flex: 2 }, { key: "time", label: "Hora", type: "time" }]} />
      </section>

      <section>
        <h2>Notas al equipo</h2>
        <textarea rows={4} value={call.teamNotes} placeholder="Una nota por línea" onChange={(event) => set({ teamNotes: event.target.value })} />
      </section>
    </div>
  );
}
