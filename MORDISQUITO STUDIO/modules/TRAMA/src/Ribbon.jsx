import { useState } from "react";

// La cinta de pestañas, plegada por defecto: solo los nombres; un clic abre los grupos de esa pestaña y otro clic la cierra
// (como en Word). `tabs` = [{ key, label, common?, groups: [{ name, items }] }] con `null` entre pestañas para una raya.
// Un elemento: { label, icon, onClick, active, disabled, title } o { type: "select", label, value, options, onChange }.
export default function Ribbon({ tabs }) {
  const [open, setOpen] = useState(null);
  const current = tabs.find((tab) => tab && tab.key === open);
  const run = (item) => {
    item.onClick?.();
  };
  return (
    <nav className={current ? "ribbon open" : "ribbon"} aria-label="Cinta de herramientas">
      <div className="ribbon-tabs" role="tablist">
        {tabs.map((tab, index) =>
          tab === null ? (
            <span className="ribbon-sep" key={`sep${index}`} aria-hidden="true" />
          ) : (
            <button
              key={tab.key}
              role="tab"
              aria-selected={open === tab.key}
              className={`${tab.common ? "common " : ""}${open === tab.key ? "opened" : ""}`}
              onClick={() => setOpen((value) => (value === tab.key ? null : tab.key))}
            >
              {tab.label}
            </button>
          ),
        )}
        {!current && <span className="ribbon-hint">Plegada: pulsa una pestaña para abrirla</span>}
      </div>
      {current && (
        <div className="ribbon-groups" role="tabpanel" aria-label={current.label}>
          {current.groups.map((group) => (
            <div className="ribbon-group" key={group.name}>
              <div className="ribbon-buttons">
                {group.items.map((item) =>
                  item.type === "select" ? (
                    <label className="ribbon-select" key={item.label} title={item.title}>
                      <span>{item.label}</span>
                      <select value={item.value} onChange={(event) => item.onChange(event.target.value)}>
                        {item.options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                      </select>
                    </label>
                  ) : item.type === "note" ? (
                    <p className="ribbon-note" key={item.label}>{item.label}</p>
                  ) : (
                    <button
                      key={item.label}
                      className={item.active ? "active" : ""}
                      disabled={item.disabled}
                      title={item.title ?? item.label}
                      aria-pressed={item.active === undefined ? undefined : Boolean(item.active)}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => run(item)}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </button>
                  ),
                )}
              </div>
              <div className="ribbon-name">{group.name}</div>
            </div>
          ))}
        </div>
      )}
    </nav>
  );
}
