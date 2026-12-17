"use client"

import * as React from "react"
import { Monitor, RotateCcw, SlidersHorizontal, Smartphone, Tablet } from "lucide-react"

import { Button } from "@/registry/new-york/ui/button"

const WIDTH_PRESETS = [
  { label: "Phone", width: 320, icon: Smartphone },
  { label: "Tablet", width: 640, icon: Tablet },
  { label: "Full width", width: null, icon: Monitor },
]

export function ResizableFrame({
  onReset,
  settings,
  status,
  children,
}: {
  onReset: () => void
  settings: React.ReactNode
  status: React.ReactNode
  children: React.ReactNode
}) {
  const [width, setWidth] = React.useState<number | null>(null)
  const [showSettings, setShowSettings] = React.useState(false)
  const frame = React.useRef<HTMLDivElement>(null)
  const [available, setAvailable] = React.useState(0)

  React.useEffect(() => {
    const element = frame.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => setAvailable(Math.floor(entry.contentRect.width)))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const actualWidth = Math.min(width ?? available, available)
  const minimum = Math.min(240, available)

  return (
    <section aria-label="Table demo" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 sm:gap-x-5">
        <div role="group" aria-label="Width presets" className="bg-muted flex rounded-lg p-1">
          {WIDTH_PRESETS.map(({ label, width: preset, icon: Icon }) => (
            <Button
              key={label}
              variant="ghost"
              size="sm"
              aria-label={label}
              title={label}
              aria-pressed={preset === null ? actualWidth === available : actualWidth === preset}
              disabled={preset !== null && preset >= available}
              className="text-muted-foreground aria-pressed:bg-background aria-pressed:text-foreground active:bg-background/60 aria-pressed:shadow-sm max-sm:size-11 disabled:hidden"
              onClick={() => setWidth(preset)}
            >
              <Icon /> <span className="max-sm:hidden">{label}</span>
            </Button>
          ))}
        </div>
        <label className="order-last flex basis-full items-center gap-3 text-sm md:order-none md:min-w-44 md:max-w-sm md:flex-1">
          <span className="sr-only">Table width</span>
          <input
            type="range"
            min={minimum}
            max={available}
            value={actualWidth}
            aria-valuetext={`${actualWidth} pixels`}
            disabled={available <= minimum}
            onChange={(event) => setWidth(event.target.valueAsNumber === available ? null : event.target.valueAsNumber)}
            className="accent-primary h-11 min-w-0 flex-1 cursor-ew-resize"
          />
          <span className="w-16 text-right font-mono text-xs tabular-nums">{available > 0 && `${actualWidth} px`}</span>
        </label>
        <div className="ms-auto flex items-center gap-1">
          <Button
            variant="outline"
            aria-expanded={showSettings}
            aria-controls="demo-settings"
            className="active:bg-muted max-sm:h-11"
            onClick={() => setShowSettings(!showSettings)}
          >
            <SlidersHorizontal /> Settings
          </Button>
          <Button
            variant="ghost"
            aria-label="Reset"
            title="Reset demo"
            className="text-muted-foreground active:bg-muted max-sm:size-11"
            onClick={() => {
              setWidth(null)
              onReset()
            }}
          >
            <RotateCcw /> <span className="max-sm:hidden">Reset</span>
          </Button>
        </div>
      </div>
      <div id="demo-settings" hidden={!showSettings} className="rounded-xl border p-4 text-sm sm:p-5">
        {settings}
      </div>
      <div ref={frame} className="bg-muted/40 rounded-xl border p-2 sm:p-5">
        <div className="mx-auto flex max-w-full flex-col gap-4" style={{ width: width ?? "100%" }}>
          {children}
        </div>
      </div>
      <p role="status" className="text-muted-foreground min-h-5 text-sm">{status}</p>
    </section>
  )
}
