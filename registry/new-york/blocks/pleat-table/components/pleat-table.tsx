"use client"
// TanStack Table updates its instance in place, so React Compiler memoization would render stale state.
"use no memo"

import * as React from "react"
import { createPortal } from "react-dom"
import {
  columnPinningFeature,
  columnVisibilityFeature,
  FlexRender,
  metaHelper,
  Subscribe,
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
import { usePleatLayout } from "@/registry/new-york/blocks/pleat-table/hooks/use-pleat-layout"
import {
  INITIAL_LAYOUT,
  type PleatColumnRole,
  type PleatLayout,
  type MeasuredColumn,
} from "@/registry/new-york/blocks/pleat-table/lib/pleat-layout"

export type PleatColumnMeta = {
  priority?: number
  label?: string
  width?: number
  minWidth?: number
}

export const pleatTableFeatures = {
  columnPinningFeature,
  columnVisibilityFeature,
  columnMeta: metaHelper<PleatColumnMeta>(),
}

export type PleatTableFeatures = TableFeatures &
  Omit<typeof pleatTableFeatures, "columnMeta"> & { columnMeta?: PleatColumnMeta }

type CalledFeatures = typeof pleatTableFeatures & {
  rowSelectionFeature: typeof rowSelectionFeature
  rowSortingFeature: typeof rowSortingFeature
}
type PleatTableInstance = TanStackTable<CalledFeatures, RowData>
type PleatColumn = Column<CalledFeatures, RowData, unknown>
type PleatCell = Cell<CalledFeatures, RowData, unknown>
type PleatHeader = Header<CalledFeatures, RowData, unknown>
type PleatRow = Row<CalledFeatures, RowData>

const DEFAULT_TITLE_MIN_WIDTH = 180
const EXPANDER_CELL_CLASS = "px-1 text-center"
const INTERACTIVE_SELECTOR = [
  "a",
  "button",
  "input",
  "select",
  "textarea",
  "label",
  "summary",
  "[contenteditable]:not([contenteditable=false])",
  "[tabindex]:not([tabindex='-1'])",
  ...["button", "link", "checkbox", "switch", "radio", "menuitem", "tab", "combobox", "option", "slider"].map(
    (role) => `[role=${role}]`
  ),
].join(", ")

type LabeledColumn = { id: string; columnDef: { header?: unknown; meta?: object } }

function columnLabel({ id, columnDef: { header, meta } }: LabeledColumn) {
  if (meta && "label" in meta && typeof meta.label === "string") return meta.label
  return typeof header === "string" ? header : id
}

function columnRole(column: PleatColumn, titleColumn: PleatColumn | undefined): PleatColumnRole {
  if (column.getIsPinned()) return "pinned"
  if (column === titleColumn) return "title"
  return column.columnDef.enableHiding === false ? "required" : "optional"
}

function findTitleColumn(headers: PleatHeader[]) {
  const unpinned = headers.map((header) => header.column).filter((column) => !column.getIsPinned())
  return unpinned.find((column) => column.accessorFn) ?? unpinned[0]
}

function hasValue(cell: PleatCell) {
  if (!cell.column.accessorFn) return true
  const value = cell.getValue()
  return !(value == null || value === "" || (Array.isArray(value) && value.length === 0))
}

function isRowToggleClick(event: React.MouseEvent<HTMLElement>) {
  const { target, currentTarget } = event
  // React bubbles portal events (menus, dialogs) through the row even though they render elsewhere.
  if (!(target instanceof Element) || !currentTarget.contains(target)) return false
  const interactive = target.closest(INTERACTIVE_SELECTOR)
  if (interactive && currentTarget.contains(interactive)) return false
  return window.getSelection()?.isCollapsed !== false
}

function ariaSort(column: PleatColumn, canSort: boolean) {
  if (!canSort) return undefined
  const sorted = column.getIsSorted()
  return sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined
}

type PleatTableProps<TFeatures extends PleatTableFeatures, TData extends RowData> = Omit<
  React.ComponentProps<"div">,
  "children"
> & { table: TanStackTable<TFeatures, TData> }

function PleatTable<TFeatures extends PleatTableFeatures, TData extends RowData>({
  table,
  ...props
}: PleatTableProps<TFeatures, TData>) {
  // Feature methods don't resolve on a generic TFeatures; sorting and selection may be unregistered.
  const pleatTable = table as unknown as PleatTableInstance
  // Subscribe here so PleatTable re-renders even when useTable was given a narrow selector.
  return (
    <Subscribe source={pleatTable.store}>{() => <PleatTableRoot table={pleatTable} {...props} />}</Subscribe>
  )
}

function PleatTableRoot({
  table,
  className,
  ...props
}: Omit<React.ComponentProps<"div">, "children"> & { table: PleatTableInstance }) {
  const containerRef = React.useRef<HTMLDivElement>(null)
  const [measureTable, setMeasureTable] = React.useState<HTMLTableElement | null>(null)

  const headers = table.getHeaderGroups().at(-1)?.headers ?? []
  const titleColumn = findTitleColumn(headers)

  const layout = usePleatLayout(containerRef, measureTable, (container, measure) => {
    const widthOf = (selector: string) =>
      Math.ceil(measure.querySelector(selector)?.getBoundingClientRect().width ?? 0)
    return {
      availableWidth: container.clientWidth,
      titleMinWidth: titleColumn?.columnDef.meta?.minWidth ?? DEFAULT_TITLE_MIN_WIDTH,
      expanderWidth: widthOf("[data-pleat-expander]"),
      columns: headers.map(
        ({ column }): MeasuredColumn => ({
          id: column.id,
          role: columnRole(column, titleColumn),
          priority: column.columnDef.meta?.priority,
          width:
            column.columnDef.meta?.width ?? widthOf(`[data-pleat-column="${CSS.escape(column.id)}"]`),
        })
      ),
    }
  })

  return (
    <div
      ref={containerRef}
      data-slot="pleat-table"
      data-layout={layout.kind}
      className={cn("relative w-full [--pleat-first-line:1.25rem]", className)}
      {...props}
    >
      <PleatTableView table={table} headers={headers} layout={layout} titleColumn={titleColumn} />
      {/* After the view, so a fixed id rendered in a cell resolves to the visible copy. */}
      <PleatTableMeasure ref={setMeasureTable} table={table} headers={headers} />
    </div>
  )
}

function PleatTableMeasure({
  ref,
  table,
  headers,
}: {
  ref: React.Ref<HTMLTableElement>
  table: PleatTableInstance
  headers: PleatHeader[]
}) {
  const [ownForm, setOwnForm] = React.useState<HTMLFormElement | null>(null)
  // Radio groups and form submission are scoped by form owner, so the copy's fields get a form of their own.
  // It's created by hand because React warns about a <form> inside the page's <form>.
  const attachOwnForm = React.useCallback((host: HTMLDivElement) => {
    const form = document.createElement("form")
    host.append(form)
    setOwnForm(form)
    return () => form.remove()
  }, [])

  return (
    <div
      ref={attachOwnForm}
      aria-hidden
      inert
      className="pointer-events-none invisible absolute inset-x-0 top-0 h-0 overflow-hidden"
    >
      {ownForm &&
        createPortal(
          // Disabled so fields that name the page's form by id are still never submitted or validated.
          <fieldset disabled className="contents">
            <table ref={ref} className="w-max text-sm">
              <thead>
                <tr>
                  {headers.map((header) => (
                    <TableHead key={header.id} data-pleat-column={header.column.id}>
                      <FlexRender header={header} />
                    </TableHead>
                  ))}
                  <TableHead data-pleat-expander className={EXPANDER_CELL_CLASS}>
                    <PleatTableExpandButton expanded={false} />
                  </TableHead>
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
          </fieldset>,
          ownForm
        )}
    </div>
  )
}

function PleatTableView({
  table,
  headers,
  layout,
  titleColumn,
}: {
  table: PleatTableInstance
  headers: PleatHeader[]
  layout: PleatLayout
  titleColumn: PleatColumn | undefined
}) {
  const [expandedRowIds, setExpandedRowIds] = React.useState<ReadonlySet<string>>(new Set())
  const detailsIdPrefix = React.useId()
  const rows = table.getRowModel().rows

  const isMeasured = layout !== INITIAL_LAYOUT
  const isStacked = layout.kind === "stacked"
  const canExpand = layout.hiddenColumnIds.length > 0
  const canSort = "rowSortingFeature" in table._features
  const canSelect = "rowSelectionFeature" in table._features
  const isDetail = (column: PleatColumn) => layout.hiddenColumnIds.includes(column.id)
  const isStackedFact = (column: PleatColumn) =>
    isStacked && columnRole(column, titleColumn) === "required"
  const isShown = (column: PleatColumn) => !isDetail(column) && !isStackedFact(column)
  const shownHeaders = headers.filter((header) => isShown(header.column))
  const startHeaders = shownHeaders.filter((header) => header.column.getIsPinned() === "start")
  const endHeaders = shownHeaders.filter((header) => header.column.getIsPinned() === "end")
  const restColumnCount = shownHeaders.length - startHeaders.length + (canExpand ? 1 : 0)
  const titleSpansEnd = endHeaders.every((header) => !header.column.columnDef.header)

  const toggleRow = (rowId: string) =>
    setExpandedRowIds((current) => {
      const currentRowIds = new Set(rows.map((row) => row.id))
      const next = new Set([...current].filter((id) => currentRowIds.has(id)))
      if (!next.delete(rowId)) next.add(rowId)
      return next
    })

  // Always the same element, so switching layouts doesn't remount cell content and drop focus.
  const firstLine = (content: React.ReactNode) => (
    <div className={isStacked ? "flex min-h-(--pleat-first-line) items-center" : "contents"}>
      {content}
    </div>
  )

  const expanderHead = canExpand && (
    <TableHead className={EXPANDER_CELL_CLASS}>
      <span className="sr-only">Details</span>
    </TableHead>
  )

  return (
    <Table className={isMeasured ? "table-fixed" : "table-auto"}>
      {isMeasured && (
        <colgroup>
          {shownHeaders.map(({ column }) => (
            <col
              key={column.id}
              style={column === titleColumn ? undefined : { width: layout.columnWidths[column.id] }}
            />
          ))}
          {canExpand && <col style={{ width: layout.expanderWidth }} />}
        </colgroup>
      )}
      <TableHeader>
        <TableRow>
          {isStacked ? (
            <>
              {startHeaders.map((header) => (
                <TableHead key={header.id}>
                  <FlexRender header={header} />
                </TableHead>
              ))}
              <TableHead
                colSpan={titleSpansEnd ? restColumnCount : 1}
                aria-label={titleColumn && columnLabel(titleColumn)}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate">{titleColumn && columnLabel(titleColumn)}</span>
                  {canSort && <PleatTableSortControl columns={headers.map((header) => header.column)} />}
                </div>
              </TableHead>
              {!titleSpansEnd && (
                <>
                  {endHeaders.map((header) => (
                    <TableHead key={header.id}>
                      <FlexRender header={header} />
                    </TableHead>
                  ))}
                  {expanderHead}
                </>
              )}
            </>
          ) : (
            <>
              {shownHeaders.map((header) => (
                <TableHead
                  key={header.id}
                  aria-sort={ariaSort(header.column, canSort)}
                  className="overflow-hidden text-ellipsis"
                >
                  <FlexRender header={header} />
                </TableHead>
              ))}
              {expanderHead}
            </>
          )}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row, rowIndex) => {
          const cells = row.getVisibleCells()
          const facts = cells.filter((cell) => isStackedFact(cell.column))
          const details = cells.filter((cell) => isDetail(cell.column) && hasValue(cell))
          const hasDetails = details.length > 0
          const isExpanded = hasDetails && expandedRowIds.has(row.id)
          const detailsId = `${detailsIdPrefix}-details-${rowIndex}`

          return (
            <React.Fragment key={row.id}>
              <TableRow
                data-state={canSelect && row.getIsSelected() ? "selected" : undefined}
                data-expanded={isExpanded || undefined}
                className={cn(hasDetails && "cursor-pointer", isExpanded && "bg-muted/50 border-b-0")}
                onClick={
                  hasDetails
                    ? (event) => {
                        if (isRowToggleClick(event)) toggleRow(row.id)
                      }
                    : undefined
                }
              >
                {cells
                  .filter((cell) => isShown(cell.column))
                  .map((cell) =>
                    cell.column === titleColumn ? (
                      <TableCell
                        key={cell.id}
                        className={cn(
                          "overflow-hidden whitespace-normal [overflow-wrap:anywhere]",
                          isStacked && "align-top"
                        )}
                      >
                        <FlexRender cell={cell} />
                        {facts.length > 0 && (
                          <div
                            data-slot="pleat-table-facts"
                            className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1"
                          >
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
                  <TableCell className={cn(EXPANDER_CELL_CLASS, isStacked && "align-top")}>
                    {firstLine(
                      hasDetails && (
                        <PleatTableExpandButton
                          expanded={isExpanded}
                          aria-controls={isExpanded ? detailsId : undefined}
                          onClick={() => toggleRow(row.id)}
                        />
                      )
                    )}
                  </TableCell>
                )}
              </TableRow>
              {isExpanded && (
                <TableRow
                  data-slot="pleat-table-details"
                  id={detailsId}
                  className="bg-muted/50 hover:bg-muted/50"
                >
                  {startHeaders.length > 0 && <TableCell colSpan={startHeaders.length} />}
                  <TableCell colSpan={restColumnCount} className="pt-0 pb-3 whitespace-normal">
                    <PleatTableDetails cells={details} />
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

function PleatTableExpandButton({
  expanded,
  ...props
}: React.ComponentProps<typeof Button> & { expanded: boolean }) {
  return (
    <Button
      type="button"
      data-slot="pleat-table-expand"
      variant="ghost"
      size="icon"
      className="group size-8"
      aria-expanded={expanded}
      aria-label={expanded ? "Hide details" : "Show details"}
      {...props}
    >
      <ChevronRight className="transition-transform motion-reduce:transition-none rtl:-scale-x-100 ltr:group-aria-expanded:rotate-90 rtl:group-aria-expanded:-rotate-90" />
    </Button>
  )
}

function PleatTableDetails({ cells }: { cells: PleatCell[] }) {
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

function PleatTableSortControl({ columns }: { columns: PleatColumn[] }) {
  const sortable = columns.filter((column) => column.getCanSort())
  const primary = sortable.find((column) => column.getSortIndex() === 0)
  const direction = primary?.getIsSorted()

  return (
    <div className="flex min-w-0 items-center gap-1">
      <select
        aria-label="Sort by"
        value={primary?.id ?? ""}
        onChange={(event) => {
          const column = sortable.find((candidate) => candidate.id === event.target.value)
          column?.toggleSorting(false)
        }}
        className="border-input bg-background h-8 max-w-40 min-w-0 truncate rounded-md border px-2 text-sm font-normal"
      >
        {!primary && <option value="">Sort by…</option>}
        {sortable.map((column) => (
          <option key={column.id} value={column.id}>
            {columnLabel(column)}
          </option>
        ))}
      </select>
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
  const sorted = column.getIsSorted()
  const Icon = sorted === "asc" ? ArrowUp : sorted === "desc" ? ArrowDown : ArrowUpDown
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="-ms-2 h-8 max-w-[calc(100%+0.5rem)]"
      onClick={column.getToggleSortingHandler()}
    >
      <span className="truncate">{columnLabel(column)}</span>
      <Icon className="size-3.5 shrink-0 opacity-60" />
    </Button>
  )
}

function PleatTableSelectAll({
  table,
}: {
  table: Pick<
    PleatTableInstance,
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

function PleatTableSelectRow({
  row,
}: {
  row: Pick<PleatRow, "getIsSelected" | "getToggleSelectedHandler">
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

export { PleatTable, PleatTableSelectAll, PleatTableSelectRow, PleatTableSortHeader }
