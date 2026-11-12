# Ejemplos

## La cena (`la-cena/La cena.mordi`)

Proyecto de ejemplo común de MORDISQUITO STUDIO: tres escenas con el guion de TRAMA, la planta
de cámara y el guion técnico de SET (escena 1A, con tiempos en sus planos) y el plan de rodaje de
ORDEN (dos jornadas, reparto y dirección del salón). Se abre en la aplicación única con
«Ver el ejemplo «La cena»» y también, como archivo, en cada app suelta.

No se edita a mano: se genera con el código de cada app.

- Regenerar: `node examples/la-cena/build.mjs`
- Comprobar que las tres apps lo abren: `node --test examples/la-cena/la-cena.test.mjs`

Si cambia el ejemplo de alguna app, vuelve a generarlo (la última prueba avisa).
