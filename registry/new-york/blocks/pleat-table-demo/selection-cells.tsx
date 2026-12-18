"use client"

import { memo } from "react"

import { Checkbox } from "@/registry/new-york/ui/checkbox"

const MIXED_CHECKBOX_CLASS =
  "aria-[checked=mixed]:border-primary aria-[checked=mixed]:bg-primary dark:aria-[checked=mixed]:bg-primary aria-[checked=mixed]:text-primary-foreground aria-[checked=mixed]:before:m-auto aria-[checked=mixed]:before:block aria-[checked=mixed]:before:h-0.5 aria-[checked=mixed]:before:w-2 aria-[checked=mixed]:before:rounded-full aria-[checked=mixed]:before:bg-current aria-[checked=mixed]:before:content-['']"

type PageSelection = {
  getIsAllPageRowsSelected: () => boolean
  getIsSomePageRowsSelected: () => boolean
  toggleAllPageRowsSelected: (value?: boolean) => void
}

type RowSelection = {
  getIsSelected: () => boolean
  getToggleSelectedHandler: () => (event: unknown) => void
}

export function SelectPageCheckbox({ table }: { table: PageSelection }) {
  const isAllSelected = table.getIsAllPageRowsSelected()
  const isPartlySelected = !isAllSelected && table.getIsSomePageRowsSelected()
  return (
    <Checkbox
      aria-label="Select all on this page"
      // Radix and Base UI take different props for the mixed state, but both pass aria-checked through.
      aria-checked={isPartlySelected ? "mixed" : isAllSelected}
      className={MIXED_CHECKBOX_CLASS}
      checked={isAllSelected}
      onCheckedChange={(checked) => table.toggleAllPageRowsSelected(checked === true)}
    />
  )
}

type RowCheckboxProps = { row: RowSelection; label: string }

export function SelectRowCheckbox({ row, label }: RowCheckboxProps) {
  // Read the live flag before comparing props. The row itself can stay the same across clicks.
  return <MemoRowCheckbox row={row} label={label} isSelected={row.getIsSelected()} />
}

const MemoRowCheckbox = memo(function RowCheckbox({
  row,
  label,
  isSelected,
}: RowCheckboxProps & { isSelected: boolean }) {
  return (
    <Checkbox
      aria-label={label}
      checked={isSelected}
      onClick={(event) => {
        // TanStack's handler reads the next value and Shift from the event, which adds Shift+click range selection.
        event.preventDefault()
        row.getToggleSelectedHandler()({ target: { checked: !isSelected }, shiftKey: event.shiftKey })
      }}
    />
  )
})
