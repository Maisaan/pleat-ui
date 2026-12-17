import { defineConfig } from "vite"

// Browser downloads need explicit .js imports. Registry consumers resolve the TypeScript sources.
const lib = "registry/new-york/blocks/pleat-table/lib"

export default defineConfig({
  publicDir: false,
  build: {
    outDir: "public/pleat",
    minify: false,
    lib: {
      entry: [`${lib}/pleat-layout.ts`, `${lib}/pleat-dom.ts`, `${lib}/pleat-html.ts`, `${lib}/pleat-auto.ts`],
      formats: ["es"],
    },
  },
})
