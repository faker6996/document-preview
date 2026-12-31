import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Runs the demo against the library source. Relative base: works under any GitHub Pages path.
export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  base: "./",
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@underverse-ui/document-preview": fileURLToPath(new URL("../src/index.ts", import.meta.url)) },
  },
  build: { chunkSizeWarningLimit: 4000 },
});
