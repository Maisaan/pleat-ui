"use client"

import { createColumnHelper, type Column } from "@tanstack/react-table"
import { ArrowDown, ArrowUp, ArrowUpDown, MoreHorizontal } from "lucide-react"

import { Button } from "@/registry/new-york/ui/button"
import type { DataTableFeatures } from "@/registry/new-york/blocks/fit-table-demo/data-table-features"

export type Issue = {
  key: string
  title: string
  repo: string
  status: "todo" | "in-progress" | "blocked" | "done"
  progress: number | null
  assignees: string[]
  dueInDays: number | null
  priority: 1 | 2 | 3
  labels: string[]
  cost: number | null
}

const STATUS_LABEL: Record<Issue["status"], string> = {
  todo: "Todo",
  "in-progress": "In progress",
  blocked: "Blocked",
  done: "Done",
}
const PRIORITY_LABEL = { 1: "Urgent", 2: "High", 3: "Low" } as const
const MAX_AVATARS = 3
const MAX_LABELS = 2

const columnHelper = createColumnHelper<DataTableFeatures, Issue>()

function SortableHeader<TValue>({ column, label }: { column: Column<DataTableFeatures, Issue, TValue>; label: string }) {
  const sorted = column.getIsSorted()
  const Icon = sorted === "asc" ? ArrowUp : sorted === "desc" ? ArrowDown : ArrowUpDown
  return (
    <Button variant="ghost" size="sm" className="-ml-2 h-8 max-w-[calc(100%+0.5rem)]" onClick={column.getToggleSortingHandler()}>
      <span className="truncate">{label}</span>
      <Icon className="size-3.5 shrink-0 opacity-60" />
    </Button>
  )
}

export const columns = columnHelper.columns([
  columnHelper.display({
    id: "select",
    enableSorting: false,
    header: ({ table }) => (
      <input
        type="checkbox"
        aria-label="Select all"
        className="accent-primary size-4"
        checked={table.getIsAllRowsSelected()}
        ref={(input) => {
          if (input) input.indeterminate = table.getIsSomeRowsSelected()
        }}
        onChange={table.getToggleAllRowsSelectedHandler()}
      />
    ),
    cell: ({ row }) => (
      <input
        type="checkbox"
        aria-label={`Select ${row.original.key}`}
        className="accent-primary size-4"
        checked={row.getIsSelected()}
        onChange={row.getToggleSelectedHandler()}
      />
    ),
  }),
  columnHelper.accessor("title", {
    header: ({ column }) => <SortableHeader column={column} label="Issue" />,
    meta: { label: "Issue" },
    cell: ({ row }) => (
      <div className="min-w-0">
        <div className="line-clamp-2 font-medium [overflow-wrap:anywhere]">
          <span className="text-muted-foreground mr-1.5 font-mono text-xs font-normal">{row.original.key}</span>
          {row.original.title}
        </div>
        <div className="text-muted-foreground truncate text-xs">{row.original.repo}</div>
      </div>
    ),
  }),
  columnHelper.accessor("status", {
    header: "Status",
    enableHiding: false,
    cell: ({ getValue }) => (
      <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium">
        <span
          className={
            getValue() === "done"
              ? "size-1.5 shrink-0 rounded-full bg-emerald-500"
              : getValue() === "blocked"
                ? "size-1.5 shrink-0 rounded-full bg-red-500"
                : "size-1.5 shrink-0 rounded-full bg-sky-500"
          }
        />
        <span className="truncate">{STATUS_LABEL[getValue()]}</span>
      </span>
    ),
  }),
  columnHelper.accessor("progress", {
    header: ({ column }) => <SortableHeader column={column} label="Progress" />,
    meta: { label: "Progress", priority: 1, width: 140 },
    cell: ({ getValue }) => {
      const progress = getValue()
      if (progress === null) return null
      return (
        <div className="flex items-center gap-2">
          <div className="bg-muted h-1.5 flex-1 overflow-hidden rounded-full">
            <div className="bg-primary h-full rounded-full" style={{ width: `${progress}%` }} />
          </div>
          <span className="w-9 text-right font-mono text-xs tabular-nums">{progress}%</span>
        </div>
      )
    },
  }),
  columnHelper.accessor("assignees", {
    header: "Assignees",
    enableSorting: false,
    meta: { priority: 2 },
    cell: ({ getValue }) => {
      const assignees = getValue()
      const hiddenCount = assignees.length - MAX_AVATARS
      return (
        <div className="flex -space-x-1.5">
          {assignees.slice(0, MAX_AVATARS).map((initials) => (
            <span key={initials} className="bg-secondary ring-background grid size-6 place-items-center rounded-full text-[10px] font-semibold ring-2">
              {initials}
            </span>
          ))}
          {hiddenCount > 0 && (
            <span className="bg-muted text-muted-foreground ring-background grid size-6 place-items-center rounded-full text-[10px] ring-2">
              +{hiddenCount}
            </span>
          )}
        </div>
      )
    },
  }),
  columnHelper.accessor("dueInDays", {
    header: ({ column }) => <SortableHeader column={column} label="Due" />,
    meta: { label: "Due", priority: 2 },
    cell: ({ getValue }) => {
      const days = getValue()
      if (days === null) return null
      return days < 0 ? <span className="text-destructive">Overdue {-days}d</span> : <span>in {days} days</span>
    },
  }),
  columnHelper.accessor("priority", {
    header: ({ column }) => <SortableHeader column={column} label="Priority" />,
    meta: { label: "Priority", priority: 3 },
    cell: ({ getValue }) => PRIORITY_LABEL[getValue()],
  }),
  columnHelper.accessor("labels", {
    header: "Labels",
    enableSorting: false,
    meta: { priority: 4 },
    cell: ({ getValue }) => {
      const labels = getValue()
      const hiddenCount = labels.length - MAX_LABELS
      return (
        <div className="flex min-w-0 gap-1">
          {labels.slice(0, MAX_LABELS).map((label) => (
            <span key={label} title={label} className="bg-secondary max-w-28 truncate rounded px-1.5 py-0.5 text-[11px]">
              {label}
            </span>
          ))}
          {hiddenCount > 0 && (
            <span className="text-muted-foreground shrink-0 rounded border px-1.5 py-0.5 text-[11px]">+{hiddenCount}</span>
          )}
        </div>
      )
    },
  }),
  columnHelper.accessor("cost", {
    header: ({ column }) => <SortableHeader column={column} label="Cost" />,
    meta: { label: "Cost", priority: 4 },
    cell: ({ getValue }) => {
      const cost = getValue()
      if (cost === null) return null
      return (
        <span className={cost < 0 ? "text-destructive font-mono tabular-nums" : "font-mono tabular-nums"}>
          {cost.toLocaleString("en-US", { style: "currency", currency: "USD" })}
        </span>
      )
    },
  }),
  columnHelper.display({
    id: "actions",
    enableSorting: false,
    cell: ({ row }) => (
      <Button variant="ghost" size="icon" className="size-8" aria-label={`Actions for ${row.original.key}`}>
        <MoreHorizontal />
      </Button>
    ),
  }),
])
