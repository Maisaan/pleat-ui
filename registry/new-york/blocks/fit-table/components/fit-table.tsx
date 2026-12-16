"use client"

import * as React from "react"
import {
  flexRender,
  type Cell,
  type Column,
  type columnPinningFeature,
  type columnVisibilityFeature,
  type Header,
  type Row,
  type RowData,
  type Table as TanStackTable,
  type TableFeatures,
} from "@tanstack/react-table"
import { ArrowDown, ArrowUp, ChevronRight } from "lucide-react"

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

export type FitTableFeatures = TableFeatures & {
  columnPinningFeature: typeof columnPinningFeature
  columnVisibilityFeature: typeof columnVisibilityFeature
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyFeatures = any
type FitTableInstance<TData extends RowData> = TanStackTable<AnyFeatures, TData>
type FitColumn<TData extends RowData> = Column<AnyFeatures, TData, unknown>
type FitCell<TData extends RowData> = Cell<AnyFeatures, TData, unknown>
type FitHeader<TData extends RowData> = Header<AnyFeatures, TData, unknown>
type FitRow<TData extends RowData> = Row<AnyFeatures, TData>

const DEFAULT_TITLE_MIN_WIDTH = 180
const EXPANDER_WIDTH = 40
const INTERACTIVE_SELECTOR =
  "a, button, input, select, textarea, label, [role=switch], [role=checkbox], [contenteditable=true]"

function fitMeta<TData extends RowData>(column: FitColumn<TData>): FitColumnMeta {
  return column.columnDef.meta ?? {}
}

function columnLabel<TData extends RowData>(column: FitColumn<TData>) {
  const { header } = column.columnDef
  return fitMeta(column).label ?? (typeof header === "string" ? header : column.id)
}

function columnRole<TData extends RowData>(column: FitColumn<TData>, titleId: string | undefined): FitColumnRole {
  if (column.getIsPinned()) return "pinned"
  if (column.id === titleId) return "title"
  return column.columnDef.enableHiding === false ? "required" : "optional"
}

function hasValue<TData extends RowData>(cell: FitCell<TData>) {
  if (!cell.column.accessorFn) return true
  const value = cell.getValue()
  return !(value == null || value === "" || (Array.isArray(value) && value.length === 0))
}

function renderCell<TData extends RowData>(cell: FitCell<TData> | undefined) {
  return cell ? flexRender(cell.column.columnDef.cell, cell.getContext()) : null
}

function renderHeader<TData extends RowData>(header: FitHeader<TData> | undefined) {
  return header && !header.isPlaceholder
    ? flexRender(header.column.columnDef.header, header.getContext())
    : null
}

function hasFeature<TData extends RowData>(table: FitTableInstance<TData>, feature: string) {
  return feature in table._features
}

type FitTableProps<TFeatures extends FitTableFeatures, TData extends RowData> = Omit<
  React.ComponentProps<"div">,
  "children"
> & {
  table: TanStackTable<TFeatures, TData>
}

function FitTable<TFeatures extends FitTableFeatures, TData extends RowData>({
  table: typedTable,
  className,
  ...props
}: FitTableProps<TFeatures, TData>) {
  // TanStack resolves feature methods only for a concrete feature set, never a generic one, so we
  // widen here. Safe: the TFeatures constraint guarantees the features this component calls.
  const table = typedTable as unknown as FitTableInstance<TData>
  const containerRef = React.useRef<HTMLDivElement>(null)
  const measureRef = React.useRef<HTMLDivElement>(null)

  const headers: FitHeader<TData>[] = table.getHeaderGroups().at(-1)?.headers ?? []
  const titleColumn = headers.find((header) => !header.column.getIsPinned())?.column

  const layout = useFitLayout(containerRef, measureRef, (container, measure) => ({
    availableWidth: container.clientWidth,
    titleMinWidth: (titleColumn && fitMeta(titleColumn).minWidth) ?? DEFAULT_TITLE_MIN_WIDTH,
    expanderWidth: EXPANDER_WIDTH,
    columns: headers.map(({ column }) => measureColumn(column, measure, titleColumn?.id)),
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
      <FitTableView table={table} headers={headers} layout={layout} titleId={titleColumn?.id} />
    </div>
  )
}

function measureColumn<TData extends RowData>(
  column: FitColumn<TData>,
  measure: HTMLElement,
  titleId: string | undefined
): MeasuredColumn {
  const head = measure.querySelector(`[data-fit-column="${CSS.escape(column.id)}"]`)
  return {
    id: column.id,
    role: columnRole(column, titleId),
    priority: fitMeta(column).priority,
    width: fitMeta(column).width ?? Math.ceil(head?.getBoundingClientRect().width ?? 0),
  }
}

function FitTableMeasure<TData extends RowData>({
  ref,
  table,
  headers,
}: {
  ref: React.Ref<HTMLDivElement>
  table: FitTableInstance<TData>
  headers: FitHeader<TData>[]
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
                {renderHeader(header)}
              </TableHead>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => (
            <tr key={row.id}>
              {row.getVisibleCells().map((cell) => (
                <TableCell key={cell.id}>{renderCell(cell)}</TableCell>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function FitTableView<TData extends RowData>({
  table,
  headers,
  layout,
  titleId,
}: {
  table: FitTableInstance<TData>
  headers: FitHeader<TData>[]
  layout: FitLayout
  titleId: string | undefined
}) {
  const [expandedRowIds, setExpandedRowIds] = React.useState<ReadonlySet<string>>(new Set())
  const detailsIdPrefix = React.useId()

  const hiddenIds = new Set(layout.hiddenColumnIds)
  const isStacked = layout.kind === "stacked"
  const canExpand = layout.kind !== "table"
  const columns = headers.map((header) => header.column)
  const titleColumn = columns.find((column) => column.id === titleId)
  const headerById = new Map(headers.map((header) => [header.column.id, header]))
  const isStackedFact = (column: FitColumn<TData>) =>
    isStacked && columnRole(column, titleId) === "required"
  const shownColumns = columns.filter((column) => !hiddenIds.has(column.id) && !isStackedFact(column))
  const startColumns = shownColumns.filter((column) => column.getIsPinned() === "start")
  const restColumnCount = shownColumns.length - startColumns.length + (canExpand ? 1 : 0)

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
        {shownColumns.map((column) => (
          <col
            key={column.id}
            style={column.id === titleId ? undefined : { width: layout.columnWidths[column.id] }}
          />
        ))}
        {canExpand && <col style={{ width: EXPANDER_WIDTH }} />}
      </colgroup>
      <TableHeader>
        <TableRow>
          {isStacked ? (
            <>
              {startColumns.map((column) => (
                <TableHead key={column.id}>{renderHeader(headerById.get(column.id))}</TableHead>
              ))}
              <TableHead colSpan={restColumnCount}>
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate">{titleColumn && columnLabel(titleColumn)}</span>
                  {hasFeature(table, "rowSortingFeature") && <FitTableSortControl columns={columns} />}
                </div>
              </TableHead>
            </>
          ) : (
            <>
              {shownColumns.map((column) => (
                <TableHead key={column.id} className="overflow-hidden text-ellipsis">
                  {renderHeader(headerById.get(column.id))}
                </TableHead>
              ))}
              {canExpand && <TableHead aria-label="Details" />}
            </>
          )}
        </TableRow>
      </TableHeader>
      <TableBody>
        {table.getRowModel().rows.map((row) => {
          const cellByColumnId = new Map(row.getVisibleCells().map((cell) => [cell.column.id, cell]))
          const isExpanded = canExpand && expandedRowIds.has(row.id)
          const detailsId = `${detailsIdPrefix}-${row.id}`
          const facts = columns.filter(isStackedFact).map((column) => cellByColumnId.get(column.id))
          const detailCells = columns
            .filter((column) => hiddenIds.has(column.id))
            .map((column) => cellByColumnId.get(column.id))
            .filter((cell): cell is FitCell<TData> => cell !== undefined && hasValue(cell))

          return (
            <React.Fragment key={row.id}>
              <TableRow
                data-state={isRowSelected(table, row) ? "selected" : undefined}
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
                {shownColumns.map((column) => {
                  const isTitle = column.id === titleId
                  return (
                    <TableCell
                      key={column.id}
                      className={cn(
                        "overflow-hidden",
                        isTitle && "whitespace-normal",
                        isStacked && "align-top"
                      )}
                    >
                      {isTitle ? renderCell(cellByColumnId.get(column.id)) : firstLine(renderCell(cellByColumnId.get(column.id)))}
                      {isTitle && facts.length > 0 && (
                        <div data-slot="fit-table-facts" className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                          {facts.map((cell) => cell && <React.Fragment key={cell.id}>{renderCell(cell)}</React.Fragment>)}
                        </div>
                      )}
                    </TableCell>
                  )
                })}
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
                  {startColumns.length > 0 && <TableCell colSpan={startColumns.length} />}
                  <TableCell colSpan={restColumnCount} className="pt-0 pb-3 whitespace-normal">
                    <FitTableDetails cells={detailCells} />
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

function isRowSelected<TData extends RowData>(table: FitTableInstance<TData>, row: FitRow<TData>) {
  return hasFeature(table, "rowSelectionFeature") && row.getIsSelected()
}

function FitTableDetails<TData extends RowData>({ cells }: { cells: FitCell<TData>[] }) {
  return (
    <dl className="grid grid-cols-[repeat(auto-fill,minmax(min(8rem,100%),1fr))] gap-x-4 gap-y-3">
      {cells.map((cell) => (
        <div key={cell.id} className="min-w-0">
          <dt className="text-muted-foreground text-xs">{columnLabel(cell.column)}</dt>
          <dd className="mt-0.5 [overflow-wrap:anywhere]">{renderCell(cell)}</dd>
        </div>
      ))}
    </dl>
  )
}

function FitTableSortControl<TData extends RowData>({ columns }: { columns: FitColumn<TData>[] }) {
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

export { FitTable }
