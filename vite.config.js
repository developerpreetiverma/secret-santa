import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const fromHere = (path) => fileURLToPath(new URL(path, import.meta.url));

// The dev entry lives in src/index.html so the repo root can hold the *built*
// site: GitHub Pages serves main / (root), and the deploy workflow commits the
// build there. A relative base lets the build run at any sub-path
// (https://<user>.github.io/<repo>/), and HashRouter keeps every route inside
// index.html, so GitHub Pages never 404s.
export default defineConfig({
  root: fromHere("./src"),
  publicDir: fromHere("./public"),
  base: "./",
  plugins: [react(), tailwindcss()],
  build: {
    outDir: fromHere("./dist"),
    emptyOutDir: true,
    // React + Framer Motion make up most of the main chunk (~170 kB gzipped).
    chunkSizeWarningLimit: 600,
  },
  test: {
    environment: "node",
  },
});
