import type { Table } from "@tanstack/react-table"

import type { features, Issue } from "@/registry/new-york/blocks/pleat-table-demo/columns"
import {
  computePleatLayout,
  type MeasuredColumn,
  type PleatLayout,
  type PleatLayoutInput,
  type PleatLayoutKind,
} from "@/registry/new-york/blocks/pleat-table/lib/pleat-layout"

const DEFAULT_TITLE_MIN_WIDTH = 180

export type LayoutBand = {
  kind: PleatLayoutKind
  from: number
  to: number
  hiddenColumnIds: string[]
}

type MeasuredTable = Omit<PleatLayoutInput, "availableWidth">

// Rebuilds Pleat's layout input from its documented column rules, so the ruler can try every width.
export function measuredTable(
  table: Table<typeof features, Issue>,
  layout: PleatLayout,
  titleWidth: number | null
): MeasuredTable | null {
  if (titleWidth === null || Object.keys(layout.columnWidths).length === 0) return null
  const columns = (table.getHeaderGroups().at(-1)?.headers ?? []).map((header) => header.column)
  const titleColumn = columns.find((column) => !column.getIsPinned() && column.accessorFn)
  const measured = columns.map((column): MeasuredColumn => {
    const role = column.getIsPinned()
      ? "pinned"
      : column === titleColumn
        ? "title"
        : column.columnDef.enableHiding === false
          ? "required"
          : "optional"
    return {
      id: column.id,
      role,
      priority: column.columnDef.meta?.priority,
      width: role === "title" ? titleWidth : (layout.columnWidths[column.id] ?? 0),
    }
  })
  return {
    columns: measured,
    titleMinWidth: titleColumn?.columnDef.meta?.minWidth ?? DEFAULT_TITLE_MIN_WIDTH,
    expanderWidth: layout.expanderWidth,
  }
}

export function layoutBands(measured: MeasuredTable, maxWidth: number) {
  const bands: LayoutBand[] = []
  for (let width = 0; width <= maxWidth; width++) {
    const { kind, hiddenColumnIds } = computePleatLayout({ ...measured, availableWidth: width })
    const current = bands.at(-1)
    if (current && current.kind === kind && current.hiddenColumnIds.join() === hiddenColumnIds.join()) {
      current.to = width
    } else {
      bands.push({ kind, from: width, to: width, hiddenColumnIds })
    }
  }
  return bands
}
