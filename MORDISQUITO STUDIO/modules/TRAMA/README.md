# TRAMA

Modulo interno de MORDISQUITO STUDIO para escribir guiones en formato profesional
sin configurar margenes, estilos ni estructura manualmente.

TRAMA vive oficialmente en `MORDISQUITO STUDIO/modules/TRAMA/` y debe compartir
datos con el nucleo comun de la plataforma en `MORDISQUITO STUDIO/core/`.

## Datos compartidos

TRAMA puede exportar un JSON de MORDISQUITO STUDIO desde el boton `Studio`.

Ese archivo usa el contrato:

```text
core/shared-data/studioProject.js (contrato comun v2)
```

Incluye:

- escenas
- personajes
- localizaciones
- bloques de guion

El objetivo es que SET pueda consumir esos datos para crear plantas de camara por
escena.

Consulta:

- `PRODUCTO.md`
- `ARCHITECTURE.md`
