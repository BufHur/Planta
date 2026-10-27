# SET 0.1.0-beta.3

## Correcciones

- El guardado compara la copia leida con la almacenada dentro de la misma transaccion. Si otra pestana la ha cambiado, se detiene el autoguardado de la copia antigua. El usuario puede exportarla antes de recargar. No hay fusion automatica.
- La migracion inicial lee e importa el espacio de trabajo en una sola transaccion para evitar sobrescritos entre aperturas simultaneas.
- Guardar sin cambios no reemplaza la copia ni provoca conflictos por la fecha.
- Los fallos de guardado muestran su causa; ya no se atribuyen todos a falta de espacio.
- Recortar activa directamente sus controles. Se corrigio un fallo reproducido en el que un arrastre inmediato tras cambiar de herramienta todavia transformaba la imagen.

## Verificacion local

- 50 pruebas unitarias aprobadas.
- Recorrido automatizado completo aprobado en Edge y Chrome, usando perfiles de prueba sin datos del usuario.
- Crear, deshacer y rehacer; canales independientes de animacion; texto exportado a PNG; importar imagen; transformar y recortar; guardar, recargar e importar/exportar JSON; rechazar JSON invalido.
- Escena con 40 instancias de una imagen: recuperacion y exportacion de objetos iguales al proyecto importado. Esta prueba no representa 40 fotografias distintas de gran tamano.
- Dos pestanas: aviso de conflicto, exportacion de la copia pendiente y conservacion de los cambios de la otra pestana.
- Fallo de cuota simulado: aviso visible y conservacion de la edicion en pantalla. No equivale a una prueba llenando el disco real.
- Sin excepciones de pagina en estos recorridos. Compilacion de produccion completada.

## Entrega y limites

Publicar dist/index.html siguiendo DEPLOY.md. No se ha publicado ni probado el dominio de Hostinger.

Estas pruebas no garantizan ausencia de todos los errores. Siguen pendientes Safari/Firefox, uso en un rodaje real y pruebas de carga con fotografias grandes diferentes. Las imagenes siguen incluidas en las instantaneas del proyecto en IndexedDB; no se ha implementado deduplicacion de recursos. Los limites restantes de la auditoria anterior siguen vigentes salvo los conflictos entre pestanas probados aqui.
