import tailwindcss from "@tailwindcss/vite"
import { tanstackStart } from "@tanstack/react-start/plugin/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

import { docsExamples } from "./scripts/examples.ts"

export default defineConfig({
  base: `${process.env.PAGES_BASE_PATH ?? ""}/`,
  resolve: { tsconfigPaths: true },
  plugins: [
    tailwindcss(),
    docsExamples(),
    tanstackStart({
      prerender: { enabled: true, crawlLinks: false, failOnError: true },
    }),
    react(),
  ],
})
