import { createFileRoute } from "@tanstack/react-router"

import { CodeBlock } from "@/components/code-block"
import { DocsPage, InlineCode, PropertyList, SectionHeading } from "@/components/docs"

export const Route = createFileRoute("/_site/docs/columns")({
  head: () => ({ meta: [{ title: "Columns · Pleat UI" }] }),
  component: ColumnsPage,
})

const TOC = [
  { id: "row-title", title: "Row title" },
  { id: "always-visible", title: "Always-visible columns" },
  { id: "pinning", title: "Pinning" },
  { id: "column-settings", title: "Column settings" },
  { id: "memoized-cells", title: "Memoized cells" },
]

const COLUMN_META = [
  { name: "priority", type: "number", description: "Lower numbers stay visible longer. Columns without a number move into details first. If two numbers match, the earlier column stays visible longer." },
  { name: "label", type: "string", description: "Names the field in details and the sort menu. Defaults to the text header, then the column ID. Set this when your header is a component." },
  { name: "width", type: "number", description: "Sets the column width in pixels. By default, Pleat measures the header and cells on the current page. The title fills the remaining space." },
  { name: "minWidth", type: "number", description: "Applies to the title only. Pleat reserves up to this many pixels before moving other fields into details. Defaults to 180." },
]

function ColumnsPage() {
  return (
    <DocsPage
      section="Guides"
      title="Columns"
      description="Choose the row title, which fields stay in view, and the order the rest move into row details."
      toc={TOC}
      source="src/routes/_site.docs.columns.tsx"
    >
      <section>
        <SectionHeading id="row-title">Row title</SectionHeading>
        <p>
          Pleat uses the first unpinned column that reads a value from your data as the row title.
          If none reads a value, it uses the first unpinned column. Put the name or subject first.
          If every column is pinned, Pleat uses the first column as the title and stacks the others below it when space runs out.
        </p>
      </section>
      <section>
        <SectionHeading id="always-visible">Always-visible columns</SectionHeading>
        <p>
          Set <InlineCode>enableHiding: false</InlineCode> on a column to keep its value visible.
          When space runs out, it moves below the title. Other fields move into row details.
          Pleat skips empty strings, empty arrays, <InlineCode>null</InlineCode> and <InlineCode>undefined</InlineCode> in details.
        </p>
      </section>
      <section>
        <SectionHeading id="pinning">Pinning</SectionHeading>
        <p>
          Use <InlineCode>initialState.columnPinning</InlineCode> to keep controls visible. In stacked rows,
          columns pinned to <InlineCode>start</InlineCode> stay beside the title and those pinned to{" "}
          <InlineCode>end</InlineCode> move to the bottom of the row.
        </p>
        <CodeBlock name="pinning" />
      </section>
      <section>
        <SectionHeading id="column-settings">Column settings</SectionHeading>
        <p>Pass these optional settings in <InlineCode>meta</InlineCode>. Their TypeScript type is <InlineCode>PleatColumnMeta</InlineCode>.</p>
        <CodeBlock name="column" />
        <PropertyList items={COLUMN_META} nameLabel="Setting" />
      </section>
      <section>
        <SectionHeading id="memoized-cells">Memoized cells</SectionHeading>
        <p>
          Use <InlineCode>memoRowCell</InlineCode> when a cell depends only on the original record.
          The callback receives <InlineCode>row.original</InlineCode>. React can skip rendering both the
          visible cell and its measurement copy while that record stays the same.
        </p>
        <CodeBlock name="memoRowCell" title="components/issue-columns.tsx" />
        <p>
          Define the columns once, outside your component or with <InlineCode>useMemo</InlineCode>.
          Replace edited records in a new array and keep unchanged records by reference.
          Mutating a record in place can leave stale content on screen.
        </p>
        <p>
          In this example, selecting a row changes the Selection cell while its labels stay the same.
          Use a regular <InlineCode>cell</InlineCode> callback for selection, row position, table state
          or other changing inputs. A stable row ID preserves identity across sorts. The record reference
          tells <InlineCode>memoRowCell</InlineCode> when to refresh its content.
        </p>
      </section>
    </DocsPage>
  )
}
