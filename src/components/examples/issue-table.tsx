import { createColumnHelper, tableFeatures, useTable } from "@tanstack/react-table"

import { PleatTable, pleatTableFeatures } from "@/registry/new-york/blocks/pleat-table/components/pleat-table"

type Issue = {
  id: string
  title: string
  status: string
  assignee: string
  labels: string[]
}

const features = tableFeatures({ ...pleatTableFeatures })
const columnHelper = createColumnHelper<typeof features, Issue>()

const columns = columnHelper.columns([
  columnHelper.accessor("title", { header: "Issue" }),
  columnHelper.accessor("status", { header: "Status", enableHiding: false }),
  columnHelper.accessor("assignee", { header: "Assignee", meta: { priority: 1 } }),
  columnHelper.accessor("labels", {
    header: "Labels",
    meta: { priority: 2 },
    cell: ({ getValue }) => getValue().join(", "),
  }),
])

const sampleIssues: Issue[] = [
  { id: "1", title: "Fix checkout", status: "Open", assignee: "Sam", labels: ["Bug"] },
  { id: "2", title: "Add dark mode", status: "Done", assignee: "Jo", labels: ["Design"] },
]

export function IssueTable({ issues = sampleIssues }: { issues?: Issue[] }) {
  const table = useTable({ features, columns, data: issues })
  return <PleatTable table={table} className="bg-background rounded-lg border" />
}
