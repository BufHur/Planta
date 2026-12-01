import { MapPin, Trash2 } from "lucide-react";
import { breakdownCss } from "../../../core/shared-data/breakdownCategories.js";

// Pestaña «Desglose»: lo etiquetado en el guion, por escena y por categoría, con «Ir al texto». Es el mismo índice que tienen
// las notas: aquí no se escribe, solo se ve y se salta. Lo que se etiqueta llega a la hoja de desglose de ORDEN.
export default function TagsPanel({ groups, orphans, labels, onGo, onRemove, showTags, onShowTags }) {
  const total = groups.reduce((sum, group) => sum + group.categories.reduce((inner, entry) => inner + entry.tags.length, 0), 0);
  return (
    <div className="tags-panel">
      <div className="tags-head">
        <p className="tags-hint">
          Selecciona un texto del guion y pulsa «Etiquetar» (Ctrl+Alt+E). Lo etiquetado aparece solo en la hoja de desglose de cada escena en ORDEN.
        </p>
        <label className="tags-show">
          <input type="checkbox" checked={showTags} onChange={(event) => onShowTags(event.target.checked)} />
          <span>Ver las etiquetas con su color en el guion</span>
        </label>
        <p className="tags-count">{total === 0 && orphans.length === 0 ? "Aún no hay etiquetas." : `${total} ${total === 1 ? "etiqueta" : "etiquetas"} en el guion.`}</p>
      </div>

      {groups.map((group) => (
        <section key={group.sceneId ?? "sin"} className="tags-scene">
          <h3>{labels.get(group.sceneId) ? `ESC. ${labels.get(group.sceneId)} · ` : ""}{group.sceneTitle || "Sin escena"}</h3>
          {group.categories.map(({ category, tags }) => (
            <div key={category.key} className="tags-category">
              <h4 style={{ "--cat": breakdownCss(category.key) }}><i aria-hidden="true">{category.mark}</i>{category.label}</h4>
              <ul>
                {tags.map((tag) => (
                  <li key={tag.id}>
                    <b>{tag.name}</b>
                    {tag.character && <small>de {tag.characterName}</small>}
                    {tag.qty && <small>× {tag.qty}</small>}
                    <span className="tag-cite">«{tag.quote}»</span>
                    <button className="quiet-button" onClick={() => onGo(tag)}>
                      <MapPin size={13} />
                      Ir al texto
                    </button>
                    <button className="icon-button" aria-label="Quitar la etiqueta" title="Quitar la etiqueta" onClick={() => onRemove(tag.id)}>
                      <Trash2 size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      ))}

      {orphans.length > 0 && (
        <section className="tags-scene tags-orphans">
          <h3>{orphans.length === 1 ? "Ya no está en el texto (1)" : `Ya no están en el texto (${orphans.length})`}</h3>
          <p className="tags-hint">El texto etiquetado cambió o se borró: en ORDEN {orphans.length === 1 ? "este elemento sale" : "estos elementos salen"} como «Ya no está en el guion».</p>
          <ul>
            {orphans.map((tag) => (
              <li key={tag.id}>
                <b>{tag.name}</b>
                <span className="tag-cite">«{tag.quote}»</span>
                <button className="icon-button" aria-label="Quitar la etiqueta" title="Quitar la etiqueta" onClick={() => onRemove(tag.id)}>
                  <Trash2 size={14} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
