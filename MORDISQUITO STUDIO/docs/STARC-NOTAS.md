# Notas de STARC (Story Architect) para TRAMA

El chat central manejó STARC 0.8 en el ordenador de Juan el 01-12-2026, con «La cena» importada
desde un `.fdx` de TRAMA en una historia de pruebas propia («Pruebas Claude - La cena»), sin tocar
el proyecto de Juan. Complementa `TRAMA-INTERFAZ.md`.

**Modelo de negocio:** gratis para escribir. Tarjetas, línea de tiempo, desglose, relaciones,
estadísticas avanzadas, ficha completa del personaje, mapas mentales, mundos y galerías se ven en
**solo lectura** y piden la versión de pago CREATOR. En MORDISQUITO todo eso es gratis: es una
ventaja que hay que contar.

## Lo que hace bien (y TRAMA debería copiar)

1. **El proyecto es un árbol de documentos**, a la izquierda, como la carpeta de Scrivener:
   - Proyecto.
   - Personajes, desplegable con cada personaje.
   - Localizaciones.
   - El guion, con sus documentos colgando: Página de título, Sinopsis, Tratamiento, Guion y
     Estadísticas.
   - Papelera.
   - «Añadir documento» abajo.

   Cada documento del guion se puede activar o desactivar con una casilla.
   → Para TRAMA: la vista «Historia» puede ser este árbol en vez de pestañas sueltas.
2. **Tipos de historia** al crear: Guion, Historieta, Podcast, Guion teatral, Novela. «Dividir en
   episodios» para series.
3. **Lista de escenas**: número, encabezado, **duración a la derecha** (0:33) y la primera línea
   debajo. Lleva un **contador de comentarios** con icono de lápiz en la escena que tiene notas y
   la **duración total** abajo («Duración: 1:07»). Es la mejor que hemos visto.
4. **Regla de tiempo abajo**, siempre visible (0:00 … 1:07), con la posición actual marcada. Es
   su versión del Story Map. → En TRAMA, la regla de los carriles puede ir en minutos o en
   páginas, a elegir.
5. **Barra flotante sobre la página**, centrada y pequeña:
   - Deshacer, rehacer, mostrar el panel.
   - **Selector del tipo de bloque**.
   - Formato, buscar, modo revisión, IA, concentración y «⋮».

   Nada más: la página queda limpia.
6. **Panel derecho «Formato»** con los tipos de bloque como botones grandes y la casilla
   **«Mostrar atajos»**, que pone el atajo al lado de cada uno. Tipos que TRAMA no tiene:
   - **Acto** y **Secuencia** (como Final Draft 13).
   - **Nota entre líneas**: texto que no se imprime.
   - **Personajes en escena**: la lista de quién sale, debajo del encabezado.
   - **Letra**, para canciones.
   - **Texto sin formato**.
7. **Modo revisión (lápiz)**:
   - Una mini barra vertical junto a la página: comentario, color de texto, subrayador y color
     elegido.
   - Comentarios en el panel derecho con **autor, avatar y fecha**, ✓ para resolver y papelera.
   - El texto comentado se resalta en el color elegido.
8. **Parámetros de la escena** (panel derecho):
   - **Título legible** distinto del encabezado («Lucía espera» frente a «INT. SALÓN - NOCHE»).
   - Descripción por puntos («cada línea es un punto»).
   - **Día dramático**.
   - Numeración automática.
   - **Etiquetas**.

   → El título legible es lo que necesitan los carriles y las tarjetas.
9. **Tarjetas, línea de tiempo y desglose** son **vistas del mismo guion**: cuatro iconos arriba
   a la izquierda (texto, tarjetas, línea de tiempo, desglose) y «Go back to text». Las vistas
   llegan **bloqueadas** («Unlock cards») para no mover nada sin querer.
10. **Desglose**:
    - Panel izquierdo con pestañas **Escenas · Personajes · Localizaciones · Elementos**.
    - Cada categoría con **icono y franja de color**.
    - La figuración se divide en atmósfera, silente y especial.
    - Hay categorías de cámara, música, sonido y encargado de animales.
11. **Ficha del personaje pensada para el arco**:
    - Rol en la historia, edad, género, descripción en una línea y extensa, **dreamcast**.
    - **Meta a corto y largo plazo, creencias iniciales y cambiadas, «¿qué lo lleva a cambiar?»,
      primera aparición, participación en la trama, conflicto y momento más decisivo.**
    - Datos personales.
    - Color del personaje.
12. **Tratamiento unido al guion**: tiene los mismos encabezados de escena y debajo se escribe lo
    que pasa. Una escena nueva aparece en los dos.
13. **Estadísticas**:
    - Duración, páginas, palabras y caracteres.
    - Gráficos de anillo: **cuánto es acción y cuánto diálogo** (61,6 % frente a 15,2 % en «La
      cena»), escenas por momento del día y por INT o EXT.
    - Personajes por cantidad de diálogos (más de 10, unos 10, sin diálogo).
14. **Importar** pregunta qué traer (personajes, localizaciones, investigación, texto, mantener
    números de escena).

## Lo que no copiaríamos

- Partes clave bloqueadas hasta pagar.
- Textos a medio traducir («Go back to text», «Unlock breakdown»).
- Iconos de vista sin nombre: hay que adivinar qué es cada uno.
- La nota se escribe en el panel derecho, lejos del texto. TRAMA la escribe en el margen, a la
  altura del fragmento, como pidió Juan, y es mejor.

## Acciones para TRAMA (se suman a `TRAMA-INTERFAZ.md`)

| Prioridad | Acción | Origen |
| --- | --- | --- |
| Alta | Lista de escenas con duración a la derecha, primera línea, contador de notas y duración total | STARC, KIT |
| Alta | Título legible de la escena (corto, para carriles y tarjetas), aparte del encabezado | STARC, Final Draft 13 |
| Alta | Columna de tipos de bloque con «Mostrar atajos» | STARC, KIT |
| Alta | Bloques nuevos: Acto, Secuencia, Nota entre líneas (no se imprime), Personajes en escena, Letra | STARC, Final Draft 13 |
| Alta | Barra flotante mínima sobre la página (deshacer, tipo de bloque, buscar, revisión, concentración) | STARC |
| Media | Tratamiento unido al guion (mismas escenas, siempre) en vez de copiarlo una vez | STARC |
| Media | Ficha de personaje con arco: metas, creencias inicial y final, qué le hace cambiar, conflicto, momento decisivo, dreamcast | STARC |
| Media | Comentarios con autor, avatar y fecha; elegir color; subrayador | STARC, Final Draft 13 |
| Media | Estadísticas: acción frente a diálogo, personajes por número de réplicas | STARC |
| Media | Regla de tiempo en minutos además de páginas | STARC |
| Baja | Tipos de historia (teatro, podcast, cómic) y series con episodios | STARC |
| Baja | Más categorías de desglose (figuración en tres tipos, cámara, encargado de animales): **se decide en el central** porque las categorías son comunes con ORDEN | STARC |

Historia de pruebas creada en STARC: `Documents\starc\projects\Pruebas Claude - La cena.starc`, y
el `.fdx` usado en `El Mordisquito Films\pruebas-starc\`. Se pueden borrar cuando Juan quiera.
