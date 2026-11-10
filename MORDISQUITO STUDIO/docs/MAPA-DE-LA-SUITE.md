# Mapa de la suite MORDISQUITO STUDIO

Estado a 10-11-2026, según el código del repositorio (no según los planes). Todo está en git
local (rama master), sin subir.

## La idea en una frase

Un proyecto en el centro, varias puertas. Hay un solo formato de proyecto (contrato común
v2, `core/shared-data/studioProject.js`). Cada app es una puerta a ese proyecto: puede
abrirse sola, y por debajo crea un proyecto sencillo con el mismo formato.

Objetivo final: una **aplicación de escritorio**, con apps sueltas y una **Suite** que se abre
por proyectos. Lo que hace una app lo pueden leer las demás.

## Las apps

| App | Qué hace | Estado real | Qué datos posee |
| --- | --- | --- | --- |
| **SET** | Plantas de cámara por escena; lista de planos que será el guion técnico; PDF | La más avanzada (0.2.0-beta.1). Lista para la prueba con usuarios: ejemplo «La cena», guardar en archivo, altura y angulación, eje de 180°, giro de objetos y personajes, PDF en gris. **Pendiente:** guion técnico con tiempos por plano, importar `tokens.css`, cabecera y pie comunes del PDF | Planos (`shots`, con todos los campos del guion técnico); escenarios y plantas en `modules.SET` |
| **ORDEN** | Plan de rodaje en tiras (vertical y horizontal), orden del día, desglose por escena, producción (equipo, reparto, calendario de actores) | Funciona (0.1.0), con deshacer y PDF. Usa el diseño común del todo y el almacén común de proyectos. Puede empezar sin guion. Ya sugiere el tiempo de cada escena con los tiempos de SET, en cuanto SET los tenga | Jornadas, orden y partes de escena en `modules.ORDEN`; reparto y equipo (`people`); dirección, tipo, contacto y permisos de las localizaciones |
| **TRAMA** | Escribir guion en formato profesional | Funciona (0.1.0), parado desde el 29-10. Exporta el proyecto v2. No usa aún el diseño común | Secuencias, escenas (con día de ficción, octavos y páginas), personajes, localizaciones; el guion en `modules.TRAMA` |
| **CORTE** | Desglose de guion | **En espera**: el desglose vive dentro de ORDEN | — |
| **ENCUADRE** | Composición, paletas y, más adelante, storyboard (una imagen por plano de SET) | Solo carpeta | Por definir |
| **RACCORD** | Continuidad | Solo carpeta | Por definir |
| **MOTOR** | Plan de producción y diagrama de producción (fases y semanas) | Solo carpeta | Por definir |
| **FONDO** | Financiación y presupuesto | Solo carpeta | Por definir |

## Piezas comunes (chat central)

| Pieza | Estado |
| --- | --- |
| **Contrato v2** (`core/shared-data/studioProject.js`) | Al día, con pruebas (`npm test` en `core/`). Dueño de cada dato, campos sueltos con dueño propio (`FIELD_OWNERSHIP`), campos que se pueden rellenar y corregir mientras el dueño no los mande (`FILLABLE` + `filledBy`), reparto y equipo (`people`), logo de la obra |
| **Almacén de proyectos** (`core/shared-data/projectStore.js`) | Guarda proyectos v2 en el navegador. Lo usa ORDEN |
| **Diseño común** (`design-system/`) | `tokens.css` y `components.css` sacados de SET. Manrope + Cormorant Garamond. ORDEN lo usa del todo; SET es la referencia pero aún no importa el archivo; TRAMA, pendiente |
| **Lanzador** (`launcher/`) | Prototipo **congelado**: proyectos y puertas a TRAMA, SET y ORDEN |
| **Normas** (`CLAUDE.md`) | Un chat por app, vocabulario (escena, secuencia, INT/EXT continua), diseño común, datos comunes |
| **Web** (`web_mordisquito_studio/`) | Página estática, sin cambios |

## Cómo se conectan

```text
                 ┌──────────────── proyecto v2 ────────────────┐
TRAMA ──escribe──▶ secuencias · escenas · personajes · localizaciones
SET   ──escribe──▶ planos y guion técnico (tiempos) · modules.SET (plantas)
ORDEN ──escribe──▶ modules.ORDEN (jornadas) · people · datos de localizaciones
                 └─────────────────────────────────────────────┘
   SET ──tiempos de los planos──▶ ORDEN sugiere el tiempo de cada escena
   Todas leen lo de las demás; cada una solo escribe lo suyo.
```

## Decisiones tomadas

- 29-10: tras el estudio de mercado, **SET es la puerta de entrada**; el lanzador se congela.
- 03-11: diseño común con SET de referencia; letra **Manrope**; datos de ORDEN en el contrato.
- 03-11: INT/EXT es una sola escena; si se rueda en dos sitios o jornadas, se reparte en partes.
- 03-11: las apps **sugieren** tiempos; la persona decide.
- 04-11: el **guion técnico vive en SET**; CORTE en espera; storyboard, más adelante en ENCUADRE.

## Hecho entre el 05 y el 10-11-2026

- Archivo de proyecto **`.mordi`**: lo abren y guardan SET, ORDEN y TRAMA; cada app cambia solo
  lo suyo (`mergeOwnModule` en core).
- **SET**: guion técnico (planos con tiempos en `shots`), personajes de la planta en
  `characters`, diseño común y cabecera y pie de PDF.
- **ORDEN**: sugiere el tiempo de cada escena con los planos de SET (sin tiempo no es 0); ve los
  personajes de SET en tira, orden del día y calendario de actores.
- **TRAMA**: abre y guarda `.mordi`, importa `.fdx` (Final Draft, Celtx) y `.fountain`, códigos
  ESC. 3B, día de ficción y páginas, Escaleta y diseño común.

## Lo que falta (en orden)

1. **Prueba de Juan** con la ventana real de archivos: el mismo `.mordi` en SET → ORDEN → TRAMA.
2. **SET**: logo de la productora en el PDF.
3. **Prueba con usuarios** de SET (profesores y alumnos), según el estudio de mercado.
4. **App de escritorio**: empaquetar las apps con las funciones de `projectFile.js`.
5. Después, según el uso real: ENCUADRE, RACCORD, MOTOR, FONDO; usuarios, versiones y nube
   (ver `ARCHIVO-DE-PROYECTO.md`).

## Huecos abiertos

- **BIBLIA** (fichas de personaje) aparece en el contrato pero no tiene app. Decidir si es
  una app o parte de TRAMA.
- SET y ORDEN aún no comparten un proyecto de forma cómoda: hoy se pasa exportando el
  archivo. Se resuelve con el punto 3.
- Fuente del estudio de mercado: documento del 29-10-2026 (en Descargas de Juan).

Antes de empezar cada app nueva: añadir sus datos al contrato (chat central) y abrirle su
propio chat con este mapa y el README del contrato.
