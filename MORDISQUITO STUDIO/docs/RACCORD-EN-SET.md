# RACCORD dentro de SET: continuidad

Decisión de Juan (24-11-2026): RACCORD no es una app aparte; es la pestaña **«Continuidad»**
de SET. Se hace en el chat de SET. Principio: sencillo por defecto, potente si lo pides; SET
sugiere y avisa, la persona decide.

## Para qué sirve

Una película se rueda desordenada: la 3A puede rodarse antes que la 1A, y entre plano y plano
pasan horas. El raccord evita que algo cambie sin querer entre planos o escenas que en la
historia son seguidas: la camisa, el vaso medio lleno, la herida, la vela gastada, la mirada.

Quién lo usa: la script o continuista, la dirección y, en clase, el alumno que prepara su
ejercicio y quiere que el profesor vea que ha pensado la continuidad.

## Lo que ya hace SET (no rehacer)

- Eje de 180° y lado de cámara: es raccord de mirada y dirección.
- Posiciones y recorridos de personajes y el atrezo de cada planta.
- Guion técnico: cada cámara es un plano.

## Lo que hay que añadir

### 1. Pestaña «Continuidad» de la escena abierta

- **Cabecera de la escena**: código (con `sceneLabel`), día de ficción (`scene.storyDay`, solo
  lectura: es de TRAMA) y momento del día. Notas generales de la escena.
- **Por cada personaje de la escena** (los del contrato: `scene.characterIds`):
  vestuario, peinado y maquillaje, lo que lleva en las manos, estado («mojado», «herida en la
  ceja izquierda», «cansado») y una o varias fotos de referencia.
  - Botón **«Igual que en…»**: copia lo de ese personaje desde otra escena del mismo día de
    ficción.
  - Si el desglose de ORDEN ya tiene vestuario o maquillaje de ese personaje en esa escena
    (`modules.ORDEN`, solo lectura), se ofrece como sugerencia para rellenar.
- **Atrezo de la escena**: los objetos de la planta (y los que se añadan a mano) con su estado al
  empezar y al terminar la escena («vela entera» → «vela por la mitad»).

### 2. Por plano (cada cámara del guion técnico)

- Nota de raccord: qué está haciendo cada personaje al cortar («levanta el vaso con la derecha»),
  hacia dónde mira, qué se oye.
- Fotos de referencia del plano.

### 3. Avisos (sugerir, nunca bloquear)

- Mismo personaje, mismo día de ficción, escenas seguidas en la historia y vestuario distinto →
  «¿Seguro? En la 1A llevaba camisa azul».
- Un personaje del guion de la escena sin ficha de continuidad → aviso suave en la lista.
- Un aviso se puede dar por bueno («cambio intencionado»), igual que el cruce de eje.

### 4. Hoja de continuidad en PDF

Por escena o por día de ficción: cabecera y pie comunes, escena y día, personajes con vestuario
y estado, atrezo, fotos y notas por plano. Legible en blanco y negro.

## Datos

Todo en `modules.SET` (SET es la única que escribe), enlazado por id, nunca por nombre:

```js
modules.SET.continuity = {
  scenes: {
    [sceneId]: {
      notes: "",
      characters: { [characterId]: { wardrobe, makeup, props, state, photos: [assetId], sameAs: sceneId | null } },
      props: [{ objectId | null, name, start, end }],
      shots: { [shotRef]: { notes, photos: [assetId] } },   // shotRef = el ref de shots: «planId:cameraId»
      accepted: [warningKey],                                // avisos dados por buenos
    },
  },
  assets: { [assetId]: "data:image/jpeg;base64,…" },        // fotos reducidas
}
```

- Fotos reducidas a JPEG de 1200 px como mucho por el lado largo (como hace TRAMA con la imagen
  de las fichas). Avisar si el proyecto pasa de 20 MB.
- Lee, sin escribir: `scenes` (storyDay, timeOfDay, characterIds), `characters`, `shots` y el
  desglose de `modules.ORDEN`.
- No hace falta cambiar el contrato. Si algo pidiera un campo común, se pide al chat central.

## No ahora

Registro de tomas y claqueta, hacer fotos con el móvil, compartir con el equipo en directo.

## Cómo saber que está bien

- En el ejemplo «La cena»: Toni sale en la 1A (salón) y en la 2A (coche), las dos del día de
  ficción 1. Ficha de Toni en la 1A con vestuario y foto; en la 2A, «Igual que en 1A» copia sus
  datos. Lucía en la 3A (día 2) no ofrece copiar de la 1A por defecto.
- Cambiar la camisa de Toni en la 2A da el aviso; «cambio intencionado» lo quita.
- La hoja de continuidad en PDF sale completa y legible en gris.
- Guardar y abrir el `.mordi`: la continuidad vuelve igual; ORDEN y TRAMA no la pierden al
  guardar (pruebas con `mergeOwnModule`).
- Funciona en SET suelta y dentro de la aplicación única.
