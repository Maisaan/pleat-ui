"use client"

import { useTable } from "@tanstack/react-table"

import { FitTable } from "@/registry/new-york/blocks/fit-table/components/fit-table"
import { columns, features, type Issue } from "@/registry/new-york/blocks/fit-table-demo/columns"

export function FitTableDemo({ data }: { data: Issue[] }) {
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

  return <FitTable table={table} className="rounded-md border" />
}
