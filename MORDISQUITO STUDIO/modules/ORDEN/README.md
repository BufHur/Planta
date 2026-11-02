# ORDEN

Plan de rodaje de MORDISQUITO STUDIO: reparte las escenas del guion en jornadas.

## Uso

- `npm install`, luego `npm run dev` (abre `app.html`) o `npm run build` (`dist/app.html`, un solo archivo).
- `npm test`: pruebas de la lógica del plan (`src/plan.test.js`).
- Desde el lanzador: `app.html?proyecto=prj_…` abre el proyecto común y guarda solo.
- Suelta: lista los proyectos del almacén o abre un `.json`; con archivo, «Guardar proyecto» descarga el .json con el plan.

## Qué hace

Tres documentos sobre los mismos datos: **plan de rodaje** (todo el rodaje), **orden del día**
(una jornada, para el equipo) y **desglose** (necesidades por escena; próximamente).

Plan de rodaje:

- Stripboard: una tira vertical por escena (escena, I/E, D/N, páginas, localización y sinopsis,
  personajes por número), color INT/EXT × DÍA/NOCHE. Cada jornada termina en su barra negra
  «Fin de jornada» con fecha y total de páginas; al final, las escenas «Sin jornada».
- Arrastrar: sobre una tira (se inserta delante), sobre un «Fin de jornada» (al final) o sobre «Sin jornada».
- Clic en una tira: páginas en octavos («1 2/8»). Clic en un «Fin de jornada»: fecha, notas, orden, borrar.
- «Una jornada por localización»: propuesta inicial que no vuelve dos veces al mismo sitio.
- Leyenda de personajes numerados con sus días de trabajo.
- «PDF plan de rodaje»: A4 apaisado, jornada a jornada, con columna por personaje.

Orden del día (pestaña «Orden del día», una por jornada):

- Horario (citación general, listos, comida, bocata, cena, fin), punto de encuentro, amanecer,
  anochecer y previsión.
- Escenas en orden de rodaje con hora, efecto, páginas, set y sinopsis, personajes y localización;
  escena de reserva.
- Citación de actores: actor, escenas del día, **ECDT** calculado del plan (Empieza, Continúa,
  Descansa, Termina; «E/T» si trabaja un solo día), recogida, vestuario/maquillaje, listos y fin. Figuración.
- Citación del equipo técnico por puesto y notas al equipo.
- «PDF orden de rodaje»: A4 vertical.

Producción (datos fijos del rodaje): equipo por departamentos para la cabecera, contactos,
hospital más cercano, actor de cada personaje y dirección de cada localización.

## Datos

ORDEN solo escribe en `project.modules.ORDEN`:

```js
{ version: 2,
  days: [{ id: "day_…", date: "2026-11-10", notes: "", sceneIds: ["scn_…"] }],
  scenes: { "scn_…": { pages: 10 } },   // páginas en octavos, hasta que TRAMA las calcule
  production: { credits, contacts, hospital, cast: { chr_…: "actor" }, addresses: { loc_…: "dirección" } } }
// Cada jornada lleva además `call` con los datos de su orden del día.
```

Escenas, localizaciones y personajes se leen del proyecto (dueño: TRAMA). Una escena que
desaparece del guion se marca en rojo en su jornada; no se borra del plan.

## Empezar sin guion

«Nuevo plan de rodaje» crea un proyecto vacío. Con «+ Escena» se añaden escenas a mano
(secuencia y letra, INT/EXT, localización, día/noche, personajes separados por comas,
páginas y sinopsis). Según el contrato, ORDEN las crea como **provisionales** con origen
ORDEN, igual que los personajes y localizaciones nuevos; solo esas se pueden editar o borrar
aquí. Si después se escribe el guion en TRAMA, TRAMA las adopta sin cambiar su id y el plan
sigue funcionando. Las escenas que vienen del guion solo admiten páginas.
