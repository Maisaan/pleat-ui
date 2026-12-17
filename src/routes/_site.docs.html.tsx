import { createFileRoute } from "@tanstack/react-router"

import Content from "@/content/docs/html.mdx"
import { DocsPage, docsHead } from "@/components/docs"

export const Route = createFileRoute("/_site/docs/html")({
  head: () => docsHead("html"),
  component: HtmlPage,
})

function HtmlPage() {
  return <DocsPage slug="html" content={Content} />
}
