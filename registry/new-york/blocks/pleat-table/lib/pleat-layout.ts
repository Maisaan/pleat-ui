export type PleatColumnRole = PleatColumn["role"]

export type PleatColumn = {
  id: string
  width?: number
  minWidth?: number
  priority?: number
} & ({ role: "pinned"; side?: "start" | "end" } | { role: "title" | "required" | "optional" | "details" })

export type MeasuredColumn = PleatColumn & { width: number }

export type PleatLayoutKind = "table" | "collapsed" | "stacked"

export type PleatLayout = {
  kind: PleatLayoutKind
  columns: readonly MeasuredColumn[]
  hiddenColumnIds: string[]
  columnWidths: Record<string, number>
  expanderWidth: number
  edgeInsets: EdgeInsets
}

export type EdgeInsets = { start: number; end: number }

export type PleatLayoutInput = {
  availableWidth: number
  columns: readonly MeasuredColumn[]
  titleMinWidth?: number
  expanderWidth: number
  columnGap?: number
  edgeInsets?: EdgeInsets
}

const NO_INSETS: EdgeInsets = { start: 0, end: 0 }

export const INITIAL_LAYOUT: PleatLayout = {
  kind: "table",
  columns: [],
  hiddenColumnIds: [],
  columnWidths: {},
  expanderWidth: 0,
  edgeInsets: NO_INSETS,
}

// Wider than a classic scrollbar, so a layout change that toggles the page scrollbar can't flip back.
const UPGRADE_SLACK = 20

const STACKED_LEVEL = -1

const totalWidth = (columns: readonly MeasuredColumn[]) => columns.reduce((sum, column) => sum + column.width, 0)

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

function levelOf(layout: PleatLayout, optional: MeasuredColumn[]) {
  if (layout.kind === "stacked") return STACKED_LEVEL
  if (layout.kind === "table") return optional.length
  const hidden = new Set(layout.hiddenColumnIds)
  return optional.filter((column) => !hidden.has(column.id)).length
}

export function computePleatLayout(
  { availableWidth, columns, titleMinWidth, expanderWidth, columnGap = 0, edgeInsets = NO_INSETS }: PleatLayoutInput,
  current: PleatLayout = INITIAL_LAYOUT
): PleatLayout {
  const widths = new Map<string, number>()
  const optional: MeasuredColumn[] = []
  const ids = new Set<string>()
  let title: MeasuredColumn | undefined
  let alwaysShownWidth = 0
  let hasDetailsColumn = false
  for (const column of columns) {
    if (ids.has(column.id)) {
      throw new Error(`Pleat requires unique column IDs. Duplicate ID "${column.id}".`)
    }
    ids.add(column.id)
    if (column.role === "details") {
      hasDetailsColumn = true
    } else if (column.role === "title") {
      if (title) throw new Error("Pleat requires exactly one title column.")
      title = column
      alwaysShownWidth += Math.min(titleMinWidth ?? column.minWidth ?? 180, column.width) + columnGap
    } else {
      widths.set(column.id, column.width)
      if (column.role === "optional") optional.push({ ...column, width: column.width + columnGap })
      else alwaysShownWidth += column.width + columnGap
    }
  }
  if (!title && columns.length) throw new Error("Pleat requires exactly one title column.")
  const columnWidths = Object.fromEntries(widths)
  // Stable sort keeps the caller's order for equal priorities.
  optional.sort((a, b) => (a.priority ?? Infinity) - (b.priority ?? Infinity))
  // Separated borders add a gap before every column and one after the last.
  const spacedExpanderWidth = expanderWidth + columnGap
  // Whatever columns are shown, one cell sits at each edge and takes that edge's inset.
  const edgeWidth = columnGap + edgeInsets.start + edgeInsets.end
  // A details column keeps the expander shown even when every optional column fits.
  const fitsAt = (width: number) =>
    hasDetailsColumn
      ? widestLevelThatFits(width - edgeWidth, alwaysShownWidth + spacedExpanderWidth, optional, 0)
      : widestLevelThatFits(width - edgeWidth, alwaysShownWidth, optional, spacedExpanderWidth)

  const currentLevel = levelOf(current, optional)
  const strictLevel = fitsAt(availableWidth)
  const level =
    strictLevel <= currentLevel ? strictLevel : Math.max(currentLevel, fitsAt(availableWidth - UPGRADE_SLACK))

  if (level === optional.length) {
    return { kind: "table", hiddenColumnIds: [], columns, columnWidths, expanderWidth, edgeInsets }
  }
  return {
    kind: level === STACKED_LEVEL ? "stacked" : "collapsed",
    hiddenColumnIds: optional.slice(Math.max(level, 0)).map((column) => column.id),
    columns,
    columnWidths,
    expanderWidth,
    edgeInsets,
  }
}

export function isSameLayout(a: PleatLayout, b: PleatLayout) {
  return (
    a.kind === b.kind &&
    a.expanderWidth === b.expanderWidth &&
    a.edgeInsets.start === b.edgeInsets.start &&
    a.edgeInsets.end === b.edgeInsets.end &&
    a.hiddenColumnIds.length === b.hiddenColumnIds.length &&
    a.hiddenColumnIds.every((id, index) => id === b.hiddenColumnIds[index]) &&
    a.columns.length === b.columns.length &&
    a.columns.every((column, index) => {
      const other = b.columns.at(index)
      return (
        other !== undefined &&
        column.id === other.id &&
        column.role === other.role &&
        column.width === other.width &&
        column.minWidth === other.minWidth &&
        column.priority === other.priority &&
        (column.role !== "pinned" || (other.role === "pinned" && column.side === other.side))
      )
    })
  )
}

// Preserve the caller's objects and display order within each group.
export function partitionPleatColumns<TColumn extends PleatColumn>({
  columns,
  layout,
}: {
  columns: readonly TColumn[]
  layout: PleatLayout
}) {
  const startColumns: TColumn[] = []
  const center: TColumn[] = []
  const endColumns: TColumn[] = []
  const details: TColumn[] = []
  const facts: TColumn[] = []
  const stacked = layout.kind === "stacked"
  const hidden = new Set(layout.hiddenColumnIds)
  for (const column of columns) {
    if (column.role === "details" || (column.role === "optional" && (stacked || hidden.has(column.id)))) {
      details.push(column)
    } else if (stacked && column.role === "required") facts.push(column)
    else if (column.role === "pinned") {
      if (column.side === "end") endColumns.push(column)
      else startColumns.push(column)
    } else center.push(column)
  }
  return {
    visible: stacked ? [...startColumns, ...center] : [...startColumns, ...center, ...endColumns],
    startColumns,
    details,
    facts,
    actions: stacked ? endColumns : [],
    hasExpanderColumn: !stacked && details.length > 0,
  }
}
