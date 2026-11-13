// Sirve MORDISQUITO STUDIO entera desde un mismo sitio para que el lanzador y las apps
// compartan el almacén de proyectos. Uso: `node launcher/serve.js` y abrir
// http://localhost:4300/launcher/
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
// Puerto: --port 4311 o la variable PORT; por defecto 4300 (el de Juan: los chats prueban en otro).
const portArg = process.argv.indexOf("--port");
const PORT = Number(portArg > -1 ? process.argv[portArg + 1] : process.env.PORT) || 4300;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };

createServer(async (request, response) => {
  let path = normalize(decodeURIComponent(new URL(request.url, "http://x").pathname));
  if (path.endsWith("/") || path.endsWith("\\")) path = join(path, "index.html");
  const file = join(ROOT, path);
  if (!file.startsWith(ROOT)) return response.writeHead(403).end();
  try {
    const body = await readFile(file);
    response.writeHead(200, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream" }).end(body);
  } catch {
    response.writeHead(404).end("No encontrado");
  }
}).listen(PORT, () => console.log(`MORDISQUITO STUDIO en http://localhost:${PORT}/launcher/`));
