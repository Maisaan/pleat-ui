import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { codeToHtml } from "shiki"
import type { Plugin } from "vite"

import { REGISTRY_URL } from "../src/lib/site.ts"

// Rewrites this repo's registry imports to the paths shadcn installs into (components.json aliases).
function withInstalledImports(code: string) {
  return code
    .replace(/@\/registry\/new-york\/ui\//g, "@/components/ui/")
    .replace(/@\/registry\/new-york\/blocks\/[^/]+\/(components|hooks|lib)\//g, "@/$1/")
}

function snippets(watch: (path: string) => void) {
  function example(file: string) {
    const path = resolve("src/components/examples", file)
    watch(path)
    return withInstalledImports(readFileSync(path, "utf8"))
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
  return <PleatTable table={table} className="bg-background rounded-lg border" />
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

const INSTALL_FOLDER: Record<string, string> = {
  "registry:component": "components",
  "registry:hook": "hooks",
  "registry:lib": "lib",
}

type RegistryItem = {
  name: string
  dependencies?: string[]
  registryDependencies?: string[]
  files: { path: string; type: string }[]
}

export type RegistrySourceName = "table" | "table-pagination"
const SOURCE_ITEMS: RegistrySourceName[] = ["table", "table-pagination"]

function highlight(code: string, lang: "tsx" | "bash") {
  return codeToHtml(code, {
    lang,
    themes: { light: "github-light", dark: "github-dark" },
    defaultColor: false,
  })
}

async function registrySources(watch: (path: string) => void) {
  const registryPath = resolve("registry.json")
  watch(registryPath)
  const { items } = JSON.parse(readFileSync(registryPath, "utf8")) as { items: RegistryItem[] }
  const entries = await Promise.all(SOURCE_ITEMS.map(async (name) => {
    const item = items.find((candidate) => candidate.name === name)
    if (!item) throw new Error(`registry.json has no item named ${name}`)
    const dependencies = `npm install ${(item.dependencies ?? []).join(" ")}`
    const components = `npx shadcn@latest add ${(item.registryDependencies ?? []).join(" ")}`
    const files = await Promise.all(item.files.map(async (file) => {
      const path = resolve(file.path)
      watch(path)
      const code = withInstalledImports(readFileSync(path, "utf8"))
      const fileName = file.path.split("/").at(-1)
      return { target: `${INSTALL_FOLDER[file.type]}/${fileName}`, code, html: await highlight(code, "tsx"), lang: "tsx" }
    }))
    return [name, {
      dependencies: { code: dependencies, html: await highlight(dependencies, "bash"), lang: "bash" },
      components: { code: components, html: await highlight(components, "bash"), lang: "bash" },
      files,
    }]
  }))
  return Object.fromEntries(entries)
}

// Share pre-highlighted examples between the static HTML and client-side navigation.
export function docsExamples(): Plugin {
  return {
    name: "pleat-docs-examples",
    resolveId(id) {
      if (id === "virtual:examples" || id === "virtual:registry-sources") return `\0${id}`
    },
    async load(id) {
      const watch = (path: string) => this.addWatchFile(path)
      if (id === "\0virtual:registry-sources") {
        return `export default ${JSON.stringify(await registrySources(watch))}`
      }
      if (id !== "\0virtual:examples") return
      const entries = await Promise.all(Object.entries(snippets(watch)).map(async ([name, code]) => {
        const lang = code.startsWith("npx ") ? "bash" : "tsx"
        return [name, { code, html: await highlight(code, lang), lang }]
      }))
      return `export default ${JSON.stringify(Object.fromEntries(entries))}`
    },
  }
}
