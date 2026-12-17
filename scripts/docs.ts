import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import GithubSlugger from "github-slugger"
import type { Code, Paragraph, Root, RootContent } from "mdast"
import type { MdxJsxAttribute, MdxJsxFlowElement } from "mdast-util-mdx-jsx"
import { toString as mdastToString } from "mdast-util-to-string"
import remarkFrontmatter from "remark-frontmatter"
import remarkGfm from "remark-gfm"
import remarkMdx from "remark-mdx"
import remarkParse from "remark-parse"
import remarkStringify from "remark-stringify"
import type { ShikiTransformer } from "shiki"
import { unified } from "unified"
import { visit } from "unist-util-visit"
import type { Plugin } from "vite"
import { parse as parseYaml } from "yaml"

import { DOCS_NAV, docsMarkdownPath, docsPath } from "../src/lib/docs-nav.ts"
import { REGISTRY_URL, SITE_URL } from "../src/lib/site.ts"
import { snippets } from "./examples.ts"

export type DocsPageMeta = {
  slug: string
  group: string
  title: string
  description: string
  toc: { id: string; title: string }[]
  path: string
  markdownPath: string
  source: string
}

type ParsedPage = DocsPageMeta & { tree: Root; headingIds: Set<string> }

const SITE_DESCRIPTION =
  "Responsive tables for HTML, React and TanStack Table. When columns stop fitting, less important ones fold into expandable row details instead of scrolling sideways. A headless core works in any framework."

const mdxParser = unified().use(remarkParse).use(remarkMdx).use(remarkFrontmatter).use(remarkGfm)

function parsePage(slug: string, group: string): ParsedPage {
  const source = `src/content/docs/${slug}.mdx`
  const tree = mdxParser.parse(readFileSync(resolve(source), "utf8"))
  const frontmatter = tree.children[0]?.type === "yaml" ? parseYaml(tree.children[0].value) : {}
  if (typeof frontmatter.title !== "string" || typeof frontmatter.description !== "string") {
    throw new Error(`${source} needs a title and description in its frontmatter`)
  }

  // Matches rehype-slug, which numbers repeated headings across every level.
  const slugger = new GithubSlugger()
  const headingIds = new Set<string>()
  const toc: DocsPageMeta["toc"] = []
  visit(tree, "heading", (heading) => {
    const title = mdastToString(heading)
    const id = slugger.slug(title)
    headingIds.add(id)
    if (heading.depth === 2) toc.push({ id, title })
  })

  return {
    slug,
    group,
    title: frontmatter.title,
    description: frontmatter.description,
    toc,
    path: docsPath(slug),
    markdownPath: docsMarkdownPath(slug),
    source,
    tree,
    headingIds,
  }
}

function pageMeta({ slug, group, title, description, toc, path, markdownPath, source }: ParsedPage): DocsPageMeta {
  return { slug, group, title, description, toc, path, markdownPath, source }
}

function readDocs() {
  const pages = DOCS_NAV.flatMap((group) => group.slugs.map((slug) => parsePage(slug, group.title)))
  const byPath = new Map(pages.map((page) => [page.path, page]))

  for (const page of pages) {
    visit(page.tree, "link", ({ url }) => {
      if (url.startsWith("#")) {
        if (!page.headingIds.has(url.slice(1))) throw new Error(`${page.source} links to missing heading ${url}`)
        return
      }
      if (!url.startsWith("/docs/")) return
      const [path, hash] = url.split("#")
      const target = byPath.get(path)
      if (!target) throw new Error(`${page.source} links to unknown page ${url}`)
      if (hash && !target.headingIds.has(hash)) throw new Error(`${page.source} links to missing heading ${url}`)
    })
  }
  return pages
}

function attribute(element: MdxJsxFlowElement, name: string) {
  const match = element.attributes.find(
    (attr): attr is MdxJsxAttribute => attr.type === "mdxJsxAttribute" && attr.name === name
  )
  const value = match?.value
  if (value === undefined || value === null) return undefined
  if (typeof value !== "string") throw new Error(`<${element.name} ${name}> must be a string in docs MDX`)
  return value
}

type Snippets = Record<string, { code: string; lang: string }>

function snippetCode(examples: Snippets, name: string | undefined, title?: string): Code {
  if (!name || !Object.hasOwn(examples, name)) throw new Error(`Unknown docs snippet ${name}`)
  const snippet = examples[name]
  return { type: "code", lang: snippet.lang, meta: title ? `title="${title}"` : null, value: snippet.code.trimEnd() }
}

function paragraph(text: string): Paragraph {
  return { type: "paragraph", children: [{ type: "text", value: text }] }
}

function linkParagraph(text: string, url: string): Paragraph {
  return {
    type: "paragraph",
    children: [
      { type: "text", value: text },
      { type: "link", url, children: [{ type: "text", value: url }] },
    ],
  }
}

// Preserve the same copyable example in the Markdown version of each live preview.
function elementToMarkdown(element: MdxJsxFlowElement, examples: Snippets): RootContent[] {
  switch (element.name) {
    case "CodeBlock":
      return [snippetCode(examples, attribute(element, "name"), attribute(element, "title"))]
    case "ComponentPreview":
      return [snippetCode(examples, attribute(element, "code"), attribute(element, "codeTitle"))]
    case "Installation":
      return [
        snippetCode(examples, attribute(element, "item")),
        linkParagraph(
          "To copy the files by hand, read them from ",
          `${REGISTRY_URL}/${attribute(element, "item")}.json`
        ),
      ]
    default:
      return element.children as RootContent[]
  }
}

function absoluteUrl(url: string) {
  if (!url.startsWith("/")) return url
  if (!url.startsWith("/docs/")) return `${SITE_URL}${url}`
  const [path, hash] = url.split("#")
  const slug = path === "/docs/" ? "index" : path.slice("/docs/".length, -1)
  return `${SITE_URL}${docsMarkdownPath(slug)}${hash ? `#${hash}` : ""}`
}

function pageMarkdown(page: ParsedPage, examples: Snippets) {
  const tree = structuredClone(page.tree)
  visit(tree, (node, index, parent) => {
    if (!parent || index === undefined) return
    if (node.type === "yaml" || node.type === "mdxjsEsm") {
      parent.children.splice(index, 1)
      return index
    }
    if (node.type === "mdxJsxFlowElement") {
      parent.children.splice(index, 1, ...elementToMarkdown(node, examples))
      return index
    }
    if (node.type.startsWith("mdx")) throw new Error(`${page.source} uses ${node.type}, which has no Markdown form`)
    if (node.type === "link") node.url = absoluteUrl(node.url)
  })
  tree.children.unshift(
    { type: "heading", depth: 1, children: [{ type: "text", value: page.title }] },
    { type: "blockquote", children: [paragraph(page.description)] }
  )
  return unified().use(remarkStringify, { bullet: "-", fences: true, rule: "-" }).use(remarkGfm).stringify(tree)
}

function registryItems() {
  const { items } = JSON.parse(readFileSync(resolve("registry.json"), "utf8")) as {
    items: { name: string; title: string; description: string }[]
  }
  return items
}

function llmsIndex(pages: ParsedPage[]) {
  const sections = DOCS_NAV.map((group) =>
    [
      `## ${group.title}`,
      "",
      ...pages
        .filter((page) => page.group === group.title)
        .map((page) => `- [${page.title}](${SITE_URL}${page.markdownPath}): ${page.description}`),
    ].join("\n")
  )
  const registry = registryItems().map(
    (item) => `- [${item.title}](${REGISTRY_URL}/${item.name}.json): ${item.description}`
  )
  return [
    "# Pleat UI",
    "",
    `> ${SITE_DESCRIPTION}`,
    "",
    `Every docs page is also available as Markdown by adding .md to its path. All pages in one file: ${SITE_URL}/llms-full.txt`,
    "",
    ...sections.flatMap((section) => [section, ""]),
    "## shadcn registry",
    "",
    ...registry,
    "",
  ].join("\n")
}

function agentFiles() {
  const pages = readDocs()
  const examples = snippets(() => {})
  const markdown = pages.map((page) => [page.markdownPath, pageMarkdown(page, examples)] as const)
  return new Map<string, string>([
    ...markdown,
    ["/llms.txt", llmsIndex(pages)],
    ["/llms-full.txt", markdown.map(([, text]) => text).join("\n---\n\n")],
  ])
}

export const codeMetadataTransformer: ShikiTransformer = {
  name: "pleat-code-metadata",
  pre(node) {
    node.properties["data-code"] = this.source
    node.properties["data-lang"] = this.options.lang
    const title = /title="([^"]+)"/.exec(this.options.meta?.__raw ?? "")?.[1]
    if (title) node.properties["data-title"] = title
  },
}

export function docsContent(): Plugin {
  return {
    name: "pleat-docs-content",
    resolveId(id) {
      if (id === "virtual:docs") return "\0virtual:docs"
    },
    load(id) {
      if (id !== "\0virtual:docs") return
      const pages = readDocs()
      for (const page of pages) this.addWatchFile(resolve(page.source))
      return `export default ${JSON.stringify(pages.map(pageMeta))}`
    },
    configureServer(server) {
      const base = server.config.base.replace(/\/$/, "")
      server.middlewares.use((request, response, next) => {
        const path = request.url?.split("?")[0].slice(base.length)
        if (!path || !(path.endsWith(".md") || path.endsWith(".txt"))) return next()
        const body = agentFiles().get(path)
        if (body === undefined) return next()
        response.setHeader("Content-Type", `${path.endsWith(".md") ? "text/markdown" : "text/plain"}; charset=utf-8`)
        response.end(body)
      })
    },
    generateBundle() {
      if (this.environment.name !== "client") return
      for (const [path, source] of agentFiles()) {
        this.emitFile({ type: "asset", fileName: path.slice(1), source })
      }
    },
  }
}
