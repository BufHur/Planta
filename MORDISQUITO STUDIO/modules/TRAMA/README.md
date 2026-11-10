# TRAMA

Modulo interno de MORDISQUITO STUDIO para escribir guiones en formato profesional
sin configurar margenes, estilos ni estructura manualmente.

TRAMA vive oficialmente en `MORDISQUITO STUDIO/modules/TRAMA/` y debe compartir
datos con el nucleo comun de la plataforma en `MORDISQUITO STUDIO/core/`.

## Proyecto común (.mordi)

- **Abrir** (carpeta): abre un proyecto `.mordi` (también los `.json` antiguos) o importa un
  guion de otra herramienta: Final Draft / Celtx (`.fdx`) o Fountain (`.fountain`).
- **Guardar**: guarda el proyecto `.mordi` que abren SET y ORDEN. En Chrome y Edge, encima del
  mismo archivo y cambiando solo lo de TRAMA; en el resto, descarga una copia.
- Un proyecto empezado en SET u ORDEN se abre con un encabezado por escena; al guardar, TRAMA
  adopta esas escenas sin cambiar sus ids, así que las plantas y el plan siguen enlazados.
- Cada encabezado puede llevar **secuencia, letra** (ESC. 3B) y **día de ficción** (panel
  «Escena activa»). TRAMA calcula la extensión en octavos (1 2/8) y las páginas (3-4).

## Uso

- `npm run dev` (abre `app.html`), `npm run build` (`dist/app.html` e `index.html`), `npm test`.
- Diseño común: `design-system/tokens.css`, Manrope y Cormorant Garamond. El guion va en
  Courier por norma profesional, y su PDF sigue el formato estándar de guion (sin la cabecera
  común de los PDF de producción).
