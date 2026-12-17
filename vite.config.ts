import mdx from "@mdx-js/rollup"
import rehypeShiki from "@shikijs/rehype"
import tailwindcss from "@tailwindcss/vite"
import { tanstackStart } from "@tanstack/react-start/plugin/vite"
import react from "@vitejs/plugin-react"
import rehypeSlug from "rehype-slug"
import remarkFrontmatter from "remark-frontmatter"
import remarkGfm from "remark-gfm"
import { defineConfig } from "vite"

import { codeMetadataTransformer, docsContent } from "./scripts/docs.ts"
import { docsExamples } from "./scripts/examples.ts"

export default defineConfig({
  base: `${process.env.PAGES_BASE_PATH ?? ""}/`,
  resolve: { tsconfigPaths: true },
  plugins: [
    tailwindcss(),
    docsExamples(),
    docsContent(),
    {
      enforce: "pre",
      ...mdx({
        remarkPlugins: [remarkFrontmatter, remarkGfm],
        rehypePlugins: [
          rehypeSlug,
          [
            rehypeShiki,
            {
              themes: { light: "github-light", dark: "github-dark" },
              defaultColor: false,
              transformers: [codeMetadataTransformer],
            },
          ],
        ],
      }),
    },
    tanstackStart({
      prerender: { enabled: true, crawlLinks: false, failOnError: true },
    }),
    react(),
  ],
})
