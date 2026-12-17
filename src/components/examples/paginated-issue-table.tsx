"use client"

import {
  createColumnHelper,
  createPaginatedRowModel,
  rowPaginationFeature,
  tableFeatures,
  useTable,
} from "@tanstack/react-table"

import { PleatTable, pleatTableFeatures } from "@/registry/new-york/blocks/pleat-table/components/pleat-table"
import { PleatTablePagination } from "@/registry/new-york/blocks/pleat-table-pagination/components/pleat-table-pagination"

type Issue = {
  id: string
  title: string
  status: string
  assignee: string
}

const features = tableFeatures({
  ...pleatTableFeatures,
  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel(),
})
const columnHelper = createColumnHelper<typeof features, Issue>()

const columns = columnHelper.columns([
  columnHelper.accessor("title", { header: "Issue" }),
  columnHelper.accessor("status", { header: "Status", enableHiding: false }),
  columnHelper.accessor("assignee", { header: "Assignee", meta: { priority: 1 } }),
])

export function PaginatedIssueTable({ issues }: { issues: Issue[] }) {
  const table = useTable({
    features,
    columns,
    data: issues,
    getRowId: (issue) => issue.id,
    initialState: { pagination: { pageIndex: 0, pageSize: 5 } },
  })

  return (
    <div className="flex flex-col gap-3">
      <PleatTable table={table} className="bg-background rounded-lg border" />
      <PleatTablePagination table={table} pageSizes={[5, 10, 20]} />
    </div>
  )
}
