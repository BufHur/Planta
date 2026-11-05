# MORDISQUITO STUDIO

MORDISQUITO STUDIO es la plataforma modular de herramientas audiovisuales de El Mordisquito Films.

Un proyecto en el centro, varias puertas: cada app funciona sola y todas comparten un mismo
formato de proyecto (`core/shared-data`). Hoy funcionan **SET** (plantas de cámara), **ORDEN**
(plan de rodaje) y **TRAMA** (guion). Estado completo y próximos pasos en
[docs/MAPA-DE-LA-SUITE.md](docs/MAPA-DE-LA-SUITE.md).

## Estructura principal

```text
MORDISQUITO STUDIO/
├── core/
│   ├── project/
│   ├── scenes/
│   ├── characters/
│   ├── locations/
│   ├── assets/
│   └── shared-data/
├── modules/
│   ├── SET/
│   ├── TRAMA/
│   ├── CORTE/
│   ├── ORDEN/
│   ├── MOTOR/
│   ├── FONDO/
│   ├── ENCUADRE/
│   └── RACCORD/
├── design-system/      (diseño común: tokens.css, components.css)
├── launcher/           (lanzador de proyectos, congelado)
├── docs/
└── web_mordisquito_studio/
```

## Ubicacion oficial de modulos

- SET: `modules/SET/`
- ORDEN: `modules/ORDEN/`
- TRAMA: `modules/TRAMA/`
- En espera o futuros: `modules/CORTE/`, `modules/ENCUADRE/`, `modules/RACCORD/`, `modules/MOTOR/`, `modules/FONDO/`

Las copias que puedan existir fuera de `MORDISQUITO STUDIO/modules/` deben tratarse como legado o respaldo, no como lugar principal de desarrollo.

## Objetivo tecnico

La prioridad es que todos los modulos puedan compartir datos de proyecto audiovisual desde `core/`:

- proyecto
- escenas
- personajes
- localizaciones
- assets
- datos compartidos entre modulos

Cada dato tiene una app dueña; las demás lo leen. Ver `core/shared-data/README.md`.
