# Comprobación final — 12-11-2026

Revisión pedida por el chat central tras los commits de la noche del 11 y del 12
(`6b15b48..70d921f`, más `5ff564f`). Parte de `AUDITORIA-2026-11-11-noche.md` (X1–X15).
Solo informe: no se ha tocado código.

## Cómo se ha hecho

- **Pantalla**: la aplicación única, servida en un puerto propio (4310), con su propio
  almacén y una pestaña propia. No se ha tocado el 4300, que estaba en uso.
  - Archivo de proyecto real del navegador: un `FileSystemFileHandle` del almacén privado
    (OPFS), que hizo de «La cena.mordi». Al terminar se borró.
  - Sin descargas: los PDF no se exportaron esta vez y Descargas no tiene archivos nuevos.
  - La configuración temporal de `.claude/launch.json` ya está quitada.
- **Código y node**: estado de X1–X15 y riesgos nuevos, con scripts sobre las funciones
  reales.
- **Pruebas automáticas**: todas pasan.
  - `core` 35 de 35.
  - TRAMA 38 de 38.
  - SET 127 de 127.
  - ORDEN 39 de 39.
  - Ejemplo «La cena» 5 de 5.
- **Versiones compiladas** (`dist/`): las tres al día, comprobado buscando en cada una el texto
  de su último commit.

Cada hallazgo dice cómo se comprobó: **pantalla**, **datos** (visto en el almacén o en el
archivo tras usar la app), **node**, **código** o **sospecha**.

## Resumen

1. **El recorrido entero funciona en pantalla.** Pasos comprobados con el ejemplo:
   - Abrir el ejemplo y pasar por Guion, Planta y Plan de rodaje, cambiando algo en cada una.
   - Guardar con Ctrl+S desde dentro de una sección.
   - Recargar (F5) y volver a guardar sin que pida el archivo.
   - Insertar texto al principio de un encabezado.

   El archivo terminó con todos los cambios: el texto del guion, la tercera jornada y la
   cuarta cámara. De X1–X15, once están cerrados y cuatro parciales.
2. **Quedan dos fallos que bloquean**, los dos en cómo la carcasa junta el archivo con el
   navegador al guardar:
   - **H1** · Tras recargar, pisa lo que una app suelta guardó en el archivo.
   - **H2** · Lo que se cambia en reparto, equipo y direcciones no llega al archivo, o se
     pierde.
3. **El ejemplo «La cena» está bien hecho y se entiende.** Para enseñarlo en dos minutos le
   faltan dos cosas: una orden del día rellena y una pista de por dónde empezar.

**Veredicto**
- **Prueba con el ejemplo, guiada (profesores y alumnos): sí, ya.** Condiciones: Chrome o
  Edge, siempre dentro de la aplicación única y sin tocar la pestaña Producción.
- **Prueba con su propio trabajo: todavía no.** Antes hace falta H2 (y H1 si alguien va a
  mezclar la aplicación única con las apps sueltas). También hay que preparar los equipos de
  la prueba con las apps compiladas (H9).

---

## 1. Estado de X1–X15

| Hallazgo | Estado | Comprobado con | Nota |
| --- | --- | --- | --- |
| X1 · pegar al principio de un encabezado | **Parcial** | pantalla y node | Dos párrafos pegados al principio de la 3A entran como escena nueva y la 3A conserva su identidad y su jornada (pantalla). Falla con una sola línea copiada de Word: se junta con el encabezado (H3) |
| X2 · Enter al principio de un encabezado | **Cerrado** | pantalla y node | La 3A conserva su identidad y su jornada. Pero la flecha arriba no sube a la línea nueva (H10) |
| X3 · la carcasa guarda entero | **Parcial** | pantalla, datos y node | En pantalla, el archivo conservó la dirección que puso «ORDEN suelta» y el cambio del guion. Fallan los casos H1 y H2 |
| X4 · avisos falsos | **Cerrado** | código y prueba automática | Ninguna pregunta falsa en todo el recorrido. Vuelve en un caso concreto (H5) |
| X5 · rótulo «guardado» | **Cerrado**, con un matiz | pantalla | «cambios sin guardar» al cambiar y «guardado 18:21» al guardar. Matiz en H11 |
| X6 · título en los PDF | **Cerrado** | prueba automática | No exportado en pantalla esta vez |
| X7 · personajes de SET en el reparto | **Cerrado** | prueba automática | SET ofrece los personajes del guion de la escena; «Personaje 1» ya no se publica |
| X8 · Ctrl+S dentro de las secciones | **Cerrado** | pantalla | Desde Planta y desde Guion, también después de recargar |
| X9 · tipos al pegar | **Cerrado** | node | «INT CASA - DÍA» y «1. INT. CASA» salen como encabezado y «SILENCIO» como acción; «EXT CALLE» sin momento aún sale como personaje |
| X10 · archivo movido | **Cerrado** | código | Lo olvida y lo explica, en ORDEN y en la carcasa |
| X11 · «sin cambios» tras recargar | **Parcial** | código | ORDEN arreglado; TRAMA no (`modules/TRAMA/src/App.jsx:1248`). La carcasa sí lo dice bien tras recargar (pantalla) |
| X12 · versión más nueva | **Cerrado** | node | La carcasa no escribe encima |
| X13 · diálogo doble | **Cerrado** | node | Ida y vuelta por Fountain y .fdx. No se puede marcar en el editor y el PDF no lo pone en dos columnas |
| X14 · personajes en la acción | **Parcial** | node | Ahora cuenta de más (H4) |
| X15 · objetos apilados | **Cerrado** | prueba automática | |

**Archivo recordado tras recargar (lo que pedía el central)**: funciona con un archivo real del
navegador. Tras F5, la carcasa recordaba «La cena.mordi», decía «cambios sin guardar»
(había cambios en Guion y en Plan de rodaje sin guardar) y Ctrl+S guardó sin pedir archivo ni
preguntar nada. El archivo del almacén privado da permiso siempre, así que la petición de
permiso tras recargar sigue sin verse en pantalla (ver «Lo que no se ha probado»).

---

## 2. Hallazgos nuevos

### Bloquea

#### H1 · Central — Tras recargar, «Guardar» pisa lo que una app suelta guardó en el archivo
- **Qué pasa**: después de F5, la carcasa toma como referencia el archivo tal como está al
  recargar (o, sin permiso de lectura, decide por la hora). Lo que ORDEN, SET o TRAMA sueltas
  guardaron en el archivo antes de recargar se trata como viejo, y gana la copia del navegador.
- **Reproducir**: guardar en la carcasa; cambiar jornadas con ORDEN suelta sobre el mismo
  `.mordi`; volver a la carcasa, F5, escribir algo, «Guardar». Las jornadas de ORDEN
  desaparecen sin aviso.
- **Chat**: Central. `core/shared-data/fileMerge.js:23-24`, `launcher/launcher.js:149-157`.
- **Comprobado**: node. En pantalla, el caso sin recargar va bien (X3).

#### H2 · Central — Reparto, equipo y direcciones no se guardan bien en el archivo
- **Qué pasa**: al guardar, la carcasa solo detecta los cambios dentro del apartado de cada app
  (`modules.<APP>`) y no mira las listas compartidas: reparto y equipo (`people`) y los datos
  de las localizaciones.
  - Añadir un actor o un técnico, o cambiar una dirección en Plan de rodaje, no llega al
    archivo, y el rótulo se queda para siempre en «cambios sin guardar».
  - Al revés: si ORDEN suelta añadió una persona al archivo y en la carcasa se tocaron
    jornadas, esa persona se borra.
  - En pantalla se vio la otra cara. El archivo conservó la dirección nueva, pero la carcasa
    nunca la trajo a su copia: Plan de rodaje siguió enseñando la vieja y el rótulo no salió de
    «cambios sin guardar» aunque se guardara dos veces.
- **Reproducir**: proyecto guardado en un archivo → Plan de rodaje → Producción → añadir un
  actor → «Guardar» → abrir el `.mordi`: el actor no está.
- **Chat**: Central. `core/shared-data/fileMerge.js:17`.
- **Comprobado**: node, y la otra cara en pantalla y datos.

### Molesta

#### H3 · TRAMA — Pegar una sola línea de Word al principio de un encabezado la junta con él
- **Qué pasa**: «Marta entra.» + Intro, pegado al principio de «INT. BAR - NOCHE», queda
  «MARTA ENTRA.INT. BAR - NOCHE», y la localización BAR deja de usarse. Ctrl+Z lo arregla.
- **Chat**: TRAMA. `modules/TRAMA/src/screenplayRules.js:534-546`.
- **Comprobado**: node.

#### H4 · TRAMA — Personajes en escenas donde no están
- **Qué pasa**: el arreglo de X14 cuenta palabras comunes y nombres de pila. «Se apaga la luz»
  mete a LUZ, «una rosa» mete a ROSA y «Juan mira» mete a JUAN PABLO. Llega a los personajes de
  la escena y, por tanto, a la citación de actores de ORDEN.
- **Chat**: TRAMA. `modules/TRAMA/src/screenplayRules.js:258-264`.
- **Comprobado**: node.

#### H5 · Central — Tras recargar sin permiso de lectura, siempre «cambios sin guardar»
- **Qué pasa**: el rótulo y el aviso al cerrar saltan aunque no se haya tocado nada. Es X4 y X5
  volviendo por otro camino.
- **Chat**: Central. `launcher/launcher.js:131`, `:154`.
- **Comprobado**: código.

#### H6 · TRAMA — Falsos «Posibles personajes»
- **Qué pasa**: «MADRID, 1985» sale como personaje con edad 198. También INSERTO, PLANO
  DETALLE, ZOOM IN, TRAVELLING, SUPER, TÍTULO y MÚSICA. Son sugerencias y se descartan con «No
  lo es», pero en un guion de alumno con rótulos y planos llenan la lista. INT., FUNDIDO, CORTE A
  y siglas como FBI se filtran bien.
- **Chat**: TRAMA. `modules/TRAMA/src/screenplayRules.js:587`, `:631`.
- **Comprobado**: node.

#### H7 · Central — El ejemplo es siempre el mismo proyecto
- **Qué pasa**: todas las copias del ejemplo comparten identidad (`prj_ejemplo_la_cena`). Si dos
  alumnos guardan su «La cena» y se pasan los archivos, la carcasa los trata como el mismo
  proyecto: no avisa de «otro proyecto», propone sustituir o fusiona. Y no hay forma de volver al
  ejemplo original sin borrar el proyecto. El comentario de `examples/la-cena/build.mjs:20` dice
  lo contrario de lo que hace la carcasa.
- **Chat**: Central. `launcher/launcher.js:201`.
- **Comprobado**: código; en pantalla, el ejemplo abrió con esa identidad fija.

#### H8 · Central — El ejemplo no enseña la orden del día ni dice por dónde empezar
- **Qué pasa**: para un profesor en dos minutos, el guion, la planta y el plan convencen. Pero:
  - La orden del día, que es la hoja más «de rodaje», sale casi vacía: sin citación, comida,
    lugar ni actores, aunque `people` tiene a Marta Pérez y a Daniel Ruiz. La hora de inicio
    de la jornada (08:00) no pasa a «Citación general».
  - Ningún personaje tiene ficha, así que la pestaña Personajes no luce.
  - Al abrir no hay ninguna pista de qué mirar ni en qué orden.
  - 1A (noche) y 3A (amanecer) se ruedan en una jornada de 08:00 a 18:00 sin nota que lo
    explique. Para un profesor es un buen ejemplo de «noche americana o interior oscurecido»,
    pero hoy parece un error.
  - MADRE, que solo es una voz (V.O.) en el coche, aparece citada ese día.
- **Chat**: Central (`examples/la-cena/build.mjs`) y ORDEN (que la orden del día herede la hora
  de inicio, M22).
- **Comprobado**: pantalla y node.

#### H9 · Central — Las apps compiladas no están en el repositorio
- **Qué pasa**: la carcasa y `ABRIR-STUDIO.bat` usan `modules/<APP>/dist/`, que está en
  `.gitignore`. En una copia limpia del repositorio, o en el ordenador de un profesor, las tres
  secciones salen vacías hasta compilar cada app.
- **Chat**: Central (decidir si se compila al abrir, se versiona `dist/` o se empaqueta antes de
  la prueba con usuarios).
- **Comprobado**: código.

#### H10 · TRAMA — Tras Enter al principio de un encabezado, la flecha arriba no sube a la línea nueva
- **Qué pasa**: el cursor se queda en el encabezado, como en Word, pero la flecha arriba no
  sube a la línea vacía. Lo que se escribe acaba dentro del encabezado: «LUCÍA APAGA LA
  VELA.INT. SALÓN - AMANECER». La identidad de la escena se conserva y Ctrl+Z lo arregla, aunque
  el cursor salta al principio del guion.
- **Chat**: TRAMA.
- **Comprobado**: pantalla.

#### H11 · Central + ORDEN — Dos rótulos que se contradicen
- **Qué pasa**: tras un cambio en Plan de rodaje, la carcasa dice «La cena.mordi · cambios sin
  guardar» (unos 3 segundos después) mientras ORDEN, justo debajo, dice «Guardado · 18:21»
  (guardado en el navegador). TRAMA dice «Proyecto · guardado». Un usuario no sabe cuál creer.
- **Chat**: Central (que dentro de la carcasa las secciones no muestren su propio «guardado», o
  que digan «al día» como TRAMA tras recargar).
- **Comprobado**: pantalla.

#### H12 · TRAMA + Central — Insertar una escena cambia el número de las siguientes
- **Qué pasa**: con una escena pegada delante de la 3A, la 3A pasó a ser 4A en Guion y en Plan
  de rodaje. En un rodaje, una vez repartido el guion, los números no se mueven: la escena
  nueva sería 2B o 3A bis. Si un alumno ya imprimió órdenes del día o plantas, los números dejan
  de coincidir. Existe «Sigue la secuencia anterior» (2B), pero no es lo que pasa por defecto.
- **Chat**: Central (decidir si hay un «bloquear numeración») y TRAMA.
- **Comprobado**: pantalla.

### Detalle

| Nº | Chat | Qué pasa | Comprobado |
| --- | --- | --- | --- |
| H13 | Central | La carcasa reconoce el archivo recordado solo por su nombre (`launcher/launcher.js:281`); si se deniega el permiso y se elige otro «La cena.mordi» de otra carpeta, puede usar la referencia equivocada | sospecha |
| H14 | SET | En el ejemplo, la cámara nueva se llama «Cámara D» junto a «CAM 1–3» | pantalla |
| H15 | SET, ORDEN | Al abrir una sección sin tocar nada, SET y ORDEN dicen «Guardado · ahora» | pantalla |
| H16 | Central | En la pantalla de inicio, «Ver el ejemplo «La cena»» es un botón gris pequeño; para el primer uso de un profesor debería ser lo más visible | pantalla |

---

## 3. El ejemplo «La cena», visto como profesor

**Lo que funciona**: en un minuto se ve la idea de la suite.
- **Guion**: tres escenas en formato profesional, con un título de secuencia, una escena
  INT./EXT. en un coche y un salto de noche a amanecer.
- **Planta**: el mismo salón con eje de 180°, tres cámaras numeradas, trayectoria de personaje
  y luz.
- **Plan de rodaje**: dos jornadas con fecha y horario, las dos escenas del salón juntas (la
  decisión de producción que un profesor quiere explicar), tiempos que vienen de los planos de
  SET y reparto.
- **Calidad del archivo**: es válido, coherente (sin escenas sin lugar ni códigos duplicados) y
  con tildes.

**Lo que confunde o falta** (H8): la orden del día vacía, ninguna ficha de personaje, ninguna
pista de recorrido y la jornada de 08:00 con escenas de noche sin explicación. Con eso
arreglado, el ejemplo sirve para enseñar las tres herramientas en dos minutos.

---

## 4. Regresiones

- **X14 → H4**: el arreglo de personajes en la acción cuenta de más.
- **X4/X5 → H5**: tras recargar sin permiso, vuelven el rótulo y el aviso falsos.
- No se ha encontrado nada más que antes funcionara y ahora no. Las pruebas automáticas pasan
  todas, también las de la ronda anterior.

## 5. Lo que no se ha probado

- **La petición de permiso del navegador tras recargar**, aceptándola y denegándola. El
  archivo del almacén privado siempre tiene permiso; hace falta la ventana real de archivos.
  Lo tiene que probar Juan (abrir un `.mordi` en la carcasa, F5, «Guardar»), y es justo el
  camino de H1 y H5.
- **Los PDF**, en esta ronda: X6 solo con la prueba automática.
- **H1 y H2 en pantalla**: solo con node; en pantalla, su cara visible (H2).
- **Las apps sueltas**, salvo como «ORDEN suelta» simulada escribiendo en el archivo.

## 6. Orden sugerido para repartir

1. **Central**: H2 y H1 (fusión al guardar). Es lo único que impide la prueba con trabajo
   propio.
2. **Juan**: prueba del permiso tras recargar en su navegador.
3. **Central**: H9 (cómo llegan las apps compiladas a los equipos de la prueba) y H8 (orden
   del día, ficha y pista en el ejemplo), con H16.
4. **TRAMA**: H3, H4, H6 y H10.
5. **Central**: H11 y H12.
6. El resto, en la ronda de detalles.
