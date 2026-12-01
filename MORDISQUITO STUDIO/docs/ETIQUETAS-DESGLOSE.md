# Etiquetar el guion para el desglose (TRAMA → ORDEN)

Decisión del chat central, 01-12-2026, a petición de Juan (punto 24 de `TRAMA-MEJORAS.md`). Toca
dos apps: **TRAMA** etiqueta el texto y **ORDEN** lo recibe en la hoja de desglose de cada
escena. Lo que se desglosa llega también a SET (continuidad), que ya lee el desglose de ORDEN.

## Para qué sirve

En producción, el desglose se hace subrayando el guion con colores: verde la figuración, morado
el atrezo, naranja los especialistas… Final Draft y Celtx lo hacen, pero en Final Draft el
desglose se queda en un informe. Aquí **llega de verdad a la hoja de desglose y al plan**. Quien
escribe o la ayudante de dirección subraya «una pistola» en la 1A, y en ORDEN la hoja de la 1A ya
tiene «Pistola» en Accesorios y atrezo, lista para poner cantidad y procedencia.

## Categorías comunes

`core/shared-data/breakdownCategories.js` (chat central): las 13 categorías de ORDEN, con la
misma clave, nombre, símbolo y color. Son vestuario, accesorios y atrezo, figuración,
decoración, maquillaje, peluquería, especialistas y dobles, vehículos y animales, música y
sonido, efectos FX/VFX, efectos de iluminación, equipo especial y producción.

- TRAMA y ORDEN las **importan de ahí**. ORDEN deja de tener su propia lista: importa esta y
  añade lo suyo (campos, procedencias).
- `forCharacter` (vestuario, maquillaje, peluquería): la etiqueta puede llevar el personaje.
- `breakdownNameKey`: para saber que «La pistola» y «pistola» son lo mismo.
- Los personajes **no** se etiquetan: ya salen del guion.

## TRAMA: etiquetar

- Seleccionar texto en el guion y pulsar **«Etiquetar»** (icono en la barra, menú del botón
  derecho o Ctrl+Alt+E). Sale un menú pequeño junto a la selección con:
  - Las 13 categorías con su color y su símbolo.
  - El **nombre del elemento**, que por defecto es el texto seleccionado con mayúscula inicial y
    se puede cambiar: «una pistola vieja» → «Pistola».
  - En vestuario, maquillaje y peluquería, el **personaje** (los de la escena, el primero
    sugerido).
  - **Cantidad**, opcional.
- El texto etiquetado queda **resaltado con el color de su categoría** (fondo suave, como un
  rotulador). Clic encima: ver, cambiar o quitar la etiqueta.
- **«Etiquetar también las otras N apariciones»**: ofrece etiquetar igual las demás veces que
  aparece el mismo texto en el guion. Cada aparición cuenta en su escena.
- **Ver etiquetas**: un interruptor para mostrar u ocultar los colores, apagado por defecto. Al
  etiquetar se enciende solo. En el modo concentración se ocultan.
- **Pestaña o panel «Desglose»** en TRAMA: por escena, los elementos etiquetados agrupados por
  categoría, con «Ir al texto». Es el mismo índice que tienen las notas.
- Las etiquetas viven pegadas a su bloque, como las notas (`blockId`, `start` y la cita). Si el
  texto cambia, se buscan igual que las notas. Si el bloque desaparece, la etiqueta se pierde y
  ORDEN lo verá como «ya no está en el guion».

## Lo que TRAMA guarda y lo que ORDEN lee

```js
modules.TRAMA.tags = [{ id, blockId, start, quote, category, name, characterId: null, qty: null }]

// Lo que ORDEN lee (TRAMA lo calcula al guardar, por escena y sin repetidos):
modules.TRAMA.breakdown = {
  [sceneId]: [{ key, category, name, characterId: null, qty: null, tagIds: [...] }],
}
// key = categoría + breakdownNameKey(name) + characterId: el mismo elemento en la misma escena
// cuenta una vez (si dos etiquetas traen cantidad, se suman).
```

- No cambia el contrato. ORDEN **lee** `modules.TRAMA.breakdown` sin escribirlo, igual que SET
  lee el desglose de ORDEN.
- `characterId` es el id del personaje del contrato, nunca el nombre.

## ORDEN: recibir

- En la hoja de desglose de cada escena, los elementos que vienen del guion **aparecen solos**,
  en su categoría, con una marca pequeña «del guion» (icono de lápiz o «G»).
- Se guardan como elementos normales de ORDEN en `plan.scenes[sceneId].elements`, con
  `fromScript: key` para reconocerlos.
  - El **nombre**, la **categoría** y el **personaje** vienen del guion: mientras el elemento
    siga en el guion, se actualizan si cambian en TRAMA.
  - La **cantidad** viene del guion si TRAMA la trae. Si ORDEN la cambia, manda ORDEN.
  - Lo que solo es de ORDEN (procedencia, FX o VFX, notas) no lo toca nunca TRAMA.
- **«Separar del guion»**: el elemento pasa a ser de ORDEN del todo (pierde `fromScript`) y ya no
  cambia con el guion.
- Si una etiqueta **desaparece del guion**, el elemento **no se borra**: sale tachado y suave con
  «Ya no está en el guion», y dos botones, «Quitar» y «Mantener» (que hace lo mismo que
  «Separar del guion»). Nunca se borra solo, por si ya tenía procedencia, presupuesto o
  continuidad.
- Si en ORDEN ya había un elemento escrito a mano con el mismo nombre y categoría en esa escena,
  se **unen**: el de ORDEN adopta `fromScript` y conserva todo lo suyo. Así no salen repetidos al
  etiquetar un guion que ya estaba desglosado.
- El presupuesto (líneas del desglose) y SET (sugerencias de continuidad) siguen funcionando
  igual, porque son elementos normales del desglose.

## Cuándo se pasan los datos

- **En la aplicación única**: al guardar TRAMA o al cambiar de sección, igual que el resto. ORDEN
  aplica los cambios del guion al abrir o al volver a su sección.
- **Con archivos `.mordi`**: TRAMA guarda `modules.TRAMA.breakdown` y ORDEN lo lee al abrir.
- ORDEN suelta, sin TRAMA: todo sigue como ahora.

## Cómo saber que está bien

- En «La cena»:
  - En TRAMA, etiquetar «vela» en la 1A como Accesorios y atrezo y «camisa» de Toni como
    Vestuario (personaje Toni).
  - En ORDEN, la hoja de la 1A tiene «Vela» en atrezo y «Camisa» en vestuario de Toni, con la
    marca «del guion».
- Poner en ORDEN procedencia «COMPRADO» a la vela y cantidad 2. Volver a TRAMA y cambiar el
  nombre de la etiqueta a «Vela roja»: en ORDEN se llama «Vela roja» y sigue con COMPRADO y 2.
- «Etiquetar también las otras apariciones» de «vela» etiqueta también la de la 3A. ORDEN la
  muestra en la hoja de la 3A.
- Quitar la etiqueta de la 3A en TRAMA: en ORDEN sale «Ya no está en el guion» y no se borra
  hasta pulsar «Quitar».
- Un elemento «Vela» escrito a mano antes en ORDEN se une con el del guion, sin repetidos.
- La línea del presupuesto de la vela y la sugerencia de SET siguen saliendo.
- Guardar y abrir el `.mordi`: etiquetas, desglose y la marca «del guion» vuelven iguales.
  `mergeOwnModule`: ninguna app pierde lo de otra.
- Funciona dentro de la aplicación única (puerto propio o 4311, nunca 4300) y con TRAMA y ORDEN
  sueltas por archivo.

## Orden de trabajo

1. **Central**: `breakdownCategories.js` con prueba. Hecho.
2. **ORDEN y TRAMA en paralelo**, cada una con su parte. ORDEN puede probar con un
   `modules.TRAMA.breakdown` escrito a mano en su prueba mientras TRAMA no ha terminado.
3. **Central**: prueba de las dos juntas en la aplicación única.

## No ahora

Sugerir etiquetas solas (detectar objetos en el texto), el PDF del guion con los colores del
desglose y etiquetar desde ORDEN hacia el guion.
