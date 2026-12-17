"use client"

import { PleatTableView, type PleatViewColumn } from "@/registry/new-york/blocks/pleat-table/components/pleat-table-view"

const issues = [
  { id: "1", title: "Fix checkout on mobile", status: "Open", owner: "Sam", team: "Payments" },
  { id: "2", title: "Add dark mode to settings", status: "Done", owner: "Jo", team: "Design" },
]

type Issue = (typeof issues)[number]

const getRowId = (issue: Issue) => issue.id
const columns = [
  { id: "title", role: "title", header: "Issue", cell: (issue) => issue.title },
  { id: "status", role: "required", header: "Status", cell: (issue) => issue.status },
  { id: "owner", role: "optional", priority: 1, header: "Owner", cell: (issue) => issue.owner },
  { id: "team", role: "optional", priority: 2, header: "Team", cell: (issue) => issue.team },
] satisfies PleatViewColumn<Issue>[]

export function ReactIssueTable() {
  return (
    <PleatTableView
      data={issues}
      getRowId={getRowId}
      className="bg-background rounded-lg border"
      columns={columns}
    />
  )
}
