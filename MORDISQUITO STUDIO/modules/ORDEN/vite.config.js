import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

// La página de ORDEN es app.html (no hay index.html). En desarrollo, la raíz lleva a ella para que
// abrir http://localhost:5176/ no dé una página en blanco (como TRAMA en 8d25b7e).
const devRootToApp = () => ({
  name: "orden-dev-root-to-app",
  apply: "serve",
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const path = req.url.split("?")[0];
      if (path === "/" || path === "/index.html") {
        const query = req.url.includes("?") ? req.url.slice(req.url.indexOf("?")) : "";
        res.statusCode = 302;
        res.setHeader("Location", `/app.html${query}`);
        res.end();
        return;
      }
      next();
    });
  },
});

export default defineConfig({
  plugins: [react(), viteSingleFile(), devRootToApp()],
  server: { fs: { allow: ["../.."] } },
  build: {
    rollupOptions: {
      input: "app.html",
    },
  },
});
