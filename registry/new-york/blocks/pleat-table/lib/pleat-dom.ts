import {
  computePleatLayout,
  type EdgeInsets,
  isSameLayout,
  type MeasuredColumn,
  type PleatColumn,
  type PleatLayout,
} from "./pleat-layout"

export const EDGE_START_ATTRIBUTE = "data-pleat-edge-start"
export const EDGE_END_ATTRIBUTE = "data-pleat-edge-end"
export const EDGE_PROBE_ATTRIBUTE = "data-pleat-edge-probe"

const WIDTH_STYLES = [
  "font-family",
  "font-size",
  "font-weight",
  "letter-spacing",
  "padding-left",
  "padding-right",
  "border-left-width",
  "border-right-width",
] as const

// A selector that only matches the visible table, like `.wrap > table td`, makes the copy measure
// different widths, so cells overflow with no other sign.
function warnIfCopyStyledDifferently(container: HTMLElement, measureElement: HTMLElement) {
  // Edge cells are padded on purpose, so compare a cell away from both edges.
  const isInnerCell = (cell: HTMLElement) =>
    !cell.hasAttribute(EDGE_START_ATTRIBUTE) && !cell.hasAttribute(EDGE_END_ATTRIBUTE) && !measureElement.contains(cell)
  for (const tag of ["th", "td"]) {
    const pair = [...measureElement.querySelectorAll<HTMLElement>(`${tag}[data-pleat-column]`)]
      .map((copy) => {
        const id = copy.dataset.pleatColumn ?? ""
        const cells = container.querySelectorAll<HTMLElement>(`${tag}[data-pleat-column="${CSS.escape(id)}"]`)
        return { id, copy, visible: [...cells].find(isInnerCell) }
      })
      .find((candidate) => candidate.visible)
    if (!pair?.visible) continue
    const { id, copy, visible } = pair
    const visibleStyle = getComputedStyle(visible)
    const copyStyle = getComputedStyle(copy)
    const differing = WIDTH_STYLES.filter(
      (name) => visibleStyle.getPropertyValue(name) !== copyStyle.getPropertyValue(name)
    )
    if (!differing.length) continue
    console.warn(
      `Pleat: column "${id}" is styled differently in the hidden copy Pleat measures (${differing.join(", ")}), ` +
        "so its cells may overflow. Style the table by class or element, not by a selector that only matches the visible table."
    )
    return
  }
}

function inlineExtent(cell: Element, side: "start" | "end") {
  const style = getComputedStyle(cell)
  return (
    (parseFloat(style.getPropertyValue(`padding-inline-${side}`)) || 0) +
    (parseFloat(style.getPropertyValue(`border-inline-${side}-width`)) || 0)
  )
}

// Edge styles usually set padding outright, so a column at the edge trades its own padding for
// the edge's. Reserve enough for the least padded column, which gains the most.
function insetOf(edgeCell: Element, candidates: readonly Element[], side: "start" | "end") {
  const ownExtent = Math.min(...candidates.map((cell) => inlineExtent(cell, side)))
  return Math.max(0, Math.ceil(inlineExtent(edgeCell, side) - ownExtent))
}

// Sample cells next to the copy carry the edge styles, since the copy itself has no edges.
function measureEdgeInsets(measureElement: HTMLElement, cells: Set<HTMLElement>): EdgeInsets {
  const probe = measureElement.parentElement?.querySelector<HTMLElement>(`:scope > [${EDGE_PROBE_ATTRIBUTE}]`)
  const insets = { start: 0, end: 0 }
  if (!probe) return insets
  const sampleRows = {
    th: measureElement.querySelector("thead tr"),
    td: measureElement.querySelector("tbody tr"),
  }
  // A header and body cell share a column, so the larger inset of the two is the one that must fit.
  for (const row of probe.querySelectorAll("tr")) {
    const [plain, start, end] = [...row.children].filter((cell) => cell instanceof HTMLElement)
    if (!plain || !start || !end) continue
    for (const cell of [plain, start, end]) cells.add(cell)
    const sampleRow = plain.localName === "th" ? sampleRows.th : sampleRows.td
    const columnCells = [...(sampleRow?.children ?? [])].filter((cell) =>
      cell.matches("[data-pleat-column], [data-pleat-expander]")
    )
    const candidates = [plain, ...columnCells]
    insets.start = Math.max(insets.start, insetOf(start, candidates, "start"))
    insets.end = Math.max(insets.end, insetOf(end, candidates, "end"))
  }
  return insets
}

// Measure an unconstrained copy so folding a column never changes its natural width.
export function observePleatLayout({
  container,
  measureElement,
  columns,
  keepWidest = false,
  onChange,
}: {
  container: HTMLElement
  measureElement: HTMLElement
  columns: readonly PleatColumn[]
  keepWidest?: boolean
  onChange: (layout: PleatLayout) => void
}) {
  let current: PleatLayout | undefined
  const widest = new Map<string, number>()
  let lastWidth = 0
  let columnGap = 0
  let edgeInsets: EdgeInsets = { start: 0, end: 0 }
  let checkedCopyStyles = false
  let frame: number | undefined
  let needsMeasurement = false
  let observedCells = new Set<HTMLElement>()

  function applyLayout(next: PleatLayout) {
    if (current && isSameLayout(current, next)) return
    current = next
    onChange(next)
  }

  function update(nextColumns = columns) {
    cancelPending()
    columns = nextColumns
    lastWidth = 0
    const availableWidth = container.clientWidth
    if (!availableWidth) return

    // Layout widths are independent of transforms, including rotated ancestors.
    if (!measureElement.offsetWidth) return
    const cells = new Set<HTMLElement>()
    const widthOf = (selector: string) => {
      const cell = measureElement.querySelector<HTMLElement>(selector)
      if (!cell) return 0
      cells.add(cell)
      if (!cell.offsetWidth) return 0
      // offsetWidth rounds to the nearest pixel and can clip a fractional glyph.
      const style = getComputedStyle(cell)
      let width = parseFloat(style.width)
      if (style.boxSizing === "content-box") {
        width += parseFloat(style.paddingLeft) + parseFloat(style.paddingRight)
        width += parseFloat(style.borderLeftWidth) + parseFloat(style.borderRightWidth)
      }
      return Number.isFinite(width) ? Math.ceil(width) : cell.offsetWidth
    }

    // An unreadable stylesheet may still be loading in the measurement root.
    // Lay out immediately, but never retain or diagnose those provisional widths.
    const view = measureElement.ownerDocument.defaultView
    const root = measureElement.getRootNode()
    const pendingStyles = view && root instanceof view.ShadowRoot && root.host.hasAttribute("data-pleat-pending")

    // With paged rows, the widest cell seen so far keeps columns from shifting between pages.
    const measuredWidth = (id: string) => {
      const width = widthOf(`[data-pleat-column="${CSS.escape(id)}"]`)
      if (!keepWidest || pendingStyles) return width
      const kept = Math.max(widest.get(id) ?? 0, width)
      widest.set(id, kept)
      return kept
    }

    lastWidth = availableWidth
    if (!checkedCopyStyles && !pendingStyles) {
      checkedCopyStyles = true
      warnIfCopyStyledDifferently(container, measureElement)
    }
    const tableStyle = getComputedStyle(measureElement)
    columnGap = tableStyle.borderCollapse === "separate" ? parseFloat(tableStyle.borderSpacing) || 0 : 0
    edgeInsets = measureEdgeInsets(measureElement, cells)
    const layout = computePleatLayout(
      {
        availableWidth,
        columnGap,
        edgeInsets,
        expanderWidth: widthOf("[data-pleat-expander]"),
        // Keep renderer callbacks and framework objects out of the layout snapshot.
        columns: columns.map(
          (column): MeasuredColumn => ({
            id: column.id,
            ...(column.role === "pinned" ? { role: "pinned", side: column.side } : { role: column.role }),
            priority: column.priority,
            minWidth: column.minWidth,
            width: column.role === "details" ? 0 : (column.width ?? measuredWidth(column.id)),
          })
        ),
      },
      current
    )

    // Two columns can trade width without resizing the measurement table.
    for (const cell of observedCells) {
      if (!cells.has(cell)) observer.unobserve(cell)
    }
    for (const cell of cells) {
      if (!observedCells.has(cell)) observer.observe(cell, { box: "border-box" })
    }
    observedCells = cells
    applyLayout(layout)
  }

  function cancelPending() {
    if (frame !== undefined) cancelAnimationFrame(frame)
    frame = undefined
    needsMeasurement = false
  }

  function resize() {
    frame = undefined
    if (needsMeasurement || !current || !lastWidth) {
      update()
      return
    }
    // The unconstrained copy hasn't resized. Reuse its measurements on a container-only resize.
    const availableWidth = container.clientWidth
    if (availableWidth === lastWidth) return
    lastWidth = availableWidth
    if (!availableWidth) return
    applyLayout(
      computePleatLayout(
        {
          availableWidth,
          columns: current.columns,
          expanderWidth: current.expanderWidth,
          columnGap,
          edgeInsets,
        },
        current
      )
    )
  }

  const observer = new ResizeObserver((entries) => {
    // A synchronous renderer can change the observed height. Run outside the observer delivery loop.
    needsMeasurement ||= entries.some((entry) => entry.target !== container)
    frame ??= requestAnimationFrame(resize)
  })
  function resetWidths(nextColumns = columns) {
    widest.clear()
    update(nextColumns)
  }

  // Widths kept from a fallback font would otherwise outlive the web font that replaces it.
  const onFontsLoaded = () => resetWidths()
  const fonts = keepWidest ? measureElement.ownerDocument.fonts : undefined
  function disconnect() {
    cancelPending()
    observer.disconnect()
    observedCells.clear()
    fonts?.removeEventListener("loadingdone", onFontsLoaded)
  }

  try {
    update()
    observer.observe(container)
    observer.observe(measureElement)
    fonts?.addEventListener("loadingdone", onFontsLoaded)
  } catch (error) {
    // The first onChange can throw before the caller gets a handle to disconnect.
    disconnect()
    throw error
  }
  return { update, resetWidths, disconnect }
}
