# ORDEN

Editor de plan de rodaje de MORDISQUITO STUDIO: plan de rodaje, orden del día, desglose y
producción, a partir del guion de TRAMA o desde cero.

## Uso

- `npm install`, luego `npm run dev` (abre `app.html`) o `npm run build` (`dist/app.html`, un solo
  archivo que también se abre con doble clic).
- `npm test`: pruebas de la lógica (`src/*.test.js`).
- Desde el lanzador: `app.html?proyecto=prj_…` abre el proyecto común y guarda solo.
- Dentro de la aplicación única (carcasa `launcher/`, ver docs/APLICACION-UNICA.md), con
  `&incrustada=1`: sin marca, título, proyectos ni archivo (los pone la carcasa); guarda en el
  almacén una décima después de cada cambio y al irse (`pagehide`, `visibilitychange`, al
  perder el foco), siempre releyendo el almacén y aplicando solo lo de ORDEN. Si la carcasa le
  manda `{ type: "mordisquito:guardar" }`, guarda y contesta `{ type: "mordisquito:guardado" }`.
- Suelta: lista los proyectos del almacén, crea uno nuevo («Nuevo plan de rodaje») o abre un
  archivo de proyecto **.mordi** (también los .mordisquito y .json de antes). Ver docs/ARCHIVO-DE-PROYECTO.md:
  el archivo manda y el navegador guarda la copia de trabajo. «Guardar» escribe encima del mismo
  archivo en Chrome/Edge (releyéndolo y cambiando solo lo de ORDEN); si no, «Guardar archivo»
  pregunta dónde o descarga `Título.mordi`. Un archivo de una versión más nueva se abre en
  solo lectura.
  Antes de escribir siempre lee el archivo: si es el mismo proyecto fusiona (solo cambia lo de
  ORDEN, aunque tu copia sea vieja); si es otro, pregunta; al abrir, si el navegador tiene una
  copia más reciente, pregunta. El enlace al archivo se recuerda tras recargar (Chrome y Edge).
  «Guardar como…» (Ctrl+Mayús+S) siempre pregunta dónde (o descarga una copia), aplica la misma
  regla y deja el proyecto enlazado al archivo nuevo; Ctrl+S guarda. En modo incrustado no
  aparecen: los pone la carcasa.

Pantalla del design-system (como SET): marca, cabecera con las cuatro vistas y un solo botón
principal «Exportar PDF» (exporta lo que se ve), panel izquierdo y panel derecho «Propiedades».

## Plan de rodaje

- **Vertical (stripboard)**: una tira por escena con escena, I/E, D/N, Loc./Est., páginas, tiempo,
  nº de hoja de desglose, localización, personajes por número, figuración y descripción. La
  columna izquierda es la cabecera de producción (obra, logo, dirección, productora, totales).
- **Horizontal**: una fila por escena con su hora, como el «Plan de rodaje Pro».
- Colores clásicos legibles en blanco y negro: INT·DÍA blanco, EXT·DÍA amarillo, AMANECER rosa,
  ATARDECER naranja, INT·NOCHE azul, EXT·NOCHE verde.
- Las casillas de la tira se editan con un clic; el resto, en Propiedades.
- **Jornadas**: fecha, hora de inicio y duración (8, 10, 12 h u otra). La comida y los traslados
  cuentan dentro; cada «Fin de jornada» dice cuánto queda («quedan 2h30 de 10 h») con una barra.
- Barras dentro de la jornada (comida, traslado, nota) y días sin rodaje (descanso, viaje, ensayo).
- **Partes de escena**: «Partir escena» reparte una escena (p. ej. una INT/EXT rodada en dos
  sitios) en 1/2, 2/2… que se arrastran a otras jornadas. Siguen siendo la misma escena.
- «Fechas seguidas» (con o sin fines de semana), avisos de lo que falta y «Una jornada por
  localización» como propuesta inicial.
- PDF del plan en vertical (A4 apaisado) o en horizontal (A4).

Los tiempos los decide la persona: la app solo suma y avisa. Si los planos de la escena tienen
tiempos en SET (preparación + rodaje), la casilla muestra la suma en gris («≈1h15») y en
Propiedades se acepta con un clic; hasta entonces no cuenta en la jornada.

## Orden del día

Horario (la citación general hereda la hora de inicio de la jornada y el fin sale del inicio + duración), lugar y previsión, escenas con la hora
calculada del plan, escena de reserva, citación de actores (con un «Citar» por actor: quien solo es voz en off en sus escenas del día, `scene.voiceOnlyIds`, no se cita por defecto) con **ECDT** (Empieza, Continúa,
Descansa, Termina), figuración sugerida desde el desglose, citación del equipo («Citar a todo el
equipo») y notas. PDF A4.

## Desglose

Una hoja por escena (como la plantilla «Desglose de guion»): datos de la escena, página del
guion y día de ficción, personajes, y por categoría (vestuario, accesorios, figuración,
decoración, maquillaje, peluquería, especialistas, vehículos y animales, música y sonido, FX/VFX,
iluminación, equipo especial, producción) los elementos con cantidad, procedencia (propio,
prestado, alquilado, comprado, fabricado) y personaje o tipo de efecto. «Conseguir» resume qué
alquilar, comprar o pedir prestado y en qué jornadas (avisa de alquileres en días no seguidos).
PDF con una hoja por escena.

## Producción

Obra y logo de la productora, calendario (jornada por defecto), equipo técnico por
departamentos con puestos habituales, reparto (actor, tipo, contacto, representante, medidas y
primera y última jornada calculadas), cabecera de la orden, contactos, hospital y
localizaciones (Loc./Est., dirección, contacto, permisos).

Todos los PDF llevan la cabecera y el pie comunes del design-system.

## Datos

Según el contrato común (`core/shared-data/studioProject.js`):

- Escenas, personajes y localizaciones son de TRAMA. ORDEN rellena páginas (`pageEighths`),
  página del guion (`pageRange`) y día de ficción (`storyDay`) mientras TRAMA no los mande
  (`filledBy`), y escribe en las localizaciones `address`, `kind`, `contact` y `permits`.
- Reparto y equipo técnico viven en `people` (dueño ORDEN).
- Lo propio de ORDEN, en `project.modules.ORDEN`:

```js
{ version: 3,
  days: [{ id, date, start: "08:00", hours: 10, notes, breaksAfter: [{ kind: "rest" }],
           items: [{ id, type: "scene", sceneId, eighths?, minutes? }, { id, type: "meal", label, minutes }],
           call: { … orden del día … } }],
  scenes: { "scn_…": { minutes: 90, elements: [{ category, name, qty, source, characterId, fxType }], notes, sheetDate } },
  production: { credits, contacts, hospital },
  schedule: { dayHours: 10, skipWeekends: false } }
```

Los proyectos de versiones anteriores se migran solos al abrirlos. Todo lo que pasa por el
contrato está en `src/contract.js`; al guardar, ORDEN solo escribe lo suyo.

## Empezar sin guion

«Nuevo plan de rodaje» crea un proyecto vacío y «+ Escena» añade escenas a mano. ORDEN las crea
como **provisionales** (igual que sus personajes y localizaciones); si después se escribe el
guion en TRAMA, TRAMA las adopta sin cambiar su id y el plan sigue funcionando.

## Presupuesto

Pestaña «Presupuesto» (antes FONDO; ver docs/FONDO-EN-ORDEN.md): partidas sencillas (guion, equipo,
reparto, localizaciones, arte, material técnico, transporte y dietas, postproducción, seguros) con
líneas de concepto, cantidad, unidad y precio, más imprevistos (10 % por defecto) e IVA opcional.
Las líneas «auto» se rellenan solas con lo que ORDEN ya sabe (personas citadas, jornadas,
localizaciones, desglose alquilado o comprado y equipo de los planos de SET); solo se guarda el
precio que escribe la persona. Si cambia su concepto, cantidad o unidad pasan a manual y ya no se
recalculan («Volver a automática»). Cualquier línea puede marcarse «cedido»: cuenta 0 € y guarda
su valor estimado. Financiación plegada (fuentes con estado previsto, pedido o conseguido y
balance). «Exportar PDF» y «Hoja de cálculo» (CSV con `;` y coma decimal, para Excel). Va en
`modules.ORDEN.budget`.

**Ver como modelo ICAA**: el interruptor reordena las mismas líneas en las cuentas del modelo oficial
del ICAA (presupuesto/coste 2025, `src/icaaModel.js`, copia de `docs/icaa/`). Cada línea guarda en
`icaa` una cuenta o un subcapítulo (se sugiere sola y se cambia con un selector; con un subcapítulo
se numera seguida, 02.02.01, 02.02.02…). Imprevistos e IVA quedan fuera del total del modelo; lo
cedido cuenta 0 €; remuneración bruta en los capítulos 01 a 03 (IRPF y Seguridad Social, a mano).
Incluye portada, resumen complementario con avisos (productor ejecutivo 5 %, generales 7 %,
publicidad 40 %, intereses 20 %) y exporta en PDF y hoja de cálculo. Es una ayuda para rellenar el
modelo oficial, no lo sustituye.
