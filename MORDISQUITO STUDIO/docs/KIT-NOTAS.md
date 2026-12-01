# Notas de KIT Scenarist para TRAMA

El chat central manejó KIT Scenarist (versión de escritorio clásica, en español) en el ordenador
de Juan el 01-12-2026. Creó un proyecto de pruebas propio («Pruebas Claude - La cena», guardado en
`El Mordisquito Films\pruebas-starc\`) importando el `.fdx` que exporta TRAMA, sin tocar los
proyectos de Juan. Complementa `STARC-NOTAS.md` (STARC es el sucesor de KIT, del mismo equipo) y
`TRAMA-INTERFAZ.md`.

## Fallo encontrado en TRAMA (prioridad alta)

**TRAMA guarda sus datos internos en el título de la escena del `.fdx`.** Exporta
`<SceneProperties Title="TRAMA: día=1; secuencia=La cena"/>`
(`modules/TRAMA/src/exporters/fdxExporter.js`, línea 33). Otros programas usan ese campo como
**nombre de la escena**, así que KIT pone en cada tarjeta «1. TRAMA: DÍA=1; SECUENCIA=LA CENA» y en
el panel de descripción «Descripción de: TRAMA: DÍA=1…». En Final Draft sale igual en el
navegador y en el Beat Board.

→ En el `Title` debe ir el **título legible** de la escena (cuando exista) o nada. El día de ficción
y la secuencia tienen que viajar en otro sitio que los demás programas no enseñen. TRAMA debe
seguir leyendo los `.fdx` antiguos con el formato actual.

**Arreglado el 01-12-2026** (TRAMA, commit c1fedbc): los datos propios van en el atributo
`TramaData` y no se escribe `Title`. Comprobado en KIT: las tarjetas ya se llaman «1. INT. SALÓN -
NOCHE», etc. Cuando exista el título legible de la escena (acción pendiente), irá en `Title`.

## Lo que hace bien

1. **Barra lateral de módulos** a la izquierda, con icono y nombre: Empezar · Investigación ·
   Tarjetas · Guion · Estadísticas · Herramientas · Preferencias. Es la misma idea de «vistas» que
   proponemos (Historia · Tarjetas · Guion · Revisar · Desglose), con los nombres siempre visibles.
2. **Investigación** es un árbol: Guion (título de la obra, frase gancho, sinopsis, versiones) ·
   Personajes · Localizaciones · Documentos, con «+» y papelera arriba. La ficha del personaje es
   corta: nombre, nombre real (el actor) y descripción con formato.
3. **Lista de escenas** (vista Guion):
   - «Escenas: 3» arriba, con «+» y papelera.
   - Cada fila con número, encabezado en negrita, **duración entre paréntesis a la derecha**
     «(0:12)» y la primera línea de acción debajo.
   - Debajo se pueden **apilar paneles** desde un menú: Descripción de la escena, Marcadores,
     Borrador y Diccionarios. Cada panel se abre o se cierra sin cambiar de pantalla.
4. **Duración arriba a la derecha**: «Duración: 0:03 | 0:25», que es dónde está el cursor y el
   total. Es la versión más sencilla de la regla de tiempo y siempre está a la vista.
5. **Columna de tipos de bloque con atajo numérico** a la derecha de la página. Es la más clara
   que hemos visto:
   - ↑ Previo.
   - 0 Título de escena.
   - 1 Personajes en escena.
   - 2 Acción.
   - 3 Personaje.
   - 4 Diálogo.
   - 5 Paréntesis.
   - 6 Plano.
   - 7 Transición.
   - 8 Texto no imprimible.
   - 9 Letras.
   - ↓ Siguiente.

   El bloque actual queda resaltado. El selector de arriba añade **Carpeta**, que agrupa escenas,
   como nuestras secuencias.
6. **Buscar y reemplazar fijo abajo**, siempre visible, con un desplegable de alcance («En todo el
   documento») y los botones Reemplazar y Todo.
7. **Modo revisión (lápiz)**: la barra suma color de texto, subrayador, comentario, «hecho» (✓) y
   borrar. La página se aparta a la izquierda para dejar una **columna de comentarios** al lado.
   Es lo mismo que ya hacen nuestras notas en el margen.
8. **Tarjetas sobre un corcho**: el título de la escena y el texto. Barra con añadir, borrar,
   disposición, buscar, guardar e imprimir.
9. **Estadísticas** en dos grupos:
   - **Informes**: resumen, por escena, por localización, por personaje y diálogos de cada
     personaje. El de escena muestra quién sale y cuántas veces habla, con página, número de
     personajes y duración, y se puede ordenar.
   - **Gráficos**:
     - **«Estructura de la historia»**: líneas a lo largo de la película para la duración de la
       escena, de la acción y del diálogo, el número de personajes y el número de réplicas. Se ve
       el **ritmo** de un vistazo.
     - **«Actividades del personaje»**: en qué momentos sale cada uno.
10. **Herramientas**: restaurar el guion desde una **copia de seguridad automática** y comparar
    versiones.
11. **Versiones con nombre** en el título de la ventana («Borrador final [en local]») y «Empezar
    nueva versión…» en el menú.
12. **Crear proyecto ya importando** un `.fdx` (opción «Avanzado»), y se elige la carpeta.

## Lo que no copiaríamos

- La interfaz oscura y apretada, con letra pequeña y poco contraste: cuesta leerla.
- La ficha de personaje es muy pobre comparada con la de STARC.
- Algunos menús están medio en inglés («Lock scenes numbers»).
- Los paneles apilados bajo la lista se hacen pequeños enseguida.

## Acciones para TRAMA (se suman a `STARC-NOTAS.md` y `TRAMA-INTERFAZ.md`)

| Prioridad | Acción | Origen |
| --- | --- | --- |
| ~~Alta (fallo)~~ **Hecho** | `.fdx`: no poner «TRAMA: día=…; secuencia=…» en el título de la escena. Poner el título legible o nada, llevar los datos propios a otro sitio y seguir leyendo los `.fdx` antiguos | KIT (lo destapó) |
| Alta | Columna de tipos de bloque con **atajo numérico** (0-9), el bloque actual resaltado y ↑/↓ para el bloque anterior y el siguiente | KIT, STARC |
| Alta | Duración siempre visible: «posición actual \| total», en la barra de estado | KIT |
| Media | Gráfico de ritmo: duración de cada escena, acción frente a diálogo y personajes a lo largo del guion (en Informes) | KIT |
| Media | Gráfico de presencia de cada personaje a lo largo del guion | KIT |
| Media | Buscar y reemplazar con alcance (todo, escena actual, selección) | KIT |
| Baja | Copias de seguridad automáticas con «restaurar» (ya hay versiones; falta la copia sin pedirla) | KIT |

Proyecto de pruebas creado en KIT: `El Mordisquito Films\pruebas-starc\Pruebas Claude - La cena.kitsp`.
Se puede borrar cuando Juan quiera.
