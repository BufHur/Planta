import { useEffect, useRef, useState } from "react";
import { BREAKDOWN_CATEGORIES, breakdownCss } from "../../../core/shared-data/breakdownCategories.js";

// Menú pequeño junto a la selección para etiquetar el guion para el desglose: la categoría (con su color y su símbolo), el
// nombre del elemento (por defecto, el texto seleccionado con mayúscula inicial), el personaje en vestuario, maquillaje y
// peluquería, y la cantidad (opcional). Se maneja con teclado: Tab, flechas en las categorías, Intro para etiquetar y Esc para cerrar.
export default function TagMenu({ menu, characters, othersCount, onSubmit, onRemove, onClose }) {
  const editing = menu.mode === "edit";
  const [category, setCategory] = useState(menu.draft.category);
  const [name, setName] = useState(menu.draft.name);
  const [character, setCharacter] = useState(menu.draft.character ?? "");
  const [qty, setQty] = useState(menu.draft.qty ? String(menu.draft.qty) : "");
  const [others, setOthers] = useState(false);
  const nameRef = useRef(null);
  const forCharacter = BREAKDOWN_CATEGORIES.find((item) => item.key === category)?.forCharacter;

  useEffect(() => {
    nameRef.current?.focus();
    nameRef.current?.select();
  }, []);

  const left = Math.max(8, Math.min(menu.position.left, window.innerWidth - 348));
  const below = menu.position.top + 420 < window.innerHeight;
  const style = { left, ...(below ? { top: menu.position.top } : { bottom: Math.max(8, window.innerHeight - menu.position.anchorTop + 8) }) };

  function submit() {
    onSubmit({ category, name, character: forCharacter ? character || characters[0]?.key || null : null, qty, others });
  }

  return (
    <div
      className="tag-menu"
      style={style}
      role="dialog"
      aria-label={editing ? "Cambiar la etiqueta" : "Etiquetar para el desglose"}
      onMouseDown={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          onClose();
        }
      }}
    >
      <div className="tag-quote">«{menu.quote}»</div>
      <div className="tag-categories" role="radiogroup" aria-label="Categoría">
        {BREAKDOWN_CATEGORIES.map((item) => (
          <button
            key={item.key}
            role="radio"
            aria-checked={category === item.key}
            className={category === item.key ? "tag-category active" : "tag-category"}
            style={{ "--cat": breakdownCss(item.key) }}
            onClick={() => setCategory(item.key)}
            title={item.hint}
          >
            <i aria-hidden="true">{item.mark}</i>
            {item.label}
          </button>
        ))}
      </div>
      <label className="tag-field">
        <span>Nombre del elemento</span>
        <input
          ref={nameRef}
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              submit();
            }
          }}
        />
      </label>
      {forCharacter && (
        <label className="tag-field">
          <span>Personaje</span>
          <select value={character || characters[0]?.key || ""} onChange={(event) => setCharacter(event.target.value)}>
            {characters.length === 0 && <option value="">Sin personajes en la escena</option>}
            {characters.map((item) => <option key={item.key} value={item.key}>{item.name}</option>)}
          </select>
        </label>
      )}
      <label className="tag-field short">
        <span>Cantidad (opcional)</span>
        <input type="number" min="1" inputMode="numeric" value={qty} onChange={(event) => setQty(event.target.value)} onKeyDown={(event) => event.key === "Enter" && (event.preventDefault(), submit())} />
      </label>
      {othersCount > 0 && (
        <label className="tag-others">
          <input type="checkbox" checked={others} onChange={(event) => setOthers(event.target.checked)} />
          <span>{editing ? `Aplicar también a las otras ${othersCount} ${othersCount === 1 ? "aparición" : "apariciones"}` : `Etiquetar también las otras ${othersCount} ${othersCount === 1 ? "aparición" : "apariciones"}`}</span>
        </label>
      )}
      <div className="tag-actions">
        <button className="primary-button" onClick={submit} disabled={!name.trim()}>{editing ? "Guardar" : "Etiquetar"}</button>
        {editing && <button className="quiet-button" onClick={onRemove}>Quitar la etiqueta</button>}
        <button className="quiet-button" onClick={onClose}>Cancelar</button>
      </div>
    </div>
  );
}
