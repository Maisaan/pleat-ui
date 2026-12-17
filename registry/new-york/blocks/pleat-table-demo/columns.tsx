"use client"

import * as React from "react"
import {
  createColumnHelper,
  createPaginatedRowModel,
  createSortedRowModel,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_text,
  tableFeatures,
} from "@tanstack/react-table"
import { MoreHorizontal } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/registry/new-york/ui/button"
import {
  memoRowCell,
  pleatTableFeatures,
  PleatTableSortHeader,
} from "@/registry/new-york/blocks/pleat-table/components/pleat-table"
import { SelectPageCheckbox, SelectRowCheckbox } from "@/registry/new-york/blocks/pleat-table-demo/selection-cells"

export type Issue = {
  key: string
  title: string
  repo: string
  status: "todo" | "in-progress" | "blocked" | "done"
  progress?: number
  assignees: string[]
  dueInDays?: number
  priority: 1 | 2 | 3
  labels: string[]
  cost?: number
}

export const STATUS_LABEL: Record<Issue["status"], string> = {
  todo: "To do",
  "in-progress": "In progress",
  blocked: "Blocked",
  done: "Done",
}
const STATUS_DOT_COLOR: Record<Issue["status"], string> = {
  todo: "bg-sky-500",
  "in-progress": "bg-sky-500",
  blocked: "bg-red-500",
  done: "bg-emerald-500",
}
const PRIORITY_LABEL = { 1: "Urgent", 2: "High", 3: "Low" } as const
const MAX_AVATARS = 3
const MAX_LABELS = 2

export const features = tableFeatures({
  ...pleatTableFeatures,
  rowSelectionFeature,
  rowSortingFeature,
  rowPaginationFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, text: sortFn_text },
  paginatedRowModel: createPaginatedRowModel(),
})

const columnHelper = createColumnHelper<typeof features, Issue>()

function PathWithBreaks({ path }: { path: string }) {
  return path.split("/").map((segment, index) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: segments can repeat and never reorder
    <React.Fragment key={index}>
      {index > 0 && (
        <>
          /<wbr />
        </>
      )}
      {segment}
    </React.Fragment>
  ))
}

export const columns = columnHelper.columns([
  columnHelper.display({
    id: "select",
    header: ({ table }) => <SelectPageCheckbox table={table} />,
    cell: ({ row }) => <SelectRowCheckbox row={row} label={`Select ${row.original.key}`} />,
  }),
  columnHelper.accessor("title", {
    header: PleatTableSortHeader,
    meta: { label: "Issue" },
    cell: memoRowCell((issue) => (
      <div className="min-w-0">
        <div className="line-clamp-2 font-medium [overflow-wrap:anywhere] group-data-[layout=stacked]/pleat-table:line-clamp-none">
          <span className="text-muted-foreground mr-1.5 font-mono text-xs font-normal group-data-[layout=stacked]/pleat-table:block">
            {issue.key}
          </span>
          {issue.title}
        </div>
        <div className="text-muted-foreground truncate text-xs [overflow-wrap:anywhere] group-data-[layout=stacked]/pleat-table:whitespace-normal">
          <PathWithBreaks path={issue.repo} />
        </div>
      </div>
    )),
  }),
  columnHelper.accessor("status", {
    header: "Status",
    enableHiding: false,
    cell: memoRowCell(({ status }) => (
      <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium">
        <span className={cn("size-1.5 shrink-0 rounded-full", STATUS_DOT_COLOR[status])} />
        <span className="truncate">{STATUS_LABEL[status]}</span>
      </span>
    )),
  }),
  columnHelper.accessor("progress", {
    header: PleatTableSortHeader,
    sortUndefined: "last",
    meta: { label: "Progress", priority: 1, width: 140 },
    cell: memoRowCell(({ progress }) => {
      if (progress === undefined) return null
      return (
        <div className="flex items-center gap-2">
          <div className="bg-primary/15 h-1.5 flex-1 overflow-hidden rounded-full">
            <div className="bg-primary h-full rounded-full" style={{ width: `${progress}%` }} />
          </div>
          <span className="w-9 text-right font-mono text-xs tabular-nums">{progress}%</span>
        </div>
      )
    }),
  }),
  columnHelper.accessor("assignees", {
    header: "Assignees",
    enableSorting: false,
    meta: { priority: 2 },
    cell: memoRowCell(({ assignees }) => {
      const hiddenCount = assignees.length - MAX_AVATARS
      return (
        <div className="flex -space-x-1">
          {assignees.slice(0, MAX_AVATARS).map((initials) => (
            <span
              key={initials}
              className="bg-background ring-background grid size-7 place-items-center rounded-full border text-[11px] font-semibold ring-2"
            >
              {initials}
            </span>
          ))}
          {hiddenCount > 0 && (
            <span className="bg-background text-muted-foreground ring-background grid size-7 place-items-center rounded-full border text-[11px] ring-2">
              +{hiddenCount}
            </span>
          )}
        </div>
      )
    }),
  }),
  columnHelper.accessor("dueInDays", {
    header: PleatTableSortHeader,
    sortUndefined: "last",
    meta: { label: "Due", priority: 2 },
    cell: memoRowCell(({ dueInDays: days }) => {
      if (days === undefined) return null
      if (days < 0) return <span className="text-destructive">{-days}d overdue</span>
      if (days === 0) return "Today"
      return days === 1 ? "Tomorrow" : `In ${days} days`
    }),
  }),
  columnHelper.accessor("priority", {
    header: PleatTableSortHeader,
    meta: { label: "Priority", priority: 3 },
    cell: memoRowCell(({ priority }) => PRIORITY_LABEL[priority]),
  }),
  columnHelper.accessor("labels", {
    header: "Labels",
    enableSorting: false,
    meta: { priority: 4 },
    cell: memoRowCell(({ labels }) => {
      const hiddenCount = labels.length - MAX_LABELS
      return (
        <div className="flex min-w-0 gap-1">
          {labels.slice(0, MAX_LABELS).map((label) => (
            <span
              key={label}
              title={label}
              className="bg-background max-w-28 truncate rounded border px-1.5 py-0.5 text-xs"
            >
              {label}
            </span>
          ))}
          {hiddenCount > 0 && (
            <span className="text-muted-foreground shrink-0 px-1 py-0.5 text-xs">+{hiddenCount}</span>
          )}
        </div>
      )
    }),
  }),
  columnHelper.accessor("cost", {
    header: PleatTableSortHeader,
    sortUndefined: "last",
    meta: { label: "Cost", priority: 4 },
    cell: memoRowCell(({ cost }) => {
      if (cost === undefined) return null
      return (
        <span className={cn("font-mono tabular-nums", cost < 0 && "text-destructive")}>
          {cost.toLocaleString("en-US", { style: "currency", currency: "USD" })}
        </span>
      )
    }),
  }),
  columnHelper.display({
    id: "actions",
    header: () => <span className="sr-only">Actions</span>,
    meta: { label: "Actions" },
    cell: memoRowCell((issue) => (
      <Button variant="ghost" size="icon" className="size-8" aria-label={`Actions for ${issue.key}`}>
        <MoreHorizontal />
      </Button>
    )),
  }),
])
