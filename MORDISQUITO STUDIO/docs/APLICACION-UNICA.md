# La aplicación única: MORDISQUITO STUDIO

Diseño del chat central (11-11-2026). Decisión de Juan: para el usuario, **una sola
aplicación** con secciones; por dentro, las apps siguen siendo piezas separadas.

## Qué ve el usuario

1. **Abre MORDISQUITO STUDIO** y ve sus proyectos (tarjetas), «Nuevo proyecto» y «Abrir
   archivo» (`.mordi`).
2. **Entra en un proyecto** y tiene arriba una barra fina con:
   `← Proyectos · título de la obra · GUION | PLANTA | PLAN DE RODAJE · estado · Guardar`.
3. **Cambia de sección con un clic.** No hay que guardar y abrir archivos entre apps: lo que
   escribe en Guion aparece en Planta y en Plan de rodaje.
4. **Guarda una vez**: un solo archivo `La cena.mordi` con todo.

Las secciones son las apps de hoy: GUION = TRAMA, PLANTA = SET, PLAN DE RODAJE = ORDEN. Las
futuras (ENCUADRE, RACCORD, MOTOR, FONDO) serán secciones nuevas cuando existan.

## Cómo funciona por debajo

```text
┌ Carcasa (launcher/) ─────────────────────────────────────────────┐
│ proyectos · barra del proyecto · abrir y guardar el archivo .mordi │
│ ┌ sección activa: la app, tal cual, dentro de un marco ─────────┐ │
│ │ modules/<APP>/dist/app.html?proyecto=<id>&incrustada=1        │ │
│ └───────────────────────────────────────────────────────────────┘ │
└──────────────────┬───────────────────────────────────────────────┘
                   ▼
   Almacén común (core/shared-data/projectStore.js): el proyecto v2
```

- **La carcasa** es dueña del archivo: abrir `.mordi` → almacén; guardar → del almacén al
  archivo. Es el antiguo lanzador.
- **Cada app incrustada** lee el proyecto del almacén al entrar y guarda sola en él, solo lo
  suyo (`mergeOwnModule`). Al cambiar de sección, la siguiente app lee el almacén y ya ve lo
  que hizo la anterior.
- **Las apps sueltas no cambian**: sin `?proyecto=` funcionan como hoy, con su propio abrir y
  guardar. SET suelta sigue siendo la puerta de entrada.

## Qué tiene que hacer cada app: «modo incrustado»

Con `?proyecto=<id>&incrustada=1` en la dirección, la app:

1. Carga el proyecto con `createProjectStore().getProject(id)` (no su último trabajo).
2. Guarda sola en el almacén cada cambio, con `mergeOwnModule(almacén, copia, APP)` y
   `saveProject`. Nunca abre ni guarda archivos: eso es de la carcasa.
3. Oculta lo que duplica la carcasa: marca, título de la obra, nuevo, abrir, guardar en
   archivo y lista de proyectos. Conserva sus acciones propias (exportar PDF, deshacer…).
4. Antes de irse (`pagehide` / `visibilitychange`, y al perder el foco), vuelca lo pendiente
   al almacén. No basta: si se cambia de sección muy deprisa, el marco se destruye antes de
   que termine el guardado. Por eso existe el acuerdo del punto 5.
5. **Acuerdo de guardado con la carcasa** (lo propuso y probó ORDEN). Antes de cambiar de
   sección, volver a Proyectos, cambiar el título o guardar el archivo, la carcasa envía
   `{ type: "mordisquito:guardar", id }` a la app con `postMessage` y espera hasta 1 s. La
   app vuelca lo pendiente al almacén y responde a `parent` con
   `{ type: "mordisquito:guardado", app: "<APP>", id }` cuando ya está guardado.

| App | Estado del modo incrustado |
| --- | --- |
| ORDEN | Hecho (11-11-2026), con el acuerdo de guardado |
| SET | Pendiente. Mientras tanto, la carcasa muestra «Planta» desactivada (N1) |
| TRAMA | Hecho (11-11-2026), con el acuerdo de guardado |

## Escritorio

La misma carcasa, empaquetada como aplicación de Windows y Mac (Tauri: ligera, y deja
guardar encima del archivo y abrir con doble clic un `.mordi`). Las apps no cambian: el
almacén y `projectFile.js` son los mismos. SET suelta se empaqueta igual, solo con su sección.

Orden: 1) modo incrustado en SET y TRAMA; 2) pulir la carcasa; 3) empaquetar para escritorio;
4) asociar la extensión `.mordi` y el icono.

## Por qué así y no reescribirlo todo en una sola app

- No se tira nada: las tres apps ya funcionan y tienen sus pruebas.
- Cada app se sigue mejorando en su chat sin romper las demás.
- SET puede seguir existiendo sola, que es lo que recomienda el estudio de mercado.
- Si un día conviene fundirlas más (menús comunes, un solo deshacer), se hace sección a
  sección, sin parar el proyecto.

## Límites de hoy (prototipo)

- El prototipo está en `launcher/`: `node launcher/serve.js` → http://localhost:4300/launcher/
- Usa las versiones compiladas (`dist/`) de cada app: hay que hacer `npm run build` en la app
  para ver sus últimos cambios dentro de la carcasa.
- SET aún se abre dentro con su propio trabajo, no con el proyecto de la carcasa.
