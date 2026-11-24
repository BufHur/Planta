import React, { useState } from "react";
import { euro, lineTotal } from "./budget.js";
import { editLine } from "./budgetAuto.js";
import { ICAA_DISCLAIMER, buildIcaa, effectiveIcaa, icaaCover, icaaOptions, updateIcaaInfo } from "./icaa.js";

// «Ver como modelo ICAA»: las mismas líneas del presupuesto, reordenadas en las cuentas del modelo
// oficial. No duplica datos: cambiar la cuenta de una línea solo cambia su `icaa`.
export function IcaaView({ project, plan, onChange }) {
  const [showAll, setShowAll] = useState(false);
  const view = buildIcaa(project, plan, { showAll });
  const options = icaaOptions();
  return (
    <>
      <section>
        <h2>Modelo ICAA <span className="subtotal">{euro(view.total)}</span></h2>
        <p className="hint">{ICAA_DISCLAIMER}</p>
        <label className="field"><span><input type="checkbox" checked={showAll} onChange={(event) => setShowAll(event.target.checked)} /> Ver todas las cuentas del modelo</span></label>
        <Cover project={project} plan={plan} onChange={onChange} />
      </section>
      {view.chapters.map((chapter) => (
        <section key={chapter.code}>
          <h2>{chapter.code}. {chapter.name} <span className="subtotal">{euro(chapter.total)}</span></h2>
          {chapter.subchapters.length === 0 && <p className="hint">Sin importes.</p>}
          {chapter.subchapters.map((sub) => (
            <table key={sub.code} className="grid presupuesto icaa">
              <thead>
                <tr>
                  <th colSpan={2}>{sub.code} {sub.name}</th>
                  {chapter.remuneration !== null && <th title="Remuneración bruta: el total de la línea. IRPF y Seguridad Social se rellenan a mano en el modelo">Rem. bruta</th>}
                  <th>Importe</th><th>Cuenta ICAA</th>
                </tr>
              </thead>
              <tbody>
                {sub.rows.map((row) => <AccountRows key={row.code} row={row} chapter={chapter} project={project} plan={plan} options={options} onChange={onChange} />)}
                <tr className="subtotal-fila"><td colSpan={2}><b>Total {sub.code}</b></td>{chapter.remuneration !== null && <td className="importe"><b>{euro(sub.total)}</b></td>}<td className="importe"><b>{euro(sub.total)}</b></td><td /></tr>
              </tbody>
            </table>
          ))}
        </section>
      ))}
      <section>
        <h2>Total del modelo ICAA</h2>
        <table className="grid resumen">
          <tbody>
            <tr className="total-fila"><td><b>TOTAL (capítulos 01 a 12)</b></td><td className="importe"><b>{euro(view.total)}</b></td></tr>
            <tr><td>Fuera del modelo: imprevistos ({plan.budget.contingency} %)</td><td className="importe">{euro(view.outside.contingency)}</td></tr>
          </tbody>
        </table>
        <p className="hint">El modelo no tiene imprevistos ni IVA: no entran en su total.</p>
      </section>
      <Complementary summary={view.summary} />
    </>
  );
}

// Una cuenta del modelo con las líneas que caen en ella (se listan debajo y se suman).
function AccountRows({ row, chapter, project, plan, options, onChange }) {
  const rem = chapter.remuneration !== null;
  const lineSelector = (line) => (
    <select value={effectiveIcaa(project, line)} onChange={(event) => onChange(editLine(plan, line, { icaa: event.target.value }))} title="Cuenta o subcapítulo del modelo. Con un subcapítulo, la cuenta se numera sola">
      {options.map((group) => (
        <optgroup key={group.chapter} label={group.chapter}>
          {group.items.map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}
        </optgroup>
      ))}
    </select>
  );
  const single = row.lines.length === 1;
  return (
    <>
      <tr className={row.lines.length ? "" : "cuenta-vacia"}>
        <td className="cuenta">{row.code}</td>
        <td>{row.numbered || !row.label ? row.lines[0]?.concept : row.label}{!row.numbered && row.label && single && <small>{row.lines[0].concept}</small>}</td>
        {rem && <td className="importe">{euro(row.total)}</td>}
        <td className="importe">{euro(row.total)}</td>
        <td>{single ? lineSelector(row.lines[0]) : ""}</td>
      </tr>
      {!single && row.lines.map((line) => (
        <tr key={line.id} className="detalle">
          <td />
          <td>{line.concept}</td>
          {rem && <td />}
          <td className="importe">{euro(lineTotal(line))}</td>
          <td>{lineSelector(line)}</td>
        </tr>
      ))}
    </>
  );
}

// Portada del modelo: lo que ya está en la obra y el equipo se toma de ahí.
function Cover({ project, plan, onChange }) {
  const cover = icaaCover(project, plan);
  const info = plan.budget.icaaInfo;
  const set = (key) => (event) => onChange(updateIcaaInfo(plan, { [key]: event.target.value }));
  return (
    <details className="portada">
      <summary>Portada del modelo</summary>
      <div className="fields">
        <label className="field"><span>Título</span><input value={cover.title} disabled title="Sale de la obra (Producción)" /></label>
        <label className="field"><span>Formato</span><input value={info.format} placeholder="Cortometraje, largometraje…" onChange={set("format")} /></label>
        <label className="field"><span>Color o blanco y negro</span><input value={info.color} placeholder="Color" onChange={set("color")} /></label>
        <label className="field"><span>Empresa productora</span><input value={info.companies} placeholder={cover.company || "Productora"} onChange={set("companies")} /></label>
        <label className="field"><span>Director</span><input value={cover.director} disabled title="Sale del equipo técnico o de la obra (Producción)" /></label>
        <label className="field"><span>Países</span><input value={info.countries} placeholder="España" onChange={set("countries")} /></label>
      </div>
    </details>
  );
}

// Resumen complementario del modelo: límites sobre el coste de realización; avisos, nunca bloqueos.
function Complementary({ summary }) {
  return (
    <section>
      <h2>Resumen complementario</h2>
      <table className="grid resumen">
        <tbody>
          <tr className="subtotal-fila"><td><b>Coste de realización</b> (capítulos 01 a 10, sin el productor ejecutivo)</td><td className="importe"><b>{euro(summary.realization)}</b></td></tr>
          {summary.limits.map((item) => (
            <tr key={item.key} className={item.over ? "aviso-fila" : ""}>
              <td>{item.label}: máximo {item.percent} % ({euro(item.limit)}){item.over && <small className="warn-text"> ⚠ se pasa del {item.percent} %: llega al {item.actual} %</small>}</td>
              <td className="importe">{euro(item.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {summary.warnings.length > 0 && <p className="hint warn-text">Los avisos son una ayuda: no impiden guardar ni exportar.</p>}
    </section>
  );
}
