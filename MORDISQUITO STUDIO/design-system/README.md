# design-system — diseño común de MORDISQUITO STUDIO

**Norma:** todas las apps comparten este diseño. La referencia es SET. Si una app necesita un
elemento común que no existe aquí, se propone en el chat central; no se inventa en el módulo.

## Archivos

- `tokens.css`: colores, tipografías, tamaños y medidas (variables CSS).
- `components.css`: cabecera, botones, paneles, pestañas, campos, estados vacíos y avisos
  (clases con prefijo `ms-`).
- `icons/mordisquito-slashes-red.png`: el «mordisco» de la marca.

Cada app los importa desde aquí, sin copiarlos:

```js
import "../../../design-system/tokens.css";
import "../../../design-system/components.css";
```

## Color (`colors/`)

| Token | Uso |
| --- | --- |
| `--papel` / `--papel-claro` / `--papel-hondo` | Fondo / menús y tarjetas / zonas hundidas |
| `--tinta` | Texto |
| `--mordisco` (#8b2e23) | Rojo de marca: botón principal, selección, acentos |
| `--piedra` | Texto apagado |
| `--linea` / `--linea-fina` | Bordes |
| `--control` | Fondo de campos y botones al pasar |
| `--etiqueta-rojo`, `-ocre`, `-verde`, `-azul`, `-violeta`, `-rosa`, `-turquesa`, `-gris` | Ocho colores de etiqueta para marcar por categorías (las tramas de TRAMA). Siempre con nombre o texto al lado: el color solo no basta para leerlo |

Modo oscuro: **no** de momento en la interfaz (decisión pendiente; SET no lo tiene). Única
excepción: el modo concentración de TRAMA, que oscurece solo la página para escribir.

## Tipografía (`typography/`)

- Títulos: **Cormorant Garamond** (400, 400 cursiva, 500, 600). Nombre de la app, estados
  vacíos y ayudas en cursiva.
- Interfaz: **Manrope** (400, 500, 600). Decidido por Juan el 03-11-2026: es la de SET; no usar Montserrat. Se cargan con `@fontsource`,
  solo el subconjunto latino en woff2 (ver `modules/SET/src/fonts.css`).
- Rótulos en mayúsculas espaciadas: `.ms-rotulo` («OBJETOS 01»).

## Estructura de pantalla (`components/`)

```text
┌ .ms-cabecera ────────────────────────────────────────────────────────────┐
│ MARCA                    │ CONTEXTO                     │ ACCIONES        │
│ SET + mordisco           │ Escenario 1                  │ secundarios     │
│ EDITOR DE PLANTAS …      │ En este navegador · 11:36    │ [Exportar PDF]  │
│ por El Mordisquito Films │ Guardar copia · ↶ ↷          │ (uno solo, rojo)│
├──────────────┬───────────┴──────────────────────────────┬───────────────┤
│ Panel izq.   │ Lienzo central                           │ PROPIEDADES   │
│ pestañas,    │                                          │ «Ningún …     │
│ buscador,    │                                          │ seleccionado» │
│ ayudas en    │                                          │               │
│ cursiva      │                                          │               │
└──────────────┴──────────────────────────────────────────┴───────────────┘
```

### Cinta (`.ms-cinta`), encima de la cabecera

Barra común de la suite, **plegada por defecto**: solo se ven los nombres. Un clic abre los grupos de
esa pestaña y otro clic la cierra, como en Word. Primera en usarla: TRAMA (01-12-2026). Ver
`docs/TRAMA-INTERFAZ.md`.

- **Pestañas comunes**, iguales en todas las apps y en este orden: Archivo · Edición · Ver ·
  [las de la app] · Ayuda. Llevan la clase `.comun`.
- **Pestañas de cada app**, en medio y separadas con `.ms-cinta-sep`:
  - TRAMA: Inicio, Insertar, Formato, Documento, Herramientas, Producción.
  - SET: Planta, Cámara, Continuidad…
  - ORDEN: Plan, Desglose, Presupuesto…
- **Sin botones muertos**: lo que aún no existe no sale.
- Cada app tiene su pequeño componente (el design-system es solo CSS) con este marcado:

```html
<nav class="ms-cinta">
  <div class="ms-cinta-pestanas" role="tablist">
    <button class="comun abierta" role="tab">Archivo</button> … <span class="ms-cinta-sep"></span> …
    <span class="ms-cinta-pista">Plegada: pulsa una pestaña para abrirla</span>   <!-- solo plegada -->
  </div>
  <div class="ms-cinta-grupos" role="tabpanel">                                 <!-- solo abierta -->
    <div class="ms-cinta-grupo">
      <div class="ms-cinta-botones"><button class="activo"><svg …/><span>Buscar</span></button> …</div>
      <div class="ms-cinta-nombre">Buscar</div>
    </div>
  </div>
</nav>
```

Para desplegables, `.ms-cinta-desplegable` (una `label` con su `span` y su `select`). Para un texto
breve, `.ms-cinta-nota`.

### Vistas (`.ms-vistas`) y barra de estado (`.ms-estado`)

- **Vistas**: en el centro de la cabecera, de 3 a 5 botones en mayúsculas; la activa va en tinta.
  Cambian lo que se ve en el lienzo y en los paneles, no abren ventanas.
- **Barra de estado**: abajo, 30 px. Tiene tres partes:
  - `.ms-estado-datos`: datos, con lo importante en negrita.
  - `.ms-estado-teclas`: ayuda de teclas en cursiva.
  - `.ms-estado-interruptores`: botones para ver u ocultar cosas y paneles (`.on` = visible).

## Logos (`icons/`)

Cada app: su nombre en Cormorant Garamond 600, mayúsculas, espaciado 0,105em, seguido del
mordisco rojo inclinado 3°. Debajo, «EDITOR DE …» (o lo que haga la app) y
«por El Mordisquito Films». Mismo esquema para TRAMA, ORDEN, etc.

## PDF

Todos los PDF llevan:

- **Cabecera**: título de la obra · productora · nombre del documento (p. ej. «Planta de
  cámara», «Orden del día»). Logo de la productora si existe (`work.logo`).
- **Pie**: dirección · fecha · página «n / N».
- Solo tinta, grises y el rojo de marca; todo debe leerse impreso en blanco y negro.
- Tipografías: las mismas que en pantalla.

Los datos de la obra salen siempre de `work` en el proyecto común.

## Estado de adopción

| App | Estado |
| --- | --- |
| SET | Adoptado: importa `tokens.css` (mantiene `font-size: medium` en `:root` porque fija cada tamaño). No usa `components.css`: las clases `ms-` salen de su propia estructura. PDF con cabecera y pie comunes; la hoja de planta conserva su columna derecha. Logo de la productora en la cabecera del guion técnico |
| ORDEN | Adoptado: solo tokens del design-system, cabecera `ms-` y cabecera y pie comunes en todos sus PDF |
| TRAMA | Adoptado: tokens, Manrope y Cormorant. El guion sigue en Courier y su PDF en formato estándar de guion |
