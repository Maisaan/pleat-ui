import { createFileRoute } from "@tanstack/react-router"

import Content from "@/content/docs/react.mdx"
import { DocsPage, docsHead } from "@/components/docs"

export const Route = createFileRoute("/_site/docs/react")({
  head: () => docsHead("react"),
  component: ReactPage,
})

function ReactPage() {
  return <DocsPage slug="react" content={Content} />
}
