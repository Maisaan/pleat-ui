"use client"

import * as React from "react"
import { useTable } from "@tanstack/react-table"
import { CircleCheck, Trash2 } from "lucide-react"

import { Button } from "@/registry/new-york/ui/button"
import { PleatTable, type PleatLayout } from "@/registry/new-york/blocks/pleat-table/components/pleat-table"
import { PleatTablePagination } from "@/registry/new-york/blocks/pleat-table-pagination/components/pleat-table-pagination"
import { columns, features, type Issue } from "@/registry/new-york/blocks/pleat-table-demo/columns"
import { shortIssues } from "@/registry/new-york/blocks/pleat-table-demo/sample-issues"

const INITIAL_PAGE_SIZE = 5
const PAGE_SIZES = [INITIAL_PAGE_SIZE, 10, 20]

export function PleatTableDemo({
  initialIssues = shortIssues,
  onLayoutChange,
}: {
  initialIssues?: Issue[]
  onLayoutChange?: (layout: PleatLayout) => void
}) {
  const [issues, setIssues] = React.useState(initialIssues)
  const table = useTable({
    features,
    columns,
    data: issues,
    getRowId: (issue) => issue.key,
    initialState: {
      columnPinning: { start: ["select"], end: ["actions"] },
      sorting: [{ id: "dueInDays", desc: false }],
      pagination: { pageIndex: 0, pageSize: INITIAL_PAGE_SIZE },
    },
  })

  const updateSelected = (update: (selected: Issue[], rest: Issue[]) => Issue[]) => {
    const selectedKeys = new Set(table.getSelectedRowModel().rows.map((row) => row.id))
    setIssues((current) =>
      update(
        current.filter((issue) => selectedKeys.has(issue.key)),
        current.filter((issue) => !selectedKeys.has(issue.key))
      )
    )
    table.resetRowSelection()
  }

  return (
    <div className="flex flex-col gap-3">
      <PleatTable
        table={table}
        className="rounded-md border"
        onLayoutChange={onLayoutChange}
        selectionActions={() => (
          <>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8"
              aria-label="Mark done"
              title="Mark done"
              onClick={() =>
                updateSelected((selected, rest) => [
                  ...selected.map((issue) => ({ ...issue, status: "done" as const, progress: 100 })),
                  ...rest,
                ])
              }
            >
              <CircleCheck />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="text-destructive hover:text-destructive size-8"
              aria-label="Delete"
              title="Delete"
              onClick={() => updateSelected((_selected, rest) => rest)}
            >
              <Trash2 />
            </Button>
          </>
        )}
      />
      <PleatTablePagination table={table} pageSizes={PAGE_SIZES} />
    </div>
  )
}
