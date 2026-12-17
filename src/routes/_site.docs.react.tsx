import { createFileRoute, Link } from "@tanstack/react-router"

import { CodeBlock } from "@/components/code-block"
import { ComponentPreview } from "@/components/component-preview"
import { DocsPage, InlineCode, PropertyList, SectionHeading } from "@/components/docs"
import { ReactIssueTable } from "@/components/examples/react-issue-table"
import { Installation } from "@/components/installation"

export const Route = createFileRoute("/_site/docs/react")({
  head: () => ({ meta: [{ title: "React · Pleat UI" }] }),
  component: ReactPage,
})

const TOC = [
  { id: "installation", title: "Installation" },
  { id: "props", title: "PleatTableView" },
  { id: "columns", title: "Columns" },
  { id: "hook", title: "usePleatLayout" },
]

const VIEW_PROPS = [
  { name: "data", type: "readonly T[]", description: "Rows to display in order. Your app handles filtering, sorting and pagination." },
  { name: "getRowId", type: "(row: T) => string", description: "Return a stable, unique ID to keep details with the right row." },
  { name: "columns", type: "readonly PleatViewColumn<T>[]", description: "Give each column a unique ID. Exactly one column should have the title role." },
  { name: "selection", type: "{ count, isSelected, clear, actions? }", description: "Supply the selected count, a row predicate, a clear callback and an optional function returning bulk action buttons." },
  { name: "sortControl", type: "ReactNode", description: "A control to show instead of individual headers in stacked mode." },
  { name: "onLayoutChange", type: "(layout: PleatLayout) => void", description: "Receives the initial unmeasured layout and subsequent layout or measurement changes." },
  { name: "...props", type: "div props", description: "Passed to the outer container, including className, style and ref." },
]

function ReactPage() {
  return (
    <DocsPage
      section="Responsive layout"
      title="React"
      description="Use PleatTableView with plain rows or build your own UI with the standalone hook. Both work without TanStack Table."
      toc={TOC}
      source="src/routes/_site.docs.react.tsx"
    >
      <ComponentPreview code="reactIssueTable" codeTitle="components/react-issue-table.tsx" initialWidth={320}>
        <ReactIssueTable />
      </ComponentPreview>
      <section>
        <SectionHeading id="installation">Installation</SectionHeading>
        <p>The styled view targets React 19, Tailwind CSS v4 and shadcn/ui. It includes the hook and core.</p>
        <Installation item="table-react" command="installReact" />
      </section>
      <section>
        <SectionHeading id="props">PleatTableView</SectionHeading>
        <PropertyList items={VIEW_PROPS} />
        <p>
          Keep <InlineCode>columns</InlineCode> and <InlineCode>getRowId</InlineCode> stable between renders.
          When editing a row, replace just that object in a new data array so Pleat can skip unchanged rows.
          If a renderer closes over changing state, include it in the dependencies of your column definitions.
        </p>
      </section>
      <section>
        <SectionHeading id="columns">Columns</SectionHeading>
        <p>
          Each column takes an ID, role, header and <InlineCode>cell(row)</InlineCode> renderer.
          Choose <InlineCode>title</InlineCode>, <InlineCode>required</InlineCode>, <InlineCode>optional</InlineCode> or{" "}
          <InlineCode>pinned</InlineCode>. The <Link to="/docs/core/" hash="partition" className="underline">core</Link> places these fields.
          Set <InlineCode>label</InlineCode> for non-text headers and <InlineCode>ariaSort</InlineCode> on sorted headers.
          Return false from <InlineCode>hasValue(row)</InlineCode> to omit a field from details.
        </p>
        <p>
          Pleat renders auto-sized headers and cells in an invisible copy too. Use stable, unique IDs per
          mount and keep data fetching outside cells. Set <InlineCode>width</InlineCode> in pixels to skip
          the copy for that column. Paginate large datasets to limit rendering work.
        </p>
      </section>
      <section>
        <SectionHeading id="hook">usePleatLayout</SectionHeading>
        <p>For custom markup, install just the hook and core. They require no UI library or CSS.</p>
        <CodeBlock name="installHook" />
        <CodeBlock name="hook" />
        <p>
          Follow the <Link to="/docs/core/" hash="observe" className="underline">measurement setup</Link> for the invisible table.
          Pass a new columns or data array when its contents change. The hook handles resize observation and cleanup.
          Your component handles expansion and keyboard input.
        </p>
      </section>
    </DocsPage>
  )
}
