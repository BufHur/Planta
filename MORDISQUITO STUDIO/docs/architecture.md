# Arquitectura de MORDISQUITO STUDIO

## Principio base

MORDISQUITO STUDIO no es una coleccion de ocho aplicaciones independientes. Es una plataforma modular con un nucleo compartido.

Los modulos pueden tener su propia interfaz y logica, pero los datos importantes del proyecto audiovisual deben pasar por `core/` para que otros modulos puedan leerlos.

## Capas

### core/

Contiene el modelo comun del proyecto audiovisual:

- `project/`: datos generales del proyecto.
- `scenes/`: escenas y estructura narrativa/tecnica.
- `characters/`: personajes.
- `locations/`: localizaciones.
- `assets/`: recursos reutilizables.
- `shared-data/`: datos normalizados para intercambio entre modulos.

### modules/

Contiene los modulos funcionales. SET y TRAMA son modulos reales. Los demas son espacios reservados para desarrollo posterior.

### design-system/

Contiene identidad visual comun: iconos, colores, tipografias y componentes reutilizables.

### docs/

Contiene decisiones de arquitectura, criterios de producto y acuerdos de estructura.

## Flujo previsto

```text
TRAMA -> core/scenes + core/characters + core/locations
core/shared-data -> SET
SET -> plantas de camara por escena
```

Este flujo debe ampliarse despues hacia CORTE, ORDEN, MOTOR, FONDO, ENCUADRE y RACCORD.

