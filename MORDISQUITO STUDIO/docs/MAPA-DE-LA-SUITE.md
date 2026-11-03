# Mapa de la suite MORDISQUITO STUDIO

Estado a 29-10-2026, según el código del repositorio (no según los planes).

## La idea en una frase

Un proyecto en el centro, varias puertas. Hay un solo archivo de proyecto (contrato común
v2, `core/shared-data/studioProject.js`). Cada app es una puerta a ese proyecto: puede
abrirse sola, y por debajo crea un proyecto sencillo con el mismo formato.

## Los módulos

| Módulo | Qué hace | Estado real | Qué datos posee (OWNERSHIP v2) |
| --- | --- | --- | --- |
| **TRAMA** | Escribir guion en formato profesional | Funciona (v0.1.0). Exporta el proyecto v2 desde el botón «Studio» (`src/studioExport.js`) | Secuencias, escenas, personajes, localizaciones, episodios; el guion en `modules.TRAMA` |
| **SET** | Plantas de cámara por escena y guion técnico (lista de planos), con PDF | La más avanzada (v0.2.0-beta.1, con pruebas). Usa el v2: escenarios con varias escenas, escenas provisionales sin guion | Planos (`shots`); escenarios dibujados y plantas en `modules.SET` |
| **ORDEN** | Plan de rodaje en tiras, orden del día, desglose por escena y calendario de actores | Funciona, con PDF y el diseño común. Puede empezar sin guion | Días y orden de rodaje y partes de escena en `modules.ORDEN`; reparto y equipo (`people`); dirección, tipo, contacto y permisos de localizaciones |
| **CORTE** | En espera. El desglose de guion vive de momento dentro de ORDEN | Solo carpeta con README | — |
| **RACCORD** | Continuidad entre planos y escenas | Solo carpeta con README | Aún sin definir |
| **MOTOR** | Plan de producción | Solo carpeta con README | Aún sin definir |
| **FONDO** | Financiación y presupuesto | Solo carpeta con README | Aún sin definir |
| **ENCUADRE** | Composición visual, paletas y, más adelante, storyboard (una imagen por plano; los planos siguen siendo de SET) | Solo carpeta con README | Aún sin definir |

Otras piezas:

- **core/**: el contrato v2 con sus pruebas (`npm test` en `core/`, todas pasan). Las
  carpetas `project/`, `scenes/`, `characters/`, `locations/`, `assets/` son solo README.
- **design-system/**: solo README (colores, tipografía, iconos, componentes vacíos).
- **web_mordisquito_studio/**: una página web estática (`index.html`).
- **BIBLIA** (fichas de personaje) aparece en el contrato como dueña de `modules.BIBLIA`,
  pero no tiene carpeta en `modules/`. Hay que decidir si es un módulo propio o parte de TRAMA.

## Cómo se conectan

```text
                 ┌──────────── proyecto v2 (un archivo) ────────────┐
TRAMA ──escribe──▶ secuencias · escenas · personajes · localizaciones │
SET   ──escribe──▶ planos · modules.SET (escenarios y plantas)        │
ORDEN ──escribe──▶ modules.ORDEN (días, orden de rodaje)              │
RACCORD ─escribe─▶ notas de continuidad por plano/escena (por definir)│
MOTOR / FONDO ───▶ producción y presupuesto (por definir)             │
                 └───────────────────────────────────────────────────┘
        Todas leen lo de las demás; cada una solo escribe lo suyo.
```

Reglas que ya cumple el contrato: ids estables que no cambian al renombrar; cada dato
tiene un dueño; una app que no es dueña solo crea datos «provisionales» (p. ej. SET sin
guion), y el dueño los adopta después; lo que desaparece se marca, no se borra.

## Huecos detectados

1. Aún no hay forma de pasar el proyecto de una app a otra salvo exportar/importar el JSON
   a mano. Falta el **lanzador** (ver abajo) o, como mínimo, que SET importe el JSON de TRAMA.
2. `docs/architecture.md` y `docs/modules.md` están desfasados (hablan de placeholders sin
   el contrato v2 al detalle). Este mapa los sustituye como referencia general.
3. BIBLIA sin carpeta (ver arriba).
4. El design-system está vacío: cada app tiene hoy su propio estilo.

## Orden de desarrollo (decidido el 29-10-2026, tras el estudio de mercado)

1. **Terminar SET del todo.** Es la puerta de entrada. Antes de lanzar: proyecto de ejemplo,
   español claro, deshacer, guardar en archivo y recuperar sin pérdidas, PDF legible con
   leyenda y lista de planos. (Chat de SET.)
2. **Archivo de proyecto** en el ordenador (no solo en el navegador), con el formato v2.
   Lo necesita SET para guardar con confianza y la futura app de escritorio. (Este chat.)
3. **Importar guiones** de otras herramientas (.fdx de Final Draft/Celtx, .fountain) para no
   obligar a escribir en TRAMA.
4. **ORDEN**: pasar escenas y planos de SET al plan de rodaje (`scenesByLocation` ya existe).
Decisiones del 04-11-2026: el guion técnico es la evolución de la lista de planos de SET
(campos en `shots`); ORDEN sugiere el tiempo de cada escena sumando los de sus planos; el
desglose se queda en ORDEN y CORTE pasa a espera.

5. **TRAMA**, **CORTE** (en espera), **RACCORD**, **MOTOR**, **FONDO**, **ENCUADRE**: solo cuando el uso
   real lo pida.

El **lanzador** (`launcher/`) queda congelado como prototipo hasta que dos apps aporten valor
juntas. Fuente: estudio de mercado de 29-10-2026 (en Descargas de Juan).

Antes de empezar cada app nueva: añadir sus datos a la tabla OWNERSHIP del contrato
(este chat) y luego abrirle su propio chat.
