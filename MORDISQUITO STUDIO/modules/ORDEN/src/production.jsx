import React from "react";
import {
  DEPARTMENTS, actorOf, addPerson, addUsualRoles, castPerson, creditsFromCrew, crew, removePerson, setActor, setLocationFields, updatePerson,
} from "./contract.js";
import { HoursPicker } from "./widgets.jsx";
import { castDayOutOfDays, castWindow, numberedCast, updateProduction, updateSchedule } from "./plan.js";
import { Field, RowsEditor } from "./callsheet.jsx";

const shortDate = (value) => (value ? new Date(`${value}T12:00:00`).toLocaleDateString("es-ES", { day: "numeric", month: "short" }) : "");

// Producción: datos de la obra, calendario, equipo técnico por departamentos, reparto,
// cabecera de la orden, contactos, hospital y localizaciones (como «Gestión de equipo y reparto»).
// Equipo y reparto viven en `people` del contrato; direcciones y tipo, en las localizaciones.
export function ProductionView({ project, plan, onChange, onChangeProject }) {
  const production = plan.production;
  const set = (fields) => onChange(updateProduction(plan, fields));
  const work = (key) => (event) => onChangeProject({ ...project, work: { ...project.work, [key]: event.target.value } });
  const person = (id, key) => (event) => onChangeProject(updatePerson(project, id, { [key]: event.target.value }));

  // Logo de la productora: se guarda como imagen dentro del proyecto (work.logo) para cabeceras y PDF.
  const loadLogo = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => onChangeProject({ ...project, work: { ...project.work, logo: String(reader.result) } });
    reader.readAsDataURL(file);
  };

  return (
    <div className="sheet produccion-vista">
      <section>
        <h2>Película</h2>
        <div className="fields">
          <Field label="Título" wide><input value={project.work.title} onChange={work("title")} /></Field>
          <Field label="Productora" wide><input value={project.work.production} onChange={work("production")} /></Field>
          <Field label="Dirección" wide><input value={project.work.direction} onChange={work("direction")} /></Field>
          <Field label="Logo de la productora">
            <span className="logo-campo">
              {project.work.logo && <img src={project.work.logo} alt="Logo de la productora" />}
              <label className="ms-boton">{project.work.logo ? "Cambiar" : "Subir imagen"}<input type="file" accept="image/png,image/jpeg" hidden onChange={(event) => loadLogo(event.target.files[0])} /></label>
              {project.work.logo && <button className="ms-boton" onClick={() => onChangeProject({ ...project, work: { ...project.work, logo: "" } })}>Quitar</button>}
            </span>
          </Field>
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
        <h2>Equipo técnico</h2>
        <datalist id="orden-puestos">{DEPARTMENTS.flatMap((department) => department.roles).map((role) => <option key={role} value={role} />)}</datalist>
        {DEPARTMENTS.map((department) => {
          const people = crew(project).filter((item) => item.department === department.name);
          return (
            <div key={department.name} className="departamento">
              <h3>{department.name}</h3>
              {people.map((item) => (
                <div key={item.id} className="row">
                  <input placeholder="Puesto" list="orden-puestos" value={item.role} style={{ flex: 1.3 }} onChange={person(item.id, "role")} />
                  <input placeholder="Nombre" value={item.name} style={{ flex: 1.3 }} onChange={person(item.id, "name")} />
                  <input placeholder="Teléfono" type="tel" value={item.phone} onChange={person(item.id, "phone")} />
                  <input placeholder="Email" type="email" value={item.email} onChange={person(item.id, "email")} />
                  <input placeholder="Fechas (empieza – termina)" value={item.dates} onChange={person(item.id, "dates")} />
                  <button className="x" title="Quitar" onClick={() => onChangeProject(removePerson(project, item.id))}>×</button>
                </div>
              ))}
              <div className="row acciones">
                <button className="add" onClick={() => onChangeProject(addPerson(project, { kind: "equipo", department: department.name }).project)}>+ Persona</button>
                <button className="add" title={department.roles.join(", ")} onClick={() => onChangeProject(addUsualRoles(project, department.name))}>+ Puestos habituales</button>
              </div>
            </div>
          );
        })}
      </section>

      <section>
        <h2>Reparto</h2>
        <table className="grid reparto">
          <thead><tr><th>Nº</th><th>Personaje</th><th>Actor / actriz</th><th>Tipo</th><th>Teléfono</th><th>Email</th><th>Representante</th><th>Medidas</th><th title="Primera y última jornada (E y T del ECDT), calculadas desde el plan">Empieza – termina</th></tr></thead>
          <tbody>
            {numberedCast(project).map(({ character, number }) => {
              const actor = castPerson(project, character.id);
              const window = castWindow(project, plan, character.id);
              const field = (key, placeholder, type = "text") => (
                <td><input type={type} value={actor?.[key] ?? ""} placeholder={actor ? placeholder : ""} disabled={!actor} title={actor ? undefined : "Escribe primero el actor o actriz"} onChange={person(actor?.id, key)} /></td>
              );
              return (
                <tr key={character.id}>
                  <td>{number}</td>
                  <td><b>{character.name}</b></td>
                  <td><input value={actorOf(project, character.id)} placeholder="Actor / actriz" onChange={(event) => onChangeProject(setActor(project, character.id, event.target.value))} /></td>
                  <td>
                    <select value={actor?.role ?? ""} disabled={!actor} onChange={person(actor?.id, "role")}>
                      <option value="">—</option><option value="principal">Principal</option><option value="secundario">Secundario</option>
                    </select>
                  </td>
                  {field("phone", "Teléfono", "tel")}
                  {field("email", "Email", "email")}
                  {field("agent", "Nombre y teléfono")}
                  {field("measurements", "178 · 115-90-85")}
                  <td className="muted">{window ? `J${window.first.number}${window.first.date ? ` (${shortDate(window.first.date)})` : ""} – J${window.last.number}${window.last.date ? ` (${shortDate(window.last.date)})` : ""} · ${window.count} d` : "sin jornadas"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="hint">La figuración se desglosa por escena (Desglose → Figuración) y pasa sola a la orden del día.</p>
      </section>

      <section>
        <h2>Calendario de actores</h2>
        <CastCalendar project={project} plan={plan} />
        <p className="hint">E: empieza · C: continúa · D: descansa (está contratado pero no rueda) · T: termina. «Exportar PDF» saca este cuadro.</p>
      </section>

      <section>
        <h2>Cabecera de la orden del día</h2>
        <RowsEditor rows={production.credits} addLabel="Departamento" onChange={(credits) => set({ credits })}
          fields={[{ key: "department", label: "Departamento (Dirección, Producción, Fotografía…)" }, { key: "names", label: "Nombres", flex: 2 }]} />
        <p className="hint">
          Si la dejas vacía, la orden del día usa el equipo técnico.{" "}
          <button className="link" onClick={() => set({ credits: creditsFromCrew(project) })}>Rellenar desde el equipo</button>
        </p>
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
        <h2>Localizaciones</h2>
        {project.locations.map((location, index) => (
          <div key={location.id} className="row">
            <span className="tag">L{index + 1}. {location.name}</span>
            <select value={location.kind} title="Localización natural o estudio (plató)"
              onChange={(event) => onChangeProject(setLocationFields(project, location.id, { kind: event.target.value }))}>
              <option value="">Loc. / Est.</option><option value="natural">Localización</option><option value="estudio">Estudio</option>
            </select>
            <input placeholder="Dirección" value={location.address} style={{ flex: 2 }}
              onChange={(event) => onChangeProject(setLocationFields(project, location.id, { address: event.target.value }))} />
            <input placeholder="Contacto" value={location.contact}
              onChange={(event) => onChangeProject(setLocationFields(project, location.id, { contact: event.target.value }))} />
            <input placeholder="Permisos" value={location.permits}
              onChange={(event) => onChangeProject(setLocationFields(project, location.id, { permits: event.target.value }))} />
          </div>
        ))}
        {!project.locations.length && <p className="hint">Sin localizaciones todavía.</p>}
      </section>
    </div>
  );
}

// Calendario de actores («day out of days»): estado de cada personaje en cada jornada.
function CastCalendar({ project, plan }) {
  const rows = castDayOutOfDays(project, plan);
  if (!plan.days.length || !rows.length) return <p className="hint">Aparece cuando haya jornadas con personajes.</p>;
  return (
    <div className="calendario-scroll">
      <table className="grid calendario">
        <thead>
          <tr>
            <th>Nº</th><th>Personaje</th><th>Actor / actriz</th>
            {plan.days.map((day, index) => <th key={day.id} title={day.date ? shortDate(day.date) : "sin fecha"}>J{index + 1}<small>{shortDate(day.date)}</small></th>)}
            <th title="Jornadas de trabajo">Trab.</th><th title="Días de descanso dentro de su tramo">Desc.</th><th title="Días contratados">Total</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.character.id}>
              <td>{row.number}</td><td><b>{row.character.name}</b></td><td>{row.actor || "—"}</td>
              {row.statuses.map((status, index) => <td key={index} className={status && status !== "D" ? "estado trabaja" : "estado"}>{status}</td>)}
              <td><b>{row.worked}</b></td><td>{row.rest}</td><td><b>{row.total}</b></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
