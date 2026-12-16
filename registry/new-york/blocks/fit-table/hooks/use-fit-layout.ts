"use client"

import * as React from "react"

import {
  computeFitLayout,
  INITIAL_LAYOUT,
  isSameLayout,
  type FitLayout,
  type FitLayoutInput,
} from "@/registry/new-york/blocks/fit-table/lib/fit-layout"

const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? React.useEffect : React.useLayoutEffect

export function useFitLayout(
  containerRef: React.RefObject<HTMLElement | null>,
  measureRef: React.RefObject<HTMLElement | null>,
  readInput: (container: HTMLElement, measure: HTMLElement) => FitLayoutInput
): FitLayout {
  const [layout, setLayout] = React.useState<FitLayout>(INITIAL_LAYOUT)
  const updateRef = React.useRef<() => void>(() => {})

  // Runs after every render: new data or columns change the measured widths.
  useIsomorphicLayoutEffect(() => {
    updateRef.current = () => {
      const container = containerRef.current
      const measure = measureRef.current
      if (!container || !measure) return
      const input = readInput(container, measure)
      setLayout((current) => {
        const next = computeFitLayout(input, current)
        return isSameLayout(current, next) ? current : next
      })
    }
    updateRef.current()
  })

  useIsomorphicLayoutEffect(() => {
    const observer = new ResizeObserver(() => updateRef.current())
    if (containerRef.current) observer.observe(containerRef.current)
    if (measureRef.current) observer.observe(measureRef.current)
    return () => observer.disconnect()
  }, [containerRef, measureRef])

  return layout
}
