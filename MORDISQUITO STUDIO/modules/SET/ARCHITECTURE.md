# Arquitectura de SET

## Versión web beta

- React y Vite para la interfaz.
- SVG para el lienzo, los controles y la exportación.
- Modelo de proyecto JSON versionado y migrable.
- Guardado automático mediante almacenamiento local del navegador.
- Exportación independiente de los controles de edición.
- Compilación autónoma en un único archivo HTML.

El proyecto conserva la escena, los metadatos, el encuadre, los objetos, las carpetas de capas y la línea de tiempo. Las imágenes importadas se guardan dentro del propio proyecto como datos locales.

## Límites actuales

- No hay cuentas, nube ni colaboración simultánea.
- El almacenamiento automático depende del espacio disponible en el navegador.
- La edición está optimizada para ratón y pantallas de escritorio.
- Las imágenes grandes deben reducirse antes de importarlas.

## Evolución prevista

1. Estabilizar la beta web y recoger pruebas de escenas reales.
2. Separar los archivos multimedia del documento para usar IndexedDB o almacenamiento remoto.
3. Añadir autenticación, sincronización y versiones de proyecto.
4. Preparar una interfaz específica para iPad y tablet.
5. Evaluar empaquetado instalable para escritorio.

La geometría, la línea de tiempo y el formato del documento se mantienen separados de la interfaz para que puedan reutilizarse en esas etapas.

