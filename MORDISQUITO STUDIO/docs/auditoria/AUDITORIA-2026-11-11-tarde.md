# Auditoría de seguimiento — 11-11-2026, tarde

Revisión de SET, TRAMA y ORDEN tras los 24 commits hechos entre las 12:44 y las 14:36 (desde
`40df70b`). Parte del informe de la mañana, `AUDITORIA-2026-11-11.md`, y usa sus códigos (B, M,
D). Solo informe: no se ha tocado código.

## Cómo se ha hecho

- **Navegador**: la aplicación única (carcasa de `launcher/`) en un puerto propio, 4310, con su
  propio almacén, sin tocar pestañas ni proyectos de Juan. Recorrido: proyecto nuevo → Guion
  (dos escenas) → Planta → Plan de rodaje (jornadas) → Guion (insertar escena) → Plan de
  rodaje, y la ventana a 1280 × 720.
- **Código**: estado de cada hallazgo de la mañana y riesgos de lo nuevo. B5, B6 y cuatro de los
  hallazgos nuevos se ejecutaron con node sobre las funciones reales.
- **Pruebas automáticas**: `core` 26 de 26 y `TRAMA` 28 de 28 pasan. Las de SET y ORDEN no se
  ejecutaron.

Cada hallazgo dice cómo se comprobó: **navegador**, **datos** (visto en el almacén tras usar la
app), **node** (ejecutado sobre las funciones reales), **código** (leído) o **sospecha**.

## Resumen

1. **TRAMA ha avanzado mucho**: PDF con número de escena y autor (M13 arreglado),
   autocompletado, Ctrl+Z que deshace lo tecleado, guardado a los 0,5 s, `INT./EXT.`
   reconocido, secuencias, fichas de personaje, exportar a Fountain y Final Draft, y partir
   diálogos entre páginas con (MÁS) y (CONT.).
2. **Ningún hallazgo que bloquea está arreglado.** Los diez de la mañana (B1 a B10) siguen
   igual. Las tareas de la ronda 1 de `TAREAS-2026-11-11.md` están sin hacer, y el trabajo se ha
   ido a la aplicación única y a TRAMA.
3. **La aplicación única hereda esos fallos y añade dos que bloquean**: la sección Planta
   enseña otro proyecto y lo que se dibuja no se guarda (N1), y la escena insertada en Guion
   descoloca el plan de rodaje al momento (N2, que es B5 visto en la propia app).

**Recomendación**: no enseñar la aplicación única a nadie hasta resolver N1 y B5. La forma
más rápida es ocultar Planta en la carcasa hasta que SET tenga su modo incrustado. Después,
volver a la ronda 1 antes de seguir añadiendo funciones.

---

## Hallazgos nuevos

### Bloquea

#### N1 · Central + SET — La sección Planta enseña otro proyecto y lo que se dibuja no llega al proyecto
- **Qué pasa**: la carcasa activa Planta, pero SET aún no tiene modo incrustado
  (`docs/APLICACION-UNICA.md` lo da como pendiente).
  - Muestra su propio último trabajo («Escenario 1», vacío), no las escenas del guion.
  - Lo que se dibuja se guarda en el almacén propio de SET (`set-editor`), no en el proyecto,
    así que «Guardar archivo» produce un `.mordi` sin la planta.
  - SET lleva dentro su propia cabecera, con un segundo «Guardar copia» que puede escribir ese
    otro proyecto encima del `.mordi` del usuario.
  - Si el proyecto solo tiene datos de SET, la carcasa abre directamente en Planta.
- **Reproducir**: «Nuevo proyecto», escribir dos escenas en Guion, pulsar Planta: aparece
  «Escenario 1» vacío. Añadir una cámara y volver a Guion: el proyecto del almacén solo tiene
  `modules.TRAMA`.
- **Chat**: Central (ocultar Planta hasta que exista el modo incrustado) y SET (modo
  incrustado). `launcher/launcher.js:11`, `:63-64`.
- **Comprobado**: navegador y datos.

#### N2 · Central + TRAMA — En la aplicación única, insertar una escena descoloca el plan de rodaje al momento
- **Qué pasa**: es B5, pero ahora sin guardar nada. TRAMA incrustada escribe en el almacén al
  instante, así que basta con escribir un encabezado entre dos escenas. Deshacer o borrar ese
  encabezado no lo arregla (comprobado con node).
- **Reproducir** (hecho en el navegador):
  1. Guion con 1A COCINA y 2A CALLE.
  2. En Plan de rodaje, «Una jornada por localización» (jornada 1 = CALLE, jornada 2 = COCINA).
  3. Volver a Guion e insertar «INT. PASILLO - NOCHE» entre las dos.
  4. Ir a Plan de rodaje: la jornada 1 tiene ahora PASILLO, y CALLE está en «sin jornada». En el
     almacén, el identificador que era de CALLE es ahora de PASILLO, y CALLE tiene uno nuevo.
- **Chat**: Central (emparejar escenas sin reasignar identificadores,
  `core/shared-data/studioProject.js:237-242`) y TRAMA (enviar el identificador de cada
  escena, `modules/TRAMA/src/studioExport.js:76`).
- **Comprobado**: navegador, datos y node.

#### N3 · Central — «Abrir archivo» en la carcasa sustituye sin preguntar lo trabajado en el navegador
- **Qué pasa**: es B8 repetido en la carcasa. Abrir un `.mordi` más viejo de un proyecto que ya
  está en el navegador lo pisa entero.
- **Reproducir**: trabajar en un proyecto sin guardar el archivo, volver a Proyectos y abrir el
  `.mordi` antiguo de ese proyecto.
- **Chat**: Central. `launcher/launcher.js:109-113`.
- **Comprobado**: código.

### Molesta

#### N4 · Central — La carcasa no avisa de cambios sin guardar y «Guardar archivo» no relee el archivo
- **Qué pasa**:
  - El estado dice «… · guardado HH:MM» aunque se siga trabajando.
  - No avisa al cerrar la pestaña, y ORDEN incrustada desactiva su propio aviso.
  - El enlace al archivo vive solo en memoria: tras recargar, «Guardar archivo» pide archivo y lo
    sustituye entero, sin fusionar lo que una app suelta haya guardado en él (B7).
- **Reproducir**: guardar el archivo, seguir escribiendo y cerrar la pestaña. El `.mordi` no
  tiene esos cambios.
- **Chat**: Central. `launcher/launcher.js:18`, `:157-174`.
- **Comprobado**: código; el estado «En este navegador», también navegador.

#### N5 · Central — Dos cabeceras, dos botones rojos y cuatro formas de decir «guardado»
- **Qué pasa**: dentro de la carcasa cada app conserva su cabecera. En Guion conviven la barra
  de la carcasa («Guardar archivo», rojo) y la de TRAMA («AUTOR», «Exportar PDF», rojo). En
  Planta, además, la marca SET entera y su propio «Guardar copia».
  - El estado de guardado se dice de cuatro maneras: «En este navegador» (carcasa), «Proyecto ·
    guardado 14:39» (TRAMA), «Guardado · 14:40» (ORDEN) y «En este navegador · 14:39 · Guardar
    copia» (SET).
  - «Borrar» está pegado a «Guardar archivo». Pide confirmación, pero un botón que borra el
    proyecto no debería estar junto al de guardar.
  - A 1280 × 720 los botones de ORDEN se parten en dos líneas.
- **Reproducir**: abrir un proyecto en la carcasa y recorrer las tres secciones.
- **Chat**: Central (es M1 y M2 de la mañana; la tarea 10 de `TAREAS-2026-11-11.md`).
- **Comprobado**: navegador.

#### N6 · TRAMA + SET — Renombrar un personaje no llega a la planta y puede romper el reparto
- **Qué pasa**:
  - En SET, las figuras se enlazan por nombre: la figura «Lucía» no se entera del cambio y, al
    guardar en SET, aparece un personaje duplicado.
  - En TRAMA suelta, el nombre nuevo solo se recuerda en memoria. Si se recarga antes de
    guardar, el personaje recibe un identificador nuevo, el reparto de ORDEN apunta a uno que ya
    no existe y la ficha queda duplicada.
- **Reproducir**: renombrar LUCIA a LUCÍA MARTÍN, recargar (F5) y guardar. En ORDEN, la actriz
  ya no tiene personaje.
- **Chat**: TRAMA y SET; Central para enlazar por identificador.
  `modules/TRAMA/src/App.jsx:184`, `:897-898`; `modules/SET/src/mordiFile.js:89-105`.
- **Comprobado**: node (TRAMA) y código (SET).

#### N7 · TRAMA — La ida y vuelta por Fountain y Final Draft pierde datos
- **Qué pasa**: los códigos de escena se exportan pero no se leen al importar (1A, 1B, 7C vuelve
  como 1A, 2A, 3A). Se pierden el título de secuencia, «Sigue la secuencia anterior» y el día de
  ficción. En Fountain, los planos y un personaje sin diálogo vuelven como acción. Acotaciones,
  extensiones (V.O.) y autor sí vuelven bien.
- **Reproducir**: exportar a `.fountain` un guion con 2A y 2B y volver a abrirlo.
- **Chat**: TRAMA. `modules/TRAMA/src/importers.js:24-30`, `:76`, `:85-96`.
- **Comprobado**: node.

#### N8 · Central — TRAMA borra en el almacén las direcciones que puso ORDEN
- **Qué pasa**: es B6 dentro del almacén del navegador. Con el mismo proyecto abierto en dos
  pestañas (o la carcasa y ORDEN suelta), el siguiente guardado de TRAMA vacía las direcciones,
  contactos y permisos que ORDEN puso a las localizaciones.
- **Chat**: Central. `modules/TRAMA/src/embedded.js:14-19`; `core/shared-data/mergeModule.js:64-66`.
- **Comprobado**: node sobre la función; el caso de las dos pestañas, razonado.

#### N9 · Central — Si una sección tarda más de 1 s en guardar, la carcasa cambia igual
- **Qué pasa**: si la sección no responde a tiempo, la carcasa la cierra igualmente. Se puede
  perder lo último o la siguiente sección puede leer datos viejos. Con SET pasa siempre,
  porque no responde: cada cambio de sección desde Planta espera 1 s. Los mensajes entre carcasa
  y apps sí comprueban su origen en los dos sentidos.
- **Chat**: Central. `launcher/launcher.js:71-91`.
- **Comprobado**: sospecha (no medido).

#### N10 · TRAMA — Con muchas fichas con imagen, TRAMA suelta puede quedarse en blanco
- **Qué pasa**: cada imagen se guarda dos veces en la memoria del navegador (guion y copia del
  proyecto). Si se llena (unos 5 MB), la escritura falla sin protección y no hay pantalla de
  error que la recoja.
- **Chat**: TRAMA. `modules/TRAMA/src/App.jsx:350-358`, `:396`.
- **Comprobado**: sospecha (el límite real no se ha probado).

### Detalle

| Nº | App | Qué pasa | Comprobado | Chat |
| --- | --- | --- | --- | --- |
| N11 | TRAMA | Tab sigue cambiando el texto: «Lucía entra» pasa a «LUCÍA ENTRA» y Mayús+Tab no lo devuelve (solo Ctrl+Z) | código | TRAMA |
| N12 | SET | Los textos con Caveat, Cormorant o Manrope van bien en el PDF de la versión construida; con el servidor de desarrollo, o en la primera exportación, pueden salir con otra letra | código; resto sospecha | SET |
| N13 | Central | Al guardar en un archivo nuevo desde SET (o sin enlace), las fichas de personaje se escriben tal como estaban al abrir | código | Central |
| N14 | ORDEN | En «sin jornada», la 2A aparece antes que la 1A | navegador | ORDEN |
| N15 | TRAMA | Lucía aparece en la acción de la escena y no figura en sus personajes (M11 sigue) | navegador | TRAMA |

---

## Estado de los hallazgos de la mañana

| Hallazgo | Estado | Nota |
| --- | --- | --- |
| B1 · selección de varios bloques | Sigue | Sin manejo de pegar, cortar ni escribir sobre la selección (`TRAMA/src/App.jsx:697-701`) |
| B2 · pegar desde Word | Sigue | Los saltos de línea siguen convirtiéndose en espacios (`screenplayRules.js:169`) |
| B3 · SET abre encima sin avisar | Sigue | `SET/src/App.jsx:3419-3427`, `:3624-3634` |
| B4 · ORDEN raíz en blanco | Sigue | Sin `index.html` en `modules/ORDEN` |
| B5 · escena insertada | Sigue | Reproducido en la aplicación única (N2) |
| B6 · TRAMA borra direcciones | Sigue | Node; también dentro del almacén (N8) |
| B7 · guardar tras recargar | Sigue | La carcasa lo repite (N4) |
| B8 · abrir pisa el navegador | Sigue | La carcasa lo repite (N3) |
| B9 · Ctrl+Z mezcla proyectos en SET | Sigue | `SET/src/App.jsx:2431-2443` |
| B10 · importar suelta el proyecto | Sigue | Dentro de la carcasa no se puede importar |
| M1 · formas de decir «guardado» | Peor | Ahora son cuatro (N5) |
| M3 · botón rojo «Exportar PNG» | Sigue | |
| M4 · guion técnico y Escape | Sigue | |
| M10 · encabezados habituales | Parcial | Ya entiende `INT./EXT.` e `INT CASA`; fallan `1. INT.`, `CASA. NOCHE`, la raya larga y `DIA`/`DÍA` |
| M11 · personajes sin diálogo | Sigue | N15 |
| M12 · escribir, Tab, Ctrl+Z | Parcial | Ctrl+Z y el guardado arreglados; páginas al escribir, flechas entre hojas y Tab, no |
| M13 · PDF sin número ni autor | **Arreglado** | Código de escena a los dos lados, autor y fecha en portada |
| M16 · faltas y textos sin tilde | Parcial | El ejemplo ya tiene tildes; quedan «deberia ir en mayusculas» y «EDITOR DE GUIÓN» |
| M17 · aviso de cambios sin guardar | Sigue | TRAMA y SET; la carcasa tampoco avisa (N4) |
| M19 · escenas borradas que vuelven | Sigue | `mergeModule.js:69-74` |
| M21 · tiempo solo en la tira vertical | Sigue | |
| M22 · orden del día con escenas partidas | Sigue | |
| M23 · «1/2» como 1 página | Sigue | |

Los hallazgos que no están en la tabla no se han vuelto a revisar.

---

## Lo que está bien

- **TRAMA es otra app**: autocompletado de personajes, lugares, INT./EXT. y momento del día;
  Ctrl+Z que deshace lo tecleado; guardado a los 0,5 s y al cerrar; PDF con portada, autor y
  número de escena; diálogos partidos entre páginas con (MÁS) y (CONT.), sin pérdida de texto
  en el código; exportar a Fountain y Final Draft.
- **Guion y Plan de rodaje se entienden dentro de la carcasa**: lo escrito en Guion aparece en
  Plan de rodaje al cambiar de sección, y el plan vuelve intacto. El cambio rápido de sección no
  perdió nada en la prueba.
- **Mensajes entre carcasa y apps**: comprueban el origen en los dos sentidos.
- **Fichas de personaje**: se conservan al guardar encima desde SET u ORDEN.
- **«Borrar» en la carcasa** pide confirmación y explica que no se puede deshacer.

## Orden sugerido para repartir

1. **Central**: ocultar Planta en la carcasa hasta que SET tenga modo incrustado (N1).
2. **Central + TRAMA**: B5/N2 y B6/N8. Ahora ocurren sin guardar archivos, solo con escribir.
3. **Central**: N3 y N4 en la carcasa (preguntar antes de pisar; avisar de cambios sin guardar).
4. Ronda 1 de `TAREAS-2026-11-11.md`, que sigue entera.

## Lo que no se ha probado

- SET y ORDEN sueltas en el navegador: solo se revisaron en código, y dentro de la carcasa.
- La ventana real de archivos («Abrir archivo» y «Guardar archivo» de la carcasa) y los PDF.
- Las fichas de personaje, la exportación a Fountain y Final Draft, y los diálogos partidos
  entre páginas, en el navegador (sí en código y con node).
- Las pruebas de SET y ORDEN.
