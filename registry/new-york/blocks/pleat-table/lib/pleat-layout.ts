export type PleatColumnRole = "pinned" | "title" | "required" | "optional"

export type MeasuredColumn = {
  id: string
  role: PleatColumnRole
  width: number
  priority?: number
}

export type PleatLayoutKind = "table" | "collapsed" | "stacked"

export type PleatLayout = {
  kind: PleatLayoutKind
  hiddenColumnIds: string[]
  columnWidths: Record<string, number>
  expanderWidth: number
}

export type PleatLayoutInput = {
  availableWidth: number
  columns: MeasuredColumn[]
  titleMinWidth: number
  expanderWidth: number
}

export const INITIAL_LAYOUT: PleatLayout = {
  kind: "table",
  hiddenColumnIds: [],
  columnWidths: {},
  expanderWidth: 0,
}

// Wider than a classic scrollbar, so a layout change that toggles the page scrollbar can't flip back.
const UPGRADE_SLACK = 20

const STACKED_LEVEL = -1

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

// Level = optional columns kept: STACKED_LEVEL, then collapsed counts, then optional.length for table.
function widestLevelThatFits(
  availableWidth: number,
  alwaysShownWidth: number,
  optional: MeasuredColumn[],
  expanderWidth: number
) {
  if (alwaysShownWidth + totalWidth(optional) <= availableWidth) return optional.length
  const budget = availableWidth - expanderWidth
  if (alwaysShownWidth > budget) return STACKED_LEVEL

  let usedWidth = alwaysShownWidth
  let keptCount = 0
  for (const column of optional) {
    if (usedWidth + column.width > budget) break
    usedWidth += column.width
    keptCount++
  }
  return keptCount
}

function levelOf(layout: PleatLayout, optionalCount: number) {
  if (layout.kind === "stacked") return STACKED_LEVEL
  if (layout.kind === "table") return optionalCount
  return Math.max(0, optionalCount - layout.hiddenColumnIds.length)
}

export function computePleatLayout(
  { availableWidth, columns, titleMinWidth, expanderWidth }: PleatLayoutInput,
  current: PleatLayout = INITIAL_LAYOUT
): PleatLayout {
  const withRole = (role: PleatColumnRole) => columns.filter((column) => column.role === role)
  const columnWidths = Object.fromEntries(
    columns.filter((column) => column.role !== "title").map((column) => [column.id, column.width])
  )
  const optional = byKeepOrder(withRole("optional"))
  const titleReserve = Math.min(titleMinWidth, totalWidth(withRole("title")))
  const alwaysShownWidth =
    totalWidth(withRole("pinned")) + titleReserve + totalWidth(withRole("required"))
  const fitsAt = (width: number) =>
    widestLevelThatFits(width, alwaysShownWidth, optional, expanderWidth)

  const currentLevel = levelOf(current, optional.length)
  const strictLevel = fitsAt(availableWidth)
  const level =
    strictLevel <= currentLevel
      ? strictLevel
      : Math.max(currentLevel, fitsAt(availableWidth - UPGRADE_SLACK))

  if (level === optional.length) {
    return { kind: "table", hiddenColumnIds: [], columnWidths, expanderWidth }
  }
  return {
    kind: level === STACKED_LEVEL ? "stacked" : "collapsed",
    hiddenColumnIds: optional.slice(Math.max(level, 0)).map((column) => column.id),
    columnWidths,
    expanderWidth,
  }
}

export function isSameLayout(a: PleatLayout, b: PleatLayout) {
  return (
    a.kind === b.kind &&
    a.expanderWidth === b.expanderWidth &&
    a.hiddenColumnIds.join("\0") === b.hiddenColumnIds.join("\0") &&
    JSON.stringify(a.columnWidths) === JSON.stringify(b.columnWidths)
  )
}
