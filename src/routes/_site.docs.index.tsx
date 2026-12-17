import * as React from "react"
import { createFileRoute, useNavigate } from "@tanstack/react-router"

import Content from "@/content/docs/index.mdx"
import { DocsPage, docsHead } from "@/components/docs"

export const Route = createFileRoute("/_site/docs/")({
  head: () => docsHead("index"),
  component: IntroductionPage,
})

// Older versions of the docs kept these sections on this page.
const MOVED_SECTIONS = {
  "api-reference": { to: "/docs/table/" },
  table: { to: "/docs/table/" },
  layout: { to: "/docs/table/", hash: "layout-changes" },
  columns: { to: "/docs/columns/" },
  sorting: { to: "/docs/sorting/" },
  selection: { to: "/docs/selection/" },
  pagination: { to: "/docs/pagination/" },
  headless: { to: "/docs/core/" },
  measurement: { to: "/docs/core/", hash: "measure-in-the-browser" },
  react: { to: "/docs/react/" },
} as const

function useMovedSectionRedirect() {
  const navigate = useNavigate()
  React.useEffect(() => {
    const target = MOVED_SECTIONS[window.location.hash.slice(1) as keyof typeof MOVED_SECTIONS]
    if (target) navigate({ ...target, replace: true })
  }, [navigate])
}

function IntroductionPage() {
  useMovedSectionRedirect()
  return <DocsPage slug="index" content={Content} />
}
