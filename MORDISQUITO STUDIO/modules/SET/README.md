# SET

SET es el editor web de plantas de cámara de El Mordisquito Films. Esta versión beta pública permite preparar una escena, organizar arquitectura y elementos audiovisuales, dibujar, animar movimientos y exportar la planta.

## Novedades de 0.2.0-beta.1

Esta copia parte de SET 0.1.0-beta.3 e incorpora material de las ramas PLANTA-desarrollo y PLANTA-experimentos:

- **Cámaras**: una sola «Cámara» en la biblioteca; el modelo, el soporte o los accesorios se anotan en el campo libre «Equipo» del inspector, que sale en la lista de planos y el PDF. Las cámaras de proyectos antiguos conservan su dibujo y su tipo pasa a «Equipo».
- **Iluminación**: Fresnel, PAR, panel LED, softbox, tubo LED y reflector, además del foco original. Las fuentes amplias proyectan un haz con la anchura del emisor.
- **Atrezzo**: los 26 objetos que ya incluía el código (mobiliario, objetos, vehículos y material de rodaje) aparecen ahora en la biblioteca.
- **Óptica**: sensor y focal en el inspector. El ángulo del cono se calcula a partir de ellos, se muestra el equivalente Full Frame y cambiar de sensor conserva la focal.
- **Lista de planos**: número, tamaño, angulación, movimiento y descripción de cada cámara, editables en el inspector o en la ventana «Lista de planos». La exportación PDF la añade bajo la planta (se puede desactivar en Configurar exportación).
- **En cuadro**: cada cámara indica qué personajes caen dentro de su ángulo de visión, o solo por el borde. Aparece en el inspector, en la lista de planos y en el PDF.
- **Ejes de acción (180°)**: uno o varios ejes entre parejas de personajes (biblioteca › Personajes › «Eje de acción» con dos personajes seleccionados, o desde el inspector de un personaje). El primero es el principal y los demás secundarios; se puede cambiar el principal, ocultar o quitar cada eje. Cada cámara se compara con los ejes de los personajes que tiene en cuadro, o con el eje que se le asigne a mano (o con ninguno). El lado de cámara de cada eje es el de la mayoría de sus cámaras o se fija a mano. Las cámaras que saltan un eje lo indican en la planta, el inspector, la lista de planos y el PDF.
- **Convención de plantas** (apuntes de Realización I, IDAC): las trayectorias de personajes (línea discontinua propia y de su color) y cámaras (línea continua) se ven siempre en la planta y salen en la exportación, con flecha y posiciones numeradas; cada cámara muestra su número de plano en un círculo y el símbolo de altura y angulación (la «I» con el ojo), también en la lista de planos y el PDF. Nuevo campo «Altura» (alta, normal, baja).
- **PDF real**: «Documento PDF» descarga directamente un A4 apaisado con cajetín (escena, producción, fecha de rodaje, autor), la planta y la lista de planos paginada con notas; ya no depende del diálogo de impresión.
- **Ajustes de la auditoría**: la rueda del ratón solo hace zoom en el lienzo; una cámara vinculada conserva el vínculo aunque su objetivo se oculte; un eje en automático con empate de cámaras lo avisa para que se elija el lado.
- **Legibilidad y peso**: la letra mínima de la interfaz pasa de 6–8 px a 10–11,5 px (los textos del propio plano no cambian). Las fuentes se limitan al alfabeto latino en woff2 y los iconos PNG se han reducido a 512–768 px; los originales siguen en `design/`. El archivo publicado baja de 3,4 MB a menos de 1 MB.
- **Posiciones numeradas**: personajes y cámaras tienen «Añadir posición». Cada posición aparece como una figura atenuada que se arrastra a su sitio y se orienta con su punto rojo (o se deja en «mirada automática», hacia donde llega el recorrido); los personajes se numeran (1, 2, 3…) y su trayectoria discontinua pasa en curva suave por las posiciones, con el personaje mirando según la curva. Doble clic en una figura atenuada (o «Curva / Esquina» en el inspector) hace que el recorrido gire en seco en ese punto; «Trayectoria recta», en Más detalles, la dibuja en tramos rectos. En una cámara, la línea continua marca el travelling y la lista de planos lo anota. Animar recorre las posiciones sin necesidad de fotogramas.
- **Inspector más sencillo**: arriba solo lo esencial (nombre, número y tamaño de plano, focal, descripción, posiciones); óptica, cono, altura y angulación, ejes, vínculos, coordenadas y notas quedan en «Más detalles».
- **Barra de herramientas sin duplicados**: Seleccionar y Mover lienzo solo están en la caja de herramientas, y Recortar aparece únicamente con una imagen seleccionada.
- **Objetivo**: en el plano se elige Angular, Normal o Tele (la focal exacta sigue en Más detalles).
- **Movimientos dibujados**: panorámica a la derecha o a la izquierda (arco con flecha delante del objetivo), travelling in/out (flecha hueca), tilt y grúa (icono junto al número de plano) y etiquetas para steadicam, gimbal, zoom, dron o cámara en mano. La cámara en mano y el dron tienen su propia línea de trayectoria.
- **Función de las luces**: Principal, Relleno, Contra, Fondo, Ambiente, Efecto o Práctica, rotulada encima de cada luz.
- **Nombres de estancias**: «Nombre de estancia» en Arquitectura añade un rótulo (Dormitorio, Balcón, Plató…).
- **Obra y escena**: Archivo › Obra y escena recoge el título de la obra, la producción, la dirección y los datos de la escena: secuencia (número y título), escena (letra), escenario, INT./EXT., momento del día y fecha de rodaje. La escena se numera como ESC. 3B y la cabecera del editor la muestra («ESC. 3B · Comisaría · INT. DÍA»).
- **Hoja fija del PDF**: la planta ocupa todo lo posible y una columna a la derecha lleva siempre en el mismo orden la obra, la escena, los créditos y la leyenda, que ya no va sobre el dibujo. Las hojas de la lista de planos repiten la línea que identifica la escena.
- **Leyenda automática**: explica solo lo que aparece en la planta (personajes y sus líneas, cámara y número de plano, travellings, movimientos, símbolo «I» y muros). En el PDF va en la columna; en PNG y JPG se puede añadir como franja aparte desde Configurar exportación.
- **Varias escenas por escenario**: la pestaña «Escenas» lista las escenas agrupadas por escenario (para rodar seguido en cada sitio) o por secuencia. Cada escena tiene su planta; muros, puertas, ventanas, rótulos de estancia y muebles son del escenario y los comparten todas sus escenas (un mueble puede marcarse «Solo en esta escena»). Se puede añadir una escena en el mismo escenario, crear un escenario nuevo, duplicar o quitar escenas, y exportar en un solo PDF un escenario o una secuencia completos.
- **Contrato común v2**: obra, secuencias, escenas y escenarios se guardan con el formato común de MORDISQUITO STUDIO (`core/shared-data`), con ids estables. Lo que SET crea sin guion queda como provisional y TRAMA lo adoptará sin perder las plantas.
- **Proyecto de ejemplo**: Archivo › Abrir el ejemplo (o el botón de la planta vacía) abre «Ejemplo · La cena»: un salón con dos personajes, tres cámaras numeradas, el eje y la lista de planos, para enseñar SET sin dibujar nada antes.
- **Archivo de proyecto `.mordi`**: además del guardado automático en el navegador, «Guardar en archivo» (Ctrl+S) crea «La cena.mordi», el archivo común de MORDISQUITO STUDIO, con el proyecto completo (escenas, escenarios e imágenes). Se abre con «Abrir proyecto…» y se puede llevar a otro ordenador. Al guardar encima se relee el disco y solo cambia lo de SET, así que no se pisa lo que hayan guardado otras apps. Los `.set.json` anteriores se siguen abriendo y, al guardar, pasan a `.mordi` sin tocar el original; un proyecto de una versión más nueva se abre en solo lectura. Al abrir un proyecto con guion, cada escena con escenario tiene su planta. La cabecera indica si el proyecto solo está en el navegador o ya tiene copia en archivo.
- **Guion técnico**: la antigua lista de planos sigue la plantilla de rodaje. Por plano: número, cámara y equipo (trípode, dolly, steadicam…), plano, ángulo, movimiento, óptica, fps, sonido, minutos de preparación y de rodaje y descripción, más las notas de la escena. Los tiempos los decide la persona: SET propone unos orientativos (más para movimientos con vía, grúa, steadicam o dron y para el plano secuencia) que se aplican con «Usar la sugerencia», y suma los decididos. Sale en el PDF con el tiempo estimado de la escena y, al guardar el `.mordi`, cada cámara se publica como plano de su escena para que ORDEN calcule la jornada. También se publican los personajes: cada figura con nombre se enlaza al personaje del guion que se llame igual o, si no hay, a uno provisional de SET (renombrar la figura lo renombra), y las escenas creadas en SET reciben los personajes que aparecen en su planta.
- **Continuidad (raccord)**: pestaña «Continuidad» junto a Escenas, Biblioteca y Capas. Por escena: día de ficción (de TRAMA, solo lectura), notas, una ficha por personaje del guion (vestuario, peinado, maquillaje, en las manos, estado y fotos de referencia reducidas a 1200 px), «Igual que en…» (copia desde otra escena del mismo día de ficción), sugerencias del desglose de ORDEN, atrezo con su estado al empezar y al terminar (los objetos de la planta o a mano) y, por plano, nota de raccord y fotos. Avisa (sin bloquear) si un personaje cambia de vestuario el mismo día entre escenas seguidas o si falta su ficha; «Cambio intencionado» lo da por bueno. La hoja de continuidad sale en PDF por escena o por día de ficción, en blanco y negro legible. Todo vive en `modules.SET.continuity` (por id), con avisos si el proyecto pasa de 20 MB de fotos.
- **Modo incrustado**: con `?proyecto=<id>&incrustada=1` (dentro de la aplicación única), SET abre las escenas de ese proyecto del almacén común, guarda sola en él solo lo suyo y responde al acuerdo `mordisquito:guardar` / `mordisquito:guardado`; la carcasa pone la marca, el título y el archivo.
- **Diseño y PDF comunes**: los colores y tipografías vienen de `design-system/tokens.css`, como en el resto de apps. Todas las páginas del PDF llevan el pie común (dirección · fecha · n / N) y las del guion técnico, además, la cabecera común (obra · productora · GUION TÉCNICO, con el logo de la productora si el proyecto lo tiene); la hoja de planta conserva su columna derecha.
- **Altura y angulación**: el dato se guarda siempre y aparece en la lista de planos; en Configurar exportación se elige cómo se ve en la planta (nada, texto «ALTA · PICADO» o el símbolo «I» de los apuntes) y la leyenda lo explica.
- **Eje de 180°**: una sola marca, «LADO DE CÁMARA». Una cámara al otro lado lleva el aviso «Salto del eje 1» con su explicación en el inspector; si el salto se busca, se marca como «Salto intencionado».
- **PDF más legible**: la planta ocupa más espacio en su hoja (el encuadre usa la forma real de conos y haces) y se lee en blanco y negro (cada personaje con su propia línea discontinua).
- **Trazo más equilibrado**: el atrezo de línea (sofá, cama, coche…) tiene el mismo trazo fino sea cual sea su tamaño; los conos de cámara y los haces de luz pasan a gris (continuo la cámara, discontinuo la luz) y solo se tiñen de rojo al seleccionarlos, de modo que el rojo queda para el eje; los rótulos del eje llevan un halo para que la línea no los tache y las jambas de la puerta ya no pesan más que el muro.
- **Una sola familia de dibujo**: cámara, foco, personaje, silla y mesas se dibujan en planta cenital y en vectorial, con el mismo trazo que el resto del plano (antes eran ilustraciones en gris, algunas vistas de frente o de lado). La cámara es un único símbolo, cuerpo y objetivo en trapecio, como en los apuntes; se imprime nítida a cualquier tamaño y el archivo de la app pasa de 0,97 a 0,79 MB.
- **Rótulos del eje sin tachar**: «EJE 1 · 180° · …» y «LADO DE CÁMARA» se colocan en el tramo libre más cercano del eje, dentro o fuera del decorado, sin pisar muros, cotas ni objetos; la exportación amplía el encuadre para incluirlos. El aviso «Salto del eje» y los nombres de personajes y cámaras buscan también un sitio libre junto a su figura; al exportar ya no se rotulan el atrezo, las puertas ni los focos (se reconocen por su dibujo), y la leyenda explica la línea del eje de acción.
- **Girar objetos**: con la herramienta de selección, todo objeto seleccionado tiene su tirador de giro (el punto rojo en cámaras, focos y personajes). Arrastrar gira grado a grado; con Mayús, de 15 en 15°; mientras se gira se ven los grados. R gira 90° a la derecha y Mayús+R a la izquierda, y el bloque «Giro» del inspector tiene el valor exacto con −90° y +90°. Las puertas y ventanas pegadas a un muro giran con él.
- **Textos**: con la herramienta Texto (T), un clic crea el texto y lo deja listo para escribir; después vuelve a Seleccionar, así que arrastrarlo lo mueve (un clic sobre un texto existente nunca crea otro). Seleccionado lleva su marco con tiradores para cambiar el tamaño de la caja (el texto se ajusta dentro) y para girarlo; doble clic edita el contenido. Tres tipografías, todas incluidas en la app y en el PDF: Manrope (interfaz, por defecto), Cormorant Garamond (títulos) y Caveat (notas a mano), con tamaño, negrita y color tinta, piedra o mordisco.

Los proyectos anteriores se abren sin cambios (cada uno se convierte en un escenario con una escena): sus cámaras conservan el ángulo y reciben sensor Full Frame por defecto.

## Estado de la beta

- Aplicación web optimizada para ordenador de escritorio y portátil.
- Los proyectos se guardan localmente mediante IndexedDB; no se envían a ningún servidor.
- Los proyectos antiguos guardados en el navegador se migran automáticamente al abrir esta versión.
- Guardado y apertura mediante el archivo de proyecto común `.mordi` (los `.set.json` anteriores se siguen abriendo).
- Exportación a PNG, JPG y PDF.
- Importación de imágenes PNG, JPG, WEBP y GIF de hasta 4 MB y 30 megapíxeles, optimizadas antes de guardarse.
- Formulario de comentarios que prepara un correo para `elmordisquitofilms@gmail.com`.
- Sin cuentas de usuario ni sincronización remota en esta versión.

## Desarrollo

Requiere Node.js 20 o posterior.

```powershell
npm.cmd install
npm.cmd run dev
```

## Pruebas y compilación

```powershell
npm.cmd test
npm.cmd run build
```

La compilación genera `dist/index.html`, un único archivo autónomo con el código, las fuentes y los recursos de la aplicación.

## Publicación

Consulta [DEPLOY.md](./DEPLOY.md). Para una publicación sencilla basta con subir `dist/index.html` a la carpeta de destino del servidor web.

## Privacidad

SET funciona en el navegador. La escena y las imágenes añadidas permanecen en el dispositivo del usuario. El formulario de comentarios no transmite información automáticamente: abre el correo del usuario y solo prepara capturas o proyectos cuando este lo autoriza expresamente.
