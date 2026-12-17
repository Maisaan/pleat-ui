"use client"

import { createColumnHelper, useTable } from "@tanstack/react-table"

import {
  memoRowCell,
  PleatTable,
  pleatTableFeatures,
} from "@/registry/new-york/blocks/pleat-table/components/pleat-table"

type Issue = {
  id: string
  title: string
  status: string
  assignee: string
  due: string
  priority: string
  labels: string[]
}

const columnHelper = createColumnHelper<typeof pleatTableFeatures, Issue>()

const columns = columnHelper.columns([
  columnHelper.accessor("title", { header: "Issue" }),
  columnHelper.accessor("status", { header: "Status", enableHiding: false }),
  columnHelper.accessor("assignee", { header: "Assignee", meta: { priority: 1 } }),
  columnHelper.accessor("due", { header: "Due", meta: { priority: 2 } }),
  columnHelper.accessor("priority", { header: "Priority", meta: { priority: 3 } }),
  columnHelper.accessor("labels", {
    header: "Labels",
    cell: memoRowCell(({ labels }) => labels.join(", ")),
  }),
])

const getRowId = (issue: Issue) => issue.id

const sampleIssues: Issue[] = [
  {
    id: "1",
    title: "Sign in with passkeys",
    status: "Blocked",
    assignee: "Ada",
    due: "Overdue",
    priority: "Urgent",
    labels: ["Security"],
  },
  {
    id: "2",
    title: "Fix flaky checkout test",
    status: "In progress",
    assignee: "Ben",
    due: "Tomorrow",
    priority: "High",
    labels: ["Bug", "Tests"],
  },
  {
    id: "3",
    title: "Faster profile photos",
    status: "Todo",
    assignee: "Eli",
    due: "Friday",
    priority: "Low",
    labels: ["Speed"],
  },
  {
    id: "4",
    title: "Dark mode for settings",
    status: "Done",
    assignee: "Dana",
    due: "Last week",
    priority: "Low",
    labels: ["Design"],
  },
]

export function TeamIssueTable({ issues = sampleIssues }: { issues?: Issue[] }) {
  const table = useTable({ features: pleatTableFeatures, columns, data: issues, getRowId })
  return <PleatTable table={table} className="bg-background rounded-lg border" />
}
