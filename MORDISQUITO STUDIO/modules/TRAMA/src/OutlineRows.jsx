// Filas del esquema dentro de la página: acto, secuencia y resumen de la escena. No se imprimen. Son islas dentro del editor:
// lo que se teclea en ellas no llega a los manejadores del texto del guion.
const stop = (event) => event.stopPropagation();
const isolate = {
  contentEditable: false,
  onKeyDown: stop,
  onKeyUp: stop,
  onInput: stop,
  onPaste: stop,
  onCut: stop,
  onCopy: stop,
  onClick: stop,
  onMouseUp: stop,
  onContextMenu: stop,
  onBlur: stop,
};

export function OutlineAct({ text }) {
  return (
    <div className="outline-island outline-act" {...isolate}>
      <span>{text}</span>
    </div>
  );
}

export function OutlineSequence({ label, title, onChange }) {
  return (
    <div className="outline-island outline-sequence" {...isolate}>
      <span>{label}</span>
      <input value={title} placeholder="Título de la secuencia" aria-label="Título de la secuencia" onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

export function OutlineSummary({ sceneId, value, placeholder, onChange }) {
  return (
    <div className="outline-island outline-summary" {...isolate}>
      <textarea
        data-summary-for={sceneId}
        rows={2}
        value={value}
        placeholder={placeholder}
        aria-label="Resumen de la escena (el mismo que el de la tarjeta)"
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}
