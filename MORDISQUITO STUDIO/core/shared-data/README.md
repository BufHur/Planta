# shared-data

Contrato comun para intercambiar datos entre modulos de MORDISQUITO STUDIO.

El formato inicial es `mordisquito-studio-project-v1` y esta pensado para que TRAMA
pueda alimentar a SET con informacion narrativa estructurada.

## Estructura

```js
{
  schemaVersion: "mordisquito-studio-project-v1",
  sourceModule: "TRAMA",
  exportedAt: "2026-06-18T00:00:00.000Z",
  project: {
    title: "Titulo del proyecto"
  },
  scenes: [],
  characters: [],
  locations: [],
  screenplay: {}
}
```

## Escenas

Cada escena compartida debe incluir:

- `id`
- `number`
- `heading`
- `setting`: `INT.`, `EXT.`, `INT/EXT.` o equivalente.
- `locationId`
- `locationName`
- `timeOfDay`
- `characterIds`
- `summary`
- `source`

## Personajes

Cada personaje compartido debe incluir:

- `id`
- `name`
- `sceneIds`
- `dialogueBlocks`

## Localizaciones

Cada localizacion compartida debe incluir:

- `id`
- `name`
- `sceneIds`
- `settingTypes`

## Uso previsto

- TRAMA genera escenas, personajes y localizaciones desde el guion.
- SET lee `scenes`, `characters` y `locations` para crear plantas de camara por
  escena.
- El resto de modulos deben consumir este contrato antes de inventar formatos
  propios.

Datos preparados para intercambio entre modulos.
