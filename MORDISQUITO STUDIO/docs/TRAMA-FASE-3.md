# TRAMA, fase 3: versiones y revisiones

Especificación del chat central, 01-12-2026, a partir de `TRAMA-MEJORAS.md` (puntos 15, 16 y
17). Se hace en el chat de TRAMA. Juan dejó la decisión al central. Principio: sencillo por
defecto, potente si lo pides.

## Para qué sirve

- **Versiones**: Juan ha perdido trabajo por versiones mezcladas o sobrescritas (ver
  `ARCHIVO-DE-PROYECTO.md`). El guionista guarda «Primer borrador», «Versión para el
  productor»…, vuelve a una de ellas sin miedo y ve qué cambió entre dos.
- **Revisiones**: cuando el guion ya está en preproducción, cada cambio se marca para que el
  equipo vea qué es nuevo sin releerlo entero (el modo revisión de Final Draft).
- **Marca de agua**: para mandar el guion a un concurso o a una productora con el nombre del
  destinatario.

## 1. Versiones del guion

- En el menú de guardar de TRAMA, o en una pestaña pequeña «Versiones» dentro de Notas o
  Historia (lo que quede más limpio), un botón **«Guardar versión…»**. Pide un nombre, que por
  defecto es la fecha, y guarda una copia del guion: los bloques, el título y la portada.
- Lista de versiones con nombre, fecha, páginas y escenas. Para cada una:
  - **Ver**: la abre en solo lectura, con una franja «Estás viendo «Primer borrador» · Volver al
    guion actual».
  - **Comparar con el actual** o con otra versión: el guion con lo añadido subrayado en verde y
    lo quitado tachado en rojo, palabra a palabra dentro de cada bloque. Arriba, un resumen
    («3 escenas cambiadas, 1 nueva, 12 réplicas cambiadas») y «Cambio anterior · Cambio
    siguiente», igual que en las notas.
  - **Recuperar**: el guion vuelve a esa versión. Antes guarda el actual como versión
    automática «Antes de recuperar…», para que nunca se pierda nada. Se puede deshacer.
  - **Renombrar** y **borrar**. Borrar pide confirmación.
- Las versiones son **solo del guion de TRAMA**. Las plantas, el plan y el presupuesto no se
  versionan aquí: eso será el historial general del proyecto, más adelante y desde el chat
  central.
- Al recuperar una versión, las escenas recuperan sus ids, así que SET y ORDEN siguen
  enlazados. Una escena que ya no está queda «missing» como siempre: sus plantas no se borran.

## 2. Modo revisión (potente si lo pides)

- Un interruptor **«Modo revisión»** en Formato, apagado por defecto. Al encenderlo se elige la
  tanda, con los colores de la norma de la industria en este orden: Azul, Rosa, Amarillo,
  Verde, Dorado y Blanco 2.ª. Se pueden cambiar.
- Mientras está encendido, **cada bloque que se escribe o cambia queda marcado** con la tanda
  actual:
  - En pantalla, un asterisco en el margen derecho y el texto cambiado en el color de la tanda.
  - Se ve a la vez que las notas, sin taparlas.
- **PDF**: un asterisco en el margen derecho de cada línea cambiada y, en la cabecera de las
  páginas con cambios, «Revisión azul · 3 dic 2026». No se colorea el papel: se imprime en
  blanco y negro. La portada lleva la lista de revisiones.
- «Limpiar marcas» quita todas las marcas, por ejemplo al empezar una versión limpia. Pide
  confirmación y se puede deshacer.
- **No ahora**: bloquear páginas y páginas 21A. Necesita fijar dónde se corta cada página y
  queda para una fase propia si Juan lo pide. Tampoco van ahora las escenas «OMITIDA».

## 3. Marca de agua en el PDF

- Al exportar el PDF del guion (y el de Historia), un campo opcional **«Marca de agua»**, por
  ejemplo «Copia para Festival de Málaga · Ana Gil».
- Va en diagonal, en gris claro, en todas las páginas menos la portada, sin impedir leer el
  texto. También va en el pie, en pequeño. No se guarda en el proyecto: se pide cada vez.

## Datos

Todo en `modules.TRAMA`. **No cambia el contrato.**

```js
modules.TRAMA.drafts = [{ id, name, createdAt, auto: false,
  blocks: [...], title, author, pages, scenes }]       // copia del guion (sin notas)
modules.TRAMA.revision = { on: false, current: "azul",
  marks: { [blockId]: "azul" },                          // bloques marcados y su tanda
  history: [{ color: "azul", date }] }
```

- Avisar si las versiones hacen crecer mucho el archivo, por ejemplo más de 5 MB solo en
  versiones. Lo normal es que un guion ocupe unos pocos cientos de KB.
- `mergeOwnModule`: SET y ORDEN no pierden nada al guardar encima.

## Cómo saber que está bien

- En «La cena»:
  - Guardar «Primer borrador», cambiar una réplica de Lucía y borrar una línea de acción.
  - «Comparar con el actual» marca exactamente esas dos cosas, y el resumen dice «1 escena
    cambiada».
  - «Recuperar» devuelve el texto, deja «Antes de recuperar…» en la lista y Ctrl+Z lo deshace.
  - La planta de la 1A sigue enlazada en SET.
- En modo revisión azul, cambiar una réplica la marca con asterisco. El PDF lleva el asterisco
  en esa línea y «Revisión azul» en la cabecera de esa página, y no en las demás. «Limpiar
  marcas» las quita.
- La marca de agua sale en todas las páginas del PDF menos en la portada y se lee el guion por
  debajo.
- Guardar y abrir el `.mordi`: versiones y marcas vuelven iguales.
- Funciona en TRAMA suelta y dentro de la aplicación única (puerto propio o 4311, nunca 4300).
