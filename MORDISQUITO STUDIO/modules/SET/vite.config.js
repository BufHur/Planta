import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";
import { copyFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const publishSingleFile = () => ({
  name: "set-publish-single-file",
  closeBundle() {
    const compiledApp = resolve("dist", "app.html");
    if (!existsSync(compiledApp)) return;
    copyFileSync(compiledApp, resolve("dist", "index.html"));
    copyFileSync(compiledApp, resolve("index.html"));
  },
});

export default defineConfig({
  plugins: [react(), viteSingleFile(), publishSingleFile()],
  build: {
    rollupOptions: {
      input: "app.html",
    },
  },
});
