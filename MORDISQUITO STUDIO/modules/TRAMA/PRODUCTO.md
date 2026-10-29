# Guion App

Editor y procesador de texto para escribir guiones en formato estandar profesional
sin que el usuario tenga que preocuparse por margenes, estilos o estructura.

## Objetivo

La aplicacion debe permitir escribir un guion directamente en formato profesional.
El usuario escribe; la app interpreta el bloque correcto, lo formatea y mantiene el
documento listo para exportar.

El criterio de exito es claro: al terminar, nadie debe poder rechazar el documento
por un problema de formato basico.

## Idioma

- Interfaz principal en espanol.
- Preparada para ingles mediante textos centralizados.
- El documento puede contener contenido en cualquier idioma.

## Formato inicial

La primera version trabajara con elementos de guion cinematografico estandar:

- Encabezado de escena.
- Accion.
- Personaje.
- Dialogo.
- Acotacion.
- Transicion.
- Plano.

El editor debe guiar el flujo con reglas simples:

- `Enter` crea el siguiente bloque logico.
- `Tab` cambia el tipo de bloque si el usuario necesita otra opcion.
- El tipo de bloque visible siempre debe estar claro, pero sin llenar la pantalla de
  instrucciones.

## Flujo de escritura

El editor debe parecer un documento profesional, no un formulario. Las ayudas deben
estar alrededor del documento y aparecer cuando sean utiles.

Comportamiento inicial recomendado:

- Despues de un encabezado de escena, pasar a accion.
- Despues de accion, permitir accion de nuevo o personaje segun el contexto.
- Despues de personaje, pasar a dialogo.
- Despues de dialogo, pasar a accion o personaje.
- Despues de transicion, pasar a encabezado de escena.

## Exportacion

La primera version debe exportar:

- `.txt`
- `.pdf`

El `.txt` debe ser portable y legible, idealmente compatible con una evolucion a
Fountain. El PDF debe respetar una maquetacion profesional de guion.

## Guardado

El guardado automatico debe funcionar desde el primer prototipo mediante el
almacenamiento local del navegador.

La seleccion directa de una carpeta del ordenador solo se puede ofrecer en
navegadores compatibles con File System Access API. Por eso la decision recomendada
es:

- Guardado automatico interno siempre activo.
- Exportar/descargar a Descargas como opcion universal.
- Mas adelante, activar carpeta elegida por el usuario cuando el navegador lo permita.
- Preparar el modelo de datos para una futura version instalable.

## Inteligencia prevista

Primera etapa:

- Deteccion de encabezados de escena.
- Deteccion y autocompletado de personajes.
- Numeracion de escenas.
- Estimacion de duracion.
- Revision de formato.
- Lista de escenas.

Etapas posteriores:

- Plan de rodaje inteligente.
- Exportacion de escenas para PLANTA.
- Datos estructurados de escena: interior/exterior, localizacion, momento del dia,
  personajes, paginas estimadas y notas de produccion.

## Enfoque recomendado

No conviene hacer solo una maqueta visual ni solo la logica.

La mejor primera fase es un prototipo funcional visual:

- Una pantalla real de editor con la estetica de PLANTA.
- Escritura funcional con bloques de guion.
- Cambio automatico con `Enter` y cambio manual con `Tab`.
- Guardado automatico local.
- Exportacion inicial a `.txt` y `.pdf`.
- Panel lateral con escenas, personajes y revision basica.

Asi se valida al mismo tiempo la experiencia de escritura y la direccion visual.
Si primero se disena una maqueta estatica, se corre el riesgo de que sea bonita pero
incomoda para escribir. Si primero se programa la logica sin diseno, se corre el
riesgo de que no encaje en el ecosistema de El Mordisquito Films.

