import { useState } from "react"
import { createRoot } from "react-dom/client"
import {
  createColumnHelper,
  createPaginatedRowModel,
  createSortedRowModel,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  tableFeatures,
  useTable,
} from "@tanstack/react-table"

import { PleatTable, pleatTableFeatures } from "@/registry/new-york/blocks/pleat-table/components/pleat-table"

type Issue = { id: string; title: string; owner: string }

const features = tableFeatures({
  ...pleatTableFeatures,
  rowSelectionFeature,
  rowSortingFeature,
  rowPaginationFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric },
  paginatedRowModel: createPaginatedRowModel(),
})
const helper = createColumnHelper<typeof features, Issue>()
const columns = helper.columns([
  helper.accessor("title", { header: "Title" }),
  helper.accessor("owner", { header: "Owner", meta: { priority: 1 } }),
])

const WIDE_OWNER = "Maximilian Alexander Featherstonehaugh-Montgomery"
const issues: Issue[] = Array.from({ length: 1000 }, (_, i) => ({
  id: String(i),
  title: `Issue ${i}`,
  owner: i === 45 ? WIDE_OWNER : "Lee",
}))

function Fixture() {
  const [data, setData] = useState(issues)
  const table = useTable({
    features,
    columns,
    data,
    getRowId: (issue) => issue.id,
    initialState: { pagination: { pageIndex: 0, pageSize: 10 } },
  })
  Object.assign(window, { table, setData })
  return <PleatTable id="paged" table={table} />
}

createRoot(document.body).render(<Fixture />)
