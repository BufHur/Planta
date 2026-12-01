# shared-data — contrato común v2

Formato único del proyecto audiovisual de MORDISQUITO STUDIO. Código en
`studioProject.js`, pruebas en `studioProject.test.js` (`npm test` desde `core/`).

## Principio: un proyecto en el centro, varias puertas

Hay un solo proyecto con la obra y su estructura narrativa. Cada app (TRAMA, la biblia,
SET, ORDEN…) es una puerta a ese proyecto:

- Abierta sola, la app crea por debajo un proyecto sencillo con este mismo formato.
- Abierta dentro de la suite, trabaja sobre el proyecto común.
- Cada app guarda lo suyo en su apartado de `modules` y respeta todo lo demás.

## Vocabulario

- **Escena**: todo lo que ocurre en un mismo espacio y tiempo.
- **Secuencia**: unidad dramática que agrupa una o varias escenas, aunque estén en
  escenarios distintos.
- Por dentro, cada escena guarda **siempre** su secuencia y una letra (3A, 3B…): así un cambio
  de numeración no rompe nada. **Cómo se enseña** lo elige el proyecto en TRAMA
  (`work.sceneNumbering`, decidido por Juan el 13-11-2026):
  - `none`: el guion va sin números; SET, ORDEN y sus PDF usan igualmente `scenes`.
  - `scenes` (lo habitual): 1, 2, 3… y las escenas insertadas con la numeración bloqueada,
    2A, 2B, como en un rodaje.
  - `sequences`: 1A, 1B, 2A…, con las secuencias y sus títulos.
  Para enseñar el número, todas las apps usan `sceneLabel(project, scene, "script" | "production")`.
- **Localización** (en SET, escenario): el espacio físico. Varias escenas, de secuencias
  distintas, pueden ocurrir en la misma localización.

## Estructura

```js
{
  schema: "mordisquito-studio-project",
  schemaVersion: 2,
  id: "prj_…", createdAt, updatedAt, createdBy,
  work: { title, writer, production, direction, logo },          // writer: guionista; logo: imagen de la productora
  episodes:   [{ id, number, title, order }],                     // opcional (series)
  sequences:  [{ id, episodeId, number: "3", title: "El robo", order }],
  scenes:     [{ id, sequenceId, letter: "B", heading, locationId, intExt, timeOfDay,
                 characterIds, summary, order,
                 title,                                            // título corto: «Lucía espera» (vacío: se usa heading)
                 storyDay, pageEighths, pageRange,                 // día de ficción, octavos (10 = 1 2/8), «3-4»
                 voiceOnlyIds }],                                  // quién solo suena fuera de plano (V.O., O.S.)
  characters: [{ id, name, aliases }],
  locations:  [{ id, name, settingTypes, address, kind, contact, permits }], // kind: natural | estudio
  shots:      [{ id, sceneId, number, description, size, movement, order,
                 setupMinutes, shootMinutes,                       // tiempo estimado (SET)
                 angle, equipment, lens, fps, sound, notes }],      // guion técnico (SET)
  people:     [{ id, kind, name, characterIds, department, role,   // kind: reparto | equipo
                 phone, email, agent, measurements, dates }],
  modules: {
    TRAMA:  { screenplay },          // guion
    BIBLIA: { sheets: { <id de personaje>: { age, physical, personality, goal, relations, notes, image } } }, // fichas (TRAMA)
    SET:    { … },                   // escenarios dibujados y plantas por escena
    ORDEN:  { … },                   // días y orden de rodaje
  },
}
```

Todos los datos compartidos llevan además:

- `id`: estable, generado una vez (`scn_7f3a…`). **Nunca** se deriva del nombre ni del
  número: renombrar a un personaje o renumerar una secuencia no rompe ningún vínculo.
- `origin: { module, ref }`: qué módulo lo creó y con qué referencia propia (por ejemplo, el
  id del bloque de encabezado en el guion de TRAMA). Sirve para reconocerlo al reimportar.
- `provisional`: lo creó un módulo que no es su dueño (p. ej. SET usada sin guion).
- `status`: `active` o `missing` (desaparecido del guion; no se borra).

## Quién es dueño de qué

| Dato | Dueño | Los demás |
| --- | --- | --- |
| Secuencias, escenas, personajes, localizaciones (y episodios) | TRAMA | Los leen; si aún no existen pueden crearlos como provisionales |
| Planos (`shots`) y guion técnico | SET | Los leen; ORDEN suma los tiempos como sugerencia |
| Fichas de personaje | TRAMA (pestaña de fichas), en `modules.BIBLIA` (`MODULE_SECTIONS`) | Las leen |
| Escenarios dibujados y plantas | SET, en `modules.SET` | Las leen |
| Días y orden de rodaje, partes de escena (1/2, 2/2) | ORDEN, en `modules.ORDEN` | Los leen |
| Reparto y equipo técnico (`people`) | ORDEN (hasta que exista la app de producción) | Los leen |
| Dirección, tipo (Loc./Est.), contacto y permisos de cada localización | ORDEN (campo a campo) | Los leen |
| Día de ficción, octavos y páginas de cada escena | TRAMA | Si están vacíos, cualquiera puede rellenarlos; quien los rellenó puede corregirlos o vaciarlos (`filledBy`) hasta que TRAMA los mande |
| Tiempo estimado de cada plano | SET (en `shots`) | ORDEN suma por escena |
| Datos de la obra y logo de la productora (`work`) | Cualquiera | Todas los usan en cabeceras y PDF |

La tabla está en `OWNERSHIP`; los campos sueltos, en `FIELD_OWNERSHIP` (el campo es de otro
módulo) y `FILLABLE` (se puede rellenar si está vacío).

Escenas INT./EXT.: una sola escena continua. Si se rueda en dos sitios o jornadas, ORDEN la
reparte en partes (1/2, 2/2) dentro de `modules.ORDEN`; nunca se crean escenas nuevas.


## Importar y reimportar: `importModuleData(project, module, incoming)`

Cada módulo entrega sus datos con sus propias referencias (`ref`, `sequenceRef`,
`locationRef`, `characterRefs`, `sceneRef`) y recibe a cambio los ids estables (`refs`).

1. Cada dato se reconoce por su origen (módulo + `ref`); si no, por número (secuencia y
   letra de escena) o por nombre (personajes y localizaciones).
2. El dueño actualiza nombres, números y demás campos sin cambiar el id, y **adopta** los
   provisionales que coinciden: las plantas de SET hechas antes del guion siguen enlazadas.
3. Un módulo que no es dueño solo crea provisionales y solo modifica los que creó él.
4. Lo que el dueño deja de enviar se marca `missing` y aparece en el informe
   (`report.missing`) para avisar; **no se borra**. Si vuelve, recupera su id.
5. `data` sustituye únicamente el apartado del propio módulo en `modules`.

Otras utilidades: `createStudioProject`, `normalizeStudioProject` (completa un v2 o
migra un v1), `setModuleData`, `sceneLabel` (el número tal como se enseña), `sceneCode` (código interno → «3B») y `scenesByLocation` (escenas
agrupadas por localización en orden de guion: la base de un plan de rodaje que no vuelve
dos veces al mismo sitio).

## Cómo encaja cada app

- **TRAMA** envía secuencias, escenas, personajes y localizaciones desde el guion, y el
  guion en `modules.TRAMA`. Mientras el editor no marque secuencias, cada escena abre una
  secuencia provisional con su número y la letra A.
- **SET** guarda escenarios y plantas en `modules.SET`, enlazados por id de escena y de
  localización. Sus datos de obra y escena equivalen a: título de la obra → `work.title`;
  producción → `work.production`; dirección → `work.direction`; secuencia (número y título) →
  `sequences`; letra → `scenes.letter`; escenario → `locations`; INT./EXT. y momento →
  `scenes.intExt` y `scenes.timeOfDay`. La fecha de rodaje pertenece a ORDEN; mientras no
  exista, SET la guarda en su apartado.
- **ORDEN** guarda días y orden de rodaje en `modules.ORDEN` y se apoya en
  `scenesByLocation`.
- **Desglose**: las categorías son comunes (`breakdownCategories.js`). TRAMA etiqueta el guion
  y deja en `modules.TRAMA.breakdown` los elementos de cada escena. ORDEN los lee, sin
  escribirlos, y los pasa a su hoja de desglose. Ver `docs/ETIQUETAS-DESGLOSE.md`.

## Versión 1

`mordisquito-studio-project-v1` derivaba los ids del número o del nombre
(`scene-012`, `character-lucia`) y no tenía secuencias. `normalizeStudioProject` lo migra:
ids nuevos, el id antiguo como `origin.ref` y cada escena en una secuencia provisional con
su número y la letra A.
