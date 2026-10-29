# Lanzador de MORDISQUITO STUDIO

> **Congelado (29-10-2026).** Por decisión de Juan, tras el estudio de mercado: primero se
> termina SET. El lanzador se queda como prototipo y no se conecta a ninguna app hasta que
> haya al menos dos apps que aporten valor juntas. Las apps no deben depender de él.

La pantalla de inicio de la suite: proyectos → apps. Sigue el principio «un proyecto en el
centro, varias puertas».

## Cómo se usa

```bash
node launcher/serve.js
```

Y abrir http://localhost:4300/launcher/ (en Claude Code: preview «lanzador»).

- **Tus proyectos**: tarjetas con título, escenas, localizaciones, fecha y apps usadas.
- **Nuevo proyecto** o **Abrir archivo** (un `.json` exportado desde TRAMA, SET o el propio
  lanzador; los v1 se migran solos).
- **Dentro de un proyecto**: título editable, una puerta por app (las que aún no existen,
  en gris), **Exportar archivo** y **Borrar proyecto**.

## Cómo funciona por debajo

- Los proyectos se guardan en el navegador (IndexedDB `mordisquito-studio`), con el
  formato v2. Código: `core/shared-data/projectStore.js` (con pruebas).
- `launcher/serve.js` sirve toda la carpeta desde un solo sitio. Así el lanzador y las apps
  comparten el mismo almacén (el navegador solo comparte datos dentro de un mismo sitio).
- Cada puerta abre la app con el id en la dirección:
  `modules/SET/dist/app.html?proyecto=prj_…`.

## Lo que falta en cada app (lo hace el chat de cada app)

Hoy las apps **ignoran** `?proyecto=` y siguen funcionando solas como siempre. Para que la
puerta funcione de verdad, cada app debe:

1. Al arrancar, mirar `projectIdFromUrl()`. Si no hay id, funcionar sola como hasta ahora.
2. Si hay id, cargar el proyecto con `createProjectStore().getProject(id)` y abrirlo.
3. Al guardar, escribir con `importModuleData` (sus datos compartidos) y
   `saveProject`, o solo su apartado con `saveModuleData(id, "SET", datos)`.
   Nunca tocar el apartado de otra app.
4. Un enlace «← Proyectos» que vuelva a `/launcher/`.

Orden sugerido: primero SET (ya trabaja en v2), luego TRAMA.

## Siguientes pasos posibles (no hechos)

- Usar el design-system común cuando exista.
- Guardar en carpetas del ordenador o en la nube (de momento: exportar archivo).
- Publicarlo como web junto a las apps.
