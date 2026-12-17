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
  expandButtonClass?: string
  keepWidest?: boolean
  onLayoutChange?: (layout: PleatLayout) => void
}

type HtmlColumn = PleatColumn & { index: number; label: string }

type Holder = { node: HTMLElement; home: HTMLTableCellElement }

type Groups = ReturnType<typeof partitionPleatColumns<HtmlColumn>>

type FooterRow = {
  element: HTMLTableRowElement
  cells: HTMLTableCellElement[]
  expandCell: HTMLTableCellElement
}

type Row = FooterRow & {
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
  detailsList: HTMLDListElement
  detailsKey: string
  detailItems: Map<string, HTMLElement>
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

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not(:disabled)",
  "input:not(:disabled):not([type=hidden])",
  "select:not(:disabled)",
  "textarea:not(:disabled)",
  "[contenteditable]:not([contenteditable=false])",
  "[tabindex]:not([tabindex='-1'])",
].join(", ")
// Widgets that already use arrow keys themselves.
const OWN_KEYS_WIDGET_SELECTOR = [
  "input:not([type=checkbox]):not([type=button]):not([type=submit]):not([type=reset])",
  "select",
  "textarea",
  "[contenteditable]:not([contenteditable=false])",
  ...["slider", "radio", "combobox", "listbox", "option", "menuitem", "tab", "spinbutton"].map(
    (role) => `[role=${role}]`
  ),
].join(", ")
const ROW_NAVIGATION_KEYS = ["ArrowUp", "ArrowDown", "Home", "End"]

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

// Screen-reader-only labels sit in 1px boxes, so they don't count as header text.
function hasVisibleText(cell: HTMLElement) {
  const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent?.trim() || !node.parentElement) continue
    const { width, height } = node.parentElement.getBoundingClientRect()
    if (width > 1 && height > 1) return true
  }
  return false
}

// Unmarked columns default to optional, folding from the right. Without a marked title, the first
// unmarked column with header text is the title. Unmarked columns without header text, like
// checkboxes and row actions, are pinned to the side of the title they're on.
function readColumns(headerCells: HTMLTableCellElement[]): HtmlColumn[] {
  const isRendered = headerCells.some((cell) => cell.getClientRects().length > 0)
  const hasText = (cell: HTMLTableCellElement) =>
    isRendered ? hasVisibleText(cell) : Boolean(cell.textContent?.trim())
  const titleCell =
    headerCells.find((cell) => cell.dataset.pleatRole === "title") ??
    headerCells.find((cell) => !cell.dataset.pleatRole && hasText(cell))
  const titleCount = headerCells.filter((cell) => cell.dataset.pleatRole === "title").length
  if (!titleCell || titleCount > 1) {
    throw new Error(
      'Pleat requires exactly one title column. Mark it with data-pleat-role="title" or give an unmarked column header text.',
    )
  }
  const titleIndex = headerCells.indexOf(titleCell)
  const defaultRole = (cell: HTMLTableCellElement) =>
    cell === titleCell ? "title" : hasText(cell) ? "optional" : "pinned"
  return headerCells.map((cell, index) => {
    const id = cell.dataset.pleatColumn ?? `column-${index + 1}`
    const role = cell.dataset.pleatRole ?? defaultRole(cell)
    if (!ROLES.has(role)) {
      throw new Error(`Pleat: column "${id}" has data-pleat-role="${role}". Use pinned, title, required or optional.`)
    }
    if (cell.colSpan !== 1) throw new Error(`Pleat: column "${id}" can't span columns.`)
    const shared = {
      id,
      index,
      label: cell.dataset.pleatLabel ?? (cell.textContent?.trim() || id),
      width: numberAttribute(cell, "data-pleat-width"),
      minWidth: numberAttribute(cell, "data-pleat-min-width"),
      priority: numberAttribute(cell, "data-pleat-priority") ?? (cell.dataset.pleatRole ? undefined : index),
    }
    if (role === "pinned") {
      const side = cell.dataset.pleatSide ?? (cell.dataset.pleatRole || index < titleIndex ? "start" : "end")
      return { ...shared, role, side: side === "end" ? "end" : "start" }
    }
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

const place = (holder: Holder, parent: HTMLElement) => moveTo(holder.node, parent)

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

function detailItemWidth(naturalWidth: number) {
  const trackCount = Math.max(1, Math.ceil(naturalWidth / DETAIL_TRACK_WIDTH))
  return trackCount * DETAIL_TRACK_WIDTH + (trackCount - 1) * DETAIL_COLUMN_GAP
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
  for (const element of [node, ...node.querySelectorAll("[id], [name], [form]")]) {
    element.removeAttribute("id")
    element.removeAttribute("name")
    element.removeAttribute("form")
  }
  return node
}

function shallowCopy<T extends HTMLElement>(node: T) {
  return anonymous(node.cloneNode(false) as T)
}

function isRendered(node: Element) {
  return node.getClientRects().length > 0
}

export type PleatHtmlTable = ReturnType<typeof mountPleatTable>

export function mountPleatTable(container: HTMLElement, options: PleatHtmlOptions = {}) {
  const table = container.querySelector("table")
  const headerRow = table?.tHead?.rows[0]
  if (!table || !headerRow) throw new Error("Pleat: the container needs a <table> with a <thead> row.")
  const labels = { ...DEFAULT_LABELS, ...options.labels }
  const createExpandButton = options.createExpandButton ?? (() => defaultExpandButton(options.expandButtonClass))
  const tableId = `pleat-${Math.random().toString(36).slice(2, 10)}`

  const headerCells = [...headerRow.cells]
  const columns = readColumns(headerCells)
  const titleIndex = columns.findIndex((column) => column.role === "title")
  const titleHeader = headerCells[titleIndex]

  // A row with one cell spanning the table, like "No results", stays as it is.
  const isMessageRow = (tr: HTMLTableRowElement) => tr.cells.length === 1 && tr.cells[0].colSpan >= columns.length
  const isOwnRow = (tr: HTMLTableRowElement) => tr.dataset.slot === "pleat-table-details"
  const bodyRows = () =>
    [...table.tBodies].flatMap((body) => [...body.rows].filter((tr) => !isOwnRow(tr) && !isMessageRow(tr)))
  const footerRows = () => [...(table.tFoot?.rows ?? [])].filter((tr) => !isMessageRow(tr))
  // Validate before changing anything, so bad markup never leaves the table half enhanced.
  function assertRows(trs: HTMLTableRowElement[]) {
    for (const tr of trs) {
      if (tr.cells.length !== columns.length || [...tr.cells].some((cell) => cell.colSpan !== 1)) {
        throw new Error(`Pleat: every body and footer row needs one cell per column (${columns.length}).`)
      }
    }
  }
  assertRows([...bodyRows(), ...footerRows()])

  const serverHidden = new WeakMap<HTMLElement, boolean>()
  const setVisible = (cell: HTMLElement, visible: boolean) => {
    if (!serverHidden.has(cell)) serverHidden.set(cell, cell.hidden)
    cell.hidden = serverHidden.get(cell) || !visible
  }
  const restoreVisibility = (cell: HTMLElement) => {
    if (serverHidden.has(cell)) cell.hidden = serverHidden.get(cell)!
  }

  const headerHolders = headerCells.map(wrapContents)
  const stackedHeader = element("div", "pleat-table-stacked-header", "display:flex;align-items:center;justify-content:space-between;gap:.5rem")
  const headerActions = element("div", "pleat-table-header-actions", "display:flex;min-width:0;align-items:center;gap:.25rem")
  const titleHeaderLabel = titleHeader.getAttribute("aria-label")
  const expanderHeader = element("th", "pleat-table-expander")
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

  let rows: Row[] = []
  let footers: FooterRow[] = []
  let layout: PleatLayout = INITIAL_LAYOUT
  let isRtl = false
  let destroyed = false
  const expanded = new WeakSet<HTMLTableRowElement>()
  let nextRowId = 0

  function readFooterRow(tr: HTMLTableRowElement): FooterRow {
    const expandCell = element("td", "pleat-table-expander")
    expandCell.hidden = true
    tr.append(expandCell)
    return { element: tr, cells: [...tr.cells].slice(0, columns.length), expandCell }
  }

  function readRow(tr: HTMLTableRowElement): Row {
    const footerRow = readFooterRow(tr)
    const rowId = `${tableId}-${++nextRowId}`
    const holders = footerRow.cells.map(wrapContents)
    holders[titleIndex].node.id = `${rowId}-title`

    const expandButton = createExpandButton()
    expandButton.type = "button"
    expandButton.dataset.slot = "pleat-table-expand"
    expandButton.setAttribute("aria-describedby", holders[titleIndex].node.id)
    expandButton.addEventListener("click", () => toggle(row))

    // Fixed children, so the title never leaves the card while the layout is stacked.
    const card = element("div", "pleat-table-row-card", "display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:start;column-gap:.5rem")
    const titleSlot = element("div", undefined, "grid-column:1;grid-row:1;min-width:0")
    const facts = element("div", "pleat-table-facts", "grid-column:1/-1;grid-row:2;margin-top:.5rem;display:flex;min-width:0;flex-wrap:wrap;align-items:center;gap:.25rem .75rem")
    // Actions last, so they're read and focused after the content they act on.
    const actions = element("div", "pleat-table-row-actions", "grid-column:2;grid-row:1;display:flex;align-items:center;gap:.25rem")
    card.append(titleSlot, facts, actions)

    const detailsRow = element("tr", "pleat-table-details")
    detailsRow.id = `${rowId}-details`
    const detailsSpacer = element("td")
    const detailsCell = element("td")
    const detailsList = element("dl", undefined, `display:flex;flex-wrap:wrap;row-gap:.75rem;column-gap:${DETAIL_COLUMN_GAP}px;margin:0`)
    detailsCell.append(detailsList)
    detailsRow.append(detailsSpacer, detailsCell)

    const row: Row = {
      ...footerRow,
      cursor: setStyles(tr, { cursor: "pointer" }),
      holders,
      expandButton,
      card,
      titleSlot,
      facts,
      factsKey: "",
      actions,
      detailsRow,
      detailsSpacer,
      detailsCell,
      detailsList,
      detailsKey: "",
      detailItems: new Map(),
    }
    return row
  }

  function toggle(row: Row) {
    if (expanded.has(row.element)) expanded.delete(row.element)
    else expanded.add(row.element)
    keepingFocus(table!, () => renderRow(row, partitionPleatColumns({ columns, layout })))
  }

  function onRowClick(event: MouseEvent) {
    const target = event.target
    if (!(target instanceof Element)) return
    const row = rows.find((candidate) => candidate.element.contains(target))
    if (!row || !row.expandButton.isConnected || window.getSelection()?.isCollapsed === false) return
    const interactive = target.closest(INTERACTIVE_SELECTOR)
    if (interactive && row.element.contains(interactive)) return
    toggle(row)
  }

  // Arrow keys move between rows, keeping focus on the same kind of control.
  function onKeyDown(event: KeyboardEvent) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const target = event.target
    if (!ROW_NAVIGATION_KEYS.includes(event.key) || !(target instanceof HTMLElement)) return
    if (target.closest(OWN_KEYS_WIDGET_SELECTOR)) return
    const rowIndex = rows.findIndex((row) => row.element.contains(target) || row.detailsRow.contains(target))
    if (rowIndex < 0) return
    const { key } = event
    const nextIndex = key === "Home" ? 0 : key === "End" ? rows.length - 1 : rowIndex + (key === "ArrowDown" ? 1 : -1)
    if (nextIndex < 0 || nextIndex >= rows.length || nextIndex === rowIndex) return
    const row = rows[rowIndex]
    const next = rows[nextIndex]
    const focusable = (node: Element) =>
      [...node.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)].filter(isRendered)
    const column = row.holders.findIndex((holder) => holder.node.contains(target))
    const candidates = row.expandButton.contains(target)
      ? [next.expandButton].filter(isRendered)
      : column >= 0 ? focusable(next.holders[column].node) : []
    const indexInGroup = column >= 0 ? focusable(row.holders[column].node).indexOf(target) : 0
    const control = candidates[Math.min(Math.max(indexInGroup, 0), candidates.length - 1)] ?? focusable(next.element)[0]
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
      const cell = headerCells[column.index]
      setVisible(cell, visible.has(column))
      setColSpan(cell, stacked && column.role === "title" ? restColumnCount(groups) : 1)
      if (actions.has(column)) place(headerHolders[column.index], headerActions)
      else if (stacked && column.role === "title") place(headerHolders[column.index], stackedHeader)
      else place(headerHolders[column.index], cell)
    }
    if (stacked) {
      moveTo(headerActions, stackedHeader)
      moveTo(stackedHeader, titleHeader)
      // Without it, the header's name would include the action headers moved into it.
      titleHeader.setAttribute("aria-label", columns[titleIndex].label)
    } else {
      stackedHeader.remove()
      if (titleHeaderLabel === null) titleHeader.removeAttribute("aria-label")
      else titleHeader.setAttribute("aria-label", titleHeaderLabel)
    }
    expanderHeader.hidden = !groups.hasExpanderColumn
  }

  function renderCells(row: FooterRow, groups: Groups) {
    const visible = new Set(groups.visible)
    for (const column of columns) setVisible(row.cells[column.index], visible.has(column))
    setColSpan(row.cells[titleIndex], layout.kind === "stacked" ? restColumnCount(groups) : 1)
    row.expandCell.hidden = !groups.hasExpanderColumn
  }

  function renderFacts(row: Row, facts: HtmlColumn[]) {
    const factsKey = facts.map((column) => column.id).join()
    if (row.factsKey !== factsKey) {
      row.factsKey = factsKey
      row.facts.replaceChildren(
        ...facts.map((column) => {
          const fact = element("div", undefined, "display:flex;min-width:0;align-items:center")
          const label = element("span", undefined, VISUALLY_HIDDEN)
          label.textContent = `${column.label}: `
          fact.append(label)
          return fact
        })
      )
    }
    row.facts.hidden = facts.length === 0
    facts.forEach((column, index) => place(row.holders[column.index], row.facts.children[index] as HTMLElement))
  }

  function renderDetails(row: Row, details: HtmlColumn[], groups: Groups) {
    const detailsKey = details.map((column) => column.id).join()
    if (row.detailsKey !== detailsKey) {
      row.detailsKey = detailsKey
      row.detailItems.clear()
      row.detailsList.replaceChildren(
        ...details.map((column) => {
          const item = element("div", undefined, "max-width:100%;min-width:0")
          const term = element("dt")
          term.textContent = column.label
          const definition = element("dd", undefined, "margin:0;overflow-wrap:anywhere")
          item.append(term, definition)
          row.detailItems.set(column.id, definition)
          return item
        })
      )
    }
    for (const column of details) {
      const definition = row.detailItems.get(column.id)!
      definition.parentElement!.style.flexBasis = `${detailItemWidth(layout.columnWidths[column.id] ?? 0)}px`
      place(row.holders[column.index], definition)
    }
    setColSpan(row.detailsSpacer, Math.max(groups.startColumns.length, 1))
    row.detailsSpacer.hidden = groups.startColumns.length === 0
    setColSpan(row.detailsCell, restColumnCount(groups))
    if (row.detailsRow.previousElementSibling !== row.element) row.element.after(row.detailsRow)
  }

  function renderRow(row: Row, groups: Groups) {
    const stacked = layout.kind === "stacked"
    const details = groups.details.filter((column) => !isEmpty(row.holders[column.index]))
    const isExpanded = details.length > 0 && expanded.has(row.element)
    renderCells(row, groups)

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
      place(row.holders[titleIndex], row.titleSlot)
      renderFacts(row, groups.facts)
      for (const column of groups.actions) place(row.holders[column.index], row.actions)
      if (details.length) moveTo(row.expandButton, row.actions)
      row.actions.hidden = row.actions.childElementCount === 0
      moveTo(row.card, row.cells[titleIndex])
      for (const column of [columns[titleIndex], ...groups.facts, ...groups.actions]) placed.add(column)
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
      if (!placed.has(column)) place(row.holders[column.index], row.cells[column.index])
    }
    if (!isExpanded) row.detailsRow.remove()
  }

  function renderColgroup(groups: Groups) {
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
    if (table!.firstElementChild !== colgroup) table!.prepend(colgroup)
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
    isRtl = getComputedStyle(table!).direction === "rtl"
    table!.dataset.layout = layout.kind
    container.dataset.layout = layout.kind
    keepingFocus(table!, () => {
      renderColgroup(groups)
      renderHeader(groups)
      for (const row of rows) renderRow(row, groups)
      for (const footer of footers) renderCells(footer, groups)
    })
  }

  function onLayout(next: PleatLayout) {
    layout = next
    renderAll()
    options.onLayoutChange?.(layout)
  }

  const measureTable = shallowCopy(table)
  measureTable.style.cssText = "width:max-content;table-layout:auto"
  measureFieldset.append(measureTable)

  function copyRow(tr: HTMLTableRowElement, cells: HTMLTableCellElement[], contentOf: (index: number) => Node) {
    const copy = shallowCopy(tr)
    copy.removeAttribute("style")
    for (const [index, cell] of cells.entries()) {
      const cellCopy = shallowCopy(cell)
      cellCopy.hidden = false
      setColSpan(cellCopy, 1)
      for (const child of contentOf(index).childNodes) cellCopy.append(child.cloneNode(true))
      copy.append(anonymous(cellCopy))
    }
    return copy
  }

  function fillMeasureTable() {
    const head = shallowCopy(table!.tHead!)
    const headRow = copyRow(headerRow!, headerCells, (index) => headerHolders[index].node)
    for (const column of columns) {
      (headRow.cells[column.index] as HTMLElement).dataset.pleatColumn = column.id
    }
    const expander = element("th")
    expander.dataset.pleatExpander = ""
    const sampleButton = createExpandButton()
    sampleButton.type = "button"
    sampleButton.dataset.slot = "pleat-table-expand"
    expander.append(sampleButton)
    headRow.append(expander)
    head.append(headRow)

    const bodies = [...table!.tBodies].map((body) => {
      const copy = shallowCopy(body)
      for (const row of rows) {
        if (row.element.parentElement === body) copy.append(copyRow(row.element, row.cells, (index) => row.holders[index].node))
      }
      return copy
    })
    const foot = table!.tFoot && shallowCopy(table!.tFoot)
    for (const footer of footers) foot!.append(copyRow(footer.element, footer.cells, (index) => footer.cells[index]))
    measureTable.replaceChildren(head, ...bodies, ...(foot ? [foot] : []))
  }

  function collectRows() {
    const known = new Map(rows.map((row) => [row.element, row]))
    const knownFooters = new Map(footers.map((footer) => [footer.element, footer]))
    const nextBody = bodyRows()
    const nextFooter = footerRows()
    assertRows([...nextBody.filter((tr) => !known.has(tr)), ...nextFooter.filter((tr) => !knownFooters.has(tr))])
    const kept = new Set(nextBody)
    for (const row of rows) if (!kept.has(row.element)) row.detailsRow.remove()
    rows = nextBody.map((tr) => known.get(tr) ?? readRow(tr))
    footers = nextFooter.map((tr) => knownFooters.get(tr) ?? readFooterRow(tr))
  }

  function observeRows() {
    mutations.observe(table!, { childList: true })
    for (const section of [...table!.tBodies, ...(table!.tFoot ? [table!.tFoot] : [])]) {
      mutations.observe(section, { childList: true })
    }
  }

  collectRows()
  fillMeasureTable()
  const observer = observePleatLayout({
    container,
    measureElement: measureTable,
    columns,
    keepWidest: options.keepWidest ?? true,
    onChange: onLayout,
  })
  table.addEventListener("click", onRowClick)
  table.addEventListener("keydown", onKeyDown)
  observeRows()

  function refresh() {
    if (destroyed) return
    mutations.disconnect()
    try {
      collectRows()
      fillMeasureTable()
      const before = layout
      observer.update()
      // New rows need rendering even when the layout didn't change.
      if (layout === before && layout !== INITIAL_LAYOUT) renderAll()
    } finally {
      observeRows()
    }
  }

  return {
    table,
    refresh,
    resetWidths() {
      if (!destroyed) observer.resetWidths()
    },
    get layout() {
      return layout
    },
    destroy() {
      if (destroyed) return
      destroyed = true
      observer.disconnect()
      mutations.disconnect()
      table!.removeEventListener("click", onRowClick)
      table!.removeEventListener("keydown", onKeyDown)
      for (const row of rows) {
        row.card.remove()
        row.detailsRow.remove()
        for (const holder of row.holders) unwrap(holder)
        row.cursor.restore()
      }
      for (const row of [...rows, ...footers]) {
        row.expandCell.remove()
        for (const cell of row.cells) {
          restoreVisibility(cell)
          setColSpan(cell, 1)
        }
      }
      stackedHeader.remove()
      for (const [index, holder] of headerHolders.entries()) {
        unwrap(holder)
        restoreVisibility(headerCells[index])
        setColSpan(headerCells[index], 1)
      }
      if (titleHeaderLabel === null) titleHeader.removeAttribute("aria-label")
      else titleHeader.setAttribute("aria-label", titleHeaderLabel)
      expanderHeader.remove()
      colgroup.remove()
      table!.prepend(...serverColgroups)
      measureHost.remove()
      tableStyles.restore()
      containerStyles.restore()
      delete table!.dataset.layout
      delete container.dataset.layout
    },
  }
}
