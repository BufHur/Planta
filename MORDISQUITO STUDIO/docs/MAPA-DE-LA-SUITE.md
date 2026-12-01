# Mapa de la suite MORDISQUITO STUDIO

Estado a 01-12-2026, según el código del repositorio (no según los planes). Todo está en git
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
| **SET** | Plantas de cámara por escena y guion técnico; PDF | La más avanzada (0.2.0-beta.1, 117 pruebas). Ejemplo «La cena», archivo `.mordi`, guion técnico con tiempos (`shots`), personajes de la planta en el contrato, diseño común, PDF con cabecera, pie y logo, herramienta Texto con tres fuentes. **En auditoría.** Pendiente: modo incrustado en la aplicación única | Planos (`shots`); escenarios y plantas en `modules.SET`; personajes provisionales |
| **ORDEN** | Plan de rodaje en tiras (vertical y horizontal), orden del día, desglose por escena, producción (equipo, reparto, calendario de actores) | Funciona (36 pruebas), con deshacer y PDF. Diseño común, archivo `.mordi` y modo incrustado (sección «Plan de rodaje»). Sugiere el tiempo de cada escena con los planos de SET | Jornadas, orden y partes de escena en `modules.ORDEN`; reparto y equipo (`people`); dirección, tipo, contacto y permisos de las localizaciones |
| **TRAMA** | Escribir guion en formato profesional; escaleta; fichas de personaje | Funciona (0.2.0, 28 pruebas). Escritura fluida con autocompletar, páginas estándar con (MÁS)/(CONT.), portada, ESC. 3B y secuencias, ejemplo «La cena», importa y exporta `.fdx` y `.fountain`, archivo `.mordi`, diseño común y modo incrustado (sección «Guion»). Desde el 30-11: buscar y reemplazar, notas, informes, voz de cada personaje y modo concentración (fase 1 de `TRAMA-MEJORAS.md`); notas escritas en el margen de la página; pestaña Historia (idea, logline, sinopsis, tratamiento), tarjetas que mueven las escenas y tramas con color (fase 2, `TRAMA-FASE-2.md`); versiones del guion y comparar, modo revisión y marca de agua (fase 3, `TRAMA-FASE-3.md`); estructura en actos, línea de tiempo de la historia y mapa de relaciones (fase 4, `TRAMA-FASE-4.md`); etiquetar el guion para el desglose de ORDEN (`ETIQUETAS-DESGLOSE.md`). El 01-12, **pantalla nueva** según la maqueta `docs/maquetas/trama/` (`TRAMA-INTERFAZ.md`, con ideas de `STARC-NOTAS.md` y `KIT-NOTAS.md`): cinta plegada, cinco vistas (Historia · Tarjetas · Guion · Revisar · Desglose), mapa del guion en carriles, título corto de escena, esquema en la página, nota entre líneas, bloques Letra y Personajes en escena, notas con autor y tipo, ficha con arco; tarjetas en columnas por acto | Secuencias, escenas (día de ficción, octavos y páginas), personajes, localizaciones; el guion en `modules.TRAMA`; fichas en `modules.BIBLIA` |
| **CORTE** | Desglose de guion | **Dentro de ORDEN** (decidido): no será app aparte | — |
| **ENCUADRE** | Composición, paletas y, más adelante, storyboard (una imagen por plano de SET) | Solo carpeta | Por definir |
| **RACCORD** | Continuidad | **Dentro de SET** como pestaña «Continuidad» (decidido el 24-11; ver `RACCORD-EN-SET.md`) | En `modules.SET.continuity` |
| **MOTOR** | Plan de producción y diagrama de producción (fases y semanas) | Solo carpeta | Por definir |
| **FONDO** | Presupuesto y financiación | **Dentro de ORDEN** como pestaña «Presupuesto» (decidido el 24-11; ver `FONDO-EN-ORDEN.md`). Hecho: partidas, líneas automáticas, financiación, PDF y hoja de cálculo, y vista «modelo ICAA» con el modelo oficial 2025 (`docs/icaa/`) | En `modules.ORDEN.budget` |

## Piezas comunes (chat central)

| Pieza | Estado |
| --- | --- |
| **Contrato v2** (`core/shared-data/studioProject.js`) | Al día, con pruebas (`npm test` en `core/`). Las escenas tienen título corto (`title`, 01-12). Dueño de cada dato, campos sueltos con dueño propio (`FIELD_OWNERSHIP`), campos que se pueden rellenar y corregir mientras el dueño no los mande (`FILLABLE` + `filledBy`), reparto y equipo (`people`), logo de la obra |
| **Almacén de proyectos** (`core/shared-data/projectStore.js`) | Guarda proyectos v2 en el navegador. Lo usan la aplicación única, ORDEN y TRAMA |
| **Diseño común** (`design-system/`) | `tokens.css` y `components.css` sacados de SET. Manrope + Cormorant Garamond. Lo usan SET, ORDEN y TRAMA. Desde el 01-12, la **cinta común** (`.ms-cinta`): Archivo · Edición · Ver · [pestañas de la app] · Ayuda, plegada por defecto (TRAMA la usa; SET y ORDEN, pendiente) |
| **Aplicación única** (`launcher/`) | Prototipo: proyectos y secciones Guion · Planta · Plan de rodaje, con acuerdo de guardado. Ver `APLICACION-UNICA.md` |
| **Normas** (`CLAUDE.md`) | Un chat por app, vocabulario, diseño común, datos comunes, dirección del proyecto, modelo recomendado y pruebas en el navegador |
| **Web** (`web_mordisquito_studio/`) | Página estática, sin cambios |

## Pantalla común (01-12-2026)

TRAMA, SET y ORDEN tienen la misma pantalla (`SUITE-PANTALLA.md`). De arriba abajo:

- Cinta plegada: Archivo · Edición · Ver · [pestañas de la app] · Ayuda.
- Cabecera con las vistas en el centro, Guardar y un solo botón rojo de exportar.
- Paneles que se pliegan.
- Barra de estado.

Dentro de la aplicación única, cada app quita su marca y su Guardar.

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
  `characters`, diseño común y cabecera y pie de PDF con el logo de la productora.
- **ORDEN**: sugiere el tiempo de cada escena con los planos de SET (sin tiempo no es 0); ve los
  personajes de SET en tira, orden del día y calendario de actores.
- **TRAMA**: abre y guarda `.mordi`, importa `.fdx` (Final Draft, Celtx) y `.fountain`, códigos
  ESC. 3B, día de ficción y páginas, Escaleta y diseño común.

## Auditoría del 11-11-2026 y estado a 12-11

Tres auditorías (mañana, tarde y noche) en `docs/auditoria/`. Se han cerrado todos los fallos graves (B1-B10, N1-N3, X1-X3) y los de la noche (X4-X15, salvo detalles). Pruebas: core 35, TRAMA 37, ORDEN 39, SET 127. Las tres secciones de la aplicación única (Guion · Planta · Plan de rodaje) abren el mismo proyecto y guardan sin pisarse.

## Lo que falta (en orden)

1. **Prueba de Juan** en Chrome con la ventana real de archivos: abrir un `.mordi`, recargar (F5) y guardar.
2. **Prueba guiada con usuarios** (profesores y alumnos) con el ejemplo «La cena», según el estudio de mercado.
3. **App de escritorio**: empaquetar la aplicación única (Tauri) con doble clic en `.mordi`.
4. Mejoras menores: diálogo doble a dos columnas en TRAMA. (Hecho el 12-11: «Posibles personajes» en TRAMA y el ejemplo común «La cena» en `examples/`, con botón en la aplicación única.)
5. Después, según el uso real: ENCUADRE, RACCORD, MOTOR, FONDO; usuarios, versiones y nube (ver `ARCHIVO-DE-PROYECTO.md`).

## Huecos abiertos

- **BIBLIA** (fichas de personaje) aparece en el contrato pero no tiene app. Decidir si es
  una app o parte de TRAMA.
- SET y ORDEN aún no comparten un proyecto de forma cómoda: hoy se pasa exportando el
  archivo. Se resuelve con el punto 3.
- Fuente del estudio de mercado: documento del 29-10-2026 (en Descargas de Juan).

Antes de empezar cada app nueva: añadir sus datos al contrato (chat central) y abrirle su
propio chat con este mapa y el README del contrato.
