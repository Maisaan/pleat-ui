import { createFileRoute } from "@tanstack/react-router"

import Content from "@/content/docs/sorting.mdx"
import { DocsPage, docsHead } from "@/components/docs"

export const Route = createFileRoute("/_site/docs/sorting")({
  head: () => docsHead("sorting"),
  component: SortingPage,
})

function SortingPage() {
  return <DocsPage slug="sorting" content={Content} />
}
