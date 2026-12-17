import type { Metadata } from "next"

import { CodeBlock } from "@/components/code-block"
import { InlineCode, PageHeader, PropertyList, SectionHeading } from "@/components/docs"
import { readExample } from "@/lib/examples"
import { REGISTRY_URL } from "@/lib/site"

export const metadata: Metadata = { title: "Docs" }

const SECTIONS = [
  ["quick-start", "Quick start"],
  ["api-reference", "API reference"],
  ["table", "PleatTable"],
  ["columns", "Columns"],
  ["layout", "Layout changes"],
  ["sorting", "Sorting"],
  ["selection", "Row selection"],
  ["pagination", "Pagination"],
]

const TABLE_PROPS = [
  { name: "table", type: "Table<TFeatures, TData>", description: "Required. Pass the table you create with useTable and pleatTableFeatures." },
  { name: "selectionActions", type: "() => React.ReactNode", description: "Returns the buttons to show above selected rows. Leave it out to keep the column headers in place." },
  { name: "onLayoutChange", type: "(layout: PleatLayout) => void", description: "Receives the initial layout and updates when column widths, hidden columns or the layout change." },
  { name: "...props", type: "div props", description: "Pleat passes attributes such as className, id and style to the outer div. The table supplies its own children." },
]

const COLUMN_META = [
  { name: "priority", type: "number", description: "Lower numbers stay visible longer. Columns without a number move into details first. If two numbers match, the earlier column stays visible longer." },
  { name: "label", type: "string", description: "Names the field in details and the sort menu. Defaults to the text header, then the column ID. Set this when your header is a component." },
  { name: "width", type: "number", description: "Sets the column width in pixels. By default, Pleat measures the header and cells on the current page. The title fills the remaining space." },
  { name: "minWidth", type: "number", description: "Applies to the title only. Pleat reserves up to this many pixels before moving other fields into details. Defaults to 180." },
]

const LAYOUT_FIELDS = [
  { name: "kind", type: '"table" | "collapsed" | "stacked"', description: "In table mode, all columns fit. In collapsed mode, some move into details. In stacked mode, required fields sit below the title." },
  { name: "hiddenColumnIds", type: "string[]", description: "IDs of columns that moved into row details. Columns you hid yourself are excluded." },
  { name: "columnWidths", type: "Record<string, number>", description: "Width in pixels for each column except the title, keyed by column ID." },
  { name: "expanderWidth", type: "number", description: "Width in pixels of the cell that holds the button for opening row details." },
]

const PAGINATION_PROPS = [
  { name: "table", type: "Table<TFeatures, TData>", description: "Required. Pass the same table you use to display the rows. It must include rowPaginationFeature." },
  { name: "pageSizes", type: "number[]", description: "Choices in the rows-per-page menu. Defaults to [10, 20, 50]. Include the starting page size you set on the table." },
  { name: "...props", type: "nav props", description: "Pleat passes attributes to the outer nav, which has its own children. Its accessible label defaults to “Pagination”." },
]

export default async function DocsPage() {
  const [example, paginatedExample] = await Promise.all([
    readExample("issue-table.tsx"),
    readExample("paginated-issue-table.tsx"),
  ])

  return (
    <div className="mx-auto grid max-w-5xl items-start gap-8 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-12">
      <nav aria-label="On this page" className="lg:sticky lg:top-24">
        <h2 className="mb-2 text-sm font-medium">On this page</h2>
        <div className="flex flex-wrap gap-x-4 lg:flex-col lg:border-s lg:ps-4">
          {SECTIONS.map(([id, title]) => (
            <a key={id} href={`#${id}`} className="text-muted-foreground hover:text-foreground py-2 text-sm hover:underline">
              {title}
            </a>
          ))}
        </div>
      </nav>
      <article className="flex min-w-0 flex-col gap-10 [&_section]:flex [&_section]:flex-col [&_section]:gap-4 [&_section>p]:text-sm [&_section>p]:leading-relaxed">
        <PageHeader
          title="Pleat Table docs"
          description="Build a React table that keeps key information in view as the table gets narrower."
        />
        <section>
          <SectionHeading id="quick-start">Quick start</SectionHeading>
          <p>
            In a React project with shadcn/ui set up, run this command. It adds Pleat Table and installs
            TanStack Table v9.
          </p>
          <CodeBlock lang="bash" code={`npx shadcn@latest add ${REGISTRY_URL}/table.json`} />
          <p>Save this component as <InlineCode>components/issue-table.tsx</InlineCode>. It includes two sample issues.</p>
          <CodeBlock title="components/issue-table.tsx" code={example} />
          <p>Render the table on a page. Pass your own rows with <InlineCode>issues</InlineCode> when you’re ready.</p>
          <CodeBlock code={`import { IssueTable } from "@/components/issue-table"

export default function Page() {
  return <IssueTable />
}`} />
          <p>
            Narrow the page. Labels move into row details before Assignee. Open a row to see those fields.
            On the smallest screens, Status sits below the issue title.
          </p>
        </section>

        <div className="border-t pt-8">
          <h2 id="api-reference" className="scroll-m-20 text-2xl font-semibold tracking-tight">API reference</h2>
        </div>
        <section>
          <SectionHeading id="table">PleatTable</SectionHeading>
          <p>
            Import <InlineCode>PleatTable</InlineCode> and <InlineCode>pleatTableFeatures</InlineCode> from{" "}
            <InlineCode>@/components/pleat-table</InlineCode>. Include <InlineCode>pleatTableFeatures</InlineCode> in
            your table setup to pin and hide columns and set their display order when space runs out.
          </p>
          <CodeBlock code={`const features = tableFeatures({ ...pleatTableFeatures })

function IssueTable({ issues }: { issues: Issue[] }) {
  const table = useTable({ features, columns, data: issues })
  return <PleatTable table={table} className="rounded-md border" />
}`} />
          <PropertyList items={TABLE_PROPS} />
          <p>
            Writing a reusable table wrapper in TypeScript? Use <InlineCode>TFeatures extends PleatTableFeatures</InlineCode> to
            check that the table supports pinning and hiding columns.
          </p>
        </section>

        <section>
          <SectionHeading id="columns">Columns</SectionHeading>
          <p>
            Pleat uses the first unpinned column that reads a value from your data as the row title.
            If none reads a value, it uses the first unpinned column. Put the name or subject first.
          </p>
          <p>
            Set <InlineCode>enableHiding: false</InlineCode> on a column to keep its value visible.
            When space runs out, it moves below the title. Other fields move into row details.
            Pleat skips empty strings, empty arrays, <InlineCode>null</InlineCode> and <InlineCode>undefined</InlineCode> in details.
          </p>
          <p>
            Use <InlineCode>initialState.columnPinning</InlineCode> to keep controls visible. In stacked rows,
            columns pinned to <InlineCode>start</InlineCode> stay beside the title and those pinned to{" "}
            <InlineCode>end</InlineCode> move to the bottom of the row.
          </p>
          <CodeBlock code={`initialState: {
  columnPinning: { start: ["select"], end: ["actions"] },
}`} />
          <h3 className="mt-2 font-semibold">Column settings</h3>
          <p>Pass these optional settings in <InlineCode>meta</InlineCode>. Their TypeScript type is <InlineCode>PleatColumnMeta</InlineCode>.</p>
          <CodeBlock code={`columnHelper.accessor("assignee", {
  header: "Assignee",
  meta: { priority: 1, width: 140 },
})`} />
          <PropertyList items={COLUMN_META} />
        </section>

        <section>
          <SectionHeading id="layout">Layout changes</SectionHeading>
          <p>
            Use <InlineCode>onLayoutChange</InlineCode> to see how the table fits its container.
            The first <InlineCode>PleatLayout</InlineCode> starts in table mode with no measurements.
            For styling, use the <InlineCode>data-layout</InlineCode> attribute on the wrapper or table.
          </p>
          <CodeBlock code={`<PleatTable
  table={table}
  onLayoutChange={({ kind, hiddenColumnIds }) => {
    console.log(kind, hiddenColumnIds)
  }}
/>`} />
          <PropertyList items={LAYOUT_FIELDS} />
        </section>

        <section>
          <SectionHeading id="sorting">Sorting</SectionHeading>
          <p>
            Add sorting to your table and use <InlineCode>PleatTableSortHeader</InlineCode> as the header
            for each sortable column. It reads the column from TanStack and uses <InlineCode>meta.label</InlineCode> for the button text.
          </p>
          <CodeBlock code={`import { createSortedRowModel, rowSortingFeature } from "@tanstack/react-table"
import { PleatTableSortHeader } from "@/components/pleat-table"

const features = tableFeatures({
  ...pleatTableFeatures,
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
})

const columnHelper = createColumnHelper<typeof features, Issue>()
const columns = columnHelper.columns([
  columnHelper.accessor("title", {
    header: PleatTableSortHeader,
    meta: { label: "Issue" },
  }),
  columnHelper.accessor("status", { header: "Status", enableSorting: false }),
])`} />
          <p>
            In stacked rows, a menu replaces the sort buttons. Set <InlineCode>enableSorting: false</InlineCode> to leave a column out of the menu.
          </p>
        </section>

        <section>
          <SectionHeading id="selection">Row selection</SectionHeading>
          <p>
            Add <InlineCode>rowSelectionFeature</InlineCode> to the features from the quick start.
            Put this checkbox column first in the columns array.
          </p>
          <CodeBlock code={`import { rowSelectionFeature } from "@tanstack/react-table"

const features = tableFeatures({ ...pleatTableFeatures, rowSelectionFeature })`} />
          <CodeBlock code={`columnHelper.display({
  id: "select",
  header: "Select",
  cell: ({ row }) => (
    <input
      type="checkbox"
      aria-label={\`Select \${row.original.title}\`}
      checked={row.getIsSelected()}
      onChange={row.getToggleSelectedHandler()}
    />
  ),
})`} />
          <p>
            Pin the checkbox column so it stays visible. If your data can change, give each issue a unique
            ID and use <InlineCode>getRowId</InlineCode> to keep the right rows selected.
          </p>
          <CodeBlock code={`const table = useTable({
  features,
  columns,
  data: issues,
  getRowId: (issue) => issue.id,
  initialState: { columnPinning: { start: ["select"], end: [] } },
})`} />
          <p>
            When you pass <InlineCode>selectionActions</InlineCode>, selecting a row shows your buttons,
            the selected count and a clear button. Use <InlineCode>table.getSelectedRowModel().rows</InlineCode> to
            read the selection.
          </p>
          <CodeBlock code={`<PleatTable
  table={table}
  selectionActions={() => (
    <button onClick={() => table.toggleAllRowsSelected(true)}>Select all</button>
  )}
/>`} />
          <p>
            With focus on a row checkbox, press ↑ or ↓ to move between rows, Home or End to jump to
            the first or last row on the page, or Escape to clear the selection.
          </p>
        </section>

        <section>
          <SectionHeading id="pagination">Pagination</SectionHeading>
          <p>
            Add <InlineCode>PleatTablePagination</InlineCode> if you want to split rows across pages.
            You can also use it with another TanStack table.
          </p>
          <CodeBlock lang="bash" code={`npx shadcn@latest add ${REGISTRY_URL}/table-pagination.json`} />
          <p>
            For data you already have in the browser, add <InlineCode>rowPaginationFeature</InlineCode> and{" "}
            <InlineCode>paginatedRowModel: createPaginatedRowModel()</InlineCode> to your features.
            The first page has index <InlineCode>0</InlineCode>. Set the starting number of rows in{" "}
            <InlineCode>initialState.pagination.pageSize</InlineCode>.
          </p>
          <p>Import <InlineCode>PleatTablePagination</InlineCode> from{" "}
            <InlineCode>@/components/pleat-table-pagination</InlineCode> and place it below your table.
          </p>
          <CodeBlock code={`<PleatTablePagination table={table} pageSizes={[5, 10, 20]} />`} />
          <PropertyList items={PAGINATION_PROPS} />
          <p>
            Below 512 px, the bar hides the “Rows per page” label. Below 448 px, it hides the menu too.
            Below 320 px, only the page count and the previous and next buttons remain.
          </p>
          <details>
            <summary className="cursor-pointer py-2 text-sm font-medium hover:underline">Full pagination example</summary>
            <CodeBlock className="mt-2" title="components/paginated-issue-table.tsx" code={paginatedExample} />
          </details>
        </section>
      </article>
    </div>
  )
}
