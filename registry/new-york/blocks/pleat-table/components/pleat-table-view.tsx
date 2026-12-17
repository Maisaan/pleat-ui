"use client"

import * as React from "react"
import { createPortal } from "react-dom"
import { ChevronRight, X } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/registry/new-york/ui/button"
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
  partitionPleatColumns,
  type PleatColumn,
  type PleatLayout,
} from "@/registry/new-york/blocks/pleat-table/lib/pleat-layout"

export type PleatViewColumn<T> = PleatColumn & {
  header: React.ReactNode
  label?: string
  cell: (row: T) => React.ReactNode
  hasValue?: (row: T) => boolean
  ariaSort?: React.AriaAttributes["aria-sort"]
}

export type PleatTableViewProps<T> = Omit<React.ComponentProps<"div">, "children"> & {
  data: readonly T[]
  measureData?: readonly T[]
  widthsKey?: unknown
  columns: readonly PleatViewColumn<T>[]
  getRowId: (row: T) => string
  onLayoutChange?: (layout: PleatLayout) => void
  sortControl?: React.ReactNode
  selection?: {
    count: number
    isSelected: (row: T) => boolean
    clear: () => void
    actions?: () => React.ReactNode
  }
}

function columnLabel({ id, header, label }: { id: string; header: React.ReactNode; label?: string }) {
  return label ?? (typeof header === "string" ? header : id)
}

const EXPANDER_CELL_CLASS = "px-1 text-center"
const DETAIL_TRACK_WIDTH = 104
const DETAIL_COLUMN_GAP = 16
const ROW_SELECTOR = 'tbody > tr[data-slot="table-row"]'
const ROW_NAVIGATION_KEYS = ["ArrowUp", "ArrowDown", "Home", "End"]
const CONTROL_GROUP_ATTRIBUTE = "data-pleat-controls"
const EXPANDER_CONTROLS = "pleat:expander"
const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not(:disabled)",
  "input:not(:disabled):not([type=hidden])",
  "select:not(:disabled)",
  "textarea:not(:disabled)",
  "[contenteditable]:not([contenteditable=false])",
  "[tabindex]:not([tabindex='-1'])",
].join(", ")
// Widgets that already use arrow keys or Escape themselves.
const OWN_KEYS_WIDGET_SELECTOR = [
  "input:not([type=checkbox]):not([type=button]):not([type=submit]):not([type=reset])",
  "select",
  "textarea",
  "[contenteditable]:not([contenteditable=false])",
  ...["slider", "radio", "combobox", "listbox", "option", "menuitem", "tab", "spinbutton"].map(
    (role) => `[role=${role}]`
  ),
].join(", ")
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

function isRowToggleClick(event: React.MouseEvent<HTMLElement>) {
  const { target, currentTarget } = event
  // React bubbles portal events (menus, dialogs) through the row even though they render elsewhere.
  if (!(target instanceof Element) || !currentTarget.contains(target)) return false
  const interactive = target.closest(INTERACTIVE_SELECTOR)
  if (interactive && currentTarget.contains(interactive)) return false
  return window.getSelection()?.isCollapsed !== false
}

function isOwnControlEvent({ target, currentTarget }: React.KeyboardEvent<HTMLElement>) {
  // React bubbles portal events (menus, dialogs) through the table even though they render elsewhere.
  if (!(target instanceof Element) || !currentTarget.contains(target)) return false
  return !target.closest(OWN_KEYS_WIDGET_SELECTOR)
}

function controlInTargetRow(event: React.KeyboardEvent<HTMLElement>) {
  const { target, currentTarget, key } = event
  if (!isOwnControlEvent(event) || !(target instanceof HTMLElement)) return undefined
  const row = target.closest(ROW_SELECTOR)
  if (!row) return undefined

  const rows = [...currentTarget.querySelectorAll(`:scope > ${ROW_SELECTOR}`)]
  const rowIndex = rows.indexOf(row)
  if (rowIndex < 0) return undefined
  const targetRowIndex =
    key === "Home" ? 0 : key === "End" ? rows.length - 1 : rowIndex + (key === "ArrowDown" ? 1 : -1)
  if (targetRowIndex < 0 || targetRowIndex >= rows.length || targetRowIndex === rowIndex) return undefined
  const targetRow = rows[targetRowIndex]

  const group = target.closest(`[${CONTROL_GROUP_ATTRIBUTE}]`)
  const groupKey = group?.getAttribute(CONTROL_GROUP_ATTRIBUTE)
  const indexInGroup = group ? [...group.querySelectorAll(FOCUSABLE_SELECTOR)].indexOf(target) : 0
  const targetGroup =
    groupKey && targetRow.querySelector(`[${CONTROL_GROUP_ATTRIBUTE}="${CSS.escape(groupKey)}"]`)
  const candidates = [...(targetGroup || targetRow).querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)]
  return candidates[Math.min(Math.max(indexInGroup, 0), candidates.length - 1)]
}

export function PleatTableView<T>({
  ref,
  data,
  measureData = data,
  widthsKey,
  columns,
  getRowId,
  selection,
  sortControl,
  className,
  onLayoutChange,
  ...props
}: PleatTableViewProps<T>) {
  const [container, setContainer] = React.useState<HTMLDivElement | null>(null)
  const [measureElement, setMeasureElement] = React.useState<HTMLTableElement | null>(null)
  const attachContainer = React.useCallback((node: HTMLDivElement | null) => {
    setContainer(node)
    if (typeof ref === "function") return ref(node)
    if (ref) ref.current = node
  }, [ref])
  const layout = usePleatLayout({ container, measureElement, columns, data: measureData, widthsKey })
  const measuredColumns = React.useMemo(
    () => columns.filter((column) => column.width === undefined),
    [columns]
  )

  // Kept in a ref so an inline callback that sets state can't re-trigger the effect in a loop.
  const onLayoutChangeRef = React.useRef(onLayoutChange)
  React.useEffect(() => {
    onLayoutChangeRef.current = onLayoutChange
  })
  React.useEffect(() => {
    onLayoutChangeRef.current?.(layout)
  }, [layout])

  return (
    <div
      ref={attachContainer}
      data-slot="pleat-table"
      data-layout={layout.kind}
      className={cn("relative w-full [--pleat-first-line:1.25rem]", className)}
      {...props}
    >
      <MemoBody
        data={data}
        columns={columns}
        getRowId={getRowId}
        layout={layout}
        selection={selection}
        sortControl={sortControl}
      />
      {/* After the view, so a fixed id rendered in a cell resolves to the visible copy. */}
      <MemoMeasure
        tableRef={setMeasureElement}
        data={measureData}
        columns={measuredColumns}
        getRowId={getRowId}
      />
    </div>
  )
}

function PleatTableMeasure<T>({
  tableRef,
  data,
  columns,
  getRowId,
}: Pick<PleatTableViewProps<T>, "data" | "columns" | "getRowId"> & {
  tableRef: React.Ref<HTMLTableElement>
}) {
  const [ownForm, setOwnForm] = React.useState<HTMLFormElement | null>(null)
  // Radio groups and form submission are scoped by form owner, so the copy's fields get a form of their own.
  // It's created by hand because React warns about a <form> inside the page's <form>.
  const formRef = React.useRef<HTMLFormElement | null>(null)
  const attachOwnForm = React.useCallback((host: HTMLDivElement | null) => {
    formRef.current?.remove()
    if (!host) {
      formRef.current = null
      return
    }
    const form = document.createElement("form")
    host.append(form)
    formRef.current = form
    setOwnForm(form)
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
            <table ref={tableRef} className="w-max text-sm">
              <thead>
                <tr>
                  {columns.map((column) => (
                    <TableHead key={column.id} data-pleat-column={column.id}>
                      {column.header}
                    </TableHead>
                  ))}
                  <TableHead data-pleat-expander className={EXPANDER_CELL_CLASS}>
                    <PleatTableExpandButton expanded={false} />
                  </TableHead>
                </tr>
              </thead>
              <tbody>
                {columns.length > 0 && data.map((row) => (
                  <MemoMeasureRow key={getRowId(row)} row={row} columns={columns} />
                ))}
              </tbody>
            </table>
          </fieldset>,
          ownForm
        )}
    </div>
  )
}

function PleatTableMeasureRow<T>({ row, columns }: {
  row: T
  columns: readonly PleatViewColumn<T>[]
}) {
  return (
    <tr>
      {columns.map((column) => (
        <TableCell key={column.id}>{column.cell(row)}</TableCell>
      ))}
    </tr>
  )
}

const MemoMeasure = React.memo(PleatTableMeasure) as typeof PleatTableMeasure
const MemoMeasureRow = React.memo(PleatTableMeasureRow) as typeof PleatTableMeasureRow

function PleatTableBody<T>({
  data,
  columns,
  getRowId,
  layout,
  selection,
  sortControl,
}: Pick<PleatTableViewProps<T>, "data" | "columns" | "getRowId" | "selection" | "sortControl"> & {
  layout: PleatLayout
}) {
  const [expandedRowIds, setExpandedRowIds] = React.useState<ReadonlySet<string>>(new Set())
  const headerRef = React.useRef<HTMLTableSectionElement>(null)
  const isFocusInSelectionBar = React.useRef(false)

  const isMeasured = layout !== INITIAL_LAYOUT
  const isStacked = layout.kind === "stacked"
  // Measuring a table that already fits only changes the colgroup.
  const placement = layout.kind === "table" ? INITIAL_LAYOUT : layout
  const groups = React.useMemo(
    () => partitionPleatColumns({ columns, layout: placement }),
    [columns, placement]
  )
  const { visible, startColumns, actions, hasExpanderColumn } = groups
  const titleColumn = columns.find((column) => column.role === "title")
  const restColumnCount = visible.length - startColumns.length + (hasExpanderColumn ? 1 : 0)
  const startColumnsWidth = startColumns.reduce(
    (sum, column) => sum + (layout.columnWidths[column.id] ?? 0),
    0
  )
  const selectedCount = selection?.count ?? 0
  const selectionActions = selection?.actions
  const showsSelectionBar = selectionActions !== undefined && selectedCount > 0
  const titleLabel = titleColumn && columnLabel(titleColumn)

  React.useEffect(() => {
    if (showsSelectionBar || !isFocusInSelectionBar.current) return
    isFocusInSelectionBar.current = false
    if (document.activeElement === document.body) {
      headerRef.current?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR)?.focus()
    }
  })

  // A new data array or inline ID function must not invalidate every row's click handler.
  const rowsRef = React.useRef({ data, getRowId })
  React.useEffect(() => {
    rowsRef.current = { data, getRowId }
  }, [data, getRowId])

  const toggleRow = React.useCallback((rowId: string) => {
    const { data, getRowId } = rowsRef.current
    setExpandedRowIds((current) => {
      if (!current.size) return new Set([rowId])
      const currentRowIds = new Set(data.map(getRowId))
      const next = new Set([...current].filter((id) => currentRowIds.has(id)))
      if (!next.delete(rowId)) next.add(rowId)
      return next
    })
  }, [])

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTableElement>) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
    if (event.key === "Escape" && selectedCount > 0 && isOwnControlEvent(event)) {
      event.preventDefault()
      selection?.clear()
      return
    }
    if (event.shiftKey || !ROW_NAVIGATION_KEYS.includes(event.key)) return
    const control = controlInTargetRow(event)
    if (!control) return
    event.preventDefault()
    control.focus()
  }

  const selectionBar = showsSelectionBar && (
    <PleatTableSelectionBar
      role="group"
      aria-label="Bulk actions"
      count={selectedCount}
      onClear={() => selection?.clear()}
      onFocus={() => {
        isFocusInSelectionBar.current = true
      }}
      onBlur={(event) => {
        const isLeavingBar =
          event.target.isConnected && !event.currentTarget.contains(event.relatedTarget)
        if (isLeavingBar) isFocusInSelectionBar.current = false
      }}
    >
      {selectionActions()}
    </PleatTableSelectionBar>
  )

  return (
    <>
      <Table
        data-layout={layout.kind}
        className={cn("group/pleat-table", isMeasured ? "table-fixed" : "table-auto")}
        onKeyDown={handleKeyDown}
      >
        {isMeasured && (
          <colgroup>
            {visible.map((column) => (
              <col
                key={column.id}
                style={column === titleColumn ? undefined : { width: layout.columnWidths[column.id] }}
              />
            ))}
            {hasExpanderColumn && <col style={{ width: layout.expanderWidth }} />}
          </colgroup>
        )}
        <TableHeader ref={headerRef}>
          {/* Relative so the selection bar can cover the column headers without removing them. */}
          <TableRow className="relative">
            {isStacked ? (
              <>
                {startColumns.map((column) => (
                  <TableHead key={column.id}>
                    {column.header}
                  </TableHead>
                ))}
                <TableHead colSpan={restColumnCount} aria-label={titleLabel}>
                  {selectionBar || (
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate">{titleLabel}</span>
                      <div className="flex min-w-0 items-center gap-1">
                        {sortControl}
                        {actions.map((column) => (
                          <React.Fragment key={column.id}>{column.header}</React.Fragment>
                        ))}
                      </div>
                    </div>
                  )}
                </TableHead>
              </>
            ) : (
              <>
                {visible.map((column, index) => {
                  const isCovered = showsSelectionBar && index >= startColumns.length
                  const label = column.label ?? (typeof column.header === "string" ? column.header : undefined)
                  return (
                    <TableHead
                      key={column.id}
                      aria-sort={column.ariaSort}
                      aria-label={isCovered ? label : undefined}
                      className="overflow-hidden text-ellipsis"
                    >
                      {!isCovered && column.header}
                      {index === 0 && selectionBar && (
                        <div
                          className="absolute inset-y-0 end-0 flex items-center px-2"
                          style={{ insetInlineStart: startColumnsWidth }}
                        >
                          {selectionBar}
                        </div>
                      )}
                    </TableHead>
                  )
                })}
                {hasExpanderColumn && (
                  <TableHead className={EXPANDER_CELL_CLASS}>
                    <span className="sr-only">Details</span>
                  </TableHead>
                )}
              </>
            )}
          </TableRow>
        </TableHeader>
        {data.map((row) => {
          const rowId = getRowId(row)
          return (
            <MemoRow
              key={rowId}
              rowId={rowId}
              row={row}
              selected={selection?.isSelected(row)}
              detailWidths={expandedRowIds.has(rowId) ? layout.columnWidths : undefined}
              toggleRow={toggleRow}
              groups={groups}
              isStacked={isStacked}
              restColumnCount={restColumnCount}
            />
          )
        })}
      </Table>
      {selection && (
        <div role="status" className="sr-only">
          {selectedCount > 0 ? `${selectedCount} selected` : ""}
        </div>
      )}
    </>
  )
}

const MemoBody = React.memo(PleatTableBody) as typeof PleatTableBody

function PleatTableRow<T>({
  rowId,
  row,
  selected,
  detailWidths,
  toggleRow,
  groups,
  isStacked,
  restColumnCount,
}: {
  rowId: string
  row: T
  selected?: boolean
  detailWidths?: PleatLayout["columnWidths"]
  toggleRow: (rowId: string) => void
  groups: ReturnType<typeof partitionPleatColumns<PleatViewColumn<T>>>
  isStacked: boolean
  restColumnCount: number
}) {
  const { visible, startColumns, details, facts, actions, hasExpanderColumn } = groups
  // Always the same element, so switching layouts doesn't remount cell content and drop focus.
  const firstLine = (content: React.ReactNode) => (
    <div className={isStacked ? "flex min-h-(--pleat-first-line) items-center" : "contents"}>
      {content}
    </div>
  )

  const hasValue = (column: PleatViewColumn<T>) => column.hasValue?.(row) ?? true
  const rowDetails = detailWidths ? details.filter(hasValue) : undefined
  const hasDetails = rowDetails ? rowDetails.length > 0 : details.some(hasValue)
  const hasRowControls = isStacked && (actions.length > 0 || hasDetails)
  const isExpanded = hasDetails && rowDetails !== undefined
  const rowIdBase = React.useId()
  const titleId = `${rowIdBase}-title`
  const detailsId = `${rowIdBase}-details`
  const expandButton = hasDetails && (
    <PleatTableExpandButton
      aria-describedby={titleId}
      expanded={isExpanded}
      aria-controls={isExpanded ? detailsId : undefined}
      onClick={() => toggleRow(rowId)}
    />
  )

  return (
    // One tbody per row, so the row and its details share hover, selection and the bottom border.
    <tbody
      data-slot="pleat-table-row-group"
      data-state={selected ? "selected" : undefined}
      data-expanded={isExpanded || undefined}
      className="hover:bg-muted/30 data-[state=selected]:bg-muted/50 transition-colors [&>tr:last-child>td]:border-b last:[&>tr:last-child>td]:border-b-0"
    >
      <tr
        data-slot="table-row"
        className={cn(hasDetails && "cursor-pointer")}
        onClick={
          hasDetails
            ? (event) => {
                if (isRowToggleClick(event)) toggleRow(rowId)
              }
            : undefined
        }
      >
        {visible.map((column) =>
          column.role === "title" ? (
            <TableCell
              key={column.id}
              {...{ [CONTROL_GROUP_ATTRIBUTE]: column.id }}
              className={cn(
                "overflow-hidden whitespace-normal [overflow-wrap:anywhere]",
                isStacked && "align-top"
              )}
            >
              {/* Always the same element, so switching layouts doesn't remount the title and drop focus. */}
              <div
                data-slot="pleat-table-row-card"
                className={
                  isStacked
                    ? "grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2"
                    : "contents"
                }
              >
                <div id={titleId} className="col-start-1 row-start-1 min-w-0">
                  {column.cell(row)}
                </div>
                {facts.length > 0 && (
                  <div
                    data-slot="pleat-table-facts"
                    className="col-span-full row-start-2 mt-2 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1"
                  >
                    {facts.map((fact) => (
                      <div
                        key={fact.id}
                        {...{ [CONTROL_GROUP_ATTRIBUTE]: fact.id }}
                        className="flex min-w-0 items-center"
                      >
                        <span className="sr-only">{columnLabel(fact)}: </span>
                        {fact.cell(row)}
                      </div>
                    ))}
                  </div>
                )}
                {hasRowControls && (
                  // Last in the DOM so it's read and focused after the content it acts on.
                  <div
                    data-slot="pleat-table-row-actions"
                    className="col-start-2 row-start-1 -my-1.5 flex items-center gap-1"
                  >
                    {actions.map((action) => (
                      <div
                        key={action.id}
                        {...{ [CONTROL_GROUP_ATTRIBUTE]: action.id }}
                        className="contents"
                      >
                        {action.cell(row)}
                      </div>
                    ))}
                    <div {...{ [CONTROL_GROUP_ATTRIBUTE]: EXPANDER_CONTROLS }} className="contents">
                      {expandButton}
                    </div>
                  </div>
                )}
              </div>
            </TableCell>
          ) : (
            <TableCell
              key={column.id}
              {...{ [CONTROL_GROUP_ATTRIBUTE]: column.id }}
              className={cn("overflow-hidden", isStacked && "align-top")}
            >
              {firstLine(column.cell(row))}
            </TableCell>
          )
        )}
        {hasExpanderColumn && (
          <TableCell
            {...{ [CONTROL_GROUP_ATTRIBUTE]: EXPANDER_CONTROLS }}
            className={EXPANDER_CELL_CLASS}
          >
            {expandButton}
          </TableCell>
        )}
      </tr>
      {isExpanded && detailWidths && (
        <tr data-slot="pleat-table-details" id={detailsId}>
          {startColumns.length > 0 && <TableCell colSpan={startColumns.length} />}
          <TableCell colSpan={restColumnCount} className="pt-1 pb-3 whitespace-normal">
            <PleatTableDetails row={row} columns={rowDetails} columnWidths={detailWidths} />
          </TableCell>
        </tr>
      )}
    </tbody>
  )
}

// React.memo erases the generic linking each row to its cell renderers.
const MemoRow = React.memo(PleatTableRow) as typeof PleatTableRow

function PleatTableSelectionBar({
  count,
  onClear,
  children,
  className,
  ...props
}: React.ComponentProps<"div"> & {
  count: number
  onClear: () => void
}) {
  return (
    <div
      data-slot="pleat-table-selection-bar"
      className={cn("flex w-full items-center justify-between gap-2", className)}
      {...props}
    >
      <div className="flex min-w-0 items-center gap-1">
        <span className="truncate font-medium tabular-nums">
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

function PleatTableDetails<T>({
  row,
  columns,
  columnWidths,
}: {
  row: T
  columns: PleatViewColumn<T>[]
  columnWidths: PleatLayout["columnWidths"]
}) {
  return (
    <dl className="flex flex-wrap gap-y-3" style={{ columnGap: DETAIL_COLUMN_GAP }}>
      {columns.map((column) => (
        <div
          key={column.id}
          className="max-w-full min-w-0"
          style={{ flexBasis: detailItemWidth(columnWidths[column.id] ?? 0) }}
        >
          <dt className="text-muted-foreground text-xs">{columnLabel(column)}</dt>
          <dd className="mt-0.5 [overflow-wrap:anywhere]">
            {column.cell(row)}
          </dd>
        </div>
      ))}
    </dl>
  )
}
