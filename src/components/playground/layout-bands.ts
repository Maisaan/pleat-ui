import {
  computePleatLayout,
  type PleatLayout,
  type PleatLayoutKind,
} from "@/registry/new-york/blocks/pleat-table/lib/pleat-layout"

export type LayoutBand = {
  kind: PleatLayoutKind
  from: number
  to: number
  hiddenColumnIds: string[]
}

export function layoutBands({ columns, expanderWidth }: PleatLayout, maxWidth: number) {
  const bands: LayoutBand[] = []
  const layoutAt = (availableWidth: number) =>
    computePleatLayout({ columns, expanderWidth, availableWidth })

  let from = 0
  while (from <= maxWidth) {
    const { kind, hiddenColumnIds } = layoutAt(from)
    // With fixed priorities, increasing width can only restore more columns.
    // Find the last pixel in this band without computing every intermediate layout.
    let to = from
    let high = Math.floor(maxWidth)
    while (to < high) {
      const mid = Math.ceil((to + high) / 2)
      const next = layoutAt(mid)
      if (next.kind === kind && next.hiddenColumnIds.length === hiddenColumnIds.length) to = mid
      else high = mid - 1
    }
    bands.push({ kind, from, to, hiddenColumnIds })
    from = to + 1
  }
  return bands
}
