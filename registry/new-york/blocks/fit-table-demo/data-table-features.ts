import {
  columnPinningFeature,
  columnVisibilityFeature,
  createSortedRowModel,
  rowSelectionFeature,
  rowSortingFeature,
  tableFeatures,
} from "@tanstack/react-table"

import type { FitColumnMeta } from "@/registry/new-york/blocks/fit-table/components/fit-table"

export const features = tableFeatures({
  columnPinningFeature,
  columnVisibilityFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  columnMeta: {} as FitColumnMeta,
})

export type DataTableFeatures = typeof features
