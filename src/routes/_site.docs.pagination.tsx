import { createFileRoute } from "@tanstack/react-router"

import Content from "@/content/docs/pagination.mdx"
import { DocsPage, docsHead } from "@/components/docs"

export const Route = createFileRoute("/_site/docs/pagination")({
  head: () => docsHead("pagination"),
  component: PaginationPage,
})

function PaginationPage() {
  return <DocsPage slug="pagination" content={Content} />
}
