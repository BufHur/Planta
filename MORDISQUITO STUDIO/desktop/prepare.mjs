// Prepara la carpeta desktop/app/ con lo que lleva el programa: la aplicación única (launcher/),
// el núcleo común, el diseño común, el ejemplo «La cena» y TRAMA, SET y ORDEN compiladas.
// Antes de empaquetar, compila cada app (npm run build en modules/TRAMA, SET y ORDEN).

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const STUDIO = fileURLToPath(new URL("..", import.meta.url));
const OUT = fileURLToPath(new URL("./app", import.meta.url));
const APPS = ["TRAMA", "SET", "ORDEN"];

const copy = (from, to = from, filter = () => true) => {
  const source = path.join(STUDIO, from);
  const target = path.join(OUT, to);
  fs.cpSync(source, target, { recursive: true, filter: (file) => filter(file) });
};

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

copy("launcher", "launcher", (file) => !file.endsWith("serve.js"));
copy("core/shared-data", "core/shared-data", (file) => !file.endsWith(".test.js") && !file.endsWith(".md"));
copy("design-system", "design-system", (file) => !file.endsWith(".md"));
copy("examples/la-cena/La cena.mordi", "examples/la-cena/La cena.mordi");
APPS.forEach((name) => {
  const built = path.join(STUDIO, "modules", name, "dist", "app.html");
  if (!fs.existsSync(built)) throw new Error(`Falta ${name} compilada: ejecuta «npm run build» en modules/${name}.`);
  copy(`modules/${name}/dist/app.html`);
});

const size = (dir) => fs.readdirSync(dir, { withFileTypes: true }).reduce((sum, entry) => {
  const file = path.join(dir, entry.name);
  return sum + (entry.isDirectory() ? size(file) : fs.statSync(file).size);
}, 0);
console.log(`Aplicación preparada en ${OUT} (${Math.round(size(OUT) / 1024)} KB)`);

// Página de entrada: la misma carpeta sirve también como web (cualquier alojamiento de archivos
// estáticos); quien abra la raíz va a la aplicación única.
fs.writeFileSync(path.join(OUT, "index.html"), `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><title>MORDISQUITO STUDIO</title>
<meta http-equiv="refresh" content="0; url=launcher/index.html"></head>
<body><a href="launcher/index.html">Abrir MORDISQUITO STUDIO</a></body></html>
`);
