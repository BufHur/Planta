# TRAMA, fase 4: estructura, línea de tiempo y relaciones

Especificación del chat central, 01-12-2026, a partir de `TRAMA-MEJORAS.md` (puntos 12, 13 y
14). Juan pidió seguir con TRAMA. Se hace en el chat de TRAMA. Principio: sencillo por defecto,
potente si lo pides. Ninguna de las tres cosas se ve si no se activa.

## 1. Estructura (actos y puntos de giro)

Para qué: ver si la historia tiene la forma que quieres y dónde cae cada momento clave. Es lo que
hacen las líneas de estructura de Final Draft 13 y lo que se enseña en clase.

- En Escaleta (lista y tarjetas), un selector **«Estructura»** con estas opciones:
  - **Ninguna** (por defecto).
  - **Tres actos**: Planteamiento, Primer punto de giro, Nudo, Punto medio, Segundo punto de
    giro, Clímax y Desenlace.
  - **Save the Cat** (los 15 momentos de Blake Snyder): Imagen de apertura, Tema expuesto,
    Planteamiento, Catalizador, Debate, Paso al segundo acto, Trama B, Juegos y diversión, Punto
    medio, Los malos estrechan el cerco, Todo está perdido, Noche oscura del alma, Paso al tercer
    acto, Final e Imagen final.
  - **Viaje del héroe** (las 12 etapas): Mundo ordinario, Llamada a la aventura, Rechazo de la
    llamada, Encuentro con el mentor, Cruce del primer umbral, Pruebas, aliados y enemigos,
    Acercamiento a la caverna, La prueba suprema, Recompensa, El camino de vuelta, Resurrección y
    Regreso con el elixir.
  - **Personalizada**: momentos con el nombre que tú quieras.
- Cada momento **se pone en una escena**. Se elige en un menú de la tarjeta o arrastrando su
  etiqueta sobre la escena. Un momento puede quedar sin escena.
- **Dónde se ve**:
  - En la lista y en las tarjetas, una etiqueta con el nombre del momento en su escena.
  - En tres actos, una separación «ACTO I · II · III» delante de la escena que abre cada acto.
- **Mapa de estructura**: una barra horizontal del guion entero, en páginas, con cada momento en
  su sitio. Para Tres actos y Save the Cat, una marca suave de dónde suele caer:

  | Momento | Suele caer hacia |
  | --- | --- |
  | Catalizador | 10 % |
  | Paso al segundo acto, o primer punto de giro | 20-25 % |
  | Punto medio | 50 % |
  | Todo está perdido, o segundo punto de giro | 75 % |
  | Paso al tercer acto | 80 % |
  | Clímax | 90 % |

  Al pasar por encima: «En tu guion, el catalizador cae en la pág. 12 (11 %). Suele estar hacia
  el 10 %». **Es solo una guía, nunca un aviso rojo.** El Viaje del héroe va sin porcentajes,
  solo en orden.
- Cambiar de plantilla no borra lo puesto. Los momentos que no existen en la nueva quedan
  guardados («sin usar») por si vuelves.

## 2. Línea de tiempo de la historia

Para qué: un guion puede contar la historia desordenada (flashbacks, saltos, días que se
repiten). Ver el orden de la historia frente al orden del guion ayuda a escribir y a la
continuidad (SET usa el mismo día de ficción).

- En Escaleta, una tercera vista: **«Lista · Tarjetas · Línea de tiempo»**.
- **Dos filas** de escenas:
  - **Arriba, el orden del guion.**
  - **Abajo, el orden de la historia**: por día de ficción (`storyDay`, que TRAMA ya guarda) y,
    dentro del día, por momento: Madrugada, Amanecer, Mañana, Mediodía, Día, Tarde, Atardecer,
    Noche y Medianoche. «Más tarde» va después de la anterior del mismo día.
- Una línea une cada escena consigo misma en las dos filas. Si las líneas se cruzan, hay un salto
  en el tiempo. Las escenas que vuelven atrás llevan una etiqueta suave «Flashback», que se
  puede quitar si no lo es.
- Encima, los días de ficción como columnas: «Día 1 · Día 2…».
- **Escenas sin día de ficción**: van a un lado, «Sin día», con un botón para ponérselo ahí
  mismo. Escribe en el mismo campo que el panel «Escena activa».
- Si dos escenas del mismo día y momento no tienen orden claro, se arrastran en la fila de la
  historia para fijarlo. Eso **no** mueve nada en el guion.
- Clic en una escena: va a ella en el guion.

## 3. Relaciones entre personajes

Para qué: ver de un vistazo quién es quién para quién. Es útil para escribir, para presentar el
proyecto (biblia, dosier) y en clase.

- En la pestaña Personajes, un selector **«Fichas · Relaciones»**.
- **Mapa**:
  - Cada personaje es un círculo con su nombre y, si su ficha la tiene, su imagen.
  - Al principio se colocan solos, en círculo. Luego se arrastran y la posición se guarda.
  - Los personajes descartados («Posibles personajes») no salen.
- **Relaciones**: se crean arrastrando de un personaje a otro, o con «Nueva relación» (de, a,
  tipo y texto). Cada una lleva:
  - Un **tipo** con color de etiqueta: familia, pareja o amor, amistad, conflicto, trabajo u
    otra.
  - Un **texto** corto, por ejemplo «madre de», «pareja» o «le debe dinero».
  - Puede ir en las dos direcciones o en una (flecha).
- **Escenas compartidas**, opcional: el grosor de la línea según cuántas escenas comparten. Se
  calcula del guion y no se guarda.
- En la ficha de cada personaje, una línea con sus relaciones («Toni: pareja · Madre: hijo de»).
- **Exportar el mapa a PDF**, una página con la cabecera y el pie comunes, para la biblia o el
  dosier.

## Datos

No cambia el contrato.

```js
modules.TRAMA.structure = { template: null | "tres-actos" | "save-the-cat" | "viaje-heroe" | "personalizada",
  beats: [{ id, template, key, name, sceneId: null }] }        // los de otras plantillas se guardan
modules.TRAMA.timeline  = { order: { [sceneId]: n }, notFlashback: [sceneId] }
modules.BIBLIA.relations = { links: [{ id, from, to, type, label, mutual: true }],   // from/to = id de personaje
  layout: { [characterId]: { x, y } } }
```

- Las relaciones van en `modules.BIBLIA`, porque son parte de la biblia de personajes, que
  TRAMA ya escribe. Se enlazan por id de personaje, nunca por nombre. Si un personaje se renombra,
  siguen.
- Si un personaje desaparece, sus relaciones se guardan y vuelven si vuelve, como las fichas.
- Las plantillas son textos fijos en el código, en español. Los porcentajes, en una tabla
  aparte, fáciles de cambiar.

## Diseño

- Diseño común. Usa los colores `--etiqueta-*` para tipos de relación y momentos. El mapa y la
  línea de tiempo se dibujan con SVG, con la tipografía de la interfaz y no en Courier.
- Todo se puede usar sin ratón. En el mapa: seleccionar con Tab y mover con las flechas. En la
  línea de tiempo: «Antes · Después» en la escena seleccionada.
- Los PDF solo usan caracteres que la letra estándar dibuja (`winAnsiSafe`).

## Cómo saber que está bien

- En «La cena»:
  - **Tres actos**: con el Primer punto de giro en la 2A, la etiqueta sale en la 2A, «ACTO II»
    delante de la 2A y el mapa lo coloca en su página con la guía.
  - Cambiar a **Save the Cat** y volver a **Tres actos** conserva lo puesto.
- **Línea de tiempo**:
  - Con 1A y 2A en el día 1 y la 3A en el día 2 no hay cruces.
  - Poner la 3A en el día 0 hace que se crucen las líneas y que la 3A salga como «Flashback».
  - Una escena sin día sale en «Sin día» y se le puede poner ahí.
- **Relaciones**:
  - Lucía y Toni como pareja, Madre a Toni como «madre de», con flecha.
  - Renombrar a Toni conserva sus relaciones.
  - El PDF del mapa sale en una página.
- Guardar y abrir el `.mordi`: estructura, orden de la historia y relaciones vuelven iguales.
  SET y ORDEN no pierden nada (`mergeOwnModule`).
- Funciona en TRAMA suelta y dentro de la aplicación única (puerto propio o 4311, nunca 4300).
