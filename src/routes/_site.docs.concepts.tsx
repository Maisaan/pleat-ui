import { createFileRoute } from "@tanstack/react-router"

import Content from "@/content/docs/concepts.mdx"
import { DocsPage, docsHead } from "@/components/docs"

export const Route = createFileRoute("/_site/docs/concepts")({
  head: () => docsHead("concepts"),
  component: ConceptsPage,
})

function ConceptsPage() {
  return <DocsPage slug="concepts" content={Content} />
}
