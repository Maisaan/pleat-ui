export type FitColumnRole = "pinned" | "title" | "required" | "optional"

export type MeasuredColumn = {
  id: string
  role: FitColumnRole
  width: number
  priority?: number
}

export type FitLayoutKind = "table" | "collapsed" | "stacked"

export type FitLayout = {
  kind: FitLayoutKind
  hiddenColumnIds: string[]
  columnWidths: Record<string, number>
}

export type FitLayoutInput = {
  availableWidth: number
  columns: MeasuredColumn[]
  titleMinWidth: number
  expanderWidth: number
}

export const INITIAL_LAYOUT: FitLayout = { kind: "table", hiddenColumnIds: [], columnWidths: {} }

const totalWidth = (columns: MeasuredColumn[]) =>
  columns.reduce((sum, column) => sum + column.width, 0)

function byKeepOrder(columns: MeasuredColumn[]) {
  return columns
    .map((column, index) => ({ column, index }))
    .sort(
      (a, b) =>
        (a.column.priority ?? Number.MAX_SAFE_INTEGER) -
          (b.column.priority ?? Number.MAX_SAFE_INTEGER) || a.index - b.index
    )
    .map(({ column }) => column)
}

export function computeFitLayout({
  availableWidth,
  columns,
  titleMinWidth,
  expanderWidth,
}: FitLayoutInput): FitLayout {
  const withRole = (role: FitColumnRole) => columns.filter((column) => column.role === role)
  const columnWidths = Object.fromEntries(
    columns.filter((column) => column.role !== "title").map((column) => [column.id, column.width])
  )
  const optional = byKeepOrder(withRole("optional"))
  const alwaysShownWidth =
    totalWidth(withRole("pinned")) + titleMinWidth + totalWidth(withRole("required"))

  if (alwaysShownWidth + totalWidth(optional) <= availableWidth) {
    return { kind: "table", hiddenColumnIds: [], columnWidths }
  }

  const budget = availableWidth - expanderWidth
  if (alwaysShownWidth > budget) {
    return { kind: "stacked", hiddenColumnIds: optional.map((column) => column.id), columnWidths }
  }

  let usedWidth = alwaysShownWidth
  let keptCount = 0
  for (const column of optional) {
    if (usedWidth + column.width > budget) break
    usedWidth += column.width
    keptCount++
  }

  return {
    kind: "collapsed",
    hiddenColumnIds: optional.slice(keptCount).map((column) => column.id),
    columnWidths,
  }
}

export function isSameLayout(a: FitLayout, b: FitLayout) {
  return (
    a.kind === b.kind &&
    a.hiddenColumnIds.join("\0") === b.hiddenColumnIds.join("\0") &&
    JSON.stringify(a.columnWidths) === JSON.stringify(b.columnWidths)
  )
}
