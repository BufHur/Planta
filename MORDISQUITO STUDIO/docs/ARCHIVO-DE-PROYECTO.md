# Archivo de proyecto: `.mordisquito`

**Aprobado por Juan el 06-11-2026.** Prioridad: que las apps funcionen con este archivo.

## Qué es

Un proyecto = **un archivo** en tu ordenador: `La cena.mordisquito`. Como un `.docx`: se
copia, se envía, se guarda en un pendrive o en Drive, y se abre en otro ordenador.

- Lo abren igual **la Suite y cada app suelta** (SET, ORDEN, TRAMA…), en web y en escritorio.
- Dentro está el proyecto completo con el formato común v2: la obra, secuencias, escenas,
  personajes, localizaciones, planos, reparto y equipo, y el apartado de cada app (plantas de
  SET, jornadas de ORDEN, guion de TRAMA).
- Las imágenes (fondos, logos) van **dentro del archivo**, para que nunca falte nada al
  moverlo.

## Las reglas

1. **El archivo manda.** El navegador o la app solo guardan una copia de trabajo y una copia
   de seguridad; lo que vale es el archivo.
2. **Cada app guarda solo lo suyo.** Antes de guardar, la app vuelve a leer el archivo y cambia
   únicamente sus datos. Así SET y ORDEN pueden trabajar sobre el mismo proyecto sin pisarse.
3. **Nunca se borra lo que no se entiende.** Si una app abre un proyecto con datos de otra app o
   de una versión más nueva, los conserva tal cual al guardar.
4. **Una versión vieja no estropea una nueva.** Si el proyecto se guardó con una versión más
   moderna, la app vieja lo abre en **solo lectura** y pide actualizar.
5. **Los proyectos antiguos se abren solos.** Los `.json` de antes se siguen aceptando. Los
   archivos antiguos de SET (`.set.json`) los abre SET y los guarda ya en el formato nuevo.
6. **El archivo dice quién lo guardó y cuándo** (`savedWith`), para avisar y para ayudar si algo
   falla.

## Cómo se guarda en cada sitio

| Dónde | Abrir | Guardar |
| --- | --- | --- |
| **Escritorio** (futuro) | Doble clic en el archivo o «Abrir» | Encima del mismo archivo, con la copia anterior como `.bak` |
| **Chrome / Edge** | «Abrir proyecto» | Encima del mismo archivo (el navegador pide permiso la primera vez) |
| **Safari / Firefox** | «Abrir proyecto» | Se descarga una copia nueva del archivo |

## Por qué un solo archivo JSON (y no una carpeta o un .zip)

- Es lo más sencillo y lo que menos falla: se abre en cualquier sitio, se puede leer con un
  editor de texto y no necesita programas extra.
- Las imágenes ocupan algo más dentro, pero un proyecto normal (plantas, plan de rodaje)
  pesa poco.
- Si algún día pesa demasiado (por ejemplo, con un storyboard de ENCUADRE lleno de imágenes),
  se puede pasar a un `.zip` con la misma extensión, sin cambiar nada más.

## Qué hay ya hecho (en `core/`, con pruebas)

`core/shared-data/projectFile.js`:

- `readProjectFile(texto)` → proyecto + si es de solo lectura; mensajes claros si el archivo no
  vale.
- `writeProjectFile(proyecto, { app })` → texto para guardar.
- `saveIntoProjectFile(textoDelDisco, app, datos)` → guarda solo lo de esa app.
- `projectFileName(proyecto)` → «La cena.mordisquito».
- El contrato ya no pierde campos desconocidos al abrir y guardar.

## Qué tendría que hacer cada app (cuando Juan lo apruebe)

- **SET**: guardar y abrir `.mordisquito` con estas funciones, con sus plantas en
  `modules.SET`. Abrir sus `.set.json` antiguos y guardarlos ya como `.mordisquito`.
- **ORDEN**: cambiar «Guardar proyecto» de `.mordisquito.json` a `.mordisquito` y abrir con
  `readProjectFile`.
- **TRAMA**: cuando se retome.
- **Escritorio**: se hará al empaquetar las apps; usará las mismas funciones.

## Para más adelante (decidido no hacerlo ahora)

Juan ha contado lo que le ha hecho perder trabajo: falta de organización y versiones mezcladas
o sobrescritas. Y quiere que nadie modifique el trabajo de otro y poder trabajar en varios
sitios, también con iPad. Queda para cuando las apps funcionen:

- Aviso antes de sobrescribir si el archivo cambió desde que se abrió.
- Historial de versiones (quién, cuándo, con qué app) y versiones con nombre.
- Equipo con roles; cada cosa firmada por quien la hizo y aviso antes de tocar lo de otro.
- Nube con usuarios, permisos reales y sincronización entre ordenadores e iPad.

Entregas al profesor: basta el PDF.
