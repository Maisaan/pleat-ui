"use client"

import * as React from "react"

import {
  computePleatLayout,
  INITIAL_LAYOUT,
  isSameLayout,
  type PleatLayout,
  type PleatLayoutInput,
} from "@/registry/new-york/blocks/pleat-table/lib/pleat-layout"

const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? React.useEffect : React.useLayoutEffect

export function usePleatLayout(
  containerRef: React.RefObject<HTMLElement | null>,
  measureElement: HTMLElement | null,
  readInput: (container: HTMLElement, measure: HTMLElement) => PleatLayoutInput
): PleatLayout {
  const [layout, setLayout] = React.useState<PleatLayout>(INITIAL_LAYOUT)
  const updateRef = React.useRef<() => void>(() => {})

  // Runs after every render: new data or columns change the measured widths.
  useIsomorphicLayoutEffect(() => {
    updateRef.current = () => {
      const container = containerRef.current
      if (!container || !measureElement) return
      const input = readInput(container, measureElement)
      setLayout((current) => {
        const next = computePleatLayout(input, current)
        return isSameLayout(current, next) ? current : next
      })
    }
    updateRef.current()
  })

  useIsomorphicLayoutEffect(() => {
    const observer = new ResizeObserver(() => updateRef.current())
    if (containerRef.current) observer.observe(containerRef.current)
    if (measureElement) observer.observe(measureElement)
    return () => observer.disconnect()
  }, [containerRef, measureElement])

  return layout
}
