import { useState } from "react";

// La cinta de SET: plegada por defecto (solo los nombres), un clic abre los grupos de esa pestaña
// y otro la cierra, como en Word. Usa las clases comunes `.ms-cinta*` de design-system/components.css
// (mismo marcado que TRAMA; el design-system es solo CSS, cada app tiene su pequeño componente).
// `tabs` = [{ key, label, common?, groups: [{ name, items }] }] con `null` entre pestañas para una raya.
// Un elemento: { label, icon, onClick, active, disabled, title } o { type: "note", label }.
export default function Ribbon({ tabs }) {
  const [open, setOpen] = useState(null);
  const current = tabs.find((tab) => tab && tab.key === open);
  return (
    <nav className="ms-cinta" aria-label="Cinta de herramientas">
      <div className="ms-cinta-pestanas" role="tablist">
        {tabs.map((tab, index) => (tab === null ? (
          <span className="ms-cinta-sep" key={`sep${index}`} aria-hidden="true" />
        ) : (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={open === tab.key}
            className={`${tab.common ? "comun " : ""}${open === tab.key ? "abierta" : ""}`.trim()}
            onClick={() => setOpen((value) => (value === tab.key ? null : tab.key))}
          >
            {tab.label}
          </button>
        )))}
        {!current && <span className="ms-cinta-pista">Plegada: pulsa una pestaña para abrirla</span>}
      </div>
      {current && (
        <div className="ms-cinta-grupos" role="tabpanel" aria-label={current.label}>
          {current.groups.filter((group) => group.items.length).map((group) => (
            <div className="ms-cinta-grupo" key={group.name}>
              <div className="ms-cinta-botones">
                {group.items.map((item) => (item.type === "note" ? (
                  <p className="ms-cinta-nota" key={item.label}>{item.label}</p>
                ) : (
                  <button
                    key={item.label}
                    type="button"
                    className={item.active ? "activo" : ""}
                    disabled={item.disabled}
                    title={item.title ?? item.label}
                    aria-pressed={item.active === undefined ? undefined : Boolean(item.active)}
                    onClick={() => item.onClick?.()}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                )))}
              </div>
              <div className="ms-cinta-nombre">{group.name}</div>
            </div>
          ))}
        </div>
      )}
    </nav>
  );
}
