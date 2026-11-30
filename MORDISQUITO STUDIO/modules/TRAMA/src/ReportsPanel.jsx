import { FileDown } from "lucide-react";
import { formatDuration, formatPages } from "./reports.js";

const pages = (eighths) => (eighths / 8).toLocaleString("es-ES", { maximumFractionDigits: 1 });

function Table({ columns, rows, empty = "Nada que contar todavía." }) {
  if (!rows.length) return <p className="empty-note">{empty}</p>;
  return (
    <div className="report-table-wrap">
      <table className="report-table">
        <thead>
          <tr>{columns.map((column) => <th key={column.key} className={column.numeric ? "num" : ""}>{column.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={row.key ?? index}>
              {columns.map((column) => <td key={column.key} className={column.numeric ? "num" : ""}>{column.render ? column.render(row) : row[column.key]}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Pestaña «Informes»: lo que cuenta el guion (personajes, localizaciones, día/noche, interior/exterior y duración).
// Una página ≈ un minuto. El informe se puede exportar a PDF: es un documento de trabajo, no el guion.
export default function ReportsPanel({ report, onOpenScene, onExportPdf }) {
  const { totals, scenes, characters, locations, settings, dayNight } = report;
  const cell = Math.max(8, Math.min(22, Math.floor(560 / Math.max(1, scenes.length))));

  return (
    <div className="reports-panel">
      <div className="reports-head">
        <div className="report-totals" aria-label="Resumen">
          <div><b>{totals.scenes}</b><span>{totals.scenes === 1 ? "escena" : "escenas"}</span></div>
          <div><b>{totals.pages.toLocaleString("es-ES", { maximumFractionDigits: 1 })}</b><span>{totals.pages === 1 ? "página" : "páginas"} ({totals.sheets} {totals.sheets === 1 ? "hoja" : "hojas"})</span></div>
          <div><b>{formatDuration(totals.minutes)}</b><span>duración estimada</span></div>
          <div><b>{characters.length}</b><span>{characters.length === 1 ? "personaje" : "personajes"}</span></div>
        </div>
        <button className="quiet-button" onClick={onExportPdf} title="Los informes en un PDF de trabajo, con la cabecera y el pie comunes">
          <FileDown size={15} />
          Exportar informes a PDF
        </button>
      </div>
      <p className="reports-hint">Una página de guion dura más o menos un minuto: la duración es una estimación y sale de las páginas.</p>

      <section>
        <h3>Personajes</h3>
        <Table
          columns={[
            { key: "name", label: "Personaje", render: (row) => <b>{row.name}</b> },
            { key: "scenes", label: "Escenas", numeric: true },
            { key: "cues", label: "Réplicas", numeric: true },
            { key: "words", label: "Palabras", numeric: true },
            { key: "first", label: "Primera vez", render: (row) => (row.first ? <button className="link-button" onClick={() => onOpenScene(row.first.sceneId)}>{row.first.label ? `ESC. ${row.first.label}` : "Escena"} · pág. {row.first.page}</button> : "—") },
          ]}
          rows={characters.map((character) => ({ ...character, key: character.name }))}
          empty="Los personajes aparecerán aquí cuando escribas sus diálogos."
        />
      </section>

      {characters.length > 0 && scenes.length > 0 && (
        <section>
          <h3>En qué escenas sale cada personaje</h3>
          <div className="presence" role="img" aria-label="Presencia de los personajes por escena" style={{ "--cell": `${cell}px` }}>
            <div className="presence-row presence-head">
              <span className="presence-name" />
              {scenes.map((scene) => (
                <span key={scene.id} className="presence-scene" title={scene.title}>{scene.label || scene.number}</span>
              ))}
            </div>
            {characters.map((character) => (
              <div className="presence-row" key={character.name}>
                <span className="presence-name">{character.name}</span>
                {character.presence.map((here, index) => (
                  <button
                    key={scenes[index].id}
                    className={here ? "presence-cell on" : "presence-cell"}
                    disabled={!here}
                    title={here ? `${character.name} · ${scenes[index].title}` : ""}
                    aria-label={here ? `${character.name} sale en ${scenes[index].title}` : undefined}
                    onClick={() => onOpenScene(scenes[index].id)}
                  />
                ))}
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <h3>Localizaciones</h3>
        <Table
          columns={[
            { key: "name", label: "Localización", render: (row) => <b>{row.name}</b> },
            { key: "scenes", label: "Escenas", numeric: true },
            { key: "pages", label: "Páginas", numeric: true, render: (row) => pages(row.eighths) },
            { key: "minutes", label: "Duración", numeric: true, render: (row) => formatDuration(row.minutes) },
          ]}
          rows={locations.map((row) => ({ ...row, key: row.name }))}
        />
      </section>

      <section className="report-pair">
        <div>
          <h3>Momento del día</h3>
          <Table
            columns={[
              { key: "name", label: "Momento" },
              { key: "scenes", label: "Escenas", numeric: true },
              { key: "minutes", label: "Duración", numeric: true, render: (row) => formatDuration(row.minutes) },
            ]}
            rows={dayNight.map((row) => ({ ...row, key: row.name }))}
          />
        </div>
        <div>
          <h3>Interior y exterior</h3>
          <Table
            columns={[
              { key: "name", label: "Lugar" },
              { key: "scenes", label: "Escenas", numeric: true },
              { key: "minutes", label: "Duración", numeric: true, render: (row) => formatDuration(row.minutes) },
            ]}
            rows={settings.map((row) => ({ ...row, key: row.name }))}
          />
        </div>
      </section>

      <section>
        <h3>Duración por escena</h3>
        <Table
          columns={[
            { key: "label", label: "Esc.", render: (row) => row.label || row.number },
            { key: "title", label: "Encabezado", render: (row) => <button className="link-button" onClick={() => onOpenScene(row.id)}>{row.title}</button> },
            { key: "pages", label: "Pág.", numeric: true },
            { key: "eighths", label: "Octavos", numeric: true },
            { key: "minutes", label: "Duración", numeric: true, render: (row) => formatDuration(row.minutes) },
          ]}
          rows={scenes.map((scene) => ({ ...scene, key: scene.id }))}
          empty="Escribe un encabezado de escena para empezar."
        />
        <p className="report-total">Total: {pages(totals.eighths)} páginas · {formatDuration(totals.minutes)}</p>
      </section>
    </div>
  );
}
