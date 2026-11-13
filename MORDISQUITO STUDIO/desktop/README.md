# MORDISQUITO STUDIO de escritorio (Windows)

La aplicación única (`launcher/`) con TRAMA, SET y ORDEN, empaquetada como programa con
Electron. Se sirve desde dentro del programa con la dirección fija `app://studio/`, así los
proyectos guardados en el programa siguen ahí al volver a abrirlo. Los `.mordi` se guardan y
abren con las ventanas normales de Windows.

## Generar el programa

1. Compila las apps: `npm run build` en `modules/TRAMA`, `modules/SET` y `modules/ORDEN`.
2. Aquí: `npm install` (la primera vez) y `npm run dist`.
3. Sale en `release/`: `MORDISQUITO STUDIO <versión>.exe` (portátil, sin instalar, ~85 MB) y
   el `LEEME` para quien lo prueba.

Otros: `npm start` abre el programa sin empaquetar; `npx electron . --prueba` hace un recorrido
automático por el ejemplo sin ventana y escribe lo que ha visto (también funciona con
`release/win-unpacked/MORDISQUITO STUDIO.exe --prueba`).

## Límites de esta versión de prueba

- Solo Windows. Para Mac hace falta generarlo en un Mac.
- Sin firmar: Windows avisa la primera vez («Más información» → «Ejecutar de todas formas»).
- Es portátil: no asocia los `.mordi` al doble clic; se abren desde el programa.
- La opinión se recoge con «Dar mi opinión» (`launcher/opinion.html`): no envía nada, la persona
  copia sus respuestas y se las manda a Juan.
