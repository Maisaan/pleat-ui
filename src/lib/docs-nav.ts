export const DOCS_NAV = [
  { title: "Get started", slugs: ["index", "concepts", "agents"] },
  { title: "TanStack Table", slugs: ["table", "columns", "sorting", "selection", "pagination"] },
  { title: "Without TanStack", slugs: ["react", "html", "core"] },
] as const

export type DocsSlug = (typeof DOCS_NAV)[number]["slugs"][number]

export function docsPath(slug: string) {
  return slug === "index" ? "/docs/" : `/docs/${slug}/`
}

export function docsMarkdownPath(slug: string) {
  return slug === "index" ? "/docs.md" : `/docs/${slug}.md`
}
