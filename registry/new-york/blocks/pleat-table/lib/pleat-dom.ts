import {
  computePleatLayout,
  isSameLayout,
  type MeasuredColumn,
  type PleatColumn,
  type PleatLayout,
} from "./pleat-layout"

// Measure an unconstrained copy so folding a column never changes its natural width.
export function observePleatLayout({
  container,
  measureElement,
  columns,
  onChange,
}: {
  container: HTMLElement
  measureElement: HTMLElement
  columns: readonly PleatColumn[]
  onChange: (layout: PleatLayout) => void
}) {
  let current: PleatLayout | undefined
  let lastWidth = 0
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

    lastWidth = availableWidth
    const layout = computePleatLayout({
      availableWidth,
      expanderWidth: widthOf("[data-pleat-expander]"),
      // Keep renderer callbacks and framework objects out of the layout snapshot.
      columns: columns.map((column): MeasuredColumn => ({
        id: column.id,
        ...(column.role === "pinned" ? { role: "pinned", side: column.side } : { role: column.role }),
        priority: column.priority,
        minWidth: column.minWidth,
        width: column.width ?? widthOf(`[data-pleat-column="${CSS.escape(column.id)}"]`),
      })),
    }, current)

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
    const { columns, expanderWidth } = current
    applyLayout(computePleatLayout({ availableWidth, columns, expanderWidth }, current))
  }

  const observer = new ResizeObserver((entries) => {
    // A synchronous renderer can change the observed height. Run outside the observer delivery loop.
    needsMeasurement ||= entries.some((entry) => entry.target !== container)
    frame ??= requestAnimationFrame(resize)
  })
  update()
  observer.observe(container)
  observer.observe(measureElement)
  return {
    update,
    disconnect() {
      cancelPending()
      observer.disconnect()
      observedCells.clear()
    },
  }
}
