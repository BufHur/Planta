# Auditoría final de seguimiento — 11-11-2026, noche

Revisión pedida por el chat central tras los commits `055cb50..0980e3a` (30 commits, 14:48–19:18).
Parte de `AUDITORIA-2026-11-11.md` (B, M) y `AUDITORIA-2026-11-11-tarde.md` (N). Solo informe:
no se ha tocado código.

## Cómo se ha hecho

- **Pantalla**: la aplicación única y SET suelta, servidas desde las versiones compiladas
  (`dist/`, al día) en un puerto propio (4310), con su propio almacén, sin tocar pestañas,
  puertos ni proyectos de Juan. La configuración temporal en `.claude/launch.json` ya está
  quitada.
- **Simulaciones**:
  - El pegado desde Word se simuló con un evento de pegado del navegador (texto y HTML).
  - La ventana de abrir y guardar archivos se simuló con un archivo en memoria.
  - Los PDF se capturaron al generarse, sin descargarlos. Hubo una excepción: el de TRAMA se
    descargó una vez en `Descargas\guion.pdf` (ver «Lo que no se ha probado»).
- **Código y node**: estado de cada hallazgo, ejecutado con node sobre las funciones reales
  donde se indica.
- **Pruebas automáticas**: `core` 30 de 30, TRAMA 33 de 33, SET 120 de 120, ORDEN 39 de 39.

Cada hallazgo dice cómo se comprobó: **pantalla**, **datos** (visto en el almacén tras usar la
app), **node**, **código** o **sospecha**.

## Resumen

1. **Gran avance.** De los trece hallazgos que bloqueaban (B1–B10, N1–N3), diez están cerrados,
   seis de ellos comprobados en pantalla. El recorrido completo funcionó en pantalla:
   - Guion → Planta → Plan de rodaje, cambiando de sección deprisa.
   - Insertar una escena en medio.
   - Renombrar un personaje.
   - Abrir un archivo más viejo.
2. **Quedan tres fallos que bloquean**, ninguno visto todavía por un usuario:
   - **X1** · Pegar al principio de un encabezado le quita la escena a su planta y a su tira.
   - **X2** · Enter al principio de un encabezado hace lo mismo.
   - **X3** · «Guardar» en la carcasa sustituye el archivo entero en vez de fusionar, y no
     recuerda el archivo tras recargar.
3. **Los avisos de guardado son el punto débil.** Ahora avisan, pero varios avisos son
   equivocados, y el rótulo de la carcasa dice «guardado» cuando no lo está. Si el usuario se
   acostumbra a aceptar avisos falsos, aceptará también los verdaderos.

**Recomendación**: todavía no, para usuarios con su propio trabajo. Sí, para una prueba
guiada con un ejemplo, en Chrome o Edge y solo dentro de la aplicación única, sin mezclar con
las apps sueltas. Antes de entregarla a alumnos hacen falta X1, X2 y X3, corregir los avisos
falsos (X4) y que Juan pruebe en su navegador el archivo recordado tras recargar.

---

## 1. Estado de los hallazgos que bloqueaban y de los pedidos

| Hallazgo | Estado | Comprobado con | Nota |
| --- | --- | --- | --- |
| B1 · escribir sobre varios bloques | **Cerrado** | pantalla | Selección de tres bloques + una letra: se sustituyen, la lista de personajes se actualiza y Ctrl+Z lo devuelve todo |
| B2 · pegar desde Word | **Cerrado** (con X1 y X9) | pantalla | Un guion pegado se reparte en encabezado, acción, personaje, acotación y diálogo |
| B3 · SET abre encima sin avisar | **Cerrado** | pantalla | «Hay cambios sin guardar en «Ejemplo · La cena»…»; al responder «no» los conserva |
| B4 · ORDEN raíz en blanco | **Cerrado** | código | No visto en pantalla (la prueba usó las versiones compiladas) |
| B5 · escena insertada | **Cerrado** (con X1 y X2) | pantalla, datos y node | COCINA y CALLE conservan identidad y jornada; PASILLO entra nueva, sin jornada |
| B6 · TRAMA borra direcciones | **Cerrado** | node | Por archivo y por el almacén |
| B7 · guardar tras recargar | **Parcial** | código y pantalla | TRAMA, SET y ORDEN leen antes de escribir y fusionan; la carcasa no (X3) |
| B8 · abrir pisa el navegador | **Cerrado** (con X4) | código | Pregunta, pero también cuando no hace falta |
| B9 · Ctrl+Z mezcla proyectos | **Cerrado** | código | Deshacer devuelve también el enlace al archivo |
| B10 · importar suelta el proyecto | **Cerrado** | código y prueba automática | En TRAMA suelta; dentro de la carcasa no se importa |
| N1 · Planta muestra otro proyecto | **Cerrado** | pantalla y datos | Abre «ESC. 1A · COCINA»; la cámara y el personaje llegan al proyecto; su menú ya no abre ni guarda archivos |
| N2 · insertar escena en la carcasa | **Cerrado** | pantalla y datos | Ver B5 |
| N3 · abrir en la carcasa pisa el navegador | **Cerrado** (con X4) | pantalla | Pregunta y, al responder «no», conserva las tres escenas |
| M17 · aviso de cambios sin guardar | **Parcial** | pantalla y código | SET y carcasa avisan al cerrar; tras recargar, TRAMA y ORDEN dan por guardado lo que no lo está (X11); el rótulo de la carcasa no cambia (X5) |
| N6 · renombrar personaje | **Cerrado en la carcasa**, parcial fuera | pantalla y node | ORDEN muestra «LUCÍA MARTÍN» con su escena y el PDF de TRAMA también; con SET suelta abierta desde antes, se duplica (X7) |
| N7 · ida y vuelta Fountain y .fdx | **Cerrado** salvo el diálogo doble | node | Se conservan códigos, secuencias, día de ficción, planos y personaje sin diálogo |
| N8 · TRAMA borra direcciones en el almacén | **Cerrado** | node | Mismo arreglo que B6 |
| N9 · la carcasa no espera a la sección | **Parcial** | código | SET ya responde; si una sección tarda más de 1 s, la carcasa sigue igual |

---

## 2. Hallazgos nuevos y regresiones

### Bloquea

#### X1 · TRAMA — Pegar al principio de un encabezado le quita la escena a su planta y a su tira
- **Qué pasa**: el bloque del encabezado se queda con el primer párrafo pegado, y su texto
  original acaba pegado al final del último párrafo («No puedo más.INT. BAR - NOCHE»). La planta
  y la tira de BAR pasan a la escena pegada, y BAR deja de existir como escena.
- **Reproducir**: cursor al principio de «INT. BAR - NOCHE» y pegar una escena copiada de Word.
- **Chat**: TRAMA. `modules/TRAMA/src/screenplayRules.js:478-484`.
- **Comprobado**: node. El pegado normal (sobre una selección o al final) se probó en pantalla
  y va bien.

#### X2 · TRAMA — Enter al principio de un encabezado traslada su identidad a una línea vacía
- **Qué pasa**: el bloque original (con su identidad, número y día de ficción) se queda vacío
  arriba, y el texto pasa a un bloque nuevo que el proyecto trata como escena nueva, sin
  planta ni tira. Si se escribe en la línea vacía, esa escena se queda con la planta. Es el gesto
  natural para «abrir hueco encima de una escena». Ya existía antes de estos commits.
- **Reproducir**: cursor al principio de un encabezado con planta, Enter; ir a Planta.
- **Chat**: TRAMA. `modules/TRAMA/src/App.jsx:769-780`, `:597-611`.
- **Comprobado**: código y node.

#### X3 · Central — «Guardar» en la carcasa sustituye el archivo entero y no lo recuerda tras recargar
- **Qué pasa**: la carcasa lee el archivo antes de escribir (bien), pero si el usuario acepta el
  aviso, escribe la copia del navegador entera, sin fusionar. Se pierde lo que TRAMA, SET u ORDEN
  sueltas hayan guardado en ese archivo. Además no recuerda el archivo tras recargar, así que
  ese aviso sale cada vez (ver X4) y el usuario aprende a aceptarlo.
- **Reproducir**: guardar desde la carcasa; cambiar el `.mordi` con ORDEN suelta; volver a la
  carcasa, F5, «Guardar», elegir el mismo archivo y aceptar.
- **Chat**: Central. `launcher/launcher.js:19`, `:182-195`.
- **Comprobado**: código. En pantalla, que el aviso sale y que al aceptar se escribe el
  proyecto del navegador. La pérdida en sí no se reprodujo.

### Molesta

#### X4 · Central + ORDEN — Avisos falsos al abrir y al guardar
- **Al guardar en la carcasa**: tras abrir un archivo más viejo y responder «no» (quedarse con
  el navegador), «Guardar» avisa de que «el archivo tiene cambios hechos fuera de la aplicación
  después de abrirlo aquí». No es verdad: el archivo es más viejo y nadie lo tocó. La carcasa
  no anota qué archivo es al responder «no».
- **Al abrir**: el almacén pone la hora actual al guardar, así que reabrir el mismo archivo sin
  cambios también avisa de «versión más reciente en este navegador».
- **Reproducir**: abrir un `.mordi` antiguo en la carcasa, responder «no», pulsar «Guardar».
- **Chat**: Central (`launcher/launcher.js:113-118`, `:184-185`) y ORDEN
  (`modules/ORDEN/src/fileOpen.js:14`).
- **Comprobado**: pantalla (el primero) y código (el segundo).

#### X5 · Central — El rótulo de la carcasa dice «guardado» con cambios que no están en el archivo
- **Qué pasa**: tras guardar y seguir escribiendo, sigue diciendo «Sin título.mordi · guardado
  19:28». El aviso al cerrar sí funciona; solo falla el rótulo. Las cuatro piezas siguen diciendo
  «guardado» cada una a su manera. TRAMA incrustada dice «Proyecto · guardado», y ORDEN
  «Guardado · 23:52» nada más abrir, sin cambios.
- **Reproducir**: guardar en la carcasa y escribir en Guion.
- **Chat**: Central (M1 de la mañana). `launcher/launcher.js:191`, `:225-234`.
- **Comprobado**: pantalla.

#### X6 · Central + SET — El título de la obra no coincide entre los PDF
- **SET incrustada**: el PDF pone «Obra: Nueva planta» en la primera página y «Sin título» en la
  segunda, y propone el nombre «Nueva-planta.pdf».
- **TRAMA**: el PDF dice «GUION SIN TÍTULO» y se llama `guion.pdf`.
- **ORDEN**: se llama «Sin título - plan de rodaje.pdf».
- **Reproducir**: proyecto nuevo sin título en la carcasa; exportar PDF en las tres secciones.
- **Chat**: SET (usar `work.title` en modo incrustado); Central (nombre común de archivo).
- **Comprobado**: pantalla.

#### X7 · SET + Central — Personajes de SET que se cuelan en el reparto
- **Qué pasa**: SET sigue sin ofrecer los personajes del guion (M6). Un personaje añadido en la
  planta se llama «Personaje 1» y entra en el reparto de ORDEN y en su PDF como un personaje
  más. Si SET suelta estaba abierta antes de renombrar un personaje en TRAMA, al guardar crea
  «Lucía» duplicada junto a «LUCÍA MARTÍN».
- **Reproducir**: en Planta, Biblioteca → Personajes → Personaje; ir a Plan de rodaje.
- **Chat**: SET (elegir entre los personajes de la escena; `mordiFile.js:91-108` no mira los
  alias); Central (si un personaje sin nombre debe entrar en `characters`).
- **Comprobado**: pantalla (reparto y PDF) y node (duplicado).

#### X8 · Central, TRAMA, ORDEN — Ctrl+S dentro de una sección no guarda
- **Qué pasa**: con el foco en Guion o Plan de rodaje, Ctrl+S no llega a la carcasa. El navegador
  abre «Guardar página como». En Planta, Ctrl+S no hace nada.
- **Reproducir**: escribir en Guion y pulsar Ctrl+S.
- **Chat**: Central (reenviar el atajo desde las secciones). `modules/TRAMA/src/App.jsx:1244`,
  `modules/ORDEN/src/App.jsx:229`, `modules/SET/src/App.jsx:2634`.
- **Comprobado**: sospecha, por código.

#### X9 · TRAMA — Algunos textos pegados toman el tipo equivocado
- **Qué pasa**: «INT CASA - DÍA» y una acción corta en mayúsculas («SILENCIO») salen como
  personaje, y lo que sigue, como diálogo. «1. INT. CASA» sale como diálogo. Si el portapapeles
  trae solo HTML, no se pega nada y no hay aviso. Pegar 840 párrafos es rápido (menos de 20 ms
  en datos).
- **Chat**: TRAMA. `modules/TRAMA/src/screenplayRules.js:404-425`, `App.jsx:903-908`.
- **Comprobado**: node.

#### X10 · ORDEN + Central — Si el archivo recordado se movió o se borró, no se explica
- **Qué pasa**: ORDEN dice «no se pudo guardar el archivo» y sigue recordando el enlace roto. La
  carcasa muestra el mensaje técnico del navegador, en inglés. TRAMA y SET sí lo resuelven.
- **Chat**: ORDEN (`modules/ORDEN/src/App.jsx:359-361`) y Central (`launcher/launcher.js:199`).
- **Comprobado**: código.

### Detalle

| Nº | Chat | Qué pasa | Comprobado |
| --- | --- | --- | --- |
| X11 | TRAMA, ORDEN | Tras recargar, dicen «sin cambios» aunque el archivo vaya por detrás de la copia del navegador | código |
| X12 | Central | La carcasa puede escribir encima de un archivo de una versión más nueva: no mira el «solo lectura» de `inspectTarget` | código |
| X13 | TRAMA | El diálogo doble no existe en TRAMA: al importar, Fountain pierde el «^» y .fdx lo deja como texto | node |
| X14 | TRAMA | Personajes que salen en la acción sin hablar no cuentan: Toni no figura en la 3A (M11 sigue) | pantalla |
| X15 | SET | Los objetos nuevos caen todos en el centro: la cámara tapa al personaje (D1 sigue) | pantalla |

---

## 3. Lo que funciona y se ha visto en pantalla

- **Guion**: pegado desde Word, selección de varios bloques, deshacer, renombrar personajes con
  ficha, y el PDF profesional con código de escena a los dos lados, portada y el nombre nuevo
  del personaje.
- **Planta en la carcasa**: abre la escena del guion, guarda en el proyecto y lleva un menú
  limpio. El PDF tiene cabecera y pie comunes, planta y guion técnico.
- **Plan de rodaje**: ve el guion y la planta. El PDF incluye resumen, jornadas, reparto,
  escenas «sin jornada» y la cabecera y el pie comunes.
- **Cambiar de sección deprisa**: no se perdió nada en cuatro cambios inmediatos tras escribir
  o dibujar.
- **Abrir un archivo más viejo**: pregunta y protege la copia del navegador.
- **Guardar en la carcasa**: el archivo resultante tiene guion, planta, jornadas y personajes.
- **SET suelta**: pregunta antes de abrir encima de cambios y avisa al cerrar con cambios sin
  guardar en el archivo.

## 4. Lo que no se ha probado

- **Archivo recordado tras recargar, con el archivo real del navegador**, en TRAMA, ORDEN, SET y
  la carcasa: necesita la ventana real de archivos y el permiso del navegador, que la prueba
  automática no puede manejar. Lo tiene que probar Juan: abrir un `.mordi`, F5 y «Guardar»,
  aceptando y denegando el permiso.
- **Ctrl+S dentro de las secciones (X8) y Enter al principio de un encabezado (X2)**, en
  pantalla.
- **B4**, en pantalla.
- **Descarga real del PDF de TRAMA**: al probarlo, el navegador lo descargó en
  `C:\Users\Juan\Downloads\guion.pdf` (5 KB, guion de prueba). No se ha borrado: decide Juan.
- **Al final la ventana estaba oculta**: el PDF de ORDEN se revisó por su texto, no visualmente.

## 5. Orden sugerido para repartir

1. **TRAMA**: X1 y X2. Son pequeños y son los únicos que todavía descolocan plantas y tiras.
2. **Central**: X3 (fusionar al guardar y recordar el archivo en la carcasa) y X4 (avisos
   falsos), con X5 de paso.
3. **Juan**: prueba en su navegador del archivo recordado tras recargar.
4. **SET**: X6 y X7, antes de que los alumnos exporten PDF.
5. **Central**: X8.
6. El resto, en la ronda de detalles.
