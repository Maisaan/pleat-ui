import { createFileRoute } from "@tanstack/react-router"

import Content from "@/content/docs/selection.mdx"
import { DocsPage, docsHead } from "@/components/docs"

export const Route = createFileRoute("/_site/docs/selection")({
  head: () => docsHead("selection"),
  component: SelectionPage,
})

function SelectionPage() {
  return <DocsPage slug="selection" content={Content} />
}
