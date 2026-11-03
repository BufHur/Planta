import React from "react";

// Duración de una jornada: 8, 10, 12 h u otra. Sin valor propio usa la del rodaje (`fallback`).
export function HoursPicker({ value, fallback, onChange }) {
  const current = value ?? fallback;
  return (
    <span className="hours-picker">
      {[8, 10, 12].map((hours) => (
        <button key={hours} className={current === hours ? "on" : ""} onClick={() => onChange(hours)}>{hours} h</button>
      ))}
      <input className="hours" type="number" min="1" max="24" step="0.5" title="Otra duración, en horas" value={current}
        onChange={(event) => onChange(Number(event.target.value) || fallback)} />
      {value !== undefined && value !== null && fallback !== undefined && value !== fallback && <button className="link" title="Usar la duración por defecto del rodaje" onClick={() => onChange(null)}>↺</button>}
    </span>
  );
}

