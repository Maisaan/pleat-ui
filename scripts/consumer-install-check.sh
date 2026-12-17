#!/usr/bin/env bash
# Installs the pleat registry items into a fresh shadcn TanStack Start app and builds it.
# Usage: scripts/consumer-install-check.sh <empty-work-dir> [table-item-url] [radix|base]
# radix copies the site demo (it uses the Radix Checkbox); base checks the items alone on shadcn's default Base UI style.
set -euo pipefail

work_dir=$1
item_url=${2:-http://127.0.0.1:3104/r/table.json}
component_base=${3:-radix}
repo_dir=$(cd "$(dirname "$0")/.." && pwd)
demo_dir=$repo_dir/registry/new-york/blocks/pleat-table-demo

mkdir -p "$work_dir"
cd "$work_dir"
CI=1 pnpm dlx shadcn@latest init -t start -b "$component_base" -p nova -n start-app --no-monorepo -y </dev/null
cd start-app
CI=1 pnpm dlx shadcn@latest add "$item_url" -y </dev/null
CI=1 pnpm dlx shadcn@latest add "${item_url%table.json}table-pagination.json" -y </dev/null

if [ "$component_base" = radix ]; then
  CI=1 pnpm dlx shadcn@latest add checkbox -y </dev/null
  mkdir -p src/components/demo
  rewrite_imports() {
    sed -e 's#@/registry/new-york/ui/#@/components/ui/#' \
        -e 's#@/registry/new-york/blocks/pleat-table/components/pleat-table#@/components/pleat-table#' \
        -e 's#@/registry/new-york/blocks/pleat-table-pagination/components/pleat-table-pagination#@/components/pleat-table-pagination#' \
        -e 's#@/registry/new-york/blocks/pleat-table-demo/#@/components/demo/#' "$1"
  }
  for file in columns.tsx pleat-table-demo.tsx selection-cells.tsx sample-issues.ts; do
    rewrite_imports "$demo_dir/$file" > "src/components/demo/$file"
  done

  cat > src/routes/index.tsx <<'PAGE'
import { createFileRoute } from "@tanstack/react-router"
import { PleatTableDemo } from "@/components/demo/pleat-table-demo"
import { longIssues, shortIssues } from "@/components/demo/sample-issues"

export const Route = createFileRoute("/")({ component: Page })

function Page() {
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-6 p-4">
      <PleatTableDemo initialIssues={shortIssues} />
      <PleatTableDemo initialIssues={longIssues} />
    </main>
  )
}
PAGE
else
  cat > src/routes/index.tsx <<'PAGE'
import { createFileRoute } from "@tanstack/react-router"
import {
  createColumnHelper,
  createPaginatedRowModel,
  createSortedRowModel,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_text,
  tableFeatures,
  useTable,
} from "@tanstack/react-table"

import { PleatTable, PleatTableSortHeader, pleatTableFeatures } from "@/components/pleat-table"
import { PleatTablePagination } from "@/components/pleat-table-pagination"

type Person = { name: string; role: string; city: string }

const features = tableFeatures({
  ...pleatTableFeatures,
  rowSelectionFeature,
  rowSortingFeature,
  rowPaginationFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, text: sortFn_text },
  paginatedRowModel: createPaginatedRowModel(),
})
const columnHelper = createColumnHelper<typeof features, Person>()
const columns = columnHelper.columns([
  columnHelper.accessor("name", { header: PleatTableSortHeader, meta: { label: "Name" } }),
  columnHelper.accessor("role", { header: "Role", enableHiding: false }),
  columnHelper.accessor("city", { header: "City", meta: { priority: 1 } }),
])
const people: Person[] = [
  { name: "Ada Lovelace", role: "Engineer", city: "London" },
  { name: "Grace Hopper", role: "Admiral", city: "New York" },
]

export const Route = createFileRoute("/")({ component: Page })

function Page() {
  const table = useTable({ features, columns, data: people })
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-3 p-4">
      <PleatTable table={table} selectionActions={() => null} />
      <PleatTablePagination table={table} />
    </main>
  )
}
PAGE
fi

pnpm generate-routes
pnpm typecheck
# Check Pleat and the app route, leaving shadcn's generated UI files to the template.
pnpm lint --ignore-pattern 'src/components/ui/**'
pnpm build
echo "Built. Run: (cd $work_dir/start-app && pnpm preview --port 3114)"
