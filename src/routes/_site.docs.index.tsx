import * as React from "react"
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router"

import { ComponentPreview } from "@/components/component-preview"
import { ReactIssueTable } from "@/components/examples/react-issue-table"
import { CodeBlock } from "@/components/code-block"
import { DocsPage, InlineCode, SectionHeading } from "@/components/docs"

export const Route = createFileRoute("/_site/docs/")({
  head: () => ({ meta: [{ title: "Quick start · Pleat UI" }] }),
  component: QuickStartPage,
})

const TOC = [
  { id: "headless", title: "Headless core" },
  { id: "measurement", title: "Browser measurement" },
  { id: "react", title: "React" },
  { id: "install", title: "TanStack Table" },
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
      description="Use Pleat with your own renderer, plain React rows, or a TanStack Table instance."
      toc={TOC}
      source="src/routes/_site.docs.index.tsx"
    >
      <section>
        <SectionHeading id="headless">Headless core</SectionHeading>
        <p>
          Pleat decides which columns fit. You control the data, markup and interactions.
          Save <a className="underline" href={`${import.meta.env.BASE_URL}pleat/pleat-layout.js`} download>pleat-layout.js</a> beside
          your script and import it as an ES module. It runs in a browser or on the server without dependencies.
        </p>
        <CodeBlock name="headless" />
        <p>
          Give each column a unique ID and one column the <InlineCode>title</InlineCode> role.
          Lower priorities stay visible longer. Render <InlineCode>details</InlineCode> when a row opens.
          In stacked mode, put required <InlineCode>facts</InlineCode> below the title. Pinned columns
          stay visible, with <InlineCode>side: "end"</InlineCode> controls moving into <InlineCode>actions</InlineCode>.
        </p>
        <p>
          Use widths in pixels. The title reserves up to its <InlineCode>minWidth</InlineCode> (180 by default).
          Pass the previous layout as the second argument to <InlineCode>computePleatLayout</InlineCode> on resize
          to avoid flicker near a breakpoint.
        </p>
      </section>
      <section>
        <SectionHeading id="measurement">Browser measurement</SectionHeading>
        <p>
          For automatic sizing, save <a className="underline" href={`${import.meta.env.BASE_URL}pleat/pleat-dom.js`} download>pleat-dom.js</a> alongside
          the core. Pass your container and a separate, invisible measurement table that keeps all columns at
          their natural widths. Set <InlineCode>data-pleat-column</InlineCode> to each column ID on its header
          and mark the expander header with <InlineCode>data-pleat-expander</InlineCode>. Omit <InlineCode>width</InlineCode> on
          columns you want Pleat to measure.
        </p>
        <CodeBlock name="observe" />
        <p>Using shadcn/ui? Install both TypeScript files in your lib directory with one command.</p>
        <CodeBlock name="installCore" />
        <Link to="/docs/core/" className="underline underline-offset-4">Core API and TypeScript downloads</Link>
      </section>
      <section>
        <SectionHeading id="react">React</SectionHeading>
        <p>
          With shadcn/ui, install <InlineCode>PleatTableView</InlineCode> to get measurement, row expansion
          and keyboard navigation. Pass your rows and a cell renderer for each column. TanStack is optional.
        </p>
        <CodeBlock name="installReact" />
        <ComponentPreview code="reactIssueTable" codeTitle="components/react-issue-table.tsx" initialWidth={320}>
          <ReactIssueTable />
        </ComponentPreview>
        <Link to="/docs/react/" className="underline underline-offset-4">React props and the headless hook</Link>
      </section>
      <section>
        <SectionHeading id="install">TanStack Table</SectionHeading>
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
