// Las cinco vistas de la cabecera y las vistas internas que agrupa cada una (nada se pierde: cada función de antes
// sigue en su vista, solo cambia dónde se llega a ella). Puro: no toca la pantalla.
export const VIEWS = [
  { key: "historia", label: "Historia" },
  { key: "tarjetas", label: "Tarjetas" },
  { key: "guion", label: "Guion" },
  { key: "revisar", label: "Revisar" },
  { key: "desglose", label: "Desglose" },
];

// Vistas internas (las que ya existían) por vista principal, con el nombre de su subpestaña.
export const SUB_VIEWS = {
  historia: [["historia", "Historia"], ["personajes", "Personajes y relaciones"]],
  revisar: [["notas", "Notas"], ["versiones", "Versiones"], ["informes", "Informes"]],
};

const GROUP_OF = { historia: "historia", personajes: "historia", escaleta: "tarjetas", guion: "guion", notas: "revisar", versiones: "revisar", informes: "revisar", desglose: "desglose" };
const DEFAULT_OF = { historia: "historia", tarjetas: "escaleta", guion: "guion", revisar: "notas", desglose: "desglose" };

export const groupOfView = (view) => GROUP_OF[view] ?? "guion";
export const defaultViewOf = (main) => DEFAULT_OF[main] ?? "guion";
