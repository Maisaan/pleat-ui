"use client"

import * as React from "react"

import { Button } from "@/registry/new-york/ui/button"

const WIDTH_PRESETS = [
  { label: "Phone", width: 320 },
  { label: "Tablet", width: 560 },
  { label: "Full", width: null },
] as const

function useElementWidth<T extends HTMLElement>() {
  const ref = React.useRef<T>(null)
  const [width, setWidth] = React.useState<number | null>(null)

  React.useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return [ref, width] as const
}

export function ResizableFrame({
  controls,
  status,
  children,
}: {
  controls?: React.ReactNode
  status?: React.ReactNode
  children: React.ReactNode
}) {
  const [presetWidth, setPresetWidth] = React.useState<number | null>(null)
  const [frameRef, frameWidth] = useElementWidth<HTMLDivElement>()

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {controls}
        <span className="flex-1" />
        {WIDTH_PRESETS.map((preset) => (
          <Button
            key={preset.label}
            variant={presetWidth === preset.width ? "secondary" : "outline"}
            size="sm"
            onClick={() => setPresetWidth(preset.width)}
          >
            {preset.label}
          </Button>
        ))}
      </div>
      <div className="rounded-lg border border-dashed p-3">
        <div
          ref={frameRef}
          className="max-w-full min-w-60 resize-x overflow-hidden"
          style={{ width: presetWidth ?? "100%" }}
        >
          {children}
        </div>
      </div>
      <div className="text-muted-foreground flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs">
        {status}
        <p>
          {frameWidth !== null && <span className="font-mono tabular-nums">{frameWidth}px · </span>}
          Drag the bottom-right corner to resize.
        </p>
      </div>
    </div>
  )
}
