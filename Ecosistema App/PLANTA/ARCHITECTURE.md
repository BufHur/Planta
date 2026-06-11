# Arquitectura prevista para PLANTA

## Fase 1: aplicación web

- React y Vite para una interfaz rápida y modular.
- Datos de la planta separados de su representación visual.
- Geometría, límites y exportación independientes de los componentes.
- Guardado automático local mediante almacenamiento del navegador.
- Guardado y carga portátil mediante un proyecto JSON versionado.
- Exportación inicial a PNG desde el SVG del lienzo.
- Biblioteca de objetos intercambiable para incorporar los diseños definitivos.

### Modelo de proyecto v2

El proyecto guarda objetos, nombre de escena, unidades métricas y el estado del
encuadre. Cámara, personaje y luz comparten posición y rotación. Los muros se
representan mediante dos extremos, un punto de control cuadrático, grosor y tipo.

La geometría y los límites de exportación viven fuera de los componentes visuales.
Esto permite reutilizar el formato del documento en futuras interfaces instalables
y móviles.

## Fase 2: aplicación web estable

- Proyectos y versiones.
- Autenticación y sincronización con una base de datos.
- Pruebas automáticas del editor y de los formatos de exportación.
- Recuperación ante errores y migraciones del formato de proyecto.
- Funcionamiento sin conexión mediante PWA.

## Fase 3: aplicación instalable

La interfaz web podrá empaquetarse para escritorio sin reescribir el editor. La opción
preferente se decidirá cuando estén definidos almacenamiento, cuentas y exportación.

## Fase 4: Android e iOS

El modelo de documentos, la biblioteca y la lógica del editor deben permanecer
independientes de React DOM. Esto permitirá reutilizarlos desde una interfaz móvil,
ya sea mediante una capa híbrida o una aplicación nativa.

## Regla principal

Los objetos de biblioteca son datos y recursos gráficos. El lienzo, el guardado,
las cuentas y la exportación no dependen de cómo esté dibujado un icono concreto.
