import { createFileRoute } from "@tanstack/react-router"

import Content from "@/content/docs/agents.mdx"
import { DocsPage, docsHead } from "@/components/docs"

export const Route = createFileRoute("/_site/docs/agents")({
  head: () => docsHead("agents"),
  component: AgentsPage,
})

function AgentsPage() {
  return <DocsPage slug="agents" content={Content} />
}
