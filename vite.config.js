import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// A relative base lets the same build run at https://<user>.github.io/<repo>/
// (or any other sub-path) without knowing the repository name in advance.
// HashRouter keeps every route inside index.html, so GitHub Pages never 404s.
export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss()],
  build: {
    // React + Framer Motion make up most of the main chunk (~170 kB gzipped).
    chunkSizeWarningLimit: 600,
  },
  test: {
    environment: "node",
  },
});
