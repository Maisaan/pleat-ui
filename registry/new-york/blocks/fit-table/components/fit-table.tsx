"use client"

import * as React from "react"
import {
  columnPinningFeature,
  columnVisibilityFeature,
  FlexRender,
  type Cell,
  type Column,
  type Header,
  type Row,
  type RowData,
  type rowSelectionFeature,
  type rowSortingFeature,
  type Table as TanStackTable,
  type TableFeatures,
} from "@tanstack/react-table"
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronRight } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/registry/new-york/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/registry/new-york/ui/table"
import { useFitLayout } from "@/registry/new-york/blocks/fit-table/hooks/use-fit-layout"
import type {
  FitColumnRole,
  FitLayout,
  MeasuredColumn,
} from "@/registry/new-york/blocks/fit-table/lib/fit-layout"

export type FitColumnMeta = {
  priority?: number
  label?: string
  width?: number
  minWidth?: number
}

export const fitTableFeatures = {
  columnPinningFeature,
  columnVisibilityFeature,
  columnMeta: {} as FitColumnMeta,
}

export type FitTableFeatures = TableFeatures & Omit<typeof fitTableFeatures, "columnMeta">

type CalledFeatures = typeof fitTableFeatures & {
  rowSelectionFeature: typeof rowSelectionFeature
  rowSortingFeature: typeof rowSortingFeature
}
type FitTableInstance = TanStackTable<CalledFeatures, RowData>
type FitColumn = Column<CalledFeatures, RowData, unknown>
type FitCell = Cell<CalledFeatures, RowData, unknown>
type FitHeader = Header<CalledFeatures, RowData, unknown>
type FitRow = Row<CalledFeatures, RowData>

const DEFAULT_TITLE_MIN_WIDTH = 180
const EXPANDER_WIDTH = 40
const INTERACTIVE_SELECTOR =
  "a, button, input, select, textarea, label, [role=switch], [role=checkbox], [contenteditable=true]"

type LabeledColumn = { id: string; columnDef: { header?: unknown; meta?: FitColumnMeta } }

function columnLabel({ id, columnDef }: LabeledColumn) {
  return columnDef.meta?.label ?? (typeof columnDef.header === "string" ? columnDef.header : id)
}

function columnRole(column: FitColumn, titleColumn: FitColumn | undefined): FitColumnRole {
  if (column.getIsPinned()) return "pinned"
  if (column === titleColumn) return "title"
  return column.columnDef.enableHiding === false ? "required" : "optional"
}

function hasValue(cell: FitCell) {
  if (!cell.column.accessorFn) return true
  const value = cell.getValue()
  return !(value == null || value === "" || (Array.isArray(value) && value.length === 0))
}

function FitTable<TFeatures extends FitTableFeatures, TData extends RowData>({
  table: typedTable,
  className,
  ...props
}: Omit<React.ComponentProps<"div">, "children"> & { table: TanStackTable<TFeatures, TData> }) {
  // Feature methods don't resolve on a generic TFeatures; sorting and selection may be unregistered.
  const table = typedTable as unknown as FitTableInstance
  const containerRef = React.useRef<HTMLDivElement>(null)
  const measureRef = React.useRef<HTMLDivElement>(null)

  const headers = table.getHeaderGroups().at(-1)?.headers ?? []
  const titleColumn = headers.find((header) => !header.column.getIsPinned())?.column

  const layout = useFitLayout(containerRef, measureRef, (container, measure) => ({
    availableWidth: container.clientWidth,
    titleMinWidth: titleColumn?.columnDef.meta?.minWidth ?? DEFAULT_TITLE_MIN_WIDTH,
    expanderWidth: EXPANDER_WIDTH,
    columns: headers.map(({ column }): MeasuredColumn => {
      const head = measure.querySelector(`[data-fit-column="${CSS.escape(column.id)}"]`)
      return {
        id: column.id,
        role: columnRole(column, titleColumn),
        priority: column.columnDef.meta?.priority,
        width: column.columnDef.meta?.width ?? Math.ceil(head?.getBoundingClientRect().width ?? 0),
      }
    }),
  }))

  return (
    <div
      ref={containerRef}
      data-slot="fit-table"
      data-layout={layout.kind}
      className={cn("relative w-full [--fit-first-line:1.25rem]", className)}
      {...props}
    >
      <FitTableMeasure ref={measureRef} table={table} headers={headers} />
      <FitTableView table={table} headers={headers} layout={layout} titleColumn={titleColumn} />
    </div>
  )
}

function FitTableMeasure({
  ref,
  table,
  headers,
}: {
  ref: React.Ref<HTMLDivElement>
  table: FitTableInstance
  headers: FitHeader[]
}) {
  return (
    <div
      ref={ref}
      aria-hidden
      inert
      className="pointer-events-none invisible absolute inset-x-0 top-0 h-0 overflow-hidden"
    >
      <table className="w-max text-sm">
        <thead>
          <tr>
            {headers.map((header) => (
              <TableHead key={header.id} data-fit-column={header.column.id}>
                <FlexRender header={header} />
              </TableHead>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => (
            <tr key={row.id}>
              {row.getVisibleCells().map((cell) => (
                <TableCell key={cell.id}>
                  <FlexRender cell={cell} />
                </TableCell>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function FitTableView({
  table,
  headers,
  layout,
  titleColumn,
}: {
  table: FitTableInstance
  headers: FitHeader[]
  layout: FitLayout
  titleColumn: FitColumn | undefined
}) {
  const [expandedRowIds, setExpandedRowIds] = React.useState<ReadonlySet<string>>(new Set())
  const detailsIdPrefix = React.useId()

  const isStacked = layout.kind === "stacked"
  const canExpand = layout.kind !== "table"
  const canSort = "rowSortingFeature" in table._features
  const canSelect = "rowSelectionFeature" in table._features
  const isDetail = (column: FitColumn) => layout.hiddenColumnIds.includes(column.id)
  const isStackedFact = (column: FitColumn) =>
    isStacked && columnRole(column, titleColumn) === "required"
  const isShown = (column: FitColumn) => !isDetail(column) && !isStackedFact(column)
  const shownHeaders = headers.filter((header) => isShown(header.column))
  const startHeaders = shownHeaders.filter((header) => header.column.getIsPinned() === "start")
  const restColumnCount = shownHeaders.length - startHeaders.length + (canExpand ? 1 : 0)

  const toggleRow = (rowId: string) =>
    setExpandedRowIds((current) => {
      const next = new Set(current)
      if (!next.delete(rowId)) next.add(rowId)
      return next
    })

  const firstLine = (content: React.ReactNode) =>
    isStacked ? <div className="flex h-(--fit-first-line) items-center">{content}</div> : content

  return (
    <Table className="table-fixed">
      <colgroup>
        {shownHeaders.map(({ column }) => (
          <col
            key={column.id}
            style={column === titleColumn ? undefined : { width: layout.columnWidths[column.id] }}
          />
        ))}
        {canExpand && <col style={{ width: EXPANDER_WIDTH }} />}
      </colgroup>
      <TableHeader>
        <TableRow>
          {isStacked ? (
            <>
              {startHeaders.map((header) => (
                <TableHead key={header.id}>
                  <FlexRender header={header} />
                </TableHead>
              ))}
              <TableHead colSpan={restColumnCount}>
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate">{titleColumn && columnLabel(titleColumn)}</span>
                  {canSort && <FitTableSortControl columns={headers.map((header) => header.column)} />}
                </div>
              </TableHead>
            </>
          ) : (
            <>
              {shownHeaders.map((header) => (
                <TableHead key={header.id} className="overflow-hidden text-ellipsis">
                  <FlexRender header={header} />
                </TableHead>
              ))}
              {canExpand && <TableHead aria-label="Details" />}
            </>
          )}
        </TableRow>
      </TableHeader>
      <TableBody>
        {table.getRowModel().rows.map((row) => {
          const cells = row.getVisibleCells()
          const facts = cells.filter((cell) => isStackedFact(cell.column))
          const isExpanded = canExpand && expandedRowIds.has(row.id)
          const detailsId = `${detailsIdPrefix}-${row.id}`

          return (
            <React.Fragment key={row.id}>
              <TableRow
                data-state={canSelect && row.getIsSelected() ? "selected" : undefined}
                data-expanded={isExpanded || undefined}
                className={cn(canExpand && "cursor-pointer", isExpanded && "border-b-0 bg-muted/40")}
                onClick={
                  canExpand
                    ? (event) => {
                        const target = event.target
                        if (target instanceof Element && target.closest(INTERACTIVE_SELECTOR)) return
                        toggleRow(row.id)
                      }
                    : undefined
                }
              >
                {cells.filter((cell) => isShown(cell.column)).map((cell) =>
                  cell.column === titleColumn ? (
                    <TableCell
                      key={cell.id}
                      className={cn("overflow-hidden whitespace-normal", isStacked && "align-top")}
                    >
                      <FlexRender cell={cell} />
                      {facts.length > 0 && (
                        <div data-slot="fit-table-facts" className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                          {facts.map((fact) => (
                            <FlexRender key={fact.id} cell={fact} />
                          ))}
                        </div>
                      )}
                    </TableCell>
                  ) : (
                    <TableCell key={cell.id} className={cn("overflow-hidden", isStacked && "align-top")}>
                      {firstLine(<FlexRender cell={cell} />)}
                    </TableCell>
                  )
                )}
                {canExpand && (
                  <TableCell className={cn("px-1 text-center", isStacked && "align-top")}>
                    {firstLine(
                      <Button
                        data-slot="fit-table-expand"
                        variant="ghost"
                        size="icon"
                        className="group size-8"
                        aria-expanded={isExpanded}
                        aria-controls={detailsId}
                        aria-label={isExpanded ? "Hide details" : "Show details"}
                        onClick={() => toggleRow(row.id)}
                      >
                        <ChevronRight className="transition-transform group-aria-expanded:rotate-90" />
                      </Button>
                    )}
                  </TableCell>
                )}
              </TableRow>
              {isExpanded && (
                <TableRow data-slot="fit-table-details" id={detailsId} className="bg-muted/40 hover:bg-muted/40">
                  {startHeaders.length > 0 && <TableCell colSpan={startHeaders.length} />}
                  <TableCell colSpan={restColumnCount} className="pt-0 pb-3 whitespace-normal">
                    <FitTableDetails cells={cells.filter((cell) => isDetail(cell.column) && hasValue(cell))} />
                  </TableCell>
                </TableRow>
              )}
            </React.Fragment>
          )
        })}
      </TableBody>
    </Table>
  )
}

function FitTableDetails({ cells }: { cells: FitCell[] }) {
  return (
    <dl className="grid grid-cols-[repeat(auto-fill,minmax(min(8rem,100%),1fr))] gap-x-4 gap-y-3">
      {cells.map((cell) => (
        <div key={cell.id} className="min-w-0">
          <dt className="text-muted-foreground text-xs">{columnLabel(cell.column)}</dt>
          <dd className="mt-0.5 [overflow-wrap:anywhere]">
            <FlexRender cell={cell} />
          </dd>
        </div>
      ))}
    </dl>
  )
}

function FitTableSortControl({ columns }: { columns: FitColumn[] }) {
  const sortable = columns.filter((column) => column.getCanSort())
  const sorted = sortable.find((column) => column.getIsSorted())
  const direction = sorted?.getIsSorted()

  return (
    <div className="flex min-w-0 items-center gap-1">
      <select
        aria-label="Sort by"
        value={sorted?.id ?? ""}
        onChange={(event) => {
          const column = sortable.find((candidate) => candidate.id === event.target.value)
          column?.toggleSorting(false)
        }}
        className="border-input bg-background h-8 max-w-40 min-w-0 truncate rounded-md border px-2 text-sm font-normal"
      >
        {!sorted && <option value="">Sort by…</option>}
        {sortable.map((column) => (
          <option key={column.id} value={column.id}>
            {columnLabel(column)}
          </option>
        ))}
      </select>
      {sorted && (
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          aria-label={direction === "desc" ? "Sort ascending" : "Sort descending"}
          onClick={() => sorted.toggleSorting(direction !== "desc")}
        >
          {direction === "desc" ? <ArrowDown /> : <ArrowUp />}
        </Button>
      )}
    </div>
  )
}

function FitTableSortHeader({
  column,
}: {
  column: LabeledColumn & Pick<FitColumn, "getIsSorted" | "getToggleSortingHandler">
}) {
  const sorted = column.getIsSorted()
  const Icon = sorted === "asc" ? ArrowUp : sorted === "desc" ? ArrowDown : ArrowUpDown
  return (
    <Button
      variant="ghost"
      size="sm"
      className="-ml-2 h-8 max-w-[calc(100%+0.5rem)]"
      onClick={column.getToggleSortingHandler()}
    >
      <span className="truncate">{columnLabel(column)}</span>
      <Icon className="size-3.5 shrink-0 opacity-60" />
    </Button>
  )
}

function FitTableSelectAll({
  table,
}: {
  table: Pick<
    FitTableInstance,
    "getIsAllRowsSelected" | "getIsSomeRowsSelected" | "getToggleAllRowsSelectedHandler"
  >
}) {
  return (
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
  )
}

function FitTableSelectRow({
  row,
}: {
  row: Pick<FitRow, "getIsSelected" | "getToggleSelectedHandler">
}) {
  return (
    <input
      type="checkbox"
      aria-label="Select row"
      className="accent-primary size-4"
      checked={row.getIsSelected()}
      onChange={row.getToggleSelectedHandler()}
    />
  )
}

export { FitTable, FitTableSelectAll, FitTableSelectRow, FitTableSortHeader }
