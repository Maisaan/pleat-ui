import { observePleatLayout } from "./pleat-dom"
import { INITIAL_LAYOUT, partitionPleatColumns, type PleatColumn, type PleatLayout } from "./pleat-layout"

export type PleatHtmlLabels = {
  showDetails: string
  hideDetails: string
  details: string
}

export type PleatHtmlOptions = {
  labels?: Partial<PleatHtmlLabels>
  createExpandButton?: () => HTMLButtonElement
  onLayoutChange?: (layout: PleatLayout) => void
}

type HtmlColumn = PleatColumn & { index: number; label: string }

type Holder = { node: HTMLElement; home: HTMLTableCellElement }

type Row = {
  element: HTMLTableRowElement
  cells: HTMLTableCellElement[]
  holders: Holder[]
  expandCell: HTMLTableCellElement
  expandButton: HTMLButtonElement
  footer: HTMLElement
  facts: HTMLElement
  actions: HTMLElement
  detailsRow: HTMLTableRowElement
  detailsSpacer: HTMLTableCellElement
  detailsCell: HTMLTableCellElement
  detailsList: HTMLDListElement
}

const DEFAULT_LABELS: PleatHtmlLabels = {
  showDetails: "Show details",
  hideDetails: "Hide details",
  details: "Details",
}
const ROLES = new Set(["pinned", "title", "required", "optional"])
const DETAIL_TRACK_WIDTH = 104
const DETAIL_COLUMN_GAP = 16
const VISUALLY_HIDDEN =
  "position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0"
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

let nextTableId = 0

function element<K extends keyof HTMLElementTagNameMap>(tag: K, slot?: string, style?: string) {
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

function readColumns(headerCells: HTMLTableCellElement[]): HtmlColumn[] {
  return headerCells.map((cell, index) => {
    const id = cell.dataset.pleatColumn
    const role = cell.dataset.pleatRole
    if (!id) throw new Error(`Pleat: header cell ${index + 1} needs data-pleat-column.`)
    if (!role || !ROLES.has(role)) {
      throw new Error(`Pleat: column "${id}" needs data-pleat-role of pinned, title, required or optional.`)
    }
    if (cell.colSpan !== 1) throw new Error(`Pleat: column "${id}" can't span columns.`)
    const shared = {
      id,
      index,
      label: cell.dataset.pleatLabel ?? cell.textContent?.trim() ?? id,
      width: numberAttribute(cell, "data-pleat-width"),
      minWidth: numberAttribute(cell, "data-pleat-min-width"),
      priority: numberAttribute(cell, "data-pleat-priority"),
    }
    if (role === "pinned") return { ...shared, role, side: cell.dataset.pleatSide === "end" ? "end" : "start" }
    return { ...shared, role: role as "title" | "required" | "optional" }
  })
}

function wrapContents(cell: HTMLTableCellElement): Holder {
  const node = element("div", "pleat-cell", "display:contents")
  node.append(...cell.childNodes)
  cell.append(node)
  return { node, home: cell }
}

function unwrap({ node, home }: Holder) {
  home.append(...node.childNodes)
  node.remove()
}

function isEmpty(holder: Holder) {
  return !holder.node.firstElementChild && !holder.node.textContent?.trim()
}

// Moving a focused element blurs it, so focus returns to it after the move.
function moveTo(node: HTMLElement, parent: HTMLElement) {
  if (node.parentElement === parent) return
  const focused = document.activeElement
  const hadFocus = focused instanceof HTMLElement && node.contains(focused)
  parent.append(node)
  if (hadFocus) focused.focus({ preventScroll: true })
}

const place = (holder: Holder, parent: HTMLElement) => moveTo(holder.node, parent)

function detailItemWidth(naturalWidth: number) {
  const trackCount = Math.max(1, Math.ceil(naturalWidth / DETAIL_TRACK_WIDTH))
  return trackCount * DETAIL_TRACK_WIDTH + (trackCount - 1) * DETAIL_COLUMN_GAP
}

function defaultExpandButton() {
  const button = element("button")
  button.innerHTML =
    '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>'
  return button
}

function withoutIds<T extends HTMLElement>(node: T) {
  node.removeAttribute("id")
  for (const child of node.querySelectorAll("[id]")) child.removeAttribute("id")
  return node
}

export function mountPleatTable(container: HTMLElement, options: PleatHtmlOptions = {}) {
  const table = container.querySelector("table")
  const headerRow = table?.tHead?.rows[0]
  if (!table || !headerRow) throw new Error("Pleat: the container needs a <table> with a <thead> row.")
  const labels = { ...DEFAULT_LABELS, ...options.labels }
  const createExpandButton = options.createExpandButton ?? defaultExpandButton
  const tableId = `pleat-${++nextTableId}`

  const headerCells = [...headerRow.cells]
  const columns = readColumns(headerCells)
  const titleIndex = columns.findIndex((column) => column.role === "title")
  const headerHolders = headerCells.map(wrapContents)
  const stackedHeader = element("div", "pleat-table-stacked-header", "display:flex;align-items:center;justify-content:space-between;gap:.5rem")
  const headerActions = element("div", "pleat-table-header-actions", "display:flex;min-width:0;align-items:center;gap:.25rem")
  const expanderHeader = element("th", "pleat-table-expander")
  const expanderHeaderLabel = element("span", undefined, VISUALLY_HIDDEN)
  expanderHeaderLabel.textContent = labels.details
  expanderHeader.append(expanderHeaderLabel)
  headerRow.append(expanderHeader)
  const colgroup = element("colgroup")

  if (getComputedStyle(container).position === "static") container.style.position = "relative"
  const originalTableStyle = table.getAttribute("style")
  table.style.width = "100%"

  const measureHost = element(
    "div",
    "pleat-measure",
    "position:absolute;inset-inline:0;top:0;height:0;overflow:hidden;visibility:hidden;pointer-events:none"
  )
  measureHost.setAttribute("aria-hidden", "true")
  measureHost.inert = true
  // Radio groups and submission are scoped by form owner, so the copy's fields get a form of their own.
  const measureForm = element("form")
  const measureFieldset = element("fieldset", undefined, "display:contents")
  measureFieldset.disabled = true
  measureForm.append(measureFieldset)
  measureHost.append(measureForm)
  container.append(measureHost)

  let rows: Row[] = []
  let layout: PleatLayout = INITIAL_LAYOUT
  const expanded = new WeakSet<HTMLTableRowElement>()
  let nextRowId = 0

  function readRow(tr: HTMLTableRowElement): Row {
    const cells = [...tr.cells]
    if (cells.length !== columns.length || cells.some((cell) => cell.colSpan !== 1)) {
      throw new Error(`Pleat: every body row needs one cell per column (${columns.length}).`)
    }
    const rowId = `${tableId}-${++nextRowId}`
    const holders = cells.map(wrapContents)
    holders[titleIndex].node.id = `${rowId}-title`

    const expandButton = createExpandButton()
    expandButton.type = "button"
    expandButton.dataset.slot = "pleat-table-expand"
    expandButton.setAttribute("aria-describedby", holders[titleIndex].node.id)
    expandButton.addEventListener("click", () => toggle(row))
    const expandCell = element("td", "pleat-table-expander")
    tr.append(expandCell)

    const facts = element("div", "pleat-table-facts", "display:flex;flex:1;min-width:0;flex-wrap:wrap;align-items:center;gap:.25rem .75rem")
    const actions = element("div", "pleat-table-row-actions", "display:flex;flex-shrink:0;align-items:center;gap:.25rem")
    const footer = element("div", "pleat-table-row-footer", "display:flex;align-items:center;gap:.5rem;margin-top:.5rem")
    footer.append(facts, actions)

    const detailsRow = element("tr", "pleat-table-details")
    detailsRow.id = `${rowId}-details`
    const detailsSpacer = element("td")
    const detailsCell = element("td")
    const detailsList = element("dl", undefined, `display:flex;flex-wrap:wrap;row-gap:.75rem;column-gap:${DETAIL_COLUMN_GAP}px;margin:0`)
    detailsCell.append(detailsList)
    detailsRow.append(detailsSpacer, detailsCell)

    const row: Row = { element: tr, cells, holders, expandCell, expandButton, footer, facts, actions, detailsRow, detailsSpacer, detailsCell, detailsList }
    return row
  }

  function toggle(row: Row) {
    if (expanded.has(row.element)) expanded.delete(row.element)
    else expanded.add(row.element)
    renderRow(row, partitionPleatColumns({ columns, layout }))
  }

  function onRowClick(event: MouseEvent) {
    const target = event.target
    if (!(target instanceof Element)) return
    const row = rows.find((candidate) => candidate.element.contains(target))
    if (!row || target.closest(INTERACTIVE_SELECTOR) || window.getSelection()?.isCollapsed === false) return
    if (!row.expandButton.isConnected) return
    toggle(row)
  }

  function renderHeader(groups: ReturnType<typeof partitionPleatColumns<HtmlColumn>>) {
    const visible = new Set(groups.visible)
    const actions = new Set(groups.actions)
    const stacked = layout.kind === "stacked"
    for (const column of columns) {
      const cell = headerCells[column.index]
      cell.hidden = !visible.has(column)
      cell.colSpan = stacked && column.role === "title" ? restColumnCount(groups) : 1
      if (actions.has(column)) place(headerHolders[column.index], headerActions)
      else if (stacked && column.role === "title") place(headerHolders[column.index], stackedHeader)
      else place(headerHolders[column.index], cell)
    }
    if (stacked) {
      stackedHeader.append(headerActions)
      headerCells[titleIndex].append(stackedHeader)
    } else {
      stackedHeader.remove()
    }
    expanderHeader.hidden = !groups.hasExpanderColumn
  }

  function restColumnCount(groups: ReturnType<typeof partitionPleatColumns<HtmlColumn>>) {
    return groups.visible.length - groups.startColumns.length + (groups.hasExpanderColumn ? 1 : 0)
  }

  function renderRow(row: Row, groups: ReturnType<typeof partitionPleatColumns<HtmlColumn>>) {
    const stacked = layout.kind === "stacked"
    const visible = new Set(groups.visible)
    const details = groups.details.filter((column) => !isEmpty(row.holders[column.index]))
    const isExpanded = details.length > 0 && expanded.has(row.element)
    const titleCell = row.cells[titleIndex]

    for (const column of columns) {
      row.cells[column.index].hidden = !visible.has(column)
    }
    titleCell.colSpan = stacked ? restColumnCount(groups) : 1

    row.facts.replaceChildren()
    for (const column of groups.facts) {
      const fact = element("div", undefined, "display:flex;min-width:0;align-items:center")
      const label = element("span", undefined, VISUALLY_HIDDEN)
      label.textContent = `${column.label}: `
      fact.append(label)
      row.facts.append(fact)
      place(row.holders[column.index], fact)
    }
    for (const column of groups.actions) place(row.holders[column.index], row.actions)

    row.expandButton.setAttribute("aria-expanded", String(isExpanded))
    row.expandButton.setAttribute("aria-label", isExpanded ? labels.hideDetails : labels.showDetails)
    if (isExpanded) row.expandButton.setAttribute("aria-controls", row.detailsRow.id)
    else row.expandButton.removeAttribute("aria-controls")
    const chevron = row.expandButton.querySelector("svg")
    if (chevron) chevron.style.transform = isExpanded ? `rotate(${getComputedStyle(table!).direction === "rtl" ? -90 : 90}deg)` : ""

    if (!details.length) row.expandButton.remove()
    else moveTo(row.expandButton, stacked ? row.actions : row.expandCell)
    if (stacked && (groups.facts.length || groups.actions.length || details.length)) titleCell.append(row.footer)
    else row.footer.remove()
    row.expandCell.hidden = !groups.hasExpanderColumn
    row.element.style.cursor = details.length ? "pointer" : ""

    const keep = new Set(details)
    if (isExpanded) {
      row.detailsSpacer.colSpan = Math.max(groups.startColumns.length, 1)
      row.detailsSpacer.hidden = groups.startColumns.length === 0
      row.detailsCell.colSpan = restColumnCount(groups)
      row.detailsList.replaceChildren()
      for (const column of details) {
        const item = element("div", undefined, `max-width:100%;min-width:0;flex-basis:${detailItemWidth(layout.columnWidths[column.id] ?? 0)}px`)
        const term = element("dt")
        term.textContent = column.label
        const definition = element("dd", undefined, "margin:0;overflow-wrap:anywhere")
        item.append(term, definition)
        row.detailsList.append(item)
        place(row.holders[column.index], definition)
      }
      row.element.after(row.detailsRow)
    } else {
      row.detailsRow.remove()
    }

    for (const column of columns) {
      const holder = row.holders[column.index]
      const placedElsewhere =
        (stacked && groups.facts.includes(column)) ||
        (stacked && groups.actions.includes(column)) ||
        (isExpanded && keep.has(column))
      if (!placedElsewhere) place(holder, row.cells[column.index])
    }
  }

  function renderColgroup(groups: ReturnType<typeof partitionPleatColumns<HtmlColumn>>) {
    if (layout === INITIAL_LAYOUT) return
    colgroup.replaceChildren(
      ...groups.visible.map((column) => {
        const col = element("col")
        if (column.role !== "title") col.style.width = `${layout.columnWidths[column.id]}px`
        return col
      })
    )
    if (groups.hasExpanderColumn) {
      const col = element("col")
      col.style.width = `${layout.expanderWidth}px`
      colgroup.append(col)
    }
    table!.prepend(colgroup)
    table!.style.tableLayout = "fixed"
  }

  const isOwnNode = (node: Node) => node instanceof HTMLElement && node.dataset.slot === "pleat-table-details"
  const mutations = new MutationObserver((records) => {
    const changedRows = records.some((record) =>
      [...record.addedNodes, ...record.removedNodes].some((node) => !isOwnNode(node))
    )
    if (changedRows) refresh()
  })

  function render(next: PleatLayout) {
    layout = next
    const groups = partitionPleatColumns({ columns, layout })
    table!.dataset.layout = layout.kind
    container.dataset.layout = layout.kind
    renderColgroup(groups)
    renderHeader(groups)
    for (const row of rows) renderRow(row, groups)
    options.onLayoutChange?.(layout)
  }

  const measureTable = element("table", undefined, "width:max-content")
  measureTable.className = table.className
  measureFieldset.append(measureTable)

  function fillMeasureTable() {
    measureTable.replaceChildren()
    const head = measureTable.createTHead().insertRow()
    for (const column of columns) {
      if (column.width !== undefined) continue
      const cell = headerCells[column.index].cloneNode(false) as HTMLTableCellElement
      cell.hidden = false
      cell.colSpan = 1
      cell.append(headerHolders[column.index].node.cloneNode(true))
      head.append(withoutIds(cell))
    }
    const expander = element("th")
    expander.dataset.pleatExpander = ""
    const sampleButton = createExpandButton()
    sampleButton.type = "button"
    sampleButton.dataset.slot = "pleat-table-expand"
    expander.append(sampleButton)
    head.append(expander)
    const body = measureTable.createTBody()
    for (const row of rows) {
      const tr = body.insertRow()
      for (const column of columns) {
        if (column.width !== undefined) continue
        const cell = row.cells[column.index].cloneNode(false) as HTMLTableCellElement
        cell.hidden = false
        cell.colSpan = 1
        cell.append(row.holders[column.index].node.cloneNode(true))
        tr.append(withoutIds(cell))
      }
    }
  }

  function bodyRows() {
    return [...table!.tBodies].flatMap((body) =>
      [...body.rows].filter((tr) => tr.dataset.slot !== "pleat-table-details")
    )
  }

  function collectRows() {
    const current = new Map(rows.map((row) => [row.element, row]))
    rows = bodyRows().map((tr) => current.get(tr) ?? readRow(tr))
  }

  function observeRows() {
    mutations.observe(table!, { childList: true })
    for (const body of table!.tBodies) mutations.observe(body, { childList: true })
  }

  collectRows()
  fillMeasureTable()
  const observer = observePleatLayout({ container, measureElement: measureTable, columns, onChange: render })
  table.addEventListener("click", onRowClick)
  observeRows()

  function refresh() {
    mutations.disconnect()
    collectRows()
    fillMeasureTable()
    const before = layout
    observer.update()
    // New rows need rendering even when the layout didn't change.
    if (layout === before && layout !== INITIAL_LAYOUT) render(layout)
    observeRows()
  }

  return {
    refresh,
    get layout() {
      return layout
    },
    destroy() {
      observer.disconnect()
      mutations.disconnect()
      table!.removeEventListener("click", onRowClick)
      for (const row of rows) {
        for (const holder of row.holders) unwrap(holder)
        for (const cell of row.cells) {
          cell.hidden = false
          cell.colSpan = 1
        }
        row.detailsRow.remove()
        row.expandCell.remove()
        row.element.style.cursor = ""
      }
      for (const [index, holder] of headerHolders.entries()) {
        unwrap(holder)
        headerCells[index].hidden = false
        headerCells[index].colSpan = 1
      }
      expanderHeader.remove()
      colgroup.remove()
      measureHost.remove()
      if (originalTableStyle === null) table!.removeAttribute("style")
      else table!.setAttribute("style", originalTableStyle)
      delete table!.dataset.layout
      delete container.dataset.layout
    },
  }
}
