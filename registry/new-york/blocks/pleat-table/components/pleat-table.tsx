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
  type rowPaginationFeature,
  type rowSelectionFeature,
  type rowSortingFeature,
  type Table as TanStackTable,
  type TableFeatures,
} from "@tanstack/react-table"
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  X,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/registry/new-york/ui/button"
import { Checkbox } from "@/registry/new-york/ui/checkbox"
import { NativeSelect, NativeSelectOption } from "@/registry/new-york/ui/native-select"
import {
  Table,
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
type PaginatedFeatures = TableFeatures & { rowPaginationFeature: typeof rowPaginationFeature }
type PleatPaginationInstance = TanStackTable<
  { rowPaginationFeature: typeof rowPaginationFeature },
  RowData
>

const DEFAULT_TITLE_MIN_WIDTH = 180
const EXPANDER_CELL_CLASS = "px-1 text-center"
const DETAIL_TRACK_WIDTH = 104
const DETAIL_COLUMN_GAP = 16
const DEFAULT_PAGE_SIZES = [10, 20, 50]
const PAGE_BUTTON_ICON_CLASS = "rtl:-scale-x-100"
const INDETERMINATE_CHECKBOX_CLASS =
  "data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary dark:data-[state=indeterminate]:bg-primary data-[state=indeterminate]:text-primary-foreground [&[data-state=indeterminate]_svg]:hidden data-[state=indeterminate]:after:mx-auto data-[state=indeterminate]:after:block data-[state=indeterminate]:after:h-0.5 data-[state=indeterminate]:after:w-2 data-[state=indeterminate]:after:rounded-full data-[state=indeterminate]:after:bg-current data-[state=indeterminate]:after:content-['']"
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
> & {
  table: TanStackTable<TFeatures, TData>
  selectionActions?: () => React.ReactNode
}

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
  selectionActions,
  ...props
}: Omit<React.ComponentProps<"div">, "children"> & {
  table: PleatTableInstance
  selectionActions?: () => React.ReactNode
}) {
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
      <PleatTableView
        table={table}
        headers={headers}
        layout={layout}
        titleColumn={titleColumn}
        selectionActions={selectionActions}
      />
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
  selectionActions,
}: {
  table: PleatTableInstance
  headers: PleatHeader[]
  layout: PleatLayout
  titleColumn: PleatColumn | undefined
  selectionActions?: () => React.ReactNode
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
  const isFloatedAction = (column: PleatColumn) => isStacked && column.getIsPinned() === "end"
  const isShown = (column: PleatColumn) =>
    !isDetail(column) && !isStackedFact(column) && !isFloatedAction(column)
  const hasExpanderColumn = canExpand && !isStacked
  const shownHeaders = headers.filter((header) => isShown(header.column))
  const startHeaders = shownHeaders.filter((header) => header.column.getIsPinned() === "start")
  const endHeaders = headers.filter((header) => header.column.getIsPinned() === "end")
  const restColumnCount = shownHeaders.length - startHeaders.length + (hasExpanderColumn ? 1 : 0)
  const selectedCount = canSelect ? table.getSelectedRowModel().rows.length : 0
  const showsSelectionBar = selectionActions !== undefined && selectedCount > 0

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

  const expanderHead = hasExpanderColumn && (
    <TableHead className={EXPANDER_CELL_CLASS}>
      <span className="sr-only">Details</span>
    </TableHead>
  )

  return (
    <Table
      data-layout={layout.kind}
      className={cn("group/pleat-table", isMeasured ? "table-fixed" : "table-auto")}
    >
      {isMeasured && (
        <colgroup>
          {shownHeaders.map(({ column }) => (
            <col
              key={column.id}
              style={column === titleColumn ? undefined : { width: layout.columnWidths[column.id] }}
            />
          ))}
          {hasExpanderColumn && <col style={{ width: layout.expanderWidth }} />}
        </colgroup>
      )}
      <TableHeader>
        <TableRow>
          {showsSelectionBar || isStacked ? (
            <>
              {startHeaders.map((header) => (
                <TableHead key={header.id}>
                  <FlexRender header={header} />
                </TableHead>
              ))}
              {showsSelectionBar ? (
                <TableHead colSpan={restColumnCount}>
                  <PleatTableSelectionBar
                    count={selectedCount}
                    onClear={() => table.resetRowSelection()}
                  >
                    {selectionActions()}
                  </PleatTableSelectionBar>
                </TableHead>
              ) : (
                <TableHead colSpan={restColumnCount} aria-label={titleColumn && columnLabel(titleColumn)}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate">{titleColumn && columnLabel(titleColumn)}</span>
                    <div className="flex min-w-0 items-center gap-1">
                      {canSort && <PleatTableSortControl columns={headers.map((header) => header.column)} />}
                      {endHeaders.map((header) => (
                        <FlexRender key={header.id} header={header} />
                      ))}
                    </div>
                  </div>
                </TableHead>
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
        {rows.map((row, rowIndex) => {
          const cells = row.getVisibleCells()
          const facts = cells.filter((cell) => isStackedFact(cell.column))
          const floatedActions = cells.filter((cell) => isFloatedAction(cell.column))
          const details = cells.filter((cell) => isDetail(cell.column) && hasValue(cell))
          const hasDetails = details.length > 0
          const isExpanded = hasDetails && expandedRowIds.has(row.id)
          const detailsId = `${detailsIdPrefix}-details-${rowIndex}`
          const expandButton = hasDetails && (
            <PleatTableExpandButton
              expanded={isExpanded}
              aria-controls={isExpanded ? detailsId : undefined}
              onClick={() => toggleRow(row.id)}
            />
          )

          return (
            // One tbody per row, so the row and its details share hover, selection and the bottom border.
            <tbody
              key={row.id}
              data-slot="pleat-table-row-group"
              data-state={canSelect && row.getIsSelected() ? "selected" : undefined}
              data-expanded={isExpanded || undefined}
              className="hover:bg-muted/50 data-[state=selected]:bg-muted transition-colors [&>tr:last-child>td]:border-b last:[&>tr:last-child>td]:border-b-0"
            >
              <tr
                data-slot="table-row"
                className={cn(hasDetails && "cursor-pointer")}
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
                        {(floatedActions.length > 0 || (isStacked && hasDetails)) && (
                          // Floated so only the first lines of the title wrap around the actions.
                          <div
                            data-slot="pleat-table-row-actions"
                            className="float-end -mt-1.5 ms-2 flex items-center gap-1"
                          >
                            {floatedActions.map((action) => (
                              <FlexRender key={action.id} cell={action} />
                            ))}
                            {expandButton}
                          </div>
                        )}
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
                {hasExpanderColumn && (
                  <TableCell className={EXPANDER_CELL_CLASS}>{expandButton}</TableCell>
                )}
              </tr>
              {isExpanded && (
                <tr data-slot="pleat-table-details" id={detailsId}>
                  {startHeaders.length > 0 && <TableCell colSpan={startHeaders.length} />}
                  <TableCell colSpan={restColumnCount} className="pt-1 pb-3 whitespace-normal">
                    <PleatTableDetails cells={details} columnWidths={layout.columnWidths} />
                  </TableCell>
                </tr>
              )}
            </tbody>
          )
        })}
    </Table>
  )
}

function PleatTableSelectionBar({
  count,
  onClear,
  children,
}: {
  count: number
  onClear: () => void
  children: React.ReactNode
}) {
  return (
    <div data-slot="pleat-table-selection-bar" className="flex items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-1">
        <span role="status" className="truncate font-medium tabular-nums">
          {count} selected
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8"
          aria-label="Clear selection"
          onClick={onClear}
        >
          <X />
        </Button>
      </div>
      <div className="flex shrink-0 items-center gap-1">{children}</div>
    </div>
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

// Snapping widths to shared tracks keeps detail items aligned in columns across wrapped lines.
function detailItemWidth(naturalWidth: number) {
  const trackCount = Math.max(1, Math.ceil(naturalWidth / DETAIL_TRACK_WIDTH))
  return trackCount * DETAIL_TRACK_WIDTH + (trackCount - 1) * DETAIL_COLUMN_GAP
}

function PleatTableDetails({
  cells,
  columnWidths,
}: {
  cells: PleatCell[]
  columnWidths: PleatLayout["columnWidths"]
}) {
  return (
    <dl className="flex flex-wrap gap-y-3" style={{ columnGap: DETAIL_COLUMN_GAP }}>
      {cells.map((cell) => (
        <div
          key={cell.id}
          className="max-w-full min-w-0"
          style={{ flexBasis: detailItemWidth(columnWidths[cell.column.id] ?? 0) }}
        >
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
    "getIsAllPageRowsSelected" | "getIsSomePageRowsSelected" | "toggleAllPageRowsSelected"
  >
}) {
  const isAllSelected = table.getIsAllPageRowsSelected()
  return (
    <Checkbox
      aria-label="Select all on this page"
      className={INDETERMINATE_CHECKBOX_CLASS}
      checked={isAllSelected || (table.getIsSomePageRowsSelected() && "indeterminate")}
      onCheckedChange={(checked) => table.toggleAllPageRowsSelected(checked === true)}
    />
  )
}

function PleatTableSelectRow({ row }: { row: Pick<PleatRow, "getIsSelected" | "toggleSelected"> }) {
  return (
    <Checkbox
      aria-label="Select row"
      checked={row.getIsSelected()}
      onCheckedChange={(checked) => row.toggleSelected(checked === true)}
    />
  )
}

type PleatTablePaginationProps<TFeatures extends PaginatedFeatures, TData extends RowData> = Omit<
  React.ComponentProps<"nav">,
  "children"
> & {
  table: TanStackTable<TFeatures, TData>
  pageSizes?: number[]
}

function PleatTablePagination<TFeatures extends PaginatedFeatures, TData extends RowData>({
  table,
  ...props
}: PleatTablePaginationProps<TFeatures, TData>) {
  const paginationTable = table as unknown as PleatPaginationInstance
  return (
    <Subscribe source={paginationTable.store}>
      {() => <PleatTablePaginationBar table={paginationTable} {...props} />}
    </Subscribe>
  )
}

function PleatTablePaginationBar({
  table,
  pageSizes = DEFAULT_PAGE_SIZES,
  className,
  ...props
}: Omit<React.ComponentProps<"nav">, "children"> & {
  table: PleatPaginationInstance
  pageSizes?: number[]
}) {
  const { pageIndex, pageSize } = table.store.state.pagination
  const pageCount = Math.max(1, table.getPageCount())

  return (
    <nav
      data-slot="pleat-table-pagination"
      aria-label="Pagination"
      className={cn("@container", className)}
      {...props}
    >
      <div className="flex items-center justify-between gap-2">
        <label className="text-muted-foreground hidden items-center gap-2 text-sm @md:flex">
          <span className="hidden whitespace-nowrap @lg:inline">Rows per page</span>
          <NativeSelect
            size="sm"
            aria-label="Rows per page"
            value={pageSize}
            onChange={(event) => table.setPageSize(Number(event.target.value))}
          >
            {pageSizes.map((size) => (
              <NativeSelectOption key={size} value={size}>
                {size}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </label>
        <div className="ms-auto flex items-center gap-1">
          <span aria-live="polite" className="px-2 text-sm whitespace-nowrap tabular-nums">
            Page {pageIndex + 1} of {pageCount}
          </span>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="hidden size-8 @xs:inline-flex"
            aria-label="First page"
            disabled={!table.getCanPreviousPage()}
            onClick={() => table.firstPage()}
          >
            <ChevronsLeft className={PAGE_BUTTON_ICON_CLASS} />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-8"
            aria-label="Previous page"
            disabled={!table.getCanPreviousPage()}
            onClick={() => table.previousPage()}
          >
            <ChevronLeft className={PAGE_BUTTON_ICON_CLASS} />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-8"
            aria-label="Next page"
            disabled={!table.getCanNextPage()}
            onClick={() => table.nextPage()}
          >
            <ChevronRight className={PAGE_BUTTON_ICON_CLASS} />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="hidden size-8 @xs:inline-flex"
            aria-label="Last page"
            disabled={!table.getCanNextPage()}
            onClick={() => table.lastPage()}
          >
            <ChevronsRight className={PAGE_BUTTON_ICON_CLASS} />
          </Button>
        </div>
      </div>
    </nav>
  )
}

export {
  PleatTable,
  PleatTablePagination,
  PleatTableSelectAll,
  PleatTableSelectRow,
  PleatTableSortHeader,
}
