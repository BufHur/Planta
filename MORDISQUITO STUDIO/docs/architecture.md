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

Todos los modulos comparten un unico proyecto con el contrato comun v2
(`core/shared-data`, ver su README): un proyecto en el centro, varias puertas.

```text
TRAMA -> secuencias, escenas, personajes y localizaciones (ids estables)
SET   -> escenarios y plantas por escena (modules.SET)
ORDEN -> dias y orden de rodaje, agrupando escenas por localizacion (modules.ORDEN)
```

Este flujo debe ampliarse despues hacia CORTE, ORDEN, MOTOR, FONDO, ENCUADRE y RACCORD.

