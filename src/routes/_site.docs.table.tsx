import { createFileRoute } from "@tanstack/react-router"

import Content from "@/content/docs/table.mdx"
import { DocsPage, docsHead } from "@/components/docs"

export const Route = createFileRoute("/_site/docs/table")({
  head: () => docsHead("table"),
  component: TablePage,
})

function TablePage() {
  return <DocsPage slug="table" content={Content} />
}
