"use client"

import { memo } from "react"

import { Checkbox } from "@/registry/new-york/ui/checkbox"

const INDETERMINATE_CHECKBOX_CLASS =
  "data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary dark:data-[state=indeterminate]:bg-primary data-[state=indeterminate]:text-primary-foreground [&[data-state=indeterminate]_svg]:hidden data-[state=indeterminate]:after:mx-auto data-[state=indeterminate]:after:block data-[state=indeterminate]:after:h-0.5 data-[state=indeterminate]:after:w-2 data-[state=indeterminate]:after:rounded-full data-[state=indeterminate]:after:bg-current data-[state=indeterminate]:after:content-['']"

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
  return (
    <Checkbox
      aria-label="Select all on this page"
      className={INDETERMINATE_CHECKBOX_CLASS}
      checked={isAllSelected || (table.getIsSomePageRowsSelected() && "indeterminate")}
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
