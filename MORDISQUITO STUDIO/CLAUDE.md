# MORDISQUITO STUDIO — instrucciones para Claude

Plataforma modular de herramientas audiovisuales de El Mordisquito Films.
Ver `README.md` y `docs/architecture.md` para la estructura completa.

## Un chat por aplicacion

El trabajo se organiza en chats separados. Cada chat se ocupa solo de su ambito
y no salta a otros modulos salvo que se le pida expresamente.

| Chat | Carpeta de trabajo | Ambito |
|---|---|---|
| MORDISQUITO STUDIO (central) | `MORDISQUITO STUDIO/` | `core/`, contrato `core/shared-data/studioProject.js`, flujo de datos entre modulos, arquitectura, `design-system/`, `docs/`, launcher y web |
| SET | `modules/SET/` | Plantas de camara, guion tecnico y continuidad (antes RACCORD) |
| TRAMA | `modules/TRAMA/` | Escritura de guion |
| ORDEN | `modules/ORDEN/` | Plan de rodaje, desglose (antes CORTE) y presupuesto (antes FONDO) |
| ENCUADRE, MOTOR | `modules/<APP>/` | Cada uno en su propio chat cuando se desarrolle |

## Reglas

- Si estas en el chat de un modulo, trabaja solo dentro de ese modulo. Si algo
  requiere cambiar `core/` o afecta a otro modulo, dilo y propon llevarlo al
  chat central en lugar de hacerlo tu.
- Las decisiones que afectan a varios modulos (contrato de datos, escenas,
  personajes, localizaciones, identidad visual) se toman en el chat central;
  despues cada chat de modulo las implementa.
- La ubicacion oficial de cada modulo es `modules/<APP>/`. Las copias fuera de
  `MORDISQUITO STUDIO/modules/` son legado o respaldo.

## Vocabulario de guion

- **Escena**: todo lo que ocurre en un mismo espacio y un tiempo continuo.
- **Secuencia**: bloque de unidad dramatica; puede abarcar varias escenas (y
  varios escenarios) o coincidir con una sola escena.
- No usar "escena" y "secuencia" como sinonimos ni en la interfaz ni en los datos.
  SET crea una planta de camara por escena; el escenario es el espacio que
  comparten varias plantas.
- Una escena INT/EXT es una sola escena continua, sin corte. Si hay que rodarla en
  dos sitios o jornadas, se reparte en partes (1/2, 2/2) de la misma escena, nunca
  en escenas nuevas.

## Diseño común

- Todas las apps usan `design-system/` (`tokens.css` y `components.css`, importados,
  no copiados). La referencia visual es SET: cabecera de tres zonas (marca ·
  contexto · acciones), panel izquierdo con pestañas, lienzo, panel «Propiedades»,
  un único botón principal rojo para exportar, y PDF con cabecera y pie comunes.
  Ver `design-system/README.md`.
- Si una app necesita un elemento común que no existe, se propone en el chat
  central; no se inventa dentro del módulo.

## Datos comunes

- El contrato es `core/shared-data/studioProject.js` (ver su README). Antes de
  guardar un dato aparte en `modules.<APP>`, comprobar si ya tiene sitio en el
  contrato (escenas, localizaciones, reparto y equipo en `people`, datos de la obra
  en `work`).

## Dirección del proyecto

- El chat central («★ Central (plataforma)») dirige el proyecto: fija prioridades, reparte
  tareas a los chats de cada app, revisa lo que entregan y mantiene al día
  `docs/MAPA-DE-LA-SUITE.md`. Juan decide el producto; el central decide lo técnico y se lo
  explica sin jerga.
- Los chats de app avisan al central al terminar cada tarea (commit, qué se probó, qué queda)
  y le piden a él cualquier cambio en `core/`, `design-system/` o en otra app.
- El chat de AUDITORÍA solo revisa y escribe informes en `docs/auditoria/`; el central
  convierte sus hallazgos en tareas.
- Solo Juan decide: precios, nombres, qué se publica, subir a internet (push) y borrar cosas.
- El rumbo vive en los documentos (este archivo, el mapa, el contrato y el design-system),
  no en un modelo concreto: cualquier modelo que lleve el chat central parte de ellos.

## Modelo recomendado

- Base diaria en los chats de app: Sonnet (esfuerzo medio). Chat central y AUDITORÍA: Opus.
- **Cada vez que Juan pida algo**, antes de empezar, el chat dice en una línea qué modelo
  le basta para hacerlo bien, aunque sea más barato que el actual. Si el actual es el
  adecuado, lo dice también («Con Sonnet basta»). Guía:
  - **Haiku**: tareas mecánicas y claras — corregir textos, renombrar, actualizar el
    mapa o un README, buscar algo, cambios pequeños en un solo archivo ya conocido.
  - **Sonnet**: el trabajo normal de programar — pantallas, fallos acotados, PDF,
    cambios dentro de una sola app.
  - **Opus**: cambios en el contrato, en `core/`, en `design-system/` o en varias apps;
    diseño de una app nueva; un fallo que no se resuelve en dos intentos.
  - **Fable**: solo si Juan lo pide (auditoría antes de publicar, decisión muy importante).
- Recomendar bajar de modelo cuando la tarea lo permita es tan importante como
  recomendar subir: el objetivo es gastar lo justo sin perder calidad.
- Si a mitad de tarea se atasca o la tarea crece, lo dice y propone subir de modelo.
- La recomendación es solo un aviso: el cambio de modelo lo hace Juan en el selector.
- El chat central **no puede cambiar el modelo de otro chat**: solo Juan, en el selector de
  cada chat. Por eso, antes de pasar una tarea a un chat de app, el central dice **a qué chat**
  se refiere y **qué modelo recomienda para esa tarea**, y **espera a que Juan confirme el
  cambio** (o diga «mándala igual») antes de enviarla. Nunca se manda la tarea y se recomienda
  el modelo después.

## Pruebas en el navegador

- Nunca probar en la pestaña ni en el puerto donde Juan tiene abierta una app: puede tener
  trabajo sin guardar. Cada chat abre su propio servidor y su propia pestaña, y no abre
  ejemplos ni proyectos encima de lo que haya. Si duda de qué pestaña es de Juan, no la toca.
- El puerto 4300 es el de Juan (`ABRIR-STUDIO.bat`): ahí vive su lista de proyectos. Para
  probar la aplicación única, la configuración «lanzador-pruebas» (puerto 4311). Al arrancar
  Vite, siempre `--no-open`.
