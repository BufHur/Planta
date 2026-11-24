import React from "react";
import { CHAPTERS, UNITS, addLine, budgetOf, budgetTotals, euro, lineEstimate, lineTotal, setLineFree, updateBudgetSettings } from "./budget.js";
import { budgetLines, dismissLine, dismissedLines, editLine, restoreAuto, restoreDismissed } from "./budgetAuto.js";

// Presupuesto: partidas sencillas, cada una con sus líneas (concepto, cantidad, unidad, precio).
// Sencillo por defecto: una tabla por partida. Las líneas con «auto» se rellenan solas con lo que
// ORDEN ya sabe (personas citadas, jornadas, desglose…) y se actualizan si cambia el plan; en
// cuanto se cambia su concepto, cantidad o unidad pasan a manual y ya no se tocan.
export function BudgetView({ project, plan, onChange }) {
  const lines = budgetLines(project, plan);
  const dismissed = dismissedLines(plan);
  return (
    <div className="sheet presupuesto-vista">
      <Summary plan={plan} lines={lines} onChange={onChange} />
      {CHAPTERS.map((chapter) => (
        <ChapterSection key={chapter.id} chapter={chapter} lines={lines.filter((line) => line.chapter === chapter.id)} plan={plan} onChange={onChange} />
      ))}
      <p className="hint">
        Las líneas «auto» salen del plan (equipo y reparto citados, jornadas, localizaciones, desglose y planos de SET); pon el precio y el resto se calcula.
        Si cambias su concepto, cantidad o unidad pasan a manual y ya no se recalculan: «Volver a automática» las devuelve.
        {dismissed.length > 0 && <> <button className="link" onClick={() => onChange(restoreDismissed(plan))}>Recuperar las {dismissed.length} líneas quitadas</button></>}
      </p>
    </div>
  );
}

// Resumen: total por partida, subtotal, imprevistos, IVA (apagado por defecto) y total.
function Summary({ plan, lines, onChange }) {
  const budget = budgetOf(plan);
  const totals = budgetTotals(budget, lines);
  const set = (fields) => onChange(updateBudgetSettings(plan, fields));
  const percent = (key) => (event) => set({ [key]: event.target.value === "" ? 0 : Number(String(event.target.value).replace(",", ".")) });
  return (
    <section>
      <h2>Resumen</h2>
      <table className="grid resumen">
        <tbody>
          {totals.chapters.map((chapter) => <tr key={chapter.id}><td>{chapter.id}. {chapter.name}</td><td className="importe">{euro(chapter.total)}</td></tr>)}
          <tr className="subtotal-fila"><td><b>Subtotal</b></td><td className="importe"><b>{euro(totals.subtotal)}</b></td></tr>
          <tr>
            <td>10. Imprevistos <input type="number" min="0" step="any" className="cifra" value={budget.contingency} onChange={percent("contingency")} /> %</td>
            <td className="importe">{euro(totals.contingency)}</td>
          </tr>
          <tr>
            <td>
              <label><input type="checkbox" checked={budget.vat} onChange={(event) => set({ vat: event.target.checked })} /> IVA</label>
              {budget.vat && <> <input type="number" min="0" step="any" className="cifra" value={budget.vatRate} onChange={percent("vatRate")} /> %</>}
            </td>
            <td className="importe">{budget.vat ? euro(totals.vat) : "—"}</td>
          </tr>
          <tr className="total-fila"><td><b>TOTAL</b></td><td className="importe"><b>{euro(totals.total)}</b></td></tr>
        </tbody>
      </table>
      {totals.inKind > 0 && <p className="hint">Además, {euro(totals.inKind)} en especie (lo cedido o gratis, que no suma al total).</p>}
    </section>
  );
}

function ChapterSection({ chapter, lines, plan, onChange }) {
  const edit = (line, fields) => onChange(editLine(plan, line, fields));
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
                <td>
                  <input value={line.concept} placeholder="Concepto" onChange={(event) => edit(line, { concept: event.target.value })} />
                  {line.auto && <small title="Se calcula sola a partir del plan">auto</small>}
                  {!line.auto && line.source && <small>manual · <button className="link" onClick={() => onChange(restoreAuto(plan, line))}>Volver a automática</button></small>}
                </td>
                <td><input type="number" min="0" step="any" className="cifra" value={line.quantity} onChange={number(line, "quantity")} /></td>
                <td>
                  <select value={line.unit} onChange={(event) => edit(line, { unit: event.target.value })}>
                    {UNITS.map((unit) => <option key={unit}>{unit}</option>)}
                  </select>
                </td>
                <td><input type="number" min="0" step="any" className="cifra" value={line.price} onChange={number(line, "price")} /></td>
                <td>
                  <input type="checkbox" checked={line.free} onChange={(event) => { const { free, estimate } = setLineFree(line, event.target.checked); edit(line, { free, estimate }); }} />
                  {line.free && <small>valor {euro(lineEstimate(line))}</small>}
                </td>
                <td className="importe"><b>{euro(lineTotal(line))}</b></td>
                <td><button className="x" title="Quitar la línea" onClick={() => onChange(dismissLine(plan, line))}>×</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <button className="add" onClick={() => onChange(addLine(plan, { chapter: chapter.id }).plan)}>+ Línea</button>
    </section>
  );
}
