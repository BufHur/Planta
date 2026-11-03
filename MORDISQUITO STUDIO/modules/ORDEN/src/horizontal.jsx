import React from "react";
import {
  ITEM_KINDS, allDayWarnings, budgetText, dayBudget, dayEnd, dayPages, daySchedule, dayWarnings, formatDuration, formatEighths, itemMinutes,
  itemPages, itemPart, locationKind, moveItem, moveScene, sceneInfo, sceneMinutes, shortIntExt, stripTone,
} from "./plan.js";
import { scenePages } from "./contract.js";

const formatDate = (value) => (value ? new Date(`${value}T12:00:00`).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" }) : "sin fecha");
const allowDrop = (event) => event.preventDefault();

// Plan de rodaje en horizontal, como el «Plan de rodaje Pro»: una fila por escena (o parte) con
// hora, escena, decorado, localización, personajes, páginas y duración; las barras de comida,
// traslado y nota entre medias, y «Final del día» con su fecha. Mismos datos que las tiras:
// se selecciona, se arrastra y se edita igual (en Propiedades).
export function ScheduleTable({ project, plan, pending, selected, onSelect, onChange }) {
  const drop = (dayId, index) => (event) => {
    event.preventDefault();
    event.stopPropagation();
    const itemId = event.dataTransfer.getData("text/item");
    const sceneId = event.dataTransfer.getData("text/scene");
    if (itemId) onChange(moveItem(plan, itemId, dayId, index));
    else if (sceneId) onChange(moveScene(plan, sceneId, dayId, index));
  };

  const sceneRow = (id, item, time, dayId, index) => {
    const info = sceneInfo(project, id);
    const part = item && itemPart(plan, item);
    const isSelected = selected?.kind === "scene" && selected.id === id && (selected.itemId ?? null) === (item?.id ?? null);
    return (
      <tr key={item?.id ?? id} className={`fila tone-${stripTone(info)} ${isSelected ? "selected" : ""}`} draggable
        onDragStart={(event) => event.dataTransfer.setData(...(item ? ["text/item", item.id] : ["text/scene", id]))}
        onDragOver={allowDrop} onDrop={drop(dayId, index)} onClick={() => onSelect({ kind: "scene", id, itemId: item?.id ?? null })}>
        <td className="hora">{time ?? ""}</td>
        <td className="esc"><b>{info.code}</b>{part && <sup>{part.n}/{part.of}</sup>}</td>
        <td>{[shortIntExt(info.intExt), info.timeOfDay].filter(Boolean).join(" / ")}</td>
        <td className="decorado"><b>{info.location || (info.scene?.provisional ? "" : info.heading) || "Sin localización"}</b>{info.summary && <small>{info.summary}</small>}</td>
        <td>{locationKind(project, id)}</td>
        <td>{info.characters.map((character) => character.name).join(", ")}</td>
        <td className="num">{formatEighths(item ? itemPages(project, plan, item) : scenePages(project, id))}</td>
        <td className="num">{formatDuration(item ? itemMinutes(plan, item) : sceneMinutes(plan, id))}</td>
      </tr>
    );
  };

  return (
    <div className="horizontal">
      <table className="plan-h">
        <thead>
          <tr><th>Hora</th><th>Esc.</th><th>Efecto</th><th>Decorado</th><th title="Localización natural o estudio">L/E</th><th>Personajes</th><th>Págs.</th><th>Duración</th></tr>
        </thead>
        {plan.days.map((day, index) => {
          const { times } = daySchedule(plan, day);
          const warnings = allDayWarnings(project, plan, day);
          return (
            <tbody key={day.id}>
              <tr className={`dia ${selected?.kind === "day" && selected.id === day.id ? "selected" : ""}`} onClick={() => onSelect({ kind: "day", id: day.id })}>
                <td colSpan={8}>
                  <b>Jornada {index + 1}</b> · {formatDate(day.date)}{day.start ? ` · ${day.start}–${dayEnd(plan, day)}` : ""}
                  <span className={dayBudget(plan, day).left < 0 ? "over" : ""}>{budgetText(plan, day)}</span>
                </td>
              </tr>
              {day.items.map((item, at) => (item.type === "scene"
                ? sceneRow(item.sceneId, item, times[item.id], day.id, at)
                : (
                  <tr key={item.id} className={`barra ${item.type} ${selected?.kind === "item" && selected.id === item.id ? "selected" : ""}`} draggable
                    onDragStart={(event) => event.dataTransfer.setData("text/item", item.id)} onDragOver={allowDrop} onDrop={drop(day.id, at)}
                    onClick={() => onSelect({ kind: "item", id: item.id })}>
                    <td className="hora">{times[item.id] ?? ""}</td>
                    <td colSpan={6}>{(item.label || ITEM_KINDS[item.type]).toUpperCase()}</td>
                    <td className="num">{formatDuration(item.minutes)}</td>
                  </tr>
                )))}
              <tr className={`fin ${warnings.length ? "warn" : ""}`} title={warnings.join(" · ") || undefined} onDragOver={allowDrop} onDrop={drop(day.id, Infinity)}
                onClick={() => onSelect({ kind: "day", id: day.id })}>
                <td colSpan={6}>Final del día {String(index + 1).padStart(2, "0")} · {day.sceneIds.length} esc.{warnings.length ? ` · ⚠ ${warnings.join(" · ")}` : ""}</td>
                <td className="num">{formatEighths(dayPages(project, plan, day)) || "0"}</td>
                <td className="num">{formatDuration(dayBudget(plan, day).used) || "0"}</td>
              </tr>
            </tbody>
          );
        })}
        <tbody>
          <tr className="sin-jornada" onDragOver={allowDrop} onDrop={drop(null)}><td colSpan={8}>Sin jornada · {pending.length} esc. <small>(suelta aquí para sacar una escena del plan)</small></td></tr>
          {pending.map((id) => sceneRow(id, null, "", null, 0))}
        </tbody>
      </table>
    </div>
  );
}
