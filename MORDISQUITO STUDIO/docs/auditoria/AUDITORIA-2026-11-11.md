# Auditoría de MORDISQUITO STUDIO — 11-11-2026

Solo informe: no se ha tocado código. Usuario en mente: estudiante de cine o profesor de
realización, en español, sin formación técnica.

## Cómo se ha hecho

- **SET**: usado en el navegador como un usuario (ejemplo «La cena», lienzo, propiedades, guion
  técnico, guardar, menú Archivo, tamaño de tableta).
- **Recorrido completo**: un mismo `.mordi` pasado por TRAMA → SET → ORDEN → TRAMA → SET, con
  seis guardados. La ventana de archivos del navegador se sustituyó por un disco simulado para
  poder inspeccionar el archivo después de cada guardado. La ventana real de Chrome no se ha
  probado (sigue pendiente la «prueba de Juan» del mapa).
- **TRAMA**: además, lectura de código (hallazgos marcados «código»).
- **ORDEN y rutas de guardado** (abrir, guardar, copias del navegador, fusión en `core/`):
  lectura de código, sin navegador.

Cada hallazgo dice cómo se comprobó: **navegador** (visto al usar la app), **archivo** (visto en
el `.mordi` guardado), **código** (leído, no probado en navegador) o **sospecha**.

## Resumen

1. **El archivo aguanta el caso normal, pero no todos.** En seis guardados seguidos en el
   navegador, dos de ellos desde una app con una copia vieja abierta, no se perdió nada. La
   lectura de código encontró, sin embargo, seis caminos por los que sí se pierde o se mezcla
   trabajo (B5 a B10): insertar una escena en medio del guion, guardar desde TRAMA después de
   que ORDEN rellene direcciones, guardar tras recargar la pestaña, y tres más. Coinciden con
   lo que Juan cuenta de versiones mezcladas y sobrescritas.
2. **También se pierde trabajo antes de llegar al archivo.** SET abre otro proyecto o el
   ejemplo encima de cambios sin guardar sin preguntar, y TRAMA tiene dos fallos de edición que
   rompen el guion (selección de varios bloques y pegar desde Word).
3. **Las tres apps no parecen una familia al guardar ni al empezar.** Tres cabeceras, tres
   formas de decir «guardado» y tres primeras pantallas distintas. Es la causa principal de que
   pasar de una app a otra resulte incómodo.

---

## Bloquea

### B1 · TRAMA — Escribir, pegar o cortar sobre una selección de varios bloques deja bloques «fantasma»
- **Qué pasa**: el editor solo controla Retroceso y Supr cuando hay selección. Con cualquier
  otra tecla, Ctrl+X o Ctrl+V, el navegador borra el texto de la página pero los bloques siguen
  en el panel Escenas, en el PDF y en el `.mordi`. Puede llegar a romper la app (no hay pantalla
  de error que la recoja).
- **Reproducir**: seleccionar con el ratón desde mitad de una acción hasta dos bloques más
  abajo, teclear una letra y exportar el PDF: lo «borrado» sigue ahí.
- **Chat**: TRAMA. `modules/TRAMA/src/App.jsx:435-439`, `:307-325`, `:935-945`.
- **Comprobado**: código. La rotura completa de la app es sospecha.

### B2 · TRAMA — Pegar un guion desde Word no funciona
- **Qué pasa**: no hay tratamiento del pegado. Varios párrafos quedan en un solo bloque de un
  solo tipo, con los saltos de línea convertidos en espacios. Es el primer gesto de un
  estudiante que ya tiene el guion escrito.
- **Reproducir**: copiar tres párrafos de Word, pegarlos en una acción y hacer clic en otro
  bloque.
- **Chat**: TRAMA. `modules/TRAMA/src/screenplayRules.js:93`, `App.jsx:935-945`.
- **Comprobado**: código (el colapso de saltos, ejecutado aparte).

### B3 · SET — Abrir otro proyecto o el ejemplo encima de cambios sin guardar no avisa
- **Qué pasa**: con cambios sin guardar (la cabecera dice «En este navegador · Actualizar
  copia»), «Archivo → Abrir proyecto…» y «Archivo → Abrir el ejemplo» sustituyen el proyecto
  sin preguntar nada.
- **Reproducir**: abrir el ejemplo, guardarlo en archivo, mover una cámara, «Archivo → Abrir
  proyecto…» y elegir otro `.mordi`. El movimiento de la cámara no está en ningún archivo.
- **Chat**: SET.
- **Comprobado**: navegador y código (`modules/SET/src/App.jsx:3387-3414`, `:3485-3493`,
  `:3625-3629`). La única red es Ctrl+Z, que lleva a B9, y se pierde al recargar. No se ha
  probado si «Recuperar versión anterior» devuelve el cambio.

### B4 · ORDEN — La dirección raíz da una página en blanco
- **Qué pasa**: `http://localhost:5176/` responde 404 y la pantalla queda blanca; la app está
  en `/app.html`. La configuración «ORDEN» de `.claude/launch.json` abre justo la raíz. Es el
  mismo problema que TRAMA resolvió en el commit `8d25b7e`.
- **Reproducir**: arrancar «ORDEN» y abrir la dirección que indica.
- **Chat**: ORDEN (y Central para `launch.json`).
- **Comprobado**: navegador.

### B5 · Central + TRAMA — Insertar una escena en medio del guion descoloca las plantas y las tiras
- **Qué pasa**: la escena nueva se empareja por «secuencia + letra» y se queda con la identidad
  de la que ocupaba ese número; esa se queda con la de la siguiente, y así en cadena. La planta
  de SET y la tira de ORDEN de cada escena pasan a la escena anterior, y la última queda sin
  nada. No hay aviso.
- **Reproducir**: guion con tres escenas (CASA, BAR, CALLE) guardado; dibujar plantas en SET y
  planificar en ORDEN; en TRAMA añadir una escena entre CASA y BAR y guardar. La planta de BAR
  aparece en la escena nueva.
- **Chat**: Central (regla de emparejar en `core/shared-data/studioProject.js:230-235`, `:261`)
  y TRAMA (no envía el identificador que ya conoce: `modules/TRAMA/src/studioExport.js:36-47`,
  `:69-72`).
- **Comprobado**: código, ejecutado aparte sobre las funciones reales. En la prueba de
  navegador no salió porque solo se cambió un encabezado, no se insertó una escena.

### B6 · Central — TRAMA borra las direcciones que ORDEN puso a las localizaciones
- **Qué pasa**: al guardar, la app dueña de una lista (TRAMA lo es de escenas y localizaciones)
  escribe su copia entera, la de cuando abrió. Si entretanto ORDEN rellenó dirección, tipo,
  contacto o permisos, se borran.
- **Reproducir**: abrir el `.mordi` en TRAMA y dejarla abierta; abrirlo en ORDEN, poner
  direcciones, guardar; volver a TRAMA y guardar. Las direcciones quedan vacías.
- **Chat**: Central. `core/shared-data/mergeModule.js:61-64`.
- **Comprobado**: código, ejecutado aparte.

### B7 · SET, ORDEN, TRAMA + Central — Tras recargar la pestaña, «Guardar» escribe el proyecto entero con datos viejos
- **Qué pasa**: el enlace al archivo vive solo en memoria. Tras recargar, abrir un reciente
  (SET) o elegir un proyecto de la lista (ORDEN), «Guardar» pide archivo; si se elige el mismo
  `.mordi`, se escribe entero desde la copia del navegador, sin releer ni fusionar. Lo que las
  otras apps guardaron después vuelve a la versión antigua. En la prueba se vio lo mismo con
  «Guardar como…» sobre el archivo de otro proyecto: lo sustituyó entero.
- **Reproducir**: abrir el `.mordi` en SET; trabajar y guardar en TRAMA y ORDEN; recargar SET
  (F5); Guardar, elegir el mismo archivo y aceptar «reemplazar».
- **Chat**: las tres apps; Central decide el remedio (recordar el enlace, o comparar proyecto y
  fecha de guardado antes de escribir). `modules/SET/src/App.jsx:3525-3556`,
  `modules/ORDEN/src/App.jsx:261-263`, `modules/TRAMA/src/App.jsx:632-641`.
- **Comprobado**: código; el caso de «Guardar como…», archivo.

### B8 · ORDEN — Abrir el archivo pisa lo trabajado en «este navegador»
- **Qué pasa**: si se trabajó desde la lista de proyectos (la cabecera dice «En este navegador»,
  que parece guardado, y no avisa al cerrar), ese trabajo no está en el archivo. Al abrir
  después el `.mordi`, o una copia antigua del mismo proyecto, sustituye a la copia del
  navegador sin preguntar.
- **Reproducir**: en ORDEN elegir el proyecto de la lista, planificar jornadas, cerrar; otro
  día «Abrir proyecto (.mordi)». El plan vuelve al del archivo.
- **Chat**: ORDEN. `modules/ORDEN/src/App.jsx:61-72`, `:242-248`.
- **Comprobado**: código.

### B9 · SET — Abrir otro archivo y pulsar Ctrl+Z mezcla dos proyectos
- **Qué pasa**: abrir un proyecto cuenta como paso de deshacer, pero deshacer no devuelve el
  enlace al archivo. Queda en pantalla el proyecto A enlazado al archivo B; al guardar, las
  plantas de A sustituyen a las de B.
- **Reproducir**: con A abierto, abrir B; Ctrl+Z; Guardar.
- **Chat**: SET. `modules/SET/src/App.jsx:3573-3576`, `:2418-2430`.
- **Comprobado**: código.

### B10 · TRAMA — Importar una versión nueva del guion y guardarla sobre el `.mordi` borra plantas y plan
- **Qué pasa**: al importar un `.fdx` o `.fountain`, TRAMA se suelta del proyecto y crea uno
  nuevo, solo con el guion. Si se guarda sobre el `.mordi` de siempre, desaparece lo de SET y
  ORDEN. No existe «importar el guion dentro del proyecto abierto».
- **Reproducir**: proyecto con plantas y plan; en TRAMA abrir el `.fdx` nuevo; Guardar
  eligiendo el mismo `.mordi`.
- **Chat**: TRAMA. `modules/TRAMA/src/App.jsx:607-613`, `:638-641`.
- **Comprobado**: código.

---

## Molesta

### M1 · Central + SET — Cada app dice «guardado» de una forma, y SET no dice en qué archivo
- **Qué pasa**:
  - SET: botón «Guardar copia», luego «Actualizar copia»; estado «En este navegador · 12:33» o
    «Guardado en archivo · 12:33»; en el menú, «Guardar en archivo». Nunca muestra el nombre
    del archivo. «Copia» sugiere que el archivo es secundario, lo contrario de «el archivo
    manda». Tras un cambio dice «En este navegador», no «cambios sin guardar».
  - TRAMA: «La cena.mordi · guardado 12:34», botón «Guardar» con icono de base de datos.
  - ORDEN: «La cena.mordi · sin cambios / cambios sin guardar / archivo guardado 12:38». Es la
    más clara de las tres.
- **Reproducir**: guardar el mismo proyecto en las tres y comparar la cabecera.
- **Chat**: Central define un único indicador (nombre de archivo + estado, con las palabras de
  ORDEN) y un único «Guardar»; después SET y TRAMA lo adoptan.
- **Comprobado**: navegador.

### M2 · Central — Tres cabeceras y tres primeras pantallas distintas
- **Qué pasa**:
  - Cabecera: SET tiene menú «Archivo» (hamburguesa); TRAMA, iconos sueltos (Nuevo y Abrir sin
    texto); ORDEN, las secciones dentro de la cabecera y «Guardar» como botón.
  - Primer uso: SET abre una planta vacía con un botón de ejemplo; TRAMA abre un guion de
    ejemplo como si fuera del usuario; ORDEN abre una pantalla de bienvenida con «Nuevo plan de
    rodaje» y «Abrir proyecto».
  - TRAMA no usa `components.css` ni llama «Propiedades» al panel derecho
    (`modules/TRAMA/src/main.jsx:4`).
- **Reproducir**: abrir las tres apps en un navegador limpio.
- **Chat**: Central decide la cabecera y la bienvenida comunes; SET, TRAMA y ORDEN las aplican.
- **Comprobado**: navegador; lo de TRAMA, código.

### M3 · SET — El botón rojo exporta PNG y el aviso habla de PDF
- **Qué pasa**: el único botón principal dice «Exportar PNG»; el aviso al abrir el ejemplo dice
  «prueba… a exportar el PDF» y la norma común es un botón rojo para el PDF. Al pulsarlo no se
  vio ningún aviso en pantalla (no se comprobó si descargó el archivo). Dentro del guion
  técnico el botón rojo es «Cerrar» y «Exportar PDF» es secundario.
- **Reproducir**: abrir el ejemplo y mirar el botón rojo; abrir «Guion técnico» y mirar el pie.
- **Chat**: SET.
- **Comprobado**: navegador.

### M4 · SET — El guion técnico no cabe en su ventana y Escape no la cierra
- **Qué pasa**: a 1440 px de ancho la columna «Descripción» queda cortada y hay que desplazar
  en horizontal; a 1024 px también quedan fuera «Prep.» y «Rodaje», justo los tiempos. La tecla
  Escape no cierra la ventana.
- **Reproducir**: abrir el ejemplo → «Guion técnico».
- **Chat**: SET.
- **Comprobado**: navegador.

### M5 · SET — Una fila por cámara no es un guion técnico completo
- **Qué pasa**: el guion técnico tiene «una fila por cámara». En un rodaje, desde una misma
  posición de cámara salen varios planos, y hay planos (insertos, detalles) que nadie dibuja en
  la planta. Hoy no se puede añadir un plano sin añadir una cámara.
- Además: la cámara del ejemplo se llama «CAM 1» y viene numerada; una cámara nueva se llama
  «Cámara A» y su número de plano queda vacío («—»).
- **Reproducir**: abrir un proyecto, añadir una cámara y abrir «Guion técnico».
- **Chat**: SET; Central si cambia la relación entre cámara y plano en el contrato (`shots`).
- **Comprobado**: navegador.

### M6 · SET + Central — SET no ofrece los personajes del guion
- **Qué pasa**: al añadir un personaje a la planta de una escena escrita en TRAMA, SET crea
  «Personaje 1» con nombre libre; no propone LUCIA ni MARCOS, que están en esa escena. El
  usuario escribe «Lucía» y en el archivo conviven «LUCIA» (guion) y «Lucía» (planta) sin
  enlace entre ellos.
- **Reproducir**: guardar en TRAMA, abrir en SET, Biblioteca → Personajes → Personaje.
- **Chat**: SET (elegir de la lista de la escena); Central (cómo se casan nombres con y sin
  tilde o mayúsculas).
- **Comprobado**: navegador y archivo.

### M7 · Central — Una app no se entera de lo que otra acaba de guardar
- **Qué pasa**: tras cambiar una localización en TRAMA y guardar, ORDEN siguió mostrando la
  antigua y «archivo guardado». El archivo queda bien al guardar (se fusiona), pero el usuario
  ve datos viejos hasta que vuelve a abrir, y nada le avisa de que el archivo cambió.
- **Reproducir**: mismo `.mordi` abierto en TRAMA y ORDEN; cambiar un encabezado en TRAMA,
  guardar y mirar ORDEN.
- **Chat**: Central (releer el archivo al volver a la ventana y avisar; ya está apuntado como
  «para más adelante» en `ARCHIVO-DE-PROYECTO.md`, conviene adelantarlo).
- **Comprobado**: navegador y archivo.

### M8 · TRAMA + Central — Corregir el nombre de una localización crea otra y deja la vieja
- **Qué pasa**: al cambiar «CALLE» en un encabezado, el archivo pasa a tener dos localizaciones:
  la nueva, enlazada a la escena, y «CALLE», que ya no usa nadie. SET siguió bien el cambio en
  una planta sin muros.
- **Sospecha, sin probar**: lo que cuelga de la localización vieja (muros del escenario en SET;
  dirección, contacto y permisos en ORDEN) se queda en ella y parece perdido.
- **Reproducir**: guardar en TRAMA, cambiar el lugar de un encabezado, guardar y abrir el
  `.mordi` con un editor de texto: `locations` tiene una entrada de más.
- **Chat**: TRAMA (distinguir corregir un nombre de cambiar de lugar); Central (qué pasa con
  los datos de la localización huérfana).
- **Comprobado**: archivo; la pérdida aparente, sospecha.

### M9 · SET — En tableta vertical la app queda cortada sin aviso
- **Qué pasa**: a 768 px de ancho no se ven el panel «Propiedades», las acciones de la cabecera
  ni el botón de exportar, y no aparece el aviso «SET está optimizado para escritorio», que
  sale solo en pantallas más estrechas.
- **Reproducir**: abrir SET en una ventana de 768 × 1024.
- **Chat**: SET.
- **Comprobado**: navegador.

### M10 · TRAMA — El encabezado no entiende formas habituales
- **Qué pasa**: `INT./EXT. COCHE - DÍA` se da por inválido (y es la forma que SET ofrece);
  también `INT CASA - DÍA` y `1. INT. CASA - DÍA`. `INT. CASA. NOCHE` y la raya larga de Word
  dejan la escena sin momento del día. `DIA` y `DÍA` cuentan como momentos distintos. Esas
  escenas llegan a SET y ORDEN sin localización o sin día/noche.
- **Reproducir**: escribir esos encabezados y mirar «Escena activa».
- **Chat**: TRAMA; Central para fijar los valores de interior/exterior.
  `modules/TRAMA/src/screenplayRules.js:103-120`.
- **Comprobado**: código (ejecutado aparte).

### M11 · TRAMA — Los personajes que no hablan no existen
- **Qué pasa**: solo cuentan los bloques «Personaje». En la prueba, Lucía aparece en la acción
  de la escena 2 y no figura en ella, así que ORDEN no la cita ese día. «LUCÍA (EN OFF)» sale
  como personaje distinto de «LUCÍA».
- **Reproducir**: escribir una escena donde un personaje solo aparece en la acción; mirar
  «Personajes» en TRAMA y la tira en ORDEN.
- **Chat**: TRAMA; Central si se quiere marcar personajes presentes a mano.
  `screenplayRules.js:146-168`.
- **Comprobado**: navegador (ausencia en la escena 2) y código.

### M12 · TRAMA — Lo que escribes tarda en contar, y Tab y Ctrl+Z estropean texto
- **Mientras escribes** en un bloque no se actualizan páginas, octavos ni la copia del
  navegador; un párrafo largo al final de la página se escribe sin verse.
  `App.jsx:935-945`, `styles.css:504-513`.
- **Tab** recorre siete tipos y cada paso cambia el texto sin vuelta atrás («Lucía entra» →
  «LUCÍA ENTRA» → «(LUCÍA ENTRA)»). No hay autocompletado de personajes ni de lugares.
  `App.jsx:449-457`.
- **Ctrl+Z** no deshace lo recién tecleado: se lleva el bloque entero. `App.jsx:249-272`.
- **Flechas**: no pasan de una página a la siguiente. `App.jsx:494-496`.
- **Reproducir**: escribir una acción y pulsar Tab siete veces; Enter, escribir una frase y
  Ctrl+Z.
- **Chat**: TRAMA.
- **Comprobado**: código.

### M13 · TRAMA — El PDF no lleva número de escena ni autor
- **Qué pasa**: el código de escena solo se ve en el panel y en la Escaleta, no en la página ni
  en el PDF, así que no se puede cruzar con SET ni con ORDEN. La portada dice siempre «por El
  Mordisquito Films»; no hay campo de guionista aunque el contrato ya tiene `work.writer`. Un
  bloque de más de una página se sale del papel.
- **Reproducir**: exportar el PDF de un guion de varias escenas.
- **Chat**: TRAMA. `modules/TRAMA/src/exporters/pdfExporter.js:62-99`.
- **Comprobado**: código.

### M14 · TRAMA — Importar `.fdx` pierde datos
- **Qué pasa**: en un diálogo simultáneo se pierde el primer personaje; los números de escena
  de Final Draft y de Fountain se descartan. Tildes y ñ llegan bien.
- **Reproducir**: importar un `.fdx` con diálogo doble y escenas numeradas.
- **Chat**: TRAMA. `modules/TRAMA/src/importers.js:24-59`.
- **Comprobado**: código (ejecutado aparte).

### M15 · Central — Todas las escenas salen como «1A», «2A», «3A»
- **Qué pasa**: cada encabezado nuevo abre una secuencia propia, y el número de secuencia se
  enseña bajo «ESC.». Para un estudiante, secuencia y escena acaban pareciendo lo mismo, que es
  lo que la norma de vocabulario quiere evitar. Además se pueden crear dos «1A» sin aviso.
- **Reproducir**: escribir dos encabezados en TRAMA y mirar el panel Escenas.
- **Chat**: Central (cómo se presenta el código cuando la secuencia tiene una sola escena);
  TRAMA (aviso de duplicado).
- **Comprobado**: navegador y código.

### M16 · TRAMA — Guion de ejemplo con faltas y textos sin tilde
- **Qué pasa**: la app arranca con «LA CASA VACIA» («habitacion», «deberiamos»). En la interfaz:
  «Guias», «momento del dia», «deberia ir en mayusculas», «EDITOR DE GUIÓN» frente a «Guion».
  El botón «ES» traduce solo una parte. El panel Revisión numera por bloque, no por escena.
- **Reproducir**: abrir TRAMA en un navegador limpio.
- **Chat**: TRAMA.
- **Comprobado**: navegador y código.

### M17 · TRAMA y SET — No avisan de cambios sin guardar en el archivo
- **TRAMA**: tras el primer guardado la cabecera dice «guardado HH:MM» para siempre, aunque se
  siga escribiendo, y no avisa al cerrar la pestaña. `modules/TRAMA/src/App.jsx:718-722`.
- **SET**: el aviso al cerrar solo mira la copia del navegador; con cambios sin guardar en el
  `.mordi` se cierra sin aviso. `modules/SET/src/App.jsx:2475-2483`.
- **Reproducir**: guardar, seguir trabajando, cerrar la pestaña. El archivo que se pasa a las
  otras apps no tiene esos cambios.
- **Chat**: TRAMA y SET (ORDEN ya lo hace bien con archivo abierto).
- **Comprobado**: código; en SET, el rótulo también en navegador (M1).

### M18 · Central + las tres apps — En Safari, Firefox e iPad cada guardado es una copia suelta
- **Qué pasa**: sin acceso directo al archivo no hay relectura ni fusión: se descarga «La
  cena.mordi», «La cena (1).mordi»… cada una con lo que esa app tenía en memoria, y las tres
  dicen «guardado». Es el escenario exacto de versiones mezcladas, y la interfaz no lo advierte.
- **Reproducir**: en Firefox abrir el archivo en SET y en ORDEN y guardar en ambas: salen dos
  archivos y ninguno tiene lo de la otra.
- **Chat**: Central decide (avisar, o pedir Chrome/Edge hasta que exista el escritorio); las
  tres apps muestran el aviso.
- **Comprobado**: código.

### M19 · Central — Las escenas borradas en SET u ORDEN vuelven al guardar
- **Qué pasa**: una escena provisional creada y luego quitada sigue en el archivo; al reabrir
  reaparece como planta vacía en SET o como escena «sin jornada» en ORDEN.
- **Reproducir**: en SET crear dos escenas, guardar, quitar una, guardar, cerrar y abrir.
- **Chat**: Central. `core/shared-data/mergeModule.js:66-71`.
- **Comprobado**: código (no ejecutado).

### M20 · TRAMA y ORDEN — Dos casos más de copias que se pisan
- **TRAMA**: si el proyecto no cabe en la memoria del navegador (imágenes de más de unos 5 MB),
  el guion nuevo queda emparejado con el proyecto anterior y al guardar se mezclan.
  `modules/TRAMA/src/App.jsx:188-202`. Código; el límite real no se probó.
- **ORDEN**: dos pestañas del mismo proyecto se pisan sin aviso; gana la última que toca algo.
  `modules/ORDEN/src/App.jsx:222-230`. Código.
- **Chat**: TRAMA y ORDEN.

### M21 · ORDEN — El tiempo de una escena solo se puede escribir en la tira vertical
- **Qué pasa**: Propiedades no tiene campo de duración ni selector de jornada, aunque el texto
  de ayuda dice «Aquí puedes poner páginas, tiempo, jornada y partes». En vista horizontal no
  hay dónde ponerlo y «quedan X de 10 h» se queda vacío.
- **Reproducir**: Plan → Horizontal → seleccionar una escena → buscar dónde escribir la duración.
- **Chat**: ORDEN. `modules/ORDEN/src/App.jsx:457-481`, `:540-558`.
- **Comprobado**: código.

### M22 · ORDEN — La orden del día sale mal con escenas partidas y no hereda el horario del plan
- **Escena partida el mismo día**: sale una sola vez, con las páginas de la primera parte y sin
  «1/2»; el total sí suma todo, así que no cuadra. `modules/ORDEN/src/callsheet.jsx:100-108`.
- **Horario**: «Citación general» no toma la hora de inicio de la jornada ni «Comida» la de la
  barra de comida; comidas y traslados no salen en la lista de escenas. `callsheet.jsx:45-49`,
  `:79-80`.
- **PDF**: la citación del equipo puede montarse entre columnas con nombres largos (sospecha:
  no hay recorte, el ancho no se midió). `callsheetPdf.js:237-246`.
- **Reproducir**: partir una escena con jornada, poner una comida entre las partes y abrir
  Orden del día.
- **Chat**: ORDEN.
- **Comprobado**: código.

### M23 · ORDEN — «1/2» se guarda como 1 página y un tiempo mal escrito borra el que había
- **Qué pasa**: las páginas solo entienden octavos; «1/2» o «1 1/2» se leen como 1. En duración,
  «1,5h» o «2 horas» dan 0 y borran el valor anterior, sin mensaje.
- **Reproducir**: casilla Págs. → `1/2` → Intro → aparece «1».
- **Chat**: ORDEN. `modules/ORDEN/src/plan.js:85-92`, `:357-363`.
- **Comprobado**: código.

### M24 · ORDEN — Planificar exige arrastrar; no funciona con teclado ni en tableta
- **Qué pasa**: no hay «Mover a jornada…» en Propiedades; las tiras no reciben foco y el
  arrastre no funciona en pantalla táctil.
- **Reproducir**: intentar planificar con el tabulador o en un iPad.
- **Chat**: ORDEN. `modules/ORDEN/src/App.jsx:664-666`, `:695-697`.
- **Comprobado**: código.

### M25 · ORDEN — Deshacer se llena de pasos vacíos y «cambios sin guardar» salta solo
- **Qué pasa**: los campos guardan al salir aunque no cambien; cada salida crea un paso de
  deshacer y marca el proyecto como modificado. Ctrl+Z no actúa con el foco en un campo.
- **Reproducir**: seleccionar una escena creada en ORDEN y pasar con Tab por sus campos.
- **Chat**: ORDEN. `modules/ORDEN/src/App.jsx:447-450`, `:156-166`.
- **Comprobado**: código.

### M26 · ORDEN + Central — Nombres distintos para lo mismo, y partes sin lugar propio
- **Nombres**: «Int/Ext» y «Día/Noche» frente a «Efecto»; «Localización», «Decorado» y «Set —
  sinopsis» («Set» es además otra app); «Fin de jornada» frente a «Final del día»; jerga sin
  explicar («stripboard», «ECDT», «Bocata»); «película» para un ejercicio.
- **Partes**: una parte solo guarda páginas y minutos; una INT/EXT rodada en dos sitios sale con
  la misma localización en las dos órdenes. Si las páginas de las partes suman menos que la
  escena, el resto desaparece de los totales sin aviso.
- **Propiedades de la jornada**: unos veinte controles seguidos sin agrupar; borrar escena o
  jornada actúa al instante (se recupera con deshacer).
- **Reproducir**: comparar las cabeceras de las cuatro vistas; partir una escena en dos jornadas.
- **Chat**: ORDEN; Central para el glosario común y para decidir si una parte lleva lugar.
  `modules/ORDEN/src/plan.js:6-10`, `:196-204`; `App.jsx:578-606`.
- **Comprobado**: código.

### M27 · ORDEN — Lo que un profesor echaría de menos y lo que le sobra a un estudiante
- **Falta**: el día de ficción en la tira y en la orden; necesidades por departamento en la
  orden (salen del desglose); avance de la jornada siguiente; la dirección de la localización
  en el plan.
- **Sobra**: trece categorías de desglose siempre desplegadas; medidas y representante en el
  reparto; el PDF de desglose saca una hoja por escena aunque esté vacía.
- **Chat**: ORDEN. `modules/ORDEN/src/breakdown.jsx:70-83`, `breakdownPdf.js:30-31`.
- **Comprobado**: código.

---

## Detalle

| Nº | App | Qué pasa | Comprobado | Chat |
| --- | --- | --- | --- | --- |
| D1 | SET | Los objetos nuevos caen todos en el centro: una cámara añadida tapa al personaje recién puesto | navegador | SET |
| D2 | SET | El rótulo del eje («EJE 1 · 180° · Lucía — Toni») se corta en el borde del lienzo | navegador | SET |
| D3 | SET | Ocho botones sin nombre accesible (grupos de la biblioteca, zoom) | navegador | SET |
| D4 | SET | «Atrezzo» en la biblioteca y «Atrezo» en el guion técnico; «Tilt hacia arriba» junto a «Panorámica»; opción «Altura —» | navegador | SET |
| D5 | ORDEN | «Exportar PDF» se oculta sin jornadas en vez de desactivarse; en Producción exporta solo el calendario de actores | código | ORDEN |
| D10 | ORDEN | Los PDF usan Helvetica y no las letras comunes; `styles.css` redefine botones y campos globales y usa `var(--sans)`, que no existe | código | ORDEN, Central |
| D11 | ORDEN | Tiras a 10 px y superíndices a 7 px; avisos que solo se ven al pasar el ratón | código | ORDEN |
| D12 | Central | El «solo lectura por versión más nueva» se pierde al pasar por la copia del navegador (pasará con la primera subida de versión del contrato) | código | Central |
| D13 | ORDEN, TRAMA | Errores que se tragan sin mensaje: lista de proyectos vacía si falla (`ORDEN/src/App.jsx:39`, `:46`), enlace de TRAMA (`TRAMA/src/App.jsx:199`) | código | ORDEN, TRAMA |
| D6 | SET | «Nueva planta» usa Ctrl+N, que en el navegador abre una ventana nueva | sospecha | SET |
| D7 | ORDEN | El archivo guardado por ORDEN lleva `savedWith.appVersion: null` | archivo | ORDEN |
| D8 | TRAMA | Doble clic sobre una palabra del encabezado no la seleccionó: el texto tecleado se insertó en medio | sospecha (puede ser de la prueba automática) | TRAMA |
| D9 | Central | El mapa dice TRAMA 0.1.0; la app dice 0.2.0 | código | Central |

---

## Lo que está bien

- **Fusión del archivo en el caso normal**: con el archivo enlazado en Chrome o Edge, las tres
  apps releen el disco y fusionan. Seis guardados, dos de ellos desde copias viejas, y nada
  perdido. Los datos de las otras apps y los campos que una app no entiende se conservan.
- **Borrar una escena en TRAMA no borra nada ajeno**: la planta y la tira siguen en el archivo.
- **Mensajes de archivo**: los fallos de escritura y los archivos dañados dan mensajes claros;
  un `.set.json` antiguo no se sobrescribe.
- **ORDEN**: tiempos manuales de verdad (la suma de SET sale en gris hasta aceptarla), bolsa de
  jornada, aviso de luz en exteriores y citación individual por actor.
- **SET lee el guion**: crea un escenario por localización y una planta por escena, y siguió el
  cambio de localización al reabrir.
- **ORDEN lee a las dos**: escenas, personajes, octavos y el tiempo sugerido del plano de SET.
  «Una jornada por localización» deja un plan utilizable en un clic.
- **SET en el lienzo**: seleccionar, arrastrar, borrar y deshacer responden bien; el ejemplo
  «La cena» enseña el eje, las posiciones y el guion técnico de un vistazo.
- **TRAMA al escribir de corrido**: Enter elige bien el siguiente elemento, pone mayúsculas y
  actualiza escenas, personajes y localizaciones.

---

## Opinión: ¿una sola aplicación con secciones?

**Sí: una sola aplicación, con el proyecto abierto una vez y las apps como secciones.** SET
puede seguir existiendo suelto como puerta de entrada, pero como la misma aplicación con una
sola sección visible, no como un programa aparte.

Lo que ha salido en esta auditoría apunta en esa dirección:

- **El archivo ya es uno.** La parte difícil (un formato, cada app guarda lo suyo) está hecha y
  funciona. Lo que falla es todo lo que rodea al archivo, repetido tres veces y de tres formas
  (M1, M2).
- **Las molestias de pasar de una app a otra desaparecen solas.** Con un proyecto abierto una
  sola vez no hay copias viejas en otra ventana (M7), ni tres «Guardar», ni que abrir tres
  veces el mismo archivo.
- **El riesgo de versiones mezcladas baja.** Hoy cada app guarda además su copia en el
  navegador, en sitios distintos; con una sola ventana hay una sola copia de trabajo.
- **El flujo real es de ida y vuelta.** Se corrige un encabezado mientras se planifica y se
  mira la planta mientras se hace el orden del día. Eso pide pestañas, no programas.

Cómo llegar sin rehacer nada:

1. **Ahora, en Central**: una cabecera común con el mismo menú «Archivo», el mismo indicador de
   archivo y la misma bienvenida, como pieza de `design-system/` y `core/`. Arregla M1 y M2
   con las apps todavía separadas.
2. **Antes de la prueba con usuarios de SET**: B3, M3 y M4, que son lo primero que verán.
3. **Al empaquetar el escritorio**: una ventana, un proyecto, secciones TRAMA · SET · ORDEN. Los
   módulos siguen siendo carpetas y chats separados; solo cambia el marco que los contiene.

El coste es que el lanzador congelado deja de tener sentido y que TRAMA debe adoptar el diseño
común antes de entrar en esa ventana.

---

## Orden sugerido para repartir

1. **Central**: B5 y B6 (emparejar escenas y fusión por campos), y la decisión de B7.
2. **SET**, antes de la prueba con usuarios: B3, B9, M3, M4, M17.
3. **TRAMA**: B1, B2, B10 y M17.
4. **ORDEN**: B4, B8 y M22.
5. **Central**: cabecera, indicador de archivo y bienvenida comunes (M1, M2).

## Lo que no se ha probado

- La ventana real de archivos de Chrome o Edge, y Safari, Firefox e iPad.
- Los PDF: no se exportó ninguno.
- ORDEN y las rutas de guardado se leyeron en código; de B5 a B10, solo B5 y B6 se ejecutaron,
  y ninguno se reprodujo en el navegador.
