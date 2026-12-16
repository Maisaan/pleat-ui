"use client"

import { PaginatedIssueTable } from "@/components/examples/paginated-issue-table"
import { ResizableFrame } from "@/components/resizable-frame"
import { STATUS_LABEL } from "@/registry/new-york/blocks/pleat-table-demo/columns"
import { shortIssues } from "@/registry/new-york/blocks/pleat-table-demo/sample-issues"

const ISSUES = shortIssues.map((issue) => ({
  title: issue.title,
  status: STATUS_LABEL[issue.status],
  assignee: issue.assignees[0] ?? "Unassigned",
}))

export function PaginationPlayground() {
  return (
    <ResizableFrame>
      <PaginatedIssueTable issues={ISSUES} />
    </ResizableFrame>
  )
}
