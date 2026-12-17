import { defineConfig } from "vite"

// One classic script for pages without a bundler: it mounts every [data-pleat] container.
export default defineConfig({
  publicDir: false,
  build: {
    outDir: "public/pleat",
    emptyOutDir: false,
    lib: {
      entry: "scripts/pleat-standalone.ts",
      formats: ["iife"],
      name: "PleatStandalone",
      fileName: () => "pleat.min.js",
    },
  },
})
