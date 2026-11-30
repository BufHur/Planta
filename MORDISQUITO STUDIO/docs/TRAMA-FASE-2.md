# TRAMA, fase 2: preparar la historia

Especificación del chat central, 30-11-2026, a partir de `TRAMA-MEJORAS.md` (puntos 9, 10 y una
versión sencilla del 11). Se hace en el chat de TRAMA. Principio: sencillo por defecto, potente
si lo pides. Quien quiera escribir directamente el guion no tiene que ver nada de esto.

## Para qué sirve

Antes de escribir el guion, un guionista piensa la historia: la cuenta en una frase (logline),
en una página (sinopsis) y en varias (tratamiento), y ordena las escenas en tarjetas hasta que
la estructura funciona. KIT Scenarist, STARC y Final Draft lo tienen; TRAMA empieza directamente
en el guion. En clase, es lo que el profesor pide antes del guion.

## 1. Documentos previos: Idea, Logline, Sinopsis, Tratamiento

- Nueva pestaña **«Historia»**, junto a Guion y Escaleta, con cuatro documentos en este orden:
  - **Idea**: notas libres.
  - **Logline**: una o dos frases. Lleva un contador de palabras y una guía suave: «Suele tener
    entre 25 y 50 palabras». Nunca bloquea.
  - **Sinopsis**: una página, aproximadamente.
  - **Tratamiento**: la historia contada escena a escena, en prosa y en presente.
- Editor de texto sencillo: párrafos, negrita, cursiva y títulos. Contador de palabras y de
  páginas aproximadas.
- **«Empezar el tratamiento desde la escaleta»**: crea un párrafo por escena con su encabezado
  y su resumen, para desarrollarlo. Solo se ofrece si el tratamiento está vacío; no lo
  sincroniza después.
- **PDF**: los documentos que se marquen, con la portada del guion (título y autor) y el mismo
  aspecto que el guion (Courier 12). Es un documento literario, como el guion, así que va sin la
  cabecera y el pie de los PDF de producción.
- También en el `.fdx`, si Final Draft lo admite sin romper nada; si no, solo en `.mordi` y en
  PDF.

## 2. Tarjetas (corcho)

- En la pestaña **Escaleta**, un selector **«Lista · Tarjetas»**. La lista es la de ahora.
- **Una tarjeta por escena**, con:
  - Número (`sceneLabel`), encabezado y resumen.
  - Color de su trama, si la tiene.
  - Estado: «Idea», «Por escribir», «Escrita» o «Revisada».
  - Las páginas y los personajes, en pequeño.
- **Resumen de la tarjeta**: lo escribe el guionista en la tarjeta. Si lo deja vacío, se ve la
  primera acción, como ahora. Al guardar, `scene.summary` del contrato lleva el resumen escrito
  o, si no hay, la primera acción: SET y ORDEN lo siguen leyendo como hasta ahora.
- **Arrastrar una tarjeta** cambia el orden de la escena en el guion: se mueven su encabezado y
  todos sus bloques. Se puede deshacer.
  - Si la numeración está bloqueada, los números no cambian.
  - Si no lo está, se renumeran como siempre.
  - Los ids no cambian nunca, así que las plantas de SET y el plan de ORDEN siguen enlazados.
- **«Nueva tarjeta»**: crea una escena con su encabezado y nada más (estado «Idea»), en el sitio
  elegido del guion. Así se puede construir la estructura antes de escribir.
- Con numeración por secuencias, las tarjetas se agrupan por secuencia. Arrastrar una tarjeta a
  otra secuencia la cambia de secuencia.
- **Abrir una tarjeta** (doble clic) lleva a esa escena del guion.
- **Imprimir las tarjetas** en PDF, de 6 en 6 por página A4, con la cabecera y el pie comunes.
  Es un documento de trabajo y sirve para recortarlas y ponerlas en la pared.

## 3. Tramas con color (sencillo)

- En las tarjetas, **«Tramas»** define una lista con nombre y color, por ejemplo «A · Lucía y
  Toni» o «B · La madre». Hay 8 colores del design-system.
- Cada tarjeta puede llevar una trama. Su color sale en la tarjeta, en la lista de la escaleta y
  en el panel de escenas, como un punto pequeño.
- Filtrar por trama: ver solo sus tarjetas.
- No ahora: varias tramas por escena, gráficas de tramas y estructura en actos (punto 12 del
  estudio).

## Datos

Todo en `modules.TRAMA`, que solo escribe TRAMA. **No cambia el contrato.**

```js
modules.TRAMA.story = {
  idea: doc, logline: doc, synopsis: doc, treatment: doc,   // doc: el formato de texto que elija TRAMA
  pdfInclude: ["logline", "synopsis", "treatment"],
}
modules.TRAMA.cards = {
  [sceneId]: { summary: "", status: "idea" | "por-escribir" | "escrita" | "revisada", threadId: null },
}
modules.TRAMA.threads = [{ id, name, color }]
```

- `scene.summary` (contrato) = `cards[sceneId].summary` o, si está vacío, la primera acción.
- Si una escena desaparece, su tarjeta queda guardada y vuelve si la escena vuelve, como las
  plantas de SET.
- Si más adelante otra app necesita la logline o la sinopsis (por ejemplo, la web o un dosier),
  se pasarán a `work` en el chat central. Ahora no hace falta.

## Diseño

- Diseño común (`design-system/`). Tarjetas con `ms-card` si encaja y con el fondo «papel» de
  los tokens.
- Si hace falta un componente común (selector de colores, tarjeta arrastrable), se pide al
  central; no se inventa en TRAMA.
- La cabecera no se llena de botones: «Historia» es una pestaña más y «Tarjetas» un selector
  dentro de Escaleta.

## Cómo saber que está bien

- En «La cena»:
  - Las tres escenas salen como tarjetas.
  - Mover la 3A delante de la 2A cambia el orden en el guion, y Ctrl+Z lo devuelve.
  - Con la numeración bloqueada, 1A, 2A y 3A conservan sus números.
  - La planta de la 1A en SET y el plan en ORDEN siguen en su escena.
- Una tarjeta nueva crea su encabezado en el guion y sale en SET y ORDEN como escena nueva al
  guardar.
- El resumen escrito en una tarjeta llega a `scene.summary`. Vacío, vuelve a la primera acción.
- Logline, sinopsis y tratamiento se guardan y vuelven al abrir el `.mordi`. SET y ORDEN no los
  pierden al guardar (prueba con `mergeOwnModule`).
- «Empezar el tratamiento desde la escaleta» crea un párrafo por escena.
- El PDF de Historia lleva la portada y solo los documentos marcados. El PDF de tarjetas lleva 6
  por página.
- Funciona en TRAMA suelta y dentro de la aplicación única (puerto 4311, nunca 4300).
