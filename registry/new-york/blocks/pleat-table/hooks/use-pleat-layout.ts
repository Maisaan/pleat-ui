"use client"

import * as React from "react"

import { observePleatLayout } from "@/registry/new-york/blocks/pleat-table/lib/pleat-dom"
import { INITIAL_LAYOUT, type PleatColumn } from "@/registry/new-york/blocks/pleat-table/lib/pleat-layout"

const useIsomorphicLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect

export function usePleatLayout({
  container,
  measureElement,
  columns,
  data,
  widthsKey,
}: {
  container: HTMLElement | null
  measureElement: HTMLElement | null
  columns: readonly PleatColumn[]
  data?: readonly unknown[]
  widthsKey?: unknown
}) {
  const [layout, setLayout] = React.useState(INITIAL_LAYOUT)
  const observer = React.useRef<ReturnType<typeof observePleatLayout> | null>(null)
  const keepWidest = widthsKey !== undefined
  const measuredWidthsKey = React.useRef(widthsKey)

  useIsomorphicLayoutEffect(
    () => () => {
      observer.current?.disconnect()
      observer.current = null
    },
    [container, measureElement, keepWidest]
  )

  // Data can redistribute column widths without resizing the full measurement table.
  useIsomorphicLayoutEffect(() => {
    if (!container || !measureElement) return
    const isNewDataset = !Object.is(measuredWidthsKey.current, widthsKey)
    measuredWidthsKey.current = widthsKey
    if (!observer.current) {
      observer.current = observePleatLayout({ container, measureElement, columns, keepWidest, onChange: setLayout })
    } else if (isNewDataset) {
      observer.current.resetWidths(columns)
    } else {
      observer.current.update(columns)
    }
  }, [container, measureElement, columns, data, keepWidest, widthsKey])

  return layout
}
