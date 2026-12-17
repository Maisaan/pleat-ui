import * as React from "react"
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router"

import { CodeBlock } from "@/components/code-block"
import { DocsPage, InlineCode, SectionHeading } from "@/components/docs"

export const Route = createFileRoute("/_site/docs/")({
  head: () => ({ meta: [{ title: "Quick start · Pleat UI" }] }),
  component: QuickStartPage,
})

const TOC = [
  { id: "install", title: "Install" },
  { id: "add-a-table", title: "Add a table" },
  { id: "render-it", title: "Render it" },
  { id: "next-steps", title: "Next steps" },
]

// The docs used to be one page; keep its section links working after the split.
const MOVED_SECTIONS = {
  "api-reference": { to: "/docs/table/" },
  table: { to: "/docs/table/" },
  layout: { to: "/docs/table/", hash: "layout-changes" },
  columns: { to: "/docs/columns/" },
  sorting: { to: "/docs/sorting/" },
  selection: { to: "/docs/selection/" },
  pagination: { to: "/docs/pagination/" },
} as const

function useMovedSectionRedirect() {
  const navigate = useNavigate()
  React.useEffect(() => {
    const target = MOVED_SECTIONS[window.location.hash.slice(1) as keyof typeof MOVED_SECTIONS]
    if (target) navigate({ ...target, replace: true })
  }, [navigate])
}

function QuickStartPage() {
  useMovedSectionRedirect()

  return (
    <DocsPage
      section="Get started"
      title="Quick start"
      description="Build a React table that keeps key information in view as it gets narrower."
      toc={TOC}
      source="src/routes/_site.docs.index.tsx"
    >
      <section>
        <SectionHeading id="install">Install</SectionHeading>
        <p>
          In a React project with shadcn/ui set up, run this command. It adds Pleat Table and installs
          TanStack Table v9.
        </p>
        <CodeBlock name="installTable" />
      </section>
      <section>
        <SectionHeading id="add-a-table">Add a table</SectionHeading>
        <p>Save this component as <InlineCode>components/issue-table.tsx</InlineCode>. It includes two sample issues.</p>
        <CodeBlock title="components/issue-table.tsx" name="issueTable" />
      </section>
      <section>
        <SectionHeading id="render-it">Render it</SectionHeading>
        <p>Render the table on a page. Pass your own rows with <InlineCode>issues</InlineCode> when you’re ready.</p>
        <CodeBlock name="renderTable" />
        <p>
          Narrow the page. Labels move into row details before Assignee. Open a row to see those fields.
          On the smallest screens, Status sits below the issue title.
        </p>
      </section>
      <section>
        <SectionHeading id="next-steps">Next steps</SectionHeading>
        <ul className="flex list-disc flex-col gap-2 ps-5 leading-relaxed">
          <li><Link to="/docs/columns/" className="font-medium underline underline-offset-4">Columns</Link>: choose which fields fold first and which stay in view.</li>
          <li><Link to="/docs/table/" className="font-medium underline underline-offset-4">PleatTable</Link>: props and layout events.</li>
          <li><Link to="/" className="font-medium underline underline-offset-4">Demo</Link>: try every setting on a full issue tracker.</li>
        </ul>
      </section>
    </DocsPage>
  )
}
