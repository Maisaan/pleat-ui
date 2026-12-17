import {
  computePleatLayout,
  isSameLayout,
  type MeasuredColumn,
  type PleatColumn,
  type PleatLayout,
} from "./pleat-layout"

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
  for (const tag of ["th", "td"]) {
    const copy = measureElement.querySelector<HTMLElement>(`${tag}[data-pleat-column]`)
    const id = copy?.dataset.pleatColumn
    if (!copy || id === undefined) continue
    const visible = container.querySelector<HTMLElement>(`${tag}[data-pleat-column="${CSS.escape(id)}"]`)
    if (!visible || measureElement.contains(visible)) continue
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
    const layout = computePleatLayout(
      {
        availableWidth,
        columnGap,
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
