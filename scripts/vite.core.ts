import { defineConfig } from "vite"

// Browser downloads need explicit .js imports. Registry consumers resolve the TypeScript sources.
const lib = "registry/new-york/blocks/pleat-table/lib"

export default defineConfig({
  publicDir: false,
  // Import the public entry directly so the HTML download needs no hashed shared chunks.
  plugins: [
    {
      name: "pleat-browser-imports",
      enforce: "pre",
      resolveId(id) {
        if (id === "./pleat-html") return { id: "./pleat-html.js", external: true }
      },
    },
  ],
  build: {
    outDir: "public/pleat",
    minify: false,
    lib: {
      entry: [`${lib}/pleat-layout.ts`, `${lib}/pleat-dom.ts`, `${lib}/pleat-html.ts`, `${lib}/pleat-auto.ts`],
      formats: ["es"],
    },
  },
})
