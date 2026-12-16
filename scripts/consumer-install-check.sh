#!/usr/bin/env bash
# Installs the pleat registry items into a fresh shadcn Next.js app and builds it.
# Usage: scripts/consumer-install-check.sh <empty-work-dir> [table-item-url] [radix|base]
# radix copies the site demo (it uses the Radix Checkbox); base checks the items alone on shadcn's default Base UI style.
set -euo pipefail

work_dir=$1
item_url=${2:-http://localhost:3104/r/table.json}
component_base=${3:-radix}
repo_dir=$(cd "$(dirname "$0")/.." && pwd)
demo_dir=$repo_dir/registry/new-york/blocks/pleat-table-demo

mkdir -p "$work_dir"
cd "$work_dir"
if [ "$component_base" = radix ]; then
  CI=1 pnpm dlx shadcn@latest init -t next -b radix -p nova -n next-app --no-monorepo -y </dev/null
else
  CI=1 pnpm dlx shadcn@latest init -d -n next-app --no-monorepo </dev/null
fi
cd next-app
CI=1 pnpm dlx shadcn@latest add "$item_url" -y </dev/null
CI=1 pnpm dlx shadcn@latest add "${item_url%table.json}table-pagination.json" -y </dev/null

if [ "$component_base" = radix ]; then
  CI=1 pnpm dlx shadcn@latest add checkbox -y </dev/null
  mkdir -p components/demo
  rewrite_imports() {
    sed -e 's#@/registry/new-york/ui/#@/components/ui/#' \
        -e 's#@/registry/new-york/blocks/pleat-table/components/pleat-table#@/components/pleat-table#' \
        -e 's#@/registry/new-york/blocks/pleat-table-pagination/components/pleat-table-pagination#@/components/pleat-table-pagination#' \
        -e 's#@/registry/new-york/blocks/pleat-table-demo/#@/components/demo/#' "$1"
  }
  for file in columns.tsx pleat-table-demo.tsx selection-cells.tsx; do
    rewrite_imports "$demo_dir/$file" > "components/demo/$file"
  done
  rewrite_imports "$repo_dir/components/sample-issues.ts" > components/demo/sample-issues.ts

  cat > app/page.tsx <<'PAGE'
import { PleatTableDemo } from "@/components/demo/pleat-table-demo"
import { longIssues, shortIssues } from "@/components/demo/sample-issues"

export default function Page() {
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-6 p-4">
      <PleatTableDemo initialIssues={shortIssues} />
      <PleatTableDemo initialIssues={longIssues} />
    </main>
  )
}
PAGE
else
  cat > app/page.tsx <<'PAGE'
"use client"

import {
  createColumnHelper,
  createPaginatedRowModel,
  createSortedRowModel,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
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

export default function Page() {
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

pnpm typecheck
pnpm lint
pnpm build
echo "Built. Run: (cd $work_dir/next-app && pnpm start -p 3114)"
