import React from "react";
import { CHAPTERS, UNITS, addLine, budgetOf, euro, lineEstimate, lineTotal, removeLine, setLineFree, updateLine } from "./budget.js";

// Presupuesto: partidas sencillas, cada una con sus líneas (concepto, cantidad, unidad, precio).
// Sencillo por defecto: una tabla por partida. Lo demás (líneas automáticas, financiación…) se
// va sumando debajo.
export function BudgetView({ plan, onChange }) {
  const budget = budgetOf(plan);
  return (
    <div className="sheet presupuesto-vista">
      {CHAPTERS.map((chapter) => (
        <ChapterSection key={chapter.id} chapter={chapter} lines={budget.lines.filter((line) => line.chapter === chapter.id)} plan={plan} onChange={onChange} />
      ))}
    </div>
  );
}

function ChapterSection({ chapter, lines, plan, onChange }) {
  const edit = (line, fields) => onChange(updateLine(plan, line.id, fields));
  const number = (line, key) => (event) => edit(line, { [key]: event.target.value === "" ? "" : Number(String(event.target.value).replace(",", ".")) });
  const sum = lines.reduce((total, line) => total + lineTotal(line), 0);
  return (
    <section>
      <h2>{chapter.id}. {chapter.name} <span className="subtotal">{euro(sum)}</span></h2>
      {lines.length > 0 && (
        <table className="grid presupuesto">
          <thead><tr><th>Concepto</th><th>Cantidad</th><th>Unidad</th><th>Precio</th><th title="Cedido o gratis: cuenta 0 €, pero guarda su valor estimado">Cedido</th><th>Total</th><th /></tr></thead>
          <tbody>
            {lines.map((line) => (
              <tr key={line.id} className={line.free ? "cedida" : ""}>
                <td><input value={line.concept} placeholder="Concepto" onChange={(event) => edit(line, { concept: event.target.value })} /></td>
                <td><input type="number" min="0" step="any" className="cifra" value={line.quantity} onChange={number(line, "quantity")} /></td>
                <td>
                  <select value={line.unit} onChange={(event) => edit(line, { unit: event.target.value })}>
                    {UNITS.map((unit) => <option key={unit}>{unit}</option>)}
                  </select>
                </td>
                <td><input type="number" min="0" step="any" className="cifra" value={line.price} onChange={number(line, "price")} /></td>
                <td>
                  <input type="checkbox" checked={line.free} onChange={(event) => onChange(updateLine(plan, line.id, setLineFree(line, event.target.checked)))} />
                  {line.free && <small>valor {euro(lineEstimate(line))}</small>}
                </td>
                <td className="importe"><b>{euro(lineTotal(line))}</b></td>
                <td><button className="x" title="Quitar la línea" onClick={() => onChange(removeLine(plan, line.id))}>×</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <button className="add" onClick={() => onChange(addLine(plan, { chapter: chapter.id }).plan)}>+ Línea</button>
    </section>
  );
}
