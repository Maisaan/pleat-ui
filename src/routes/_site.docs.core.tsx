import { createFileRoute } from "@tanstack/react-router"

import Content from "@/content/docs/core.mdx"
import { DocsPage, docsHead } from "@/components/docs"

export const Route = createFileRoute("/_site/docs/core")({
  head: () => docsHead("core"),
  component: CorePage,
})

function CorePage() {
  return <DocsPage slug="core" content={Content} />
}
