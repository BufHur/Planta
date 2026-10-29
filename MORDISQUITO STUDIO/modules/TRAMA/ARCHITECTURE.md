# Arquitectura prevista para TRAMA

## Fase 1: modulo web local

- React y Vite, igual que SET.
- Interfaz preparada para funcionar publicada en la web.
- Compilacion final en un `index.html` portable cuando sea viable.
- Guardado automatico en almacenamiento local del navegador.
- Exportacion a `.txt`, `.pdf` y JSON de MORDISQUITO STUDIO.
- Modelo de documento separado de la interfaz.
- Adaptador hacia `../../core/shared-data/`.

## Modelo de documento

El guion se representara como una lista de bloques estructurados.

Cada bloque tendra:

- `id`
- `type`
- `text`
- `sceneId` cuando corresponda
- `metadata` opcional

Tipos iniciales:

- `scene-heading`
- `action`
- `character`
- `dialogue`
- `parenthetical`
- `transition`
- `shot`

## Escenas

Las escenas se derivan de los encabezados de escena. Cada escena debe poder exponer
datos utiles para futuras herramientas:

- Numero de escena.
- Interior/exterior.
- Localizacion.
- Momento del dia.
- Personajes detectados.
- Bloques asociados.
- Duracion o paginas estimadas.

Este modelo prepara la conexion con SET y con un plan de rodaje.

## Datos compartidos con core

TRAMA no debe inventar un formato aislado para SET. El puente entre modulos se hace
mediante:

```text
core/shared-data/studioProject.js (contrato comun v2)
```

El adaptador de TRAMA vive en:

```text
modules/TRAMA/src/studioExport.js
```

Ese adaptador transforma el guion en:

- `scenes`
- `characters`
- `locations`
- `screenplay.blocks`

SET debe leer esos datos para crear una planta de camara por escena.

## Motor de formato

El formato visual del documento no debe depender de estilos escritos a mano por el
usuario. La app decide margenes, mayusculas, alineacion y separaciones segun el tipo
de bloque.

El usuario cambia contenido y tipo de bloque; la app mantiene la maquetacion.

## Exportadores

Exportador `.txt`:

- Texto plano limpio.
- Separaciones compatibles con lectura profesional.
- Preparado para evolucionar a Fountain.

Exportador `.pdf`:

- Pagina blanca.
- Tipografia monoespaciada de guion.
- Margenes y alineaciones profesionales.
- Numeracion de paginas cuando proceda.

## Sistema visual

La app debe convivir con PLANTA:

- Fondo papel: `#F3EFE8`.
- Superficie clara: `#FAF8F3`.
- Tinta: `#111111`.
- Rojo Mordisco: `#8B2E23`.
- Gris piedra: `#6F6F6F`.
- Cormorant Garamond para marca/titulos.
- Lora para notas y texto editorial.
- Montserrat para controles.
- Bordes finos.
- Sin sombras decorativas, cristal, gradientes ni tarjetas flotantes.

## Estructura del modulo

```text
modules/TRAMA/
  src/
    App.jsx
    main.jsx
    styles.css
    screenplayRules.js
    studioExport.js
    exporters/
      txtExporter.js
      pdfExporter.js
  design/
  README.md
  ARCHITECTURE.md
  PRODUCTO.md
  package.json
  vite.config.js
```
