"use client"

import * as React from "react"
import {
  columnPinningFeature,
  columnVisibilityFeature,
  FlexRender,
  metaHelper,
  Subscribe,
  type Column,
  type Header,
  type Row,
  type RowData,
  type rowExpandingFeature,
  type rowSelectionFeature,
  type rowSortingFeature,
  type Table as TanStackTable,
  type TableFeatures,
} from "@tanstack/react-table"
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/registry/new-york/ui/button"
import { NativeSelect, NativeSelectOption } from "@/registry/new-york/ui/native-select"
import {
  PleatTableView,
  type PleatTableViewProps,
  type PleatViewColumn,
} from "@/registry/new-york/blocks/pleat-table/components/pleat-table-view"
import type { PleatLayout } from "@/registry/new-york/blocks/pleat-table/lib/pleat-layout"

export type PleatColumnMeta = {
  priority?: number
  label?: string
  width?: number
  minWidth?: number
  align?: "start" | "end"
  role?: "details"
}

export const pleatTableFeatures = {
  columnPinningFeature,
  columnVisibilityFeature,
  columnMeta: metaHelper<PleatColumnMeta>(),
}

export type PleatTableFeatures = TableFeatures &
  Omit<typeof pleatTableFeatures, "columnMeta"> & { columnMeta?: PleatColumnMeta }

/** For cells that depend only on the immutable record. Define once alongside the columns. */
export function memoRowCell<TData>(render: (record: TData) => React.ReactNode) {
  return React.memo(
    function RowCell({ row }: { row: { original: TData } }) {
      return render(row.original)
    },
    (prev, next) => Object.is(prev.row.original, next.row.original)
  )
}

type CalledFeatures = typeof pleatTableFeatures & {
  rowExpandingFeature: typeof rowExpandingFeature
  rowSelectionFeature: typeof rowSelectionFeature
  rowSortingFeature: typeof rowSortingFeature
}
type PleatTableInstance = TanStackTable<CalledFeatures, RowData>
type PleatColumn = Column<CalledFeatures, RowData, unknown>
type PleatRow = Row<CalledFeatures, RowData>
type PleatHeader = Header<CalledFeatures, RowData, unknown>

type LabeledColumn = { id: string; columnDef: { header?: unknown; meta?: object } }

function explicitColumnLabel({ columnDef: { header, meta } }: LabeledColumn) {
  if (meta && "label" in meta && typeof meta.label === "string") return meta.label
  return typeof header === "string" ? header : undefined
}

function isDetailsColumn({ columnDef: { meta } }: LabeledColumn) {
  return meta !== undefined && "role" in meta && meta.role === "details"
}

function alignsEnd({ columnDef: { meta } }: LabeledColumn) {
  return meta !== undefined && "align" in meta && meta.align === "end"
}

function columnLabel(column: LabeledColumn) {
  return explicitColumnLabel(column) ?? column.id
}

function findTitleColumn(headers: PleatHeader[]) {
  const unpinned = headers
    .map((header) => header.column)
    .filter((column) => !column.getIsPinned() && !isDetailsColumn(column))
  return unpinned.find((column) => column.accessorFn) ?? unpinned.at(0)
}

// A details column has no header to show its sort, unless it stands in as the title.
function columnsInSortMenu(headers: PleatHeader[], titleColumn: PleatColumn | undefined) {
  return headers
    .map((header) => header.column)
    .filter((column) => column === titleColumn || !isDetailsColumn(column))
}

function ariaSort(column: PleatColumn, canSort: boolean) {
  if (!canSort) return undefined
  const sorted = column.getIsSorted()
  return sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined
}

type PleatTableContainerProps = Omit<
  PleatTableViewProps<PleatRow>,
  | "data" | "measureData" | "widthsKey" | "columns" | "getRowId" | "selection" | "sortControl"
  | "expanded" | "onExpandedChange"
> & {
  selectionActions?: () => React.ReactNode
}

function PleatTable<TFeatures extends PleatTableFeatures, TData extends RowData>({
  table,
  ...props
}: PleatTableContainerProps & { table: TanStackTable<TFeatures, TData> }) {
  // TanStack updates the table in place. Memoizing its reads can leave stale state.
  "use no memo"

  // Feature methods don't resolve on a generic TFeatures; sorting and selection may be unregistered.
  const pleatTable = table as unknown as PleatTableInstance
  return <SubscribedTable table={pleatTable} {...props} />
}

function sameProps(a: object, b: object) {
  if (a === b) return true
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length &&
    keys.every((key) => Object.hasOwn(b, key) && Object.is(Reflect.get(a, key), Reflect.get(b, key)))
}

type TableProps = PleatTableContainerProps & { table: PleatTableInstance }

// useTable wraps the same store in a new object when given inline options. Skip unrelated
// parent renders, but always propagate store changes, including those outside a narrow selector.
const SubscribedTable = React.memo(
  function SubscribedTable({ table, ...props }: TableProps) {
    return (
      <Subscribe source={table.store}>{() => <PleatTableRoot table={table} {...props} />}</Subscribe>
    )
  },
  ({ table: a, ...prev }, { table: b, ...next }) =>
    a.store === b.store && sameProps(a.options, b.options) && sameProps(prev, next)
)

const getRowId = (row: PleatRow) => row.id

function PleatTableRoot({
  table,
  selectionActions,
  ...props
}: TableProps) {
  "use no memo"

  const headers = table.getHeaderGroups().at(-1)?.headers ?? []
  // With every column pinned, keep all fields available by stacking them under the first.
  const unpinnedTitle = findTitleColumn(headers)
  // A lone details column becomes the title, so hiding every other column still leaves a table.
  const titleColumn =
    unpinnedTitle ?? (headers.find((header) => !isDetailsColumn(header.column)) ?? headers[0])?.column
  const canSort = "rowSortingFeature" in table._features
  const canSelect = "rowSelectionFeature" in table._features
  const canExpand = "rowExpandingFeature" in table._features
  const rows = table.getRowModel().rows
  const columns = headers.map((header): PleatViewColumn<PleatRow> => {
    const { column } = header
    const { id, columnDef } = column
    const side = unpinnedTitle && column.getIsPinned()
    const required = !unpinnedTitle || columnDef.enableHiding === false
    const role =
      column === titleColumn ? "title" : isDetailsColumn(column) ? "details" : required ? "required" : "optional"
    return {
      id,
      ...(side && role !== "details" ? { role: "pinned", side } : { role }),
      priority: columnDef.meta?.priority,
      width: columnDef.meta?.width,
      minWidth: columnDef.meta?.minWidth,
      align: columnDef.meta?.align,
      label: explicitColumnLabel(column),
      header: <FlexRender header={header} />,
      ariaSort: ariaSort(column, canSort),
      cell: (row) => {
        const cell = row.getVisibleCellsByColumnId()[id]
        return cell && <FlexRender cell={cell} />
      },
      hasValue: (row) => {
        const cell = row.getVisibleCellsByColumnId()[id]
        if (!cell) return false
        if ("getIsPlaceholder" in cell && typeof cell.getIsPlaceholder === "function" && cell.getIsPlaceholder()) return false
        if (!column.accessorFn) return true
        const value = cell.getValue()
        return !(value == null || value === "" || (Array.isArray(value) && value.length === 0))
      },
    }
  })

  return (
    <PleatTableView
      {...props}
      data={rows}
      // Measure only the shown rows, keeping the widest widths until the data itself changes.
      widthsKey={table.getCoreRowModel()}
      getRowId={getRowId}
      columns={columns}
      sortControl={canSort && <PleatTableSortControl columns={columnsInSortMenu(headers, titleColumn)} />}
      // With TanStack's expanding feature registered, its state decides which rows are open.
      expanded={canExpand ? new Set(rows.filter((row) => row.getIsExpanded()).map((row) => row.id)) : undefined}
      onExpandedChange={canExpand ? (next) => table.setExpanded((current) => {
        const expanded = current === true
          ? Object.fromEntries(table.getCoreRowModel().flatRows.map((row) => [row.id, true]))
          : { ...current }
        for (const { id } of rows) {
          if (next.has(id)) expanded[id] = true
          else delete expanded[id]
        }
        return expanded
      }) : undefined}
      selection={canSelect ? {
        count: table.getSelectedRowModel().rows.length,
        isSelected: (row) => row.getIsSelected(),
        clear: () => table.resetRowSelection(),
        actions: selectionActions,
      } : undefined}
    />
  )
}

function PleatTableSortControl({ columns }: { columns: PleatColumn[] }) {
  "use no memo"

  const sortable = columns.filter((column) => column.getCanSort())
  if (!sortable.length) return null
  const primary = sortable.find((column) => column.getSortIndex() === 0)
  const direction = primary?.getIsSorted()

  return (
    <div className="flex min-w-0 items-center gap-1">
      <NativeSelect
        size="sm"
        aria-label="Sort by"
        value={primary?.id ?? ""}
        onChange={(event) => {
          const column = sortable.find((candidate) => candidate.id === event.target.value)
          column?.toggleSorting(false)
        }}
        className="max-w-40 truncate font-normal"
      >
        {!primary && <NativeSelectOption value="">Sort by…</NativeSelectOption>}
        {sortable.map((column) => (
          <NativeSelectOption key={column.id} value={column.id}>
            {columnLabel(column)}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      {primary && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8"
          aria-label={direction === "desc" ? "Sort ascending" : "Sort descending"}
          onClick={() => primary.toggleSorting(direction !== "desc")}
        >
          {direction === "desc" ? <ArrowDown /> : <ArrowUp />}
        </Button>
      )}
    </div>
  )
}

function PleatTableSortHeader({
  column,
}: {
  column: LabeledColumn & Pick<PleatColumn, "getIsSorted" | "getToggleSortingHandler">
}) {
  "use no memo"

  const sorted = column.getIsSorted()
  const Icon = sorted === "asc" ? ArrowUp : sorted === "desc" ? ArrowDown : ArrowUpDown
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className={cn("h-8 max-w-[calc(100%+0.5rem)]", alignsEnd(column) ? "-me-2" : "-ms-2")}
      onClick={column.getToggleSortingHandler()}
    >
      <span className="truncate">{columnLabel(column)}</span>
      <Icon className="size-3.5 shrink-0 opacity-60" />
    </Button>
  )
}

export { PleatTable, PleatTableSortHeader }
export type { PleatLayout }
