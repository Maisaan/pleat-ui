"use client"

import { useTable } from "@tanstack/react-table"

import { PleatTable } from "@/registry/new-york/blocks/pleat-table/components/pleat-table"
import { columns, features, type Issue } from "@/registry/new-york/blocks/pleat-table-demo/columns"

export function PleatTableDemo({ data }: { data: Issue[] }) {
  const table = useTable({
    features,
    columns,
    data,
    getRowId: (issue) => issue.key,
    initialState: {
      columnPinning: { start: ["select"], end: ["actions"] },
      sorting: [{ id: "dueInDays", desc: false }],
    },
  })

  return <PleatTable table={table} className="rounded-md border" />
}
