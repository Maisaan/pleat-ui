import { createFileRoute } from "@tanstack/react-router"

import Content from "@/content/docs/columns.mdx"
import { DocsPage, docsHead } from "@/components/docs"

export const Route = createFileRoute("/_site/docs/columns")({
  head: () => docsHead("columns"),
  component: ColumnsPage,
})

function ColumnsPage() {
  return <DocsPage slug="columns" content={Content} />
}
