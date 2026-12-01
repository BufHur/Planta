import { useState } from "react";

// La cinta de pestañas, plegada por defecto: solo los nombres; un clic abre los grupos de esa pestaña y otro clic la cierra
// (como en Word). Es la cinta común de la suite: usa las clases `.ms-cinta*` de design-system/components.css.
// `tabs` = [{ key, label, common?, groups: [{ name, items }] }] con `null` entre pestañas para una raya.
// Un elemento: { label, icon, onClick, active, disabled, title } o { type: "select", label, value, options, onChange }
// o { type: "text", label, value, placeholder, onChange } (un campo de texto) o { type: "note", label } (un texto breve).
export default function Ribbon({ tabs }) {
  const [open, setOpen] = useState(null);
  const current = tabs.find((tab) => tab && tab.key === open);
  return (
    <nav className="ms-cinta" aria-label="Cinta de herramientas">
      <div className="ms-cinta-pestanas" role="tablist">
        {tabs.map((tab, index) =>
          tab === null ? (
            <span className="ms-cinta-sep" key={`sep${index}`} aria-hidden="true" />
          ) : (
            <button
              key={tab.key}
              role="tab"
              aria-selected={open === tab.key}
              className={`${tab.common ? "comun " : ""}${open === tab.key ? "abierta" : ""}`.trim()}
              onClick={() => setOpen((value) => (value === tab.key ? null : tab.key))}
            >
              {tab.label}
            </button>
          ),
        )}
        {!current && <span className="ms-cinta-pista">Plegada: pulsa una pestaña para abrirla</span>}
      </div>
      {current && (
        <div className="ms-cinta-grupos" role="tabpanel" aria-label={current.label}>
          {current.groups.map((group) => (
            <div className="ms-cinta-grupo" key={group.name}>
              <div className="ms-cinta-botones">
                {group.items.map((item) =>
                  item.type === "select" ? (
                    <label className="ms-cinta-desplegable" key={item.label} title={item.title}>
                      <span>{item.label}</span>
                      <select value={item.value} onChange={(event) => item.onChange(event.target.value)}>
                        {item.options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                      </select>
                    </label>
                  ) : item.type === "text" ? (
                    <label className="ms-cinta-desplegable" key={item.label} title={item.title}>
                      <span>{item.label}</span>
                      <input value={item.value} placeholder={item.placeholder} onChange={(event) => item.onChange(event.target.value)} />
                    </label>
                  ) : item.type === "note" ? (
                    <p className="ms-cinta-nota" key={item.label}>{item.label}</p>
                  ) : (
                    <button
                      key={item.label}
                      className={item.active ? "activo" : ""}
                      disabled={item.disabled}
                      title={item.title ?? item.label}
                      aria-pressed={item.active === undefined ? undefined : Boolean(item.active)}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => item.onClick?.()}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </button>
                  ),
                )}
              </div>
              <div className="ms-cinta-nombre">{group.name}</div>
            </div>
          ))}
        </div>
      )}
    </nav>
  );
}
