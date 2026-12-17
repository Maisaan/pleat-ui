import * as React from "react"
import { Link } from "@tanstack/react-router"
import { useTable } from "@tanstack/react-table"
import { ArrowRight, CircleCheck, RotateCcw, SlidersHorizontal, Trash2 } from "lucide-react"

import { cn } from "@/lib/utils"
import { CopyButton } from "@/components/copy-button"
import { OpenInV0Button } from "@/components/open-in-v0-button"
import { SegmentedControl } from "@/components/segmented-control"
import { DemoCanvas, KIND_STYLE } from "@/components/playground/demo-canvas"
import { FoldOrderList, type ColumnMode } from "@/components/playground/fold-order-list"
import { PleatTable, type PleatLayout } from "@/registry/new-york/blocks/pleat-table/components/pleat-table"
import { columns, features } from "@/registry/new-york/blocks/pleat-table-demo/columns"
import { sampleIssues, type SampleOptions } from "@/components/playground/sample-data"
import { Switch } from "@/components/switch"
import { PleatTablePagination } from "@/registry/new-york/blocks/pleat-table-pagination/components/pleat-table-pagination"
import { Button } from "@/registry/new-york/ui/button"

const PAGE_SIZES = [5, 10, 15, 20, 50]
const DEFAULT_SAMPLE: SampleOptions = { longTitles: false, emptyFields: false }
const TITLE_WIDTHS = [120, 180, 240, 320]
const DEFAULT_TITLE_WIDTH = 180
const COLUMN_LABELS: Record<string, string> = {
  status: "Status",
  progress: "Progress",
  assignees: "Assignees",
  dueInDays: "Due",
  priority: "Priority",
  labels: "Labels",
  cost: "Cost",
}
const COLUMN_IDS = Object.keys(COLUMN_LABELS)
const DEFAULT_MODES: Record<string, ColumnMode> = Object.fromEntries(
  COLUMN_IDS.map((id) => [id, id === "status" ? "always" : "auto"])
)
const columnNames = new Intl.ListFormat("en", { type: "conjunction" })

function foldPriorities(order: string[], modes: Record<string, ColumnMode>) {
  const folding = order.filter((id) => modes[id] === "auto")
  return Object.fromEntries(folding.map((id, index) => [id, index + 1]))
}

function columnConfigSnippet(order: string[], modes: Record<string, ColumnMode>, titleWidth: number) {
  const priorities = foldPriorities(order, modes)
  const lines = [`columnHelper.accessor("title", { meta: { minWidth: ${titleWidth} } }),`]
  for (const id of COLUMN_IDS) {
    if (modes[id] === "always") lines.push(`columnHelper.accessor("${id}", { enableHiding: false }),`)
    if (modes[id] === "auto") lines.push(`columnHelper.accessor("${id}", { meta: { priority: ${priorities[id]} } }),`)
  }
  return lines.join("\n")
}

function describeLayout({ kind, hiddenColumnIds }: PleatLayout) {
  if (kind === "table") return "All columns fit."
  const names = hiddenColumnIds.map((id) => COLUMN_LABELS[id] ?? id)
  const below = kind === "stacked" ? "Always-shown fields sit below the title. " : ""
  if (!names.length) return `${below}No columns are in row details.`
  return `${below}${columnNames.format(names)} moved into row details.`
}

function RailSection({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2.5">
      <h2 className="text-muted-foreground flex items-baseline justify-between text-xs font-semibold tracking-wide uppercase">
        {title}
        {hint && <span className="font-normal tracking-normal normal-case">{hint}</span>}
      </h2>
      {children}
    </div>
  )
}

export function PleatTablePlayground() {
  const [modes, setModes] = React.useState(DEFAULT_MODES)
  const [foldOrder, setFoldOrder] = React.useState(COLUMN_IDS)
  const [titleWidth, setTitleWidth] = React.useState(DEFAULT_TITLE_WIDTH)
  const [canvasRevision, setCanvasRevision] = React.useState(0)
  const [showSettings, setShowSettings] = React.useState(false)
  const [sample, setSample] = React.useState(DEFAULT_SAMPLE)
  const [issues, setIssues] = React.useState(() => sampleIssues(DEFAULT_SAMPLE))
  // Loading a fresh sample also closes any open row details.
  const [revision, setRevision] = React.useState(0)

  const demoColumns = React.useMemo(() => {
    const priorities = foldPriorities(foldOrder, modes)
    return columns
      .filter((column) => !("accessorKey" in column) || modes[column.accessorKey] !== "hidden")
      .map((column) => {
        if (!("accessorKey" in column)) return column
        if (column.accessorKey === "title") return { ...column, meta: { ...column.meta, minWidth: titleWidth } }
        return {
          ...column,
          enableHiding: modes[column.accessorKey] !== "always",
          meta: { ...column.meta, priority: priorities[column.accessorKey] },
        }
      })
  }, [modes, foldOrder, titleWidth])

  const table = useTable({
    features,
    columns: demoColumns,
    data: issues,
    getRowId: (issue) => issue.key,
    initialState: {
      columnPinning: { start: ["select"], end: ["actions"] },
      sorting: [{ id: "dueInDays", desc: false }],
      pagination: { pageIndex: 0, pageSize: 10 },
    },
  })

  function loadSample(options: SampleOptions) {
    setSample(options)
    setIssues(sampleIssues(options))
    setRevision((current) => current + 1)
    table.resetRowSelection()
    table.firstPage()
  }

  function resetDemo() {
    loadSample(DEFAULT_SAMPLE)
    setTitleWidth(DEFAULT_TITLE_WIDTH)
    setModes(DEFAULT_MODES)
    setFoldOrder(COLUMN_IDS)
    setCanvasRevision((current) => current + 1)
    table.reset()
  }

  function updateSelected(action: "done" | "delete") {
    const selected = new Set(table.getSelectedRowModel().rows.map((row) => row.id))
    if (action === "delete") {
      setIssues(issues.filter((issue) => !selected.has(issue.key)))
      table.firstPage()
    } else {
      setIssues(issues.map((issue) => (selected.has(issue.key) ? { ...issue, status: "done", progress: 100 } : issue)))
    }
    table.resetRowSelection()
  }

  return (
    <div className="lg:grid lg:h-full lg:grid-cols-[19rem_minmax(0,1fr)]">
      <aside className="flex flex-col border-b lg:min-h-0 lg:overflow-y-auto lg:border-e lg:border-b-0">
        <div className="flex flex-col gap-3 p-5">
          <h1 className="text-xl font-semibold tracking-tight">Pleat Table</h1>
          <p className="text-muted-foreground text-sm">
            Resize the table and watch columns move into row details as it narrows.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm">
              <Link to="/docs/">
                Quick start <ArrowRight />
              </Link>
            </Button>
            <Button
              variant="outline"
              size="sm"
              aria-expanded={showSettings}
              aria-controls="demo-settings"
              className="lg:hidden"
              onClick={() => setShowSettings(!showSettings)}
            >
              <SlidersHorizontal /> Settings
            </Button>
          </div>
        </div>
        <div
          id="demo-settings"
          className={cn("flex-1 flex-col gap-6 border-t p-5 lg:flex", showSettings ? "flex" : "hidden")}
        >
          <RailSection title="Sample data">
            {(
              [
                ["longTitles", "Long titles"],
                ["emptyFields", "Empty fields"],
              ] as const
            ).map(([option, label]) => (
              <div key={option} className="flex items-center justify-between gap-3 text-sm">
                <label htmlFor={`sample-${option}`} className="cursor-pointer">
                  {label}
                </label>
                <Switch
                  id={`sample-${option}`}
                  checked={sample[option]}
                  onCheckedChange={(checked) => loadSample({ ...sample, [option]: checked })}
                />
              </div>
            ))}
          </RailSection>
          <RailSection title="Minimum title width">
            <SegmentedControl
              label="Minimum title width in pixels"
              value={titleWidth}
              options={TITLE_WIDTHS.map((size) => ({ value: size, label: size }))}
              onChange={setTitleWidth}
            />
          </RailSection>
          <RailSection title="Rows per page">
            <SegmentedControl
              label="Rows per page"
              value={table.state.pagination.pageSize}
              options={PAGE_SIZES.map((size) => ({ value: size, label: size }))}
              onChange={(size) => table.setPageSize(size)}
            />
          </RailSection>
          <RailSection title="Fold order" hint="Top stays longest">
            <FoldOrderList
              order={foldOrder}
              labels={COLUMN_LABELS}
              modes={modes}
              onOrderChange={setFoldOrder}
              onModeChange={(id, mode) => {
                setModes({ ...modes, [id]: mode })
                if (mode === "hidden") table.getColumn(id)?.clearSorting()
              }}
            />
          </RailSection>
          <div className="mt-auto flex flex-wrap items-center gap-2 border-t pt-4">
            <OpenInV0Button name="table-demo" />
            <Button variant="ghost" className="text-muted-foreground" onClick={resetDemo}>
              <RotateCcw /> Reset
            </Button>
          </div>
        </div>
      </aside>
      <DemoCanvas
        key={canvasRevision}
        footer={
          issues.length > 0 ? (
            <PleatTablePagination table={table} pageSizes={PAGE_SIZES} />
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-3 py-6 text-sm">
              No issues left.
              <Button variant="outline" onClick={() => loadSample(sample)}>
                Restore issues
              </Button>
            </div>
          )
        }
        toolbarEnd={<CopyButton label="Copy column config" value={columnConfigSnippet(foldOrder, modes, titleWidth)} />}
        status={(layout, layoutEvents) =>
          issues.length > 0 && layout ? (
            <>
              <span className={cn("rounded px-1.5 py-0.5 font-mono text-xs font-semibold", KIND_STYLE[layout.kind])}>
                {layout.kind}
              </span>
              <span role="status" className="min-w-0 flex-1">
                {describeLayout(layout)}
              </span>
              <span className="text-muted-foreground font-mono text-xs max-sm:hidden">
                onLayoutChange × {layoutEvents}
              </span>
            </>
          ) : (
            <span role="status" className="text-muted-foreground">
              No issues to lay out.
            </span>
          )
        }
      >
        {(handleLayoutChange) => (
          <PleatTable
            key={revision}
            table={table}
            className="bg-background rounded-lg border shadow-xs"
            onLayoutChange={handleLayoutChange}
            selectionActions={() => (
              <>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Mark done"
                  title="Mark done"
                  onClick={() => updateSelected("done")}
                >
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
        )}
      </DemoCanvas>
    </div>
  )
}
