# MORDISQUITO STUDIO

MORDISQUITO STUDIO es la plataforma modular de herramientas audiovisuales de El Mordisquito Films.

La plataforma se organiza como una sola base de trabajo con modulos internos conectados por un nucleo comun. SET y TRAMA son los primeros modulos funcionales. El resto quedan preparados como espacios de futuro.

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
├── design-system/
├── docs/
└── web_mordisquito_studio/
```

## Ubicacion oficial de modulos

- SET: `modules/SET/`
- TRAMA: `modules/TRAMA/`
- Modulos futuros: `modules/CORTE/`, `modules/ORDEN/`, `modules/MOTOR/`, `modules/FONDO/`, `modules/ENCUADRE/`, `modules/RACCORD/`

Las copias que puedan existir fuera de `MORDISQUITO STUDIO/modules/` deben tratarse como legado o respaldo, no como lugar principal de desarrollo.

## Objetivo tecnico

La prioridad es que todos los modulos puedan compartir datos de proyecto audiovisual desde `core/`:

- proyecto
- escenas
- personajes
- localizaciones
- assets
- datos compartidos entre modulos

SET debe poder consumir informacion generada por TRAMA, y los siguientes modulos deben apoyarse en ese mismo nucleo comun.

