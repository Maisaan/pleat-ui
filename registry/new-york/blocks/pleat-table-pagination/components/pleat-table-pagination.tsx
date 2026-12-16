"use client"
// TanStack Table updates its instance in place, so React Compiler memoization would render stale state.
"use no memo"

import * as React from "react"
import {
  Subscribe,
  type RowData,
  type rowPaginationFeature,
  type Table,
  type TableFeatures,
} from "@tanstack/react-table"
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/registry/new-york/ui/button"
import { NativeSelect, NativeSelectOption } from "@/registry/new-york/ui/native-select"

type PaginatedFeatures = TableFeatures & { rowPaginationFeature: typeof rowPaginationFeature }
type PaginationInstance = Table<{ rowPaginationFeature: typeof rowPaginationFeature }, RowData>

const DEFAULT_PAGE_SIZES = [10, 20, 50]
const PAGE_BUTTON_ICON_CLASS = "rtl:-scale-x-100"

type PleatTablePaginationProps<TFeatures extends PaginatedFeatures, TData extends RowData> = Omit<
  React.ComponentProps<"nav">,
  "children"
> & {
  table: Table<TFeatures, TData>
  pageSizes?: number[]
}

function PleatTablePagination<TFeatures extends PaginatedFeatures, TData extends RowData>({
  table,
  ...props
}: PleatTablePaginationProps<TFeatures, TData>) {
  // Feature methods don't resolve on a generic TFeatures, so narrow to the one feature this bar uses.
  const paginationTable = table as unknown as PaginationInstance
  return (
    <Subscribe source={paginationTable.store}>
      {() => <PleatTablePaginationBar table={paginationTable} {...props} />}
    </Subscribe>
  )
}

function PleatTablePaginationBar({
  table,
  pageSizes = DEFAULT_PAGE_SIZES,
  className,
  ...props
}: Omit<React.ComponentProps<"nav">, "children"> & {
  table: PaginationInstance
  pageSizes?: number[]
}) {
  const { pageIndex, pageSize } = table.store.state.pagination
  const pageCount = Math.max(1, table.getPageCount())

  return (
    <nav
      data-slot="pleat-table-pagination"
      aria-label="Pagination"
      className={cn("@container", className)}
      {...props}
    >
      <div className="flex items-center justify-between gap-2">
        <label className="text-muted-foreground hidden items-center gap-2 text-sm @md:flex">
          <span className="hidden whitespace-nowrap @lg:inline">Rows per page</span>
          <NativeSelect
            size="sm"
            aria-label="Rows per page"
            value={pageSize}
            onChange={(event) => table.setPageSize(Number(event.target.value))}
          >
            {pageSizes.map((size) => (
              <NativeSelectOption key={size} value={size}>
                {size}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </label>
        <div className="ms-auto flex items-center gap-1">
          <span aria-live="polite" className="px-2 text-sm whitespace-nowrap tabular-nums">
            Page {pageIndex + 1} of {pageCount}
          </span>
          <PageButton
            label="First page"
            className="hidden @xs:inline-flex"
            canMove={table.getCanPreviousPage()}
            onMove={() => table.firstPage()}
          >
            <ChevronsLeft className={PAGE_BUTTON_ICON_CLASS} />
          </PageButton>
          <PageButton
            label="Previous page"
            canMove={table.getCanPreviousPage()}
            onMove={() => table.previousPage()}
          >
            <ChevronLeft className={PAGE_BUTTON_ICON_CLASS} />
          </PageButton>
          <PageButton label="Next page" canMove={table.getCanNextPage()} onMove={() => table.nextPage()}>
            <ChevronRight className={PAGE_BUTTON_ICON_CLASS} />
          </PageButton>
          <PageButton
            label="Last page"
            className="hidden @xs:inline-flex"
            canMove={table.getCanNextPage()}
            onMove={() => table.lastPage()}
          >
            <ChevronsRight className={PAGE_BUTTON_ICON_CLASS} />
          </PageButton>
        </div>
      </div>
    </nav>
  )
}

function PageButton({
  label,
  canMove,
  onMove,
  className,
  children,
}: {
  label: string
  canMove: boolean
  onMove: () => void
  className?: string
  children: React.ReactNode
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      // aria-disabled rather than disabled, so focus stays on the button after reaching the last page.
      aria-disabled={!canMove || undefined}
      aria-label={label}
      className={cn("size-8 aria-disabled:cursor-not-allowed aria-disabled:opacity-50", className)}
      onClick={() => {
        if (canMove) onMove()
      }}
    >
      {children}
    </Button>
  )
}

export { PleatTablePagination }
