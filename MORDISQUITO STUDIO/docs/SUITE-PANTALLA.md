# La misma pantalla en TRAMA, SET y ORDEN

Decidido el 01-12-2026, después de la pantalla nueva de TRAMA (`TRAMA-INTERFAZ.md`, maqueta en
`docs/maquetas/trama/`). El objetivo es que quien sepa usar una app sepa moverse por las otras dos.
Las piezas están en `design-system/` (ver su README): `.ms-cinta`, `.ms-cabecera`, `.ms-vistas`,
`.ms-pestanas`, `.ms-panel`, `.ms-estado` y `.ms-vacio`.

## Criterios comunes

De arriba abajo:

1. **Cinta plegada**, siempre la misma forma: Archivo · Edición · Ver | pestañas propias | Ayuda.
   - Lo poco usado vive aquí, no en la cabecera.
   - Sin botones muertos: lo que no existe no sale.
2. **Cabecera de tres zonas**:
   - Marca.
   - En el centro, **las vistas** (de 3 a 5, `.ms-vistas`) y debajo «nombre del proyecto · estado
     de guardado».
   - A la derecha, **Guardar** y **un solo botón rojo** de exportar. Nada más; los demás botones
     pasan a la cinta.
3. **Panel izquierdo** con pestañas cortas (`.ms-pestanas`, máximo 4, que quepan en una línea).
   Se pliega.
4. **Lienzo** en el centro, con, como mucho, una **barra flotante mínima** de herramientas.
5. **Panel derecho «Propiedades»**, con lo seleccionado o con el estado vacío común
   (`.ms-vacio`). Se pliega.
6. **Barra de estado** abajo (`.ms-estado`):
   - Datos de lo que se ve.
   - Ayuda de teclas.
   - Interruptores para ver u ocultar cosas y los dos paneles.
7. **Archivo**, **Edición**, **Ver** y **Ayuda** tienen las mismas entradas básicas en las tres:
   - Archivo: nuevo, abrir, guardar, guardar como, exportar, importar.
   - Edición: deshacer y rehacer.
   - Ver: paneles y zoom.
   - Ayuda: ejemplo «La cena», atajos de teclado y dar mi opinión.

## Dentro de la aplicación única (modo incrustado)

La aplicación única ya tiene arriba su barra: Proyectos, nombre, secciones, Guardar. Cada app,
cuando está dentro:
- **No enseña** su marca ni su botón Guardar, para que no haya dos.
- **Sí enseña**:
  - la cinta;
  - las vistas, a la izquierda;
  - su botón rojo de exportar, a la derecha;
  - los paneles y la barra de estado.
- En la cinta, Archivo oculta lo que hace la aplicación única: nuevo, abrir, guardar, recientes.

ORDEN ya lo hace así (01-12-2026), y es la referencia.

## SET

Hoy:
- Menú de hamburguesa.
- En la cabecera: escenario, guardado, «Guardar copia», deshacer y rehacer, Animar, Guion técnico,
  Enviar comentarios y Exportar PNG.
- Panel izquierdo con cuatro pestañas que no caben: Escenas, Biblioteca, Capas, Continuidad.
- Barra de herramientas flotante vertical.
- Barra inferior propia.

Propuesta:
- **Vistas**: Planta · Guion técnico · Continuidad.
  - Continuidad sale del panel izquierdo, que se queda con Escenas · Biblioteca · Capas.
  - «Animar» es un modo de la Planta: va a la cinta («Planta»).
- **Cinta**:
  - Archivo, con lo del menú de hamburguesa y «Guardar copia».
  - Edición: deshacer, copiar, pegar, duplicar, borrar, bloquear.
  - Ver: cuadrícula, imán, capas, zoom, sistema métrico, paneles.
  - **Planta**: las herramientas de dibujo (las mismas de la barra flotante) y Animar.
  - **Cámara**: añadir cámara, ópticas, ejes, planos.
  - **Continuidad**.
  - Ayuda, con «Enviar comentarios» como «Dar mi opinión».
- **Cabecera**: Guardar y el botón rojo «Exportar» (PNG o PDF a elegir). Deshacer y rehacer pasan
  a la cinta y a sus atajos de teclado.
- **Barra flotante**: se queda; es la barra de herramientas de dibujo, que es lo que más se usa.
- **Barra de estado**: la barra inferior de hoy con `.ms-estado`:
  - Datos: elementos, cuadrícula, zoom.
  - Interruptores: cuadrícula, imán, capas, panel izquierdo y Propiedades.

## ORDEN

Hoy:
- La cabecera lleva las cinco vistas en pestañas que se parten en dos líneas.
- A la derecha, Vertical/Horizontal, + Escena, + Jornada, Guardar archivo, Guardar como y Exportar
  PDF. Se amontonan.
- No hay barra de estado.

Propuesta:
- **Vistas** (`.ms-vistas`, en una línea): Plan · Orden del día · Desglose · Producción ·
  Presupuesto.
- **Cinta**:
  - Archivo: guardar, guardar como, abrir, exportar PDF y hoja de cálculo.
  - Edición: deshacer y rehacer.
  - Ver: vertical u horizontal, paneles, zoom.
  - **Plan**: + Escena, + Jornada, proponer por localización, partes de escena.
  - **Desglose**: categorías y elementos del guion.
  - **Presupuesto**: vista ICAA, partidas, financiación.
  - Ayuda.
- **Cabecera**: Guardar y el botón rojo «Exportar PDF». El resto pasa a la cinta.
- **Barra de estado**:
  - Datos: jornadas, escenas, páginas, tiempo total del plan y lo que queda sin jornada.
  - Interruptores: panel izquierdo y Propiedades.

## TRAMA

Ya cumple los criterios. Solo tiene que cambiar su selector de vistas (`.view-tabs`) y su barra
inferior (`.bottombar`, `.status-*`) por `.ms-vistas` y `.ms-estado`, para que las tres se vean
iguales.

## Orden de trabajo

1. **TRAMA**: el paso a `.ms-vistas` y `.ms-estado` (Sonnet; pequeño).
2. **ORDEN**: la cabecera es lo que más falla (Sonnet).
3. **SET**: es la app en auditoría y la referencia de diseño; hay que cambiar con cuidado
   (Sonnet).

Cada chat hace un commit por pieza (cinta, cabecera y vistas, barra de estado), prueba en su
propio puerto y avisa al central, que lo revisa en el 4311. TRAMA, ORDEN y SET son archivos
distintos, así que pueden trabajar a la vez sin pisarse.
