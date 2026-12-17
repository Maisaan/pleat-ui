import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { codeToHtml } from "shiki"
import type { Plugin } from "vite"

import { REGISTRY_URL } from "../src/lib/site.ts"

function snippets(watch: (path: string) => void) {
  function example(file: string) {
    const path = resolve("src/components/examples", file)
    watch(path)
    return readFileSync(path, "utf8")
      .replace(/@\/registry\/new-york\/blocks\/[^/]+\/components\//g, "@/components/")
  }

  return {
    installTable: `npx shadcn@latest add ${REGISTRY_URL}/table.json`,
    issueTable: example("issue-table.tsx"),
    teamIssueTable: example("team-issue-table.tsx"),
    renderTable: `import { IssueTable } from "@/components/issue-table"

export default function Page() {
  return <IssueTable />
}`,
    table: `const features = tableFeatures({ ...pleatTableFeatures })

function IssueTable({ issues }: { issues: Issue[] }) {
  const table = useTable({ features, columns, data: issues })
  return <PleatTable table={table} className="rounded-md border" />
}`,
    pinning: `initialState: {
  columnPinning: { start: ["select"], end: ["actions"] },
}`,
    column: `columnHelper.accessor("assignee", {
  header: "Assignee",
  meta: { priority: 1, width: 140 },
})`,
    layout: `<PleatTable
  table={table}
  onLayoutChange={({ kind, hiddenColumnIds }) => {
    console.log(kind, hiddenColumnIds)
  }}
/>`,
    sorting: `import { createSortedRowModel, rowSortingFeature, sortFn_alphanumeric, sortFn_text } from "@tanstack/react-table"
import { PleatTableSortHeader } from "@/components/pleat-table"

const features = tableFeatures({
  ...pleatTableFeatures,
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, text: sortFn_text },
})

const columnHelper = createColumnHelper<typeof features, Issue>()
const columns = columnHelper.columns([
  columnHelper.accessor("title", {
    header: PleatTableSortHeader,
    meta: { label: "Issue" },
  }),
  columnHelper.accessor("status", { header: "Status", enableSorting: false }),
])`,
    selection: `import { rowSelectionFeature } from "@tanstack/react-table"

const features = tableFeatures({ ...pleatTableFeatures, rowSelectionFeature })`,
    checkbox: `columnHelper.display({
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
})`,
    rowIds: `const table = useTable({
  features,
  columns,
  data: issues,
  getRowId: (issue) => issue.id,
  initialState: { columnPinning: { start: ["select"], end: [] } },
})`,
    actions: `<PleatTable
  table={table}
  selectionActions={() => (
    <button onClick={() => table.toggleAllRowsSelected(true)}>Select all</button>
  )}
/>`,
    installPagination: `npx shadcn@latest add ${REGISTRY_URL}/table-pagination.json`,
    pagination: `<PleatTablePagination table={table} pageSizes={[5, 10, 20]} />`,
    paginatedTable: example("paginated-issue-table.tsx"),
  }
}

export type ExampleName = keyof ReturnType<typeof snippets>

// Share pre-highlighted examples between the static HTML and client-side navigation.
export function docsExamples(): Plugin {
  return {
    name: "pleat-docs-examples",
    resolveId(id) {
      if (id === "virtual:examples") return "\0virtual:examples"
    },
    async load(id) {
      if (id !== "\0virtual:examples") return
      const examples = snippets((path) => this.addWatchFile(path))
      const entries = await Promise.all(Object.entries(examples).map(async ([name, code]) => {
        const lang = code.startsWith("npx ") ? "bash" : "tsx"
        const html = await codeToHtml(code, {
          lang,
          themes: { light: "github-light", dark: "github-dark" },
          defaultColor: false,
        })
        return [name, { code, html, lang }]
      }))
      return `export default ${JSON.stringify(Object.fromEntries(entries))}`
    },
  }
}
