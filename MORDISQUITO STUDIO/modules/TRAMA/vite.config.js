import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

// index.html es la copia compilada y portable de TRAMA (lleva jsPDF dentro y Vite no la
// puede analizar). En desarrollo, la raíz lleva a app.html, que es la página de trabajo.
const devRootToApp = () => ({
  name: "trama-dev-root-to-app",
  apply: "serve",
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const path = req.url.split("?")[0];
      if (path === "/" || path === "/index.html") {
        res.statusCode = 302;
        res.setHeader("Location", "/app.html");
        res.end();
        return;
      }
      next();
    });
  },
});

export default defineConfig({
  plugins: [devRootToApp(), react(), viteSingleFile()],
  build: {
    rollupOptions: {
      input: "app.html",
    },
  },
});
