# Auditoría de SET: 0.1.0-beta.2

## Dictamen

Preparada para una beta de escritorio con las limitaciones indicadas abajo. Los recorridos ejercitados en Edge no presentan errores bloqueantes conocidos. Esta revisión no garantiza ausencia de fallos en todas las combinaciones de edición.

Copia anterior: `C:\Users\Juan\Documents\SET-backups\SET-auditoria-20260909-165118`.
Proyecto revisado: `MORDISQUITO STUDIO/modules/SET`. No se ha publicado en un servidor externo ni se han modificado proyectos del usuario.

## Diagnóstico y correcciones

| Prioridad | Hallazgo inicial y reproducción | Resultado |
| --- | --- | --- |
| P1 | Crear texto y exportar PNG: Chromium rechazaba `toBlob` porque el SVG contenía `foreignObject`. Reproducido en navegador. | Texto convertido a SVG nativo durante exportación. Descargas PNG y JPG verificadas con texto e imagen; errores de rasterización tratados. |
| P1 | Importar JSON ajeno, como `{}`, podía reemplazar la escena por una vacía. Detectado en código. | Se rechazan proyectos inválidos, versiones futuras, IDs duplicados, geometría inválida, tipos desconocidos e imágenes externas. La escena permanece intacta. |
| P1 | El editor permitía actuar antes de terminar la restauración de IndexedDB; después podía reemplazar esos cambios. Riesgo por lectura del código. | Pantalla de carga hasta completar la restauración. Una restauración fallida no inicia el autoguardado sobre los datos existentes. |
| P1 | Guardar la recuperación y el proyecto eran dos operaciones separadas; no se advertía al cerrar con cambios pendientes. Riesgo por lectura del código. | Una única transacción para ambos registros; aviso al abandonar con cambios sin guardar. La copia no se renueva solo por cambiar la fecha de guardado. |
| P2 | Crear una cámara y deshacer dejaba otra entrada en el historial bajo StrictMode. Reproducido. | Actualizaciones del historial fuera de funciones que React puede repetir. Una operación produce una entrada; Deshacer/Rehacer verificados. |
| P2 | Tamaño y opacidad de imágenes no se capturaban en los fotogramas; el tamaño del contenido podía quedar separado del marco. Detectado en código. | Captura e interpolación de tamaño, contenido, desplazamiento, escala y opacidad. Prueba de regresión. |
| P2 | Editar un objeto con pistas existentes fuera de Animar podía alterar fotogramas ocultos; Propiedades mostraba valores base durante la animación. Detectado en código. | Fuera de Animar se edita la base; dentro se interpolan los valores y Propiedades refleja el estado mostrado. |
| P2 | Los límites de exportación no contemplaban la anchura de conos abiertos. Detectado en código. | Límites ampliados según distancia y ángulo; los conos ocultos no amplían la salida. Prueba de regresión. |
| P2 | El PNG seleccionado podía permanecer rojo en la exportación; el modo recorte podía mostrar contenido fuera del marco. Detectado en código. | Se usa el icono normal y se restablece el recorte en la copia exportada. Se retiran borradores y controles de edición. |
| P3 | La pantalla de error afirmaba que todo seguía guardado sin poder comprobarlo. | Mensaje limitado al último guardado disponible. |

## Verificación realizada

- 50 pruebas de modelo, geometría, migración y animación: correctas. Incluyen recuperación de dimensiones de imágenes antiguas sin deformación.
- Prueba repetible `scripts/smoke-browser.cjs`: correcta sobre la compilación, en contextos limpios de Edge y Chrome.
- Edge 152 en Windows, escritorio 1440 × 1000. Playwright con el navegador instalado; la skill Browser no estaba disponible en esta sesión.
- Página con título y contenido correctos, sin pantalla vacía ni errores de ejecución en el recorrido final.
- Estructura de cuatro muros: cierre automático, movimiento de un tramo conservando uniones, selección de toda la estructura con doble clic y movimiento de sus seis componentes, incluidas puerta y ventana.
- Puerta y ventana: colocación mediante arrastre sobre sus muros, orientación y vinculación conservadas.
- Imagen PNG: importación, transformación con ratón, recorte que cambia el marco y conserva el contenido. Ejemplo comprobado: contenido de 340 cm y marco de 300 cm tras recortar.
- Mano alzada: dos trazos consecutivos sin abandonar la herramienta; pluma: curva mantenida al confirmar con Enter. Forma elíptica y texto creados.
- Carpeta de capas: creación y ocultación/restauración de su imagen.
- Animación: fotogramas independientes de posición y rotación, reproducción/pausa y cámara orientada hacia la posición interpolada del personaje.
- Escena de 13 elementos: exportación JSON, recarga e importación. Objetos y animación idénticos mediante comparación estructural. Después se añadió una forma, alcanzando 14 elementos.
- Exportación PNG inspeccionada visualmente; JPG descargado; vista PDF cargada con imagen válida. No se automatizó el diálogo del sistema para guardar PDF.
- Almacenamiento bloqueado simulado: aviso permanente y editor utilizable.
- Comentarios: versión y navegador detectados; formulario inspeccionado sin enviar correo.

Evidencias: `qa-final.png` y `qa-export.png` en la carpeta de copia indicada arriba.

## Límites y siguientes prioridades

1. Probar la URL definitiva de Hostinger mediante HTTPS: guardar, recargar, importar imagen y exportar. No se ha accedido al alojamiento.
2. Verificar Firefox y Safari de escritorio antes de anunciarlos como compatibles. No se ha probado iPad ni móvil.
3. Medir escenas grandes y el uso de memoria: el historial sigue clonando proyectos y las imágenes siguen incluidas dentro de las instantáneas en IndexedDB. La transacción mejora la integridad, pero no deduplica imágenes. No se ha realizado una prueba de estrés ni de edición simultánea en varias pestañas.
4. Completar pruebas específicas de portapapeles, arrastre de archivos desde el sistema, impresión final y escritura mediante los selectores nativos. Importación con selector HTML y descarga JSON sí verificadas.
5. La biblioteca de esta carpeta sigue ofreciendo una cámara y una luz básicas. No se han recuperado variantes de otras ramas ni incorporado material gráfico nuevo. Las referencias históricas a otras bibliotecas no demuestran que estén en esta versión.

El PDF utiliza la impresión del navegador. Enviar comentarios prepara un `mailto`: depende del correo configurado y los adjuntos se añaden manualmente con consentimiento. No hay cuentas, sincronización ni recepción de comentarios en un servidor.

## Repetir las pruebas

`npm test` ejecuta las pruebas del modelo. `npm run build` actualiza `dist/index.html` y el `index.html` de la raíz.

Para la prueba de navegador, levanta `npm run preview -- --host 127.0.0.1 --port 4186 --strictPort` y ejecuta `npm run test:browser` con Playwright disponible. `SET_PLAYWRIGHT_MODULE` permite indicar una instalación existente; `SET_BROWSER_PATH` permite indicar el ejecutable de Chromium/Edge. `SET_TEST_URL` cambia la dirección de prueba. No usa el perfil del usuario.
