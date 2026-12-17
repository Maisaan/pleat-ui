import {
  FOCUSABLE_SELECTOR,
  OWN_KEYS_WIDGET_SELECTOR,
  ROW_NAVIGATION_KEYS,
  navigationRow,
  shouldToggleRow,
} from "./pleat-interactions"
import { EDGE_END_ATTRIBUTE, EDGE_PROBE_ATTRIBUTE, EDGE_START_ATTRIBUTE, observePleatLayout } from "./pleat-dom"
import { INITIAL_LAYOUT, partitionPleatColumns, type PleatColumn, type PleatLayout } from "./pleat-layout"

export type PleatHtmlLabels = {
  showDetails: string
  hideDetails: string
  details: string
}

export type PleatHtmlOptions = {
  labels?: Partial<PleatHtmlLabels>
  createExpandButton?: () => HTMLButtonElement
  expandButtonClass?: string
  keepWidest?: boolean
  fieldLayout?: "wrap" | "rows"
  onLayoutChange?: (layout: PleatLayout) => void
}

type HtmlColumn = PleatColumn & { index: number; label: string }

type Holder = { node: HTMLElement; home: HTMLTableCellElement; marker?: Comment }

type Groups = ReturnType<typeof partitionPleatColumns<HtmlColumn>>

type RowCells = {
  element: HTMLTableRowElement
  cells: HTMLTableCellElement[]
  expandCell: HTMLTableCellElement
}

type Row = RowCells & {
  cursor: ReturnType<typeof setStyles>
  holders: Holder[]
  expandButton: HTMLButtonElement
  card: HTMLElement
  titleSlot: HTMLElement
  facts: HTMLElement
  factsKey: string
  actions: HTMLElement
  detailsRow: HTMLTableRowElement
  detailsSpacer: HTMLTableCellElement
  detailsCell: HTMLTableCellElement
  detailsBody: HTMLElement
  detailsList: HTMLDListElement
  factSlots: HTMLElement[]
  detailsKey: string
  detailSlots: HTMLElement[]
  serverExpanded: string | null
}

const DEFAULT_LABELS: PleatHtmlLabels = {
  showDetails: "Show details",
  hideDetails: "Hide details",
  details: "Details",
}
const ROLES = ["pinned", "title", "required", "optional", "details"] as const
const VISUALLY_HIDDEN =
  "position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0"
const FIELD_ROW = {
  item: "display:flex;min-width:0;align-items:center;justify-content:space-between;gap:1rem",
  label: "flex-shrink:0",
  value: "margin:0;min-width:0;text-align:end;overflow-wrap:anywhere",
}
const FIELD_STYLES = {
  wrap: {
    facts: "flex-wrap:wrap;align-items:center;gap:.25rem .75rem",
    fact: {
      item: "display:flex;min-width:0;align-items:center",
      label: "flex-shrink:0;margin-inline-end:.375rem",
      value: "min-width:0",
    },
    // At most two columns, so a few details read as a tidy grid instead of a ragged wrap.
    details:
      "display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,max(9rem,calc(50% - .5rem))),1fr));gap:.75rem 1rem",
    detail: { item: "min-width:0", label: "", value: "margin:0;overflow-wrap:anywhere" },
  },
  rows: {
    facts: "flex-direction:column;gap:.25rem",
    fact: FIELD_ROW,
    details: "display:flex;flex-direction:column;gap:.25rem;max-width:28rem",
    detail: FIELD_ROW,
  },
}

function element<TTag extends keyof HTMLElementTagNameMap>(tag: TTag, slot?: string, style?: string) {
  const node = document.createElement(tag)
  if (slot) node.dataset.slot = slot
  if (style) node.style.cssText = style
  return node
}

function numberAttribute(cell: HTMLElement, name: string) {
  const value = cell.getAttribute(name)
  if (value === null) return undefined
  const number = Number(value)
  if (!Number.isFinite(number)) throw new Error(`Pleat: ${name}="${value}" is not a number.`)
  return number
}

// display: contents elements have no box, so their text is measured by the nearest box around it.
function boxAround(node: Node) {
  let box = node.parentElement
  while (box && getComputedStyle(box).display === "contents") box = box.parentElement
  return box
}

function trimmedText(node: Node) {
  return node.textContent?.trim() ?? ""
}

// Screen-reader-only labels sit in 1px boxes, so they don't count as header text.
function hasVisibleText(cell: HTMLElement) {
  const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const box = trimmedText(node) && boxAround(node)
    if (!box) continue
    const { width, height } = box.getBoundingClientRect()
    if (width > 1 && height > 1) return true
  }
  return false
}

// Unmarked columns default to optional, folding from the right. Without a marked title, the first
// unmarked column with header text is the title. Unmarked columns without header text, like
// checkboxes and row actions, are pinned to the side of the title they're on.
function readColumns(headerCells: HTMLTableCellElement[]) {
  // A header hidden by a responsive class, like d-none d-md-table-cell, still names a column that can fold.
  const hasText = (cell: HTMLTableCellElement) => (isRendered(cell) ? hasVisibleText(cell) : Boolean(trimmedText(cell)))
  const titles = headerCells.filter((cell) => cell.dataset.pleatRole === "title")
  const titleCell = titles.at(0) ?? headerCells.find((cell) => !cell.dataset.pleatRole && hasText(cell))
  if (!titleCell || titles.length > 1) {
    throw new Error(
      'Pleat requires exactly one title column. Mark it with data-pleat-role="title" or give an unmarked column header text.'
    )
  }
  const titleIndex = headerCells.indexOf(titleCell)
  const defaultRole = (cell: HTMLTableCellElement) =>
    cell === titleCell ? "title" : hasText(cell) ? "optional" : "pinned"
  const ids = new Set<string>()
  const columns = headerCells.map((cell, index): HtmlColumn => {
    const id = cell.dataset.pleatColumn ?? `column-${index + 1}`
    if (ids.has(id)) throw new Error(`Pleat requires unique column IDs. Duplicate ID "${id}".`)
    ids.add(id)
    const requested = cell.dataset.pleatRole ?? defaultRole(cell)
    const role = ROLES.find((candidate) => candidate === requested)
    if (!role) {
      throw new Error(
        `Pleat: column "${id}" has data-pleat-role="${requested}". Use pinned, title, required, optional or details.`
      )
    }
    if (cell.colSpan !== 1 || cell.rowSpan !== 1) throw new Error(`Pleat: column "${id}" can't span rows or columns.`)
    const headerText = cell.dataset.pleatLabel ?? (trimmedText(cell) || cell.getAttribute("aria-label")?.trim())
    const shared = {
      id,
      index,
      // A details panel without header text shows no label.
      label: role === "details" ? (headerText ?? "") : headerText || id,
      width: numberAttribute(cell, "data-pleat-width"),
      minWidth: numberAttribute(cell, "data-pleat-min-width"),
      priority: numberAttribute(cell, "data-pleat-priority") ?? (cell.dataset.pleatRole ? undefined : index),
    }
    if (role === "pinned") {
      const side = cell.dataset.pleatSide ?? (cell.dataset.pleatRole || index < titleIndex ? "start" : "end")
      return { ...shared, role, side: side === "end" ? "end" : "start" }
    }
    return { ...shared, role }
  })
  return { columns, titleColumn: itemAt(columns, titleIndex), titleHeader: titleCell }
}

function wrapContents(cell: HTMLTableCellElement): Holder {
  const node = element("div", "pleat-cell", "display:contents")
  node.append(...cell.childNodes)
  cell.append(node)
  return { node, home: cell }
}

function unwrap({ node, home, marker }: Holder) {
  if (marker?.parentNode === home) marker.replaceWith(...node.childNodes)
  else if (node.parentNode === home) node.replaceWith(...node.childNodes)
  node.remove()
}

function isEmpty(holder: Holder) {
  return !holder.node.firstElementChild && !trimmedText(holder.node)
}

function moveTo(node: HTMLElement, parent: HTMLElement) {
  if (node.parentElement !== parent) parent.append(node)
}

// Detaching a focused element blurs it, so focus returns once cells are back in place.
function keepingFocus(scope: HTMLElement, run: () => void) {
  const focused = document.activeElement
  run()
  if (focused instanceof HTMLElement && focused !== document.activeElement && scope.contains(focused)) {
    focused.focus({ preventScroll: true })
  }
}

// Keep a position in the original cell while the contents live in facts or details.
function place(holder: Holder, parent: HTMLElement) {
  const { node, home } = holder
  if (node.parentElement === parent) return
  if (parent === home && holder.marker) {
    holder.marker.replaceWith(node)
    holder.marker = undefined
    return
  }
  if (node.parentElement === home) {
    holder.marker = document.createComment("")
    node.replaceWith(holder.marker)
  }
  parent.append(node)
}

function setColSpan(cell: HTMLTableCellElement, span: number) {
  if (span === 1) cell.removeAttribute("colspan")
  else cell.colSpan = span
}

// Undo only the properties Pleat set, so the page's own later style changes survive.
function setStyles(node: HTMLElement, styles: Record<string, string>) {
  const hadStyle = node.hasAttribute("style")
  const previous = Object.fromEntries(Object.keys(styles).map((name) => [name, node.style.getPropertyValue(name)]))
  return {
    apply(next: Record<string, string> = styles) {
      for (const [name, value] of Object.entries(next)) node.style.setProperty(name, value)
    },
    restore() {
      for (const [name, value] of Object.entries(previous)) {
        if (value) node.style.setProperty(name, value)
        else node.style.removeProperty(name)
      }
      if (hadStyle || node.style.length) return
      // Blink writes back an empty style="" unless the attribute is serialized before removal.
      node.getAttribute("style")
      node.removeAttribute("style")
    },
  }
}

const UNSTYLED_BUTTON =
  "display:inline-flex;align-items:center;justify-content:center;padding:4px;border:0;border-radius:4px;background:none;color:inherit;font:inherit;cursor:pointer"

function defaultExpandButton(className?: string) {
  const button = element("button")
  if (className) button.className = className
  else button.style.cssText = UNSTYLED_BUTTON
  button.innerHTML =
    '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>'
  return button
}

// The copy must not share IDs, radio groups, form owners or name selectors with the page.
function anonymous<T extends HTMLElement>(node: T) {
  for (const copy of [node, ...node.querySelectorAll("[id], [name], [form], [data-pleat]")]) {
    copy.removeAttribute("id")
    copy.removeAttribute("name")
    copy.removeAttribute("form")
    copy.removeAttribute("data-pleat")
  }
  node.removeAttribute(EDGE_START_ATTRIBUTE)
  node.removeAttribute(EDGE_END_ATTRIBUTE)
  return node
}

function clearEdges(cells: Iterable<Element>) {
  for (const cell of cells) {
    cell.removeAttribute(EDGE_START_ATTRIBUTE)
    cell.removeAttribute(EDGE_END_ATTRIBUTE)
  }
}

// Folded cells and cells hidden by responsive classes take no place in the row. A cell's own
// display stays readable while the whole table is hidden, unlike its layout box.
const isShownCell = (cell: HTMLTableCellElement) => !cell.hidden && getComputedStyle(cell).display !== "none"

function markRowEdges(tr: HTMLTableRowElement, shown: readonly HTMLTableCellElement[]) {
  clearEdges(tr.cells)
  shown.at(0)?.setAttribute(EDGE_START_ATTRIBUTE, "")
  shown.at(-1)?.setAttribute(EDGE_END_ATTRIBUTE, "")
}

// A header cell spanning rows takes the edge in the rows below it too.
function markHeaderEdges(head: HTMLTableSectionElement) {
  let spans: { from: number; to: number; rows: number }[] = []
  const placedRows = [...head.rows].map((tr) => {
    clearEdges(tr.cells)
    const placed: { cell: HTMLTableCellElement; from: number; to: number }[] = []
    let column = 0
    for (const cell of [...tr.cells].filter(isShownCell)) {
      for (let span = spans.find((s) => column >= s.from && column < s.to); span; ) {
        column = span.to
        span = spans.find((s) => column >= s.from && column < s.to)
      }
      placed.push({ cell, from: column, to: column + cell.colSpan })
      if (cell.rowSpan > 1) spans.push({ from: column, to: column + cell.colSpan, rows: cell.rowSpan })
      column += cell.colSpan
    }
    spans = spans.map((span) => ({ ...span, rows: span.rows - 1 })).filter((span) => span.rows > 0)
    return placed
  })
  const width = Math.max(0, ...placedRows.flatMap((placed) => placed.map(({ to }) => to)))
  for (const { cell, from, to } of placedRows.flat()) {
    if (from === 0) cell.setAttribute(EDGE_START_ATTRIBUTE, "")
    if (to === width) cell.setAttribute(EDGE_END_ATTRIBUTE, "")
  }
}

function shallowCopy<T extends HTMLElement>(node: T) {
  return anonymous(node.cloneNode(false) as T)
}

// Sample cells styled like the table's, so the layout learns how much extra space edge cells take.
function edgeProbe(table: HTMLTableElement) {
  const probe = shallowCopy(table)
  probe.setAttribute(EDGE_PROBE_ATTRIBUTE, "")
  probe.style.setProperty("width", "max-content")
  for (const [section, tag] of [
    [element("thead"), "th"],
    [element("tbody"), "td"],
  ] as const) {
    const start = element(tag)
    const end = element(tag)
    start.setAttribute(EDGE_START_ATTRIBUTE, "")
    end.setAttribute(EDGE_END_ATTRIBUTE, "")
    const tr = element("tr")
    tr.append(element(tag), start, end)
    section.append(tr)
    probe.append(section)
  }
  return probe
}

// A caption must stay the table's first child.
function insertColumnGroups(table: HTMLTableElement, ...groups: HTMLTableColElement[]) {
  if (table.caption) table.caption.after(...groups)
  else table.prepend(...groups)
}

function isRendered(node: Element) {
  return node.getClientRects().length > 0
}

// Rows are validated to have one cell per column, so a miss here is a bug in Pleat.
function itemAt<T>(items: readonly T[], index: number): T {
  const item = items[index]
  if (item === undefined) throw new Error(`Pleat: expected an item at index ${index}.`)
  return item
}

export type PleatHtmlTable = {
  readonly table: HTMLTableElement
  readonly layout: PleatLayout
  refresh: () => void
  resetWidths: () => void
  isExpanded: (row: HTMLTableRowElement) => boolean
  setExpanded: (row: HTMLTableRowElement, open: boolean) => void
  destroy: () => void
}

const mountedTables = new WeakMap<HTMLElement, PleatHtmlTable>()

export function getPleatTable(container: HTMLElement) {
  return mountedTables.get(container)
}

export function mountPleatTable(container: HTMLElement, options: PleatHtmlOptions = {}) {
  if (mountedTables.has(container)) throw new Error("Pleat: this container is already mounted. Call destroy() first.")
  // Page caches like Turbo's snapshot keep Pleat's markup, so a restored table looks enhanced but is inert.
  if (container.querySelector(':scope > [data-slot="pleat-measure"]')) {
    throw new Error(
      "Pleat: this table was already enhanced, likely restored from a page cache. Call destroy() before the page is cached."
    )
  }
  const table = container.querySelector("table")
  const head = table?.tHead
  const headerRow = head?.rows.item(0)
  if (!table || !head || !headerRow) throw new Error("Pleat: the container needs a <table> with a <thead> row.")
  if (getComputedStyle(container).display === "contents") {
    throw new Error("Pleat: the container has display: contents, so it has no width to fit the table into.")
  }
  const input = { container, table, head, headerRow, options }
  const instance = isRendered(table) ? enhance(input) : enhanceWhenShown(input)
  mountedTables.set(container, instance)
  return instance
}

type Mount = {
  container: HTMLElement
  table: HTMLTableElement
  head: HTMLTableSectionElement
  headerRow: HTMLTableRowElement
  options: PleatHtmlOptions
}

// Header text can only be told apart from screen-reader-only text once the table has a layout,
// so a table in a hidden tab or dialog waits until it is first shown.
function enhanceWhenShown(input: Mount): PleatHtmlTable {
  const { table, container } = input
  const pending = setStyles(table, { visibility: "hidden" })
  pending.apply()
  let enhanced: PleatHtmlTable | undefined
  let destroyed = false
  let frame: number | undefined
  function mountVisibleTable() {
    frame = undefined
    if (destroyed || enhanced || !isRendered(table)) return
    observer.disconnect()
    pending.restore()
    try {
      enhanced = enhance(input)
    } catch (error) {
      destroyed = true
      mountedTables.delete(container)
      throw error
    }
  }
  const observer = new ResizeObserver(() => {
    // Mounting changes the box being observed. Keep those writes out of observer delivery.
    if (isRendered(table)) frame ??= requestAnimationFrame(mountVisibleTable)
  })
  observer.observe(table)
  return {
    table,
    get layout() {
      return enhanced?.layout ?? INITIAL_LAYOUT
    },
    refresh: () => enhanced?.refresh(),
    resetWidths: () => enhanced?.resetWidths(),
    // Until the table is shown, the attribute holds the state that enhancing reads.
    isExpanded: (row) => enhanced?.isExpanded(row) ?? row.hasAttribute("data-expanded"),
    setExpanded(row, open) {
      if (destroyed) return
      if (row.closest("table") !== table) throw new Error("Pleat: that row isn't in this table.")
      if (enhanced) enhanced.setExpanded(row, open)
      else row.toggleAttribute("data-expanded", open)
    },
    destroy() {
      if (destroyed) return
      destroyed = true
      observer.disconnect()
      if (frame !== undefined) cancelAnimationFrame(frame)
      if (enhanced) enhanced.destroy()
      else pending.restore()
      mountedTables.delete(container)
    },
  }
}

function enhance({ container, table, head, headerRow, options }: Mount): PleatHtmlTable {
  const labels = { ...DEFAULT_LABELS, ...options.labels }
  const createExpandButton = options.createExpandButton ?? (() => defaultExpandButton(options.expandButtonClass))
  const tableId = `pleat-${Math.random().toString(36).slice(2, 10)}`
  const fieldStyle = FIELD_STYLES[options.fieldLayout ?? "wrap"]

  const headerCells = [...headerRow.cells]
  const { columns, titleColumn, titleHeader } = readColumns(headerCells)
  const holderOf = (row: Row, column: HtmlColumn) => itemAt(row.holders, column.index)
  const cellOf = (row: RowCells, column: HtmlColumn) => itemAt(row.cells, column.index)

  // A row with one cell spanning the table, like "No results", stays as it is.
  const isMessageRow = (tr: HTMLTableRowElement) => {
    const cell = tr.cells.item(0)
    return tr.cells.length === 1 && cell !== null && cell.rowSpan === 1 && cell.colSpan >= columns.length
  }
  const isOwnRow = (tr: HTMLTableRowElement) => tr.dataset.slot === "pleat-table-details"
  const bodyRows = () =>
    [...table.tBodies].flatMap((body) => [...body.rows].filter((tr) => !isOwnRow(tr) && !isMessageRow(tr)))
  const footerRows = () => [...(table.tFoot?.rows ?? [])].filter((tr) => !isMessageRow(tr))
  const matchesColumns = (tr: HTMLTableRowElement) =>
    tr.cells.length === columns.length && [...tr.cells].every((cell) => cell.colSpan === 1 && cell.rowSpan === 1)

  // Validate before changing anything, so bad markup never leaves the table half enhanced.
  function assertRows(trs: HTMLTableRowElement[]) {
    if (!trs.every(matchesColumns)) {
      throw new Error(`Pleat: every body and footer row needs one cell per column (${columns.length}).`)
    }
  }
  assertRows([...bodyRows(), ...footerRows()])

  const serverHidden = new WeakMap<HTMLElement, HTMLElement["hidden"]>()
  const setVisible = (cell: HTMLElement, visible: boolean) => {
    if (!serverHidden.has(cell)) serverHidden.set(cell, cell.hidden)
    cell.hidden = serverHidden.get(cell) || !visible
  }
  const restoreVisibility = (cell: HTMLElement) => {
    const hidden = serverHidden.get(cell)
    if (hidden !== undefined) cell.hidden = hidden
    serverHidden.delete(cell)
  }

  // Only cells Pleat labeled lose the attribute on destroy; the page's own values stay.
  const stampedCells = new WeakSet<HTMLTableCellElement>()
  const labelColumnCells = (cells: HTMLTableCellElement[]) => {
    for (const column of columns) {
      const cell = itemAt(cells, column.index)
      if (cell.hasAttribute("data-pleat-column")) continue
      cell.dataset.pleatColumn = column.id
      stampedCells.add(cell)
    }
  }
  const unlabelColumnCells = (cells: HTMLTableCellElement[]) => {
    for (const cell of cells) if (stampedCells.delete(cell)) delete cell.dataset.pleatColumn
  }
  labelColumnCells(headerCells)
  const headerHolders = headerCells.map(wrapContents)
  const stackedHeader = element(
    "div",
    "pleat-table-stacked-header",
    "display:flex;align-items:center;justify-content:space-between;gap:.5rem"
  )
  const headerActions = element(
    "div",
    "pleat-table-header-actions",
    "display:flex;min-width:0;align-items:center;gap:.25rem"
  )
  const titleHeaderLabel = titleHeader.getAttribute("aria-label")
  const expanderHeader = element("th", "pleat-table-expander")
  expanderHeader.dataset.pleatExpander = ""
  expanderHeader.hidden = true
  const expanderHeaderLabel = element("span", undefined, VISUALLY_HIDDEN)
  expanderHeaderLabel.textContent = labels.details
  expanderHeader.append(expanderHeaderLabel)
  headerRow.append(expanderHeader)

  // The server's column widths no longer apply once columns fold.
  const serverColgroups = [...table.children].filter((child) => child instanceof HTMLTableColElement)
  for (const group of serverColgroups) group.remove()
  const colgroup = element("colgroup")

  const containerStyles = setStyles(container, { position: "relative" })
  if (getComputedStyle(container).position === "static") containerStyles.apply()
  const tableStyles = setStyles(table, { width: "100%", "table-layout": "auto" })
  tableStyles.apply()

  const measureHost = element(
    "div",
    "pleat-measure",
    "position:absolute;inset-inline:0;top:0;height:0;overflow:hidden;visibility:hidden;pointer-events:none"
  )
  measureHost.setAttribute("aria-hidden", "true")
  measureHost.inert = true
  const measureForm = element("form")
  const measureFieldset = element("fieldset", undefined, "display:contents")
  measureFieldset.disabled = true
  measureForm.append(measureFieldset)
  measureHost.append(measureForm)
  container.append(measureHost)

  let extraHeaders: RowCells[] = []
  const banners = new Map<HTMLTableCellElement, number>()
  let rows: Row[] = []
  let footers: RowCells[] = []
  let layout: PleatLayout = INITIAL_LAYOUT
  let isRtl = false
  let destroyed = false
  const expanded = new WeakSet<HTMLTableRowElement>()
  let nextRowId = 0

  function readCells(tr: HTMLTableRowElement): RowCells {
    const expandCell = element("td", "pleat-table-expander")
    expandCell.dataset.pleatExpander = ""
    expandCell.hidden = true
    tr.append(expandCell)
    const cells = [...tr.cells].slice(0, columns.length)
    labelColumnCells(cells)
    return { element: tr, cells, expandCell }
  }

  function readRow({ tr, expandButton }: { tr: HTMLTableRowElement; expandButton: HTMLButtonElement }): Row {
    const rowCells = readCells(tr)
    const rowId = `${tableId}-${++nextRowId}`
    const holders = rowCells.cells.map(wrapContents)
    const titleHolder = itemAt(holders, titleColumn.index)
    titleHolder.node.id = `${rowId}-title`

    expandButton.type = "button"
    expandButton.dataset.slot = "pleat-table-expand"
    expandButton.setAttribute("aria-describedby", titleHolder.node.id)
    expandButton.addEventListener("click", () => toggle(row))

    // Fixed children, so the title never leaves the card while the layout is stacked.
    const card = element(
      "div",
      "pleat-table-row-card",
      "display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:start;column-gap:.5rem"
    )
    const titleSlot = element("div", undefined, "grid-column:1;grid-row:1;min-width:0")
    const facts = element(
      "div",
      "pleat-table-facts",
      `grid-column:1/-1;grid-row:2;margin-top:.5rem;display:flex;min-width:0;${fieldStyle.facts}`
    )
    // Actions last, so they're read and focused after the content they act on.
    const actions = element(
      "div",
      "pleat-table-row-actions",
      "grid-column:2;grid-row:1;display:flex;align-items:center;gap:.25rem"
    )
    card.append(titleSlot, facts, actions)

    const detailsRow = element("tr", "pleat-table-details")
    detailsRow.id = `${rowId}-details`
    const detailsSpacer = element("td")
    const detailsCell = element("td")
    const detailsBody = element("div", undefined, "display:flex;flex-direction:column;gap:.75rem")
    const detailsList = element("dl", undefined, `margin:0;${fieldStyle.details}`)
    detailsCell.append(detailsBody)
    detailsRow.append(detailsCell)

    const serverExpanded = tr.getAttribute("data-expanded")
    if (serverExpanded !== null) expanded.add(tr)
    const row: Row = {
      ...rowCells,
      serverExpanded,
      cursor: setStyles(tr, { cursor: "pointer" }),
      holders,
      expandButton,
      card,
      titleSlot,
      facts,
      factsKey: "",
      factSlots: [],
      actions,
      detailsRow,
      detailsSpacer,
      detailsCell,
      detailsBody,
      detailsList,
      detailsKey: "",
      detailSlots: [],
    }
    return row
  }

  function setRowExpanded(row: Row, open: boolean) {
    if (destroyed) return
    if (open) expanded.add(row.element)
    else expanded.delete(row.element)
    keepingFocus(table, () => renderRow(row, partitionPleatColumns({ columns, layout })))
    markBodyRowEdges(row)
  }

  // Run after rendering, so reading which cells are shown lays out the table once.
  // Body cells follow their column's header, so only header cells need a style read.
  let columnHiddenByStyle: boolean[] = []
  const readColumnHiddenByStyle = () => headerCells.map((cell) => !cell.hidden && !isShownCell(cell))

  function markCellsEdges(row: RowCells) {
    const shown = row.cells.filter((cell, index) => !cell.hidden && !columnHiddenByStyle[index])
    markRowEdges(row.element, row.expandCell.hidden ? shown : [...shown, row.expandCell])
  }

  function markBodyRowEdges(row: Row) {
    markCellsEdges(row)
    if (row.detailsRow.isConnected) markRowEdges(row.detailsRow, [...row.detailsRow.cells])
  }

  function markEdges() {
    columnHiddenByStyle = readColumnHiddenByStyle()
    markHeaderEdges(head)
    for (const row of rows) markBodyRowEdges(row)
    for (const footer of footers) markCellsEdges(footer)
    const messageRows = [...table.tBodies, ...(table.tFoot ? [table.tFoot] : [])].flatMap((section) =>
      [...section.rows].filter(isMessageRow)
    )
    for (const tr of messageRows)
      markRowEdges(
        tr,
        [...tr.cells].filter((cell) => !cell.hidden)
      )
  }

  // A responsive class can hide an edge column without changing the layout.
  const headerResizes = new ResizeObserver(() => {
    const next = readColumnHiddenByStyle()
    if (next.some((hidden, index) => hidden !== columnHiddenByStyle[index])) markEdges()
  })

  // Cancelable, so a page can keep rows open or closed itself and call setExpanded.
  function toggle(row: Row) {
    const open = !expanded.has(row.element)
    const event = new CustomEvent("pleat:toggle", { bubbles: true, cancelable: true, detail: { open } })
    if (row.element.dispatchEvent(event)) setRowExpanded(row, open)
  }

  function onRowClick(event: MouseEvent) {
    if (event.defaultPrevented) return
    const target = event.target
    if (!(target instanceof Element) || target.closest("table") !== table) return
    const row = rows.find((candidate) => candidate.element.contains(target))
    if (row?.expandButton.isConnected && shouldToggleRow(row.element, target)) toggle(row)
  }

  // Arrow keys move between rows, keeping focus on the same kind of control.
  function onKeyDown(event: KeyboardEvent) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const target = event.target
    if (!ROW_NAVIGATION_KEYS.includes(event.key) || !(target instanceof HTMLElement)) return
    if (target.closest("table") !== table || target.closest(OWN_KEYS_WIDGET_SELECTOR)) return
    const rowIndex = rows.findIndex((row) => row.element.contains(target) || row.detailsRow.contains(target))
    if (rowIndex < 0) return
    const row = itemAt(rows, rowIndex)
    const next = navigationRow({ rows, key: event.key, index: rowIndex })
    if (!next || next === row) return
    const focusable = (node: Element) => [...node.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)].filter(isRendered)
    const column = row.holders.findIndex((holder) => holder.node.contains(target))
    const candidates = row.expandButton.contains(target)
      ? [next.expandButton].filter(isRendered)
      : column >= 0
        ? focusable(itemAt(next.holders, column).node)
        : []
    const indexInGroup = column >= 0 ? focusable(itemAt(row.holders, column).node).indexOf(target) : 0
    const control =
      candidates.at(Math.min(Math.max(indexInGroup, 0), candidates.length - 1)) ?? focusable(next.element).at(0)
    if (!control) return
    event.preventDefault()
    control.focus()
  }

  function restColumnCount(groups: Groups) {
    return groups.visible.length - groups.startColumns.length + (groups.hasExpanderColumn ? 1 : 0)
  }

  function renderHeader(groups: Groups) {
    const visible = new Set(groups.visible)
    const actions = new Set(groups.actions)
    const stacked = layout.kind === "stacked"
    for (const column of columns) {
      const holder = itemAt(headerHolders, column.index)
      setVisible(holder.home, visible.has(column))
      setColSpan(holder.home, stacked && column.role === "title" ? restColumnCount(groups) : 1)
      if (actions.has(column)) place(holder, headerActions)
      else if (stacked && column.role === "title") place(holder, stackedHeader)
      else place(holder, holder.home)
    }
    if (stacked) {
      moveTo(headerActions, stackedHeader)
      moveTo(stackedHeader, titleHeader)
      // Without it, the header's name would include the action headers moved into it.
      titleHeader.setAttribute("aria-label", titleColumn.label)
    } else {
      stackedHeader.remove()
      if (titleHeaderLabel === null) titleHeader.removeAttribute("aria-label")
      else titleHeader.setAttribute("aria-label", titleHeaderLabel)
    }
    expanderHeader.hidden = !groups.hasExpanderColumn
  }

  function renderCells(row: RowCells, groups: Groups) {
    const visible = new Set(groups.visible)
    for (const column of columns) setVisible(cellOf(row, column), visible.has(column))
    setColSpan(cellOf(row, titleColumn), layout.kind === "stacked" ? restColumnCount(groups) : 1)
    row.expandCell.hidden = !groups.hasExpanderColumn
  }

  function renderFacts(row: Row, facts: HtmlColumn[]) {
    const factsKey = facts.map((column) => column.index).join()
    if (row.factsKey !== factsKey) {
      row.factsKey = factsKey
      const factRows = facts.map((column) => {
        const label = element("span", "pleat-table-fact-label", fieldStyle.fact.label)
        const separator = element("span", undefined, VISUALLY_HIDDEN)
        separator.textContent = ": "
        label.append(column.label, separator)
        const value = element("div", undefined, fieldStyle.fact.value)
        const fact = element("div", "pleat-table-fact", fieldStyle.fact.item)
        fact.dataset.pleatColumn = column.id
        fact.append(label, value)
        return { fact, value }
      })
      row.factSlots = factRows.map(({ value }) => value)
      row.facts.replaceChildren(...factRows.map(({ fact }) => fact))
    }
    row.facts.hidden = facts.length === 0
    for (const [index, column] of facts.entries()) place(holderOf(row, column), itemAt(row.factSlots, index))
  }

  function renderDetails(row: Row, details: HtmlColumn[], groups: Groups) {
    const detailsKey = details.map((column) => column.index).join()
    if (row.detailsKey !== detailsKey) {
      row.detailsKey = detailsKey
      const items = details.map((column, index) => {
        if (column.role === "details") {
          // Wide content like a nested table scrolls inside the panel, not the page.
          const panel = element("div", "pleat-table-panel", "min-width:0;overflow-x:auto")
          panel.dataset.pleatColumn = column.id
          const content = element("div", undefined, "overflow-wrap:anywhere")
          if (column.label) {
            const label = element("div", "pleat-table-panel-label", fieldStyle.detail.label)
            label.id = `${row.detailsRow.id}-${index}`
            label.textContent = column.label
            panel.setAttribute("role", "group")
            panel.setAttribute("aria-labelledby", label.id)
            panel.append(label)
          }
          panel.append(content)
          return { item: panel, definition: content, isPanel: true }
        }
        const item = element("div", "pleat-table-detail", fieldStyle.detail.item)
        item.dataset.pleatColumn = column.id
        const term = element("dt", undefined, fieldStyle.detail.label)
        term.textContent = column.label
        const definition = element("dd", undefined, fieldStyle.detail.value)
        item.append(term, definition)
        return { item, definition, isPanel: false }
      })
      row.detailSlots = items.map(({ definition }) => definition)
      const fields = items.filter(({ isPanel }) => !isPanel).map(({ item }) => item)
      const panels = items.filter(({ isPanel }) => isPanel).map(({ item }) => item)
      row.detailsList.replaceChildren(...fields)
      row.detailsBody.replaceChildren(...(fields.length ? [row.detailsList] : []), ...panels)
    }
    for (const [index, column] of details.entries()) place(holderOf(row, column), itemAt(row.detailSlots, index))
    if (groups.startColumns.length) {
      setColSpan(row.detailsSpacer, groups.startColumns.length)
      if (row.detailsRow.firstChild !== row.detailsSpacer) row.detailsRow.prepend(row.detailsSpacer)
    } else {
      row.detailsSpacer.remove()
    }
    setColSpan(row.detailsCell, restColumnCount(groups))
    if (row.detailsRow.previousElementSibling !== row.element) row.element.after(row.detailsRow)
  }

  function renderRow(row: Row, groups: Groups) {
    const stacked = layout.kind === "stacked"
    const details = groups.details.filter((column) => !isEmpty(holderOf(row, column)))
    const isExpanded = details.length > 0 && expanded.has(row.element)
    renderCells(row, groups)
    if (isExpanded) row.element.dataset.expanded = "true"
    else delete row.element.dataset.expanded

    row.expandButton.setAttribute("aria-expanded", String(isExpanded))
    row.expandButton.setAttribute("aria-label", isExpanded ? labels.hideDetails : labels.showDetails)
    if (isExpanded) row.expandButton.setAttribute("aria-controls", row.detailsRow.id)
    else row.expandButton.removeAttribute("aria-controls")
    const chevron = row.expandButton.querySelector("svg")
    if (chevron) chevron.style.transform = isExpanded ? "rotate(90deg)" : isRtl ? "scaleX(-1)" : ""
    if (details.length) row.cursor.apply()
    else row.cursor.restore()

    const placed = new Set<HtmlColumn>()
    if (stacked) {
      place(holderOf(row, titleColumn), row.titleSlot)
      renderFacts(row, groups.facts)
      for (const column of groups.actions) place(holderOf(row, column), row.actions)
      if (details.length) moveTo(row.expandButton, row.actions)
      row.actions.hidden = row.actions.childElementCount === 0
      moveTo(row.card, cellOf(row, titleColumn))
      for (const column of [titleColumn, ...groups.facts, ...groups.actions]) placed.add(column)
    } else {
      row.card.remove()
      if (details.length) moveTo(row.expandButton, row.expandCell)
    }
    if (!details.length) row.expandButton.remove()

    if (isExpanded) {
      renderDetails(row, details, groups)
      for (const column of details) placed.add(column)
    }
    for (const column of columns) {
      if (!placed.has(column)) place(holderOf(row, column), cellOf(row, column))
    }
    if (!isExpanded) row.detailsRow.remove()
  }

  function renderColgroup(groups: Groups) {
    if (layout === INITIAL_LAYOUT) return
    const cellCount = groups.visible.length + (groups.hasExpanderColumn ? 1 : 0)
    const { edgeInsets } = layout
    const colWidth = (width: number, index: number) =>
      `${width + (index === 0 ? edgeInsets.start : 0) + (index === cellCount - 1 ? edgeInsets.end : 0)}px`
    colgroup.replaceChildren(
      ...groups.visible.map((column, index) => {
        const col = element("col")
        if (column.role !== "title") col.style.width = colWidth(layout.columnWidths[column.id] ?? 0, index)
        return col
      })
    )
    if (groups.hasExpanderColumn) {
      const col = element("col")
      col.style.width = colWidth(layout.expanderWidth, cellCount - 1)
      colgroup.append(col)
    }
    if (colgroup.parentElement !== table || colgroup.previousElementSibling !== table.caption) {
      insertColumnGroups(table, colgroup)
    }
    tableStyles.apply({ "table-layout": "fixed" })
  }

  const isOwnNode = (node: Node) => node === colgroup || (node instanceof HTMLTableRowElement && isOwnRow(node))
  const mutations = new MutationObserver((records) => {
    const changedRows = records.some((record) =>
      [...record.addedNodes, ...record.removedNodes].some((node) => !isOwnNode(node))
    )
    if (changedRows) refresh()
  })

  function renderAll() {
    const groups = partitionPleatColumns({ columns, layout })
    isRtl = getComputedStyle(table).direction === "rtl"
    table.dataset.layout = layout.kind
    container.dataset.layout = layout.kind
    keepingFocus(table, () => {
      renderColgroup(groups)
      renderHeader(groups)
      for (const cell of banners.keys()) setColSpan(cell, colgroup.children.length)
      for (const row of extraHeaders) renderCells(row, groups)
      for (const row of rows) renderRow(row, groups)
      for (const footer of footers) renderCells(footer, groups)
    })
    markEdges()
  }

  function onLayout(next: PleatLayout) {
    layout = next
    renderAll()
    options.onLayoutChange?.(layout)
  }

  const measureTable = shallowCopy(table)
  // Keep the table's own inline styles, like border-spacing, so the copy measures the same.
  measureTable.style.setProperty("width", "max-content")
  measureTable.style.setProperty("table-layout", "auto")
  measureFieldset.append(measureTable, edgeProbe(table))

  const measuredColumns = columns.filter((column) => column.role !== "details")

  function copyRow(tr: HTMLTableRowElement, cells: HTMLTableCellElement[], contentOf: (index: number) => Node) {
    const copy = shallowCopy(tr)
    copy.removeAttribute("style")
    for (const { index } of measuredColumns) {
      const cellCopy = shallowCopy(itemAt(cells, index))
      cellCopy.hidden = false
      setColSpan(cellCopy, 1)
      for (const child of contentOf(index).childNodes) cellCopy.append(child.cloneNode(true))
      copy.append(anonymous(cellCopy))
    }
    return copy
  }

  function fillMeasureTable() {
    const headCopy = shallowCopy(head)
    const headRow = copyRow(headerRow, headerCells, (index) => itemAt(headerHolders, index).node)
    const headCells = [...headRow.cells]
    for (const [index, column] of measuredColumns.entries()) itemAt(headCells, index).dataset.pleatColumn = column.id
    const expander = element("th")
    expander.dataset.pleatExpander = ""
    const sampleButton = createExpandButton()
    sampleButton.type = "button"
    sampleButton.dataset.slot = "pleat-table-expand"
    expander.append(sampleButton)
    headRow.append(expander)
    headCopy.append(headRow)
    for (const row of extraHeaders)
      headCopy.append(copyRow(row.element, row.cells, (index) => itemAt(row.cells, index)))

    const bodies = [...table.tBodies].map((body) => {
      const copy = shallowCopy(body)
      for (const row of rows) {
        if (row.element.parentElement === body)
          copy.append(copyRow(row.element, row.cells, (index) => itemAt(row.holders, index).node))
      }
      return copy
    })
    const foot = table.tFoot && shallowCopy(table.tFoot)
    for (const footer of footers)
      foot?.append(copyRow(footer.element, footer.cells, (index) => itemAt(footer.cells, index)))
    measureTable.replaceChildren(headCopy, ...bodies, ...(foot ? [foot] : []))
  }

  // A detached row may be reinserted later. Give it back the same markup as on destroy.
  function releaseCells(row: RowCells) {
    row.expandCell.remove()
    clearEdges(row.cells)
    unlabelColumnCells(row.cells)
    for (const cell of row.cells) {
      restoreVisibility(cell)
      setColSpan(cell, 1)
    }
  }

  function releaseRow(row: Row) {
    adoptCellEdits(row)
    row.card.remove()
    row.detailsRow.remove()
    for (const holder of row.holders) unwrap(holder)
    row.cursor.restore()
    if (expanded.delete(row.element)) row.element.setAttribute("data-expanded", row.serverExpanded ?? "")
    else row.element.removeAttribute("data-expanded")
    releaseCells(row)
  }

  function releaseHeaders() {
    for (const row of extraHeaders) releaseCells(row)
    for (const [cell, span] of banners) setColSpan(cell, span)
    clearEdges(banners.keys())
    banners.clear()
  }

  function collectRows() {
    // Replacing a row's contents also removes its expander. Re-read the new cells.
    const intact = (row: RowCells) => row.expandCell.parentElement === row.element
    const known = new Map(rows.filter(intact).map((row) => [row.element, row]))
    const knownFooters = new Map(footers.filter(intact).map((footer) => [footer.element, footer]))
    const nextBody = bodyRows()
    const nextFooter = footerRows()
    assertRows([...nextBody.filter((tr) => !known.has(tr)), ...nextFooter.filter((tr) => !knownFooters.has(tr))])
    // Run custom factories before mutating any rows. A failed refresh can then be retried.
    const nextRows = nextBody.map((tr) => known.get(tr) ?? { tr, expandButton: createExpandButton() })
    // Only one-to-one filters fold with the columns. A banner spans the current grid.
    releaseHeaders()
    const secondary = [...head.rows].slice(1)
    extraHeaders = secondary.filter(matchesColumns).map(readCells)
    for (const tr of secondary) {
      const cell = tr.cells.item(0)
      if (cell && isMessageRow(tr)) banners.set(cell, cell.colSpan)
    }
    const kept = new Set(nextRows)
    for (const row of rows) if (!kept.has(row)) releaseRow(row)
    for (const footer of footers) if (!intact(footer) || !nextFooter.includes(footer.element)) releaseCells(footer)
    rows = nextRows.map((row) => ("tr" in row ? readRow(row) : row))
    footers = nextFooter.map((tr) => knownFooters.get(tr) ?? readCells(tr))
  }

  function observeRows() {
    if (destroyed) return
    mutations.observe(table, { childList: true })
    for (const section of [head, ...table.tBodies, ...(table.tFoot ? [table.tFoot] : [])]) {
      mutations.observe(section, { childList: true })
    }
  }

  function restoreMarkup() {
    releaseHeaders()
    for (const section of [head, ...table.tBodies, ...(table.tFoot ? [table.tFoot] : [])]) {
      for (const tr of section.rows) clearEdges(tr.cells)
    }
    for (const row of rows) releaseRow(row)
    for (const footer of footers) releaseCells(footer)
    stackedHeader.remove()
    unlabelColumnCells(headerCells)
    for (const holder of headerHolders) {
      unwrap(holder)
      restoreVisibility(holder.home)
      setColSpan(holder.home, 1)
    }
    if (titleHeaderLabel === null) titleHeader.removeAttribute("aria-label")
    else titleHeader.setAttribute("aria-label", titleHeaderLabel)
    expanderHeader.remove()
    colgroup.remove()
    insertColumnGroups(table, ...serverColgroups)
    measureHost.remove()
    tableStyles.restore()
    containerStyles.restore()
    delete table.dataset.layout
    delete container.dataset.layout
  }

  let observer: ReturnType<typeof observePleatLayout>
  try {
    collectRows()
    fillMeasureTable()
    observer = observePleatLayout({
      container,
      measureElement: measureTable,
      columns,
      keepWidest: options.keepWidest ?? true,
      onChange: onLayout,
    })
  } catch (error) {
    restoreMarkup()
    throw error
  }
  table.addEventListener("click", onRowClick)
  table.addEventListener("keydown", onKeyDown)
  observeRows()
  for (const cell of headerCells) headerResizes.observe(cell)

  function adoptCellEdits(row: Row) {
    for (const { home, node, marker } of row.holders) {
      const anchor = marker ?? node
      if (anchor.parentNode !== home) {
        // Replacing or clearing the cell also removed its anchor.
        node.replaceChildren(...home.childNodes)
        home.append(anchor)
        continue
      }
      // Move only new siblings, keeping existing controls and their focus intact.
      while (anchor.previousSibling) node.prepend(anchor.previousSibling)
      let sibling = anchor.nextSibling
      while (sibling) {
        const next = sibling.nextSibling
        if (sibling !== row.card) node.append(sibling)
        sibling = next
      }
    }
  }

  function refresh() {
    if (destroyed) return
    mutations.disconnect()
    try {
      collectRows()
      keepingFocus(table, () => {
        for (const row of rows) adoptCellEdits(row)
      })
      fillMeasureTable()
      const before = layout
      observer.update()
      // New rows need rendering even when the layout didn't change.
      if (layout === before && layout !== INITIAL_LAYOUT) renderAll()
    } finally {
      observeRows()
    }
  }

  const instance: PleatHtmlTable = {
    table,
    refresh,
    resetWidths() {
      if (!destroyed) observer.resetWidths()
    },
    isExpanded: (row) => expanded.has(row),
    setExpanded(row, open) {
      if (row.closest("table") !== table) throw new Error("Pleat: that row isn't in this table.")
      // Header, footer and message rows never have details.
      const pleatRow = rows.find((candidate) => candidate.element === row)
      if (pleatRow) setRowExpanded(pleatRow, open)
    },
    get layout() {
      return layout
    },
    destroy() {
      if (destroyed) return
      destroyed = true
      observer.disconnect()
      mutations.disconnect()
      headerResizes.disconnect()
      table.removeEventListener("click", onRowClick)
      table.removeEventListener("keydown", onKeyDown)
      restoreMarkup()
      mountedTables.delete(container)
    },
  }
  return instance
}
