import { createFileRoute } from "@tanstack/react-router"

import { CodeBlock } from "@/components/code-block"
import { ComponentPreview } from "@/components/component-preview"
import { DocsPage, InlineCode, PropertyList, SectionHeading } from "@/components/docs"
import { Installation } from "@/components/installation"
import { TeamIssueTable } from "@/components/examples/team-issue-table"

export const Route = createFileRoute("/_site/docs/table")({
  head: () => ({ meta: [{ title: "PleatTable · Pleat UI" }] }),
  component: TablePage,
})

const TOC = [
  { id: "installation", title: "Installation" },
  { id: "usage", title: "Usage" },
  { id: "props", title: "Props" },
  { id: "layout-changes", title: "Layout changes" },
]

// Starts narrow so some columns have already folded into row details.
const PREVIEW_START_WIDTH = 420

const TABLE_PROPS = [
  { name: "table", type: "Table<TFeatures, TData>", description: "Required. Pass the table you create with useTable and pleatTableFeatures." },
  { name: "selectionActions", type: "() => React.ReactNode", description: "Returns the buttons to show above selected rows. Leave it out to keep the column headers in place." },
  { name: "onLayoutChange", type: "(layout: PleatLayout) => void", description: "Receives the initial layout and updates when column widths, hidden columns or the layout change." },
  { name: "...props", type: "div props", description: "Pleat passes attributes such as className, id and style to the outer div. The table supplies its own children." },
]

const LAYOUT_FIELDS = [
  { name: "kind", type: '"table" | "collapsed" | "stacked"', description: "In table mode, all columns fit. In collapsed mode, some move into details. In stacked mode, required fields sit below the title." },
  { name: "hiddenColumnIds", type: "string[]", description: "IDs of columns that moved into row details. Columns you hid yourself are excluded." },
  { name: "columnWidths", type: "Record<string, number>", description: "Width in pixels for each column except the title, keyed by column ID." },
  { name: "expanderWidth", type: "number", description: "Width in pixels of the cell that holds the button for opening row details." },
]

function TablePage() {
  return (
    <DocsPage
      section="Components"
      title="PleatTable"
      description="A TanStack table that moves less important columns into row details as it gets narrower."
      toc={TOC}
      source="src/routes/_site.docs.table.tsx"
    >
      <ComponentPreview code="teamIssueTable" codeTitle="components/team-issue-table.tsx" initialWidth={PREVIEW_START_WIDTH}>
        <TeamIssueTable />
      </ComponentPreview>
      <section>
        <SectionHeading id="installation">Installation</SectionHeading>
        <Installation item="table" command="installTable" />
      </section>
      <section>
        <SectionHeading id="usage">Usage</SectionHeading>
        <p>
          Import <InlineCode>PleatTable</InlineCode> and <InlineCode>pleatTableFeatures</InlineCode> from{" "}
          <InlineCode>@/components/pleat-table</InlineCode>. Include <InlineCode>pleatTableFeatures</InlineCode> in
          your table setup to pin and hide columns and set their display order when space runs out.
        </p>
        <CodeBlock name="table" />
      </section>
      <section>
        <SectionHeading id="props">Props</SectionHeading>
        <PropertyList items={TABLE_PROPS} />
        <p>
          Writing a reusable table wrapper in TypeScript? Use <InlineCode>TFeatures extends PleatTableFeatures</InlineCode> to
          check that the table supports pinning and hiding columns.
        </p>
      </section>
      <section>
        <SectionHeading id="layout-changes">Layout changes</SectionHeading>
        <p>
          Use <InlineCode>onLayoutChange</InlineCode> to see how the table fits its container.
          The first <InlineCode>PleatLayout</InlineCode> starts in table mode with no measurements.
          For styling, use the <InlineCode>data-layout</InlineCode> attribute on the wrapper or table.
        </p>
        <CodeBlock name="layout" />
        <PropertyList items={LAYOUT_FIELDS} nameLabel="Field" />
      </section>
    </DocsPage>
  )
}
