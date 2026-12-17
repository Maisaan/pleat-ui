"use client"

import * as React from "react"
import { useTable } from "@tanstack/react-table"
import { CircleCheck, Trash2 } from "lucide-react"

import { ResizableFrame } from "@/components/resizable-frame"
import { PleatTable, type PleatLayout } from "@/registry/new-york/blocks/pleat-table/components/pleat-table"
import { columns, features } from "@/registry/new-york/blocks/pleat-table-demo/columns"
import { longIssues, shortIssues } from "@/registry/new-york/blocks/pleat-table-demo/sample-issues"
import { PleatTablePagination } from "@/registry/new-york/blocks/pleat-table-pagination/components/pleat-table-pagination"
import { Button } from "@/registry/new-york/ui/button"
import { NativeSelect } from "@/registry/new-york/ui/native-select"

const PAGE_SIZES = [3, 5, 10]
const COLUMN_LABELS = {
  status: "Status",
  progress: "Progress",
  assignees: "Assignees",
  dueInDays: "Due",
  priority: "Priority",
  labels: "Labels",
  cost: "Cost",
}

type ColumnMode = "auto" | "always" | "hidden"
const DEFAULT_MODES: Partial<Record<string, ColumnMode>> = { status: "always" }

function describeLayout({ kind, hiddenColumnIds }: PleatLayout) {
  const count = hiddenColumnIds.length
  if (kind === "table") return "All columns fit. Select an issue to see actions for it."
  if (!count) return "Fields now appear below the issue title."
  const label = count === 1 ? "column has" : "columns have"
  const placement = kind === "stacked" ? "Rows are stacked. " : ""
  return `${placement}${count} ${label} moved into row details. Open a row to see more.`
}

export function PleatTablePlayground() {
  const [layout, setLayout] = React.useState<PleatLayout | null>(null)
  const [modes, setModes] = React.useState(DEFAULT_MODES)
  const [titleWidth, setTitleWidth] = React.useState(180)
  const [longTitles, setLongTitles] = React.useState(false)
  const [issues, setIssues] = React.useState(shortIssues)
  // Loading a fresh sample also closes any open row details.
  const [revision, setRevision] = React.useState(0)

  const demoColumns = React.useMemo(
    () => columns
      .filter((column) => "accessorKey" in column ? modes[column.accessorKey] !== "hidden" : column.id === "select")
      .map((column) => {
        if (!("accessorKey" in column)) return column
        if (column.accessorKey === "title") {
          return { ...column, meta: { ...column.meta, minWidth: titleWidth } }
        }
        return { ...column, enableHiding: modes[column.accessorKey] !== "always" }
      }),
    [modes, titleWidth]
  )

  const table = useTable({
    features,
    columns: demoColumns,
    data: issues,
    getRowId: (issue) => issue.key,
    initialState: {
      columnPinning: { start: ["select"], end: [] },
      sorting: [{ id: "dueInDays", desc: false }],
      pagination: { pageIndex: 0, pageSize: 5 },
    },
  })

  function loadSample(useLongTitles: boolean) {
    setLongTitles(useLongTitles)
    setIssues(useLongTitles ? longIssues : shortIssues)
    setRevision((current) => current + 1)
    table.resetRowSelection()
    table.firstPage()
  }

  function resetDemo() {
    loadSample(false)
    setTitleWidth(180)
    setModes(DEFAULT_MODES)
    table.reset()
  }

  function updateSelected(action: "done" | "delete") {
    const selected = new Set(table.getSelectedRowModel().rows.map((row) => row.id))
    if (action === "delete") {
      setIssues(issues.filter((issue) => !selected.has(issue.key)))
      table.firstPage()
    } else {
      setIssues(issues.map((issue) => selected.has(issue.key) ? { ...issue, status: "done", progress: 100 } : issue))
    }
    table.resetRowSelection()
  }

  return (
    <ResizableFrame
      onReset={resetDemo}
      settings={
        <>
          <div className="flex flex-wrap gap-x-8 gap-y-3">
            <label className="flex flex-wrap items-center gap-x-3 gap-y-1">
              Sample data
              <NativeSelect value={longTitles ? "long" : "short"} onChange={(event) => loadSample(event.target.value === "long")}>
                <option value="short">Short titles</option>
                <option value="long">Long titles and empty fields</option>
              </NativeSelect>
            </label>
            <label className="flex items-center gap-3">
              Minimum title width
              <NativeSelect value={titleWidth} onChange={(event) => setTitleWidth(Number(event.target.value))}>
                {[120, 180, 240, 320].map((size) => <option key={size} value={size}>{size} px</option>)}
              </NativeSelect>
            </label>
            <label className="flex items-center gap-3">
              Rows per page
              <NativeSelect value={table.state.pagination.pageSize} onChange={(event) => table.setPageSize(Number(event.target.value))}>
                {PAGE_SIZES.map((size) => <option key={size}>{size}</option>)}
              </NativeSelect>
            </label>
          </div>
          <fieldset className="mt-5 border-t pt-4">
            <legend className="float-left w-full font-medium">Columns</legend>
            <p className="text-muted-foreground clear-left pt-1">Automatic columns move into row details when space runs out.</p>
            <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-3">
              {Object.entries(COLUMN_LABELS).map(([id, label]) => (
                <label key={id} className="flex flex-col gap-1.5 [&>div]:w-full">
                  {label}
                  <NativeSelect
                    value={modes[id] ?? "auto"}
                    onChange={(event) => {
                      const mode = event.target.value
                      if (mode !== "always" && mode !== "auto" && mode !== "hidden") return
                      setModes({ ...modes, [id]: mode })
                      if (mode === "hidden") table.getColumn(id)?.clearSorting()
                    }}
                  >
                    <option value="auto">Automatic</option>
                    <option value="always">Always show</option>
                    <option value="hidden">Hide</option>
                  </NativeSelect>
                </label>
              ))}
            </div>
          </fieldset>
        </>
      }
      status={issues.length > 0 && layout && describeLayout(layout)}
    >
      <PleatTable
        key={revision}
        table={table}
        className="bg-background rounded-lg border shadow-xs"
        onLayoutChange={setLayout}
        selectionActions={() => (
          <>
            <Button variant="ghost" size="icon" aria-label="Mark done" title="Mark done" onClick={() => updateSelected("done")}>
              <CircleCheck />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="text-destructive hover:text-destructive"
              aria-label="Delete"
              title="Delete"
              onClick={() => updateSelected("delete")}
            >
              <Trash2 />
            </Button>
          </>
        )}
      />
      {issues.length > 0 ? (
        <PleatTablePagination table={table} pageSizes={PAGE_SIZES} />
      ) : (
        <div className="flex flex-wrap items-center justify-center gap-3 py-6 text-sm">
          No issues left.
          <Button variant="outline" onClick={() => loadSample(longTitles)}>Restore issues</Button>
        </div>
      )}
    </ResizableFrame>
  )
}
