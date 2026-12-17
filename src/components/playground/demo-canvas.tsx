import * as React from "react"
import { Monitor, Smartphone, Tablet } from "lucide-react"

import { cn } from "@/lib/utils"
import { HANDLE_ROOM, ResizeHandle, minFrameWidth, useElementWidth } from "@/components/resize-handle"
import { SegmentedControl } from "@/components/segmented-control"
import { layoutBands, type LayoutBand } from "@/components/playground/layout-bands"
import type { PleatLayout, PleatLayoutKind } from "@/registry/new-york/blocks/pleat-table/lib/pleat-layout"

const FULL_WIDTH = "full"
const LABEL_FLIP_RATIO = 0.85

const WIDTH_PRESETS = [
  { value: FULL_WIDTH, width: Infinity, label: <><Monitor /><span className="max-sm:sr-only">Full width</span></> },
  { value: 640, width: 640, label: <><Tablet /><span className="max-sm:sr-only">Tablet</span></> },
  { value: 320, width: 320, label: <><Smartphone /><span className="max-sm:sr-only">Phone</span></> },
] as const

export const KIND_STYLE: Record<PleatLayoutKind, string> = {
  stacked: "bg-violet-500/20 dark:bg-violet-400/25",
  collapsed: "bg-sky-500/20 dark:bg-sky-400/25",
  table: "bg-emerald-500/20 dark:bg-emerald-400/25",
}

function tickStep(maxWidth: number) {
  return maxWidth > 900 ? 200 : maxWidth > 450 ? 100 : 50
}

function mergeByKind(bands: LayoutBand[]) {
  const groups: { kind: PleatLayoutKind; from: number; to: number }[] = []
  for (const { kind, from, to } of bands) {
    const last = groups.at(-1)
    if (last?.kind === kind) last.to = to
    else groups.push({ kind, from, to })
  }
  return groups
}

function describeBands(bands: LayoutBand[]) {
  return mergeByKind(bands)
    .map(({ kind, from, to }) => `${kind} from ${from} to ${to} pixels`)
    .join(", ")
}

function WidthRuler({
  bands,
  maxWidth,
  minWidth,
  width,
  onWidthSelect,
}: {
  bands: LayoutBand[] | null
  maxWidth: number
  minWidth: number
  width: number
  onWidthSelect: (width: number) => void
}) {
  const percent = (value: number) => `${(value / maxWidth) * 100}%`
  const step = tickStep(maxWidth)
  const ticks = Array.from({ length: Math.floor(maxWidth / step) + 1 }, (_, index) => index * step)

  return (
    <div className="relative h-12 select-none" style={{ width: maxWidth }}>
      <div
        role="img"
        aria-label={bands ? `Layouts by table width: ${describeBands(bands)}` : "Measuring layouts"}
        className="bg-muted relative h-6 overflow-hidden rounded-md"
      >
        {bands &&
          mergeByKind(bands).map((group) => (
            <div
              key={group.from}
              className={cn("absolute inset-y-0 flex items-center overflow-hidden px-2 text-xs font-medium", KIND_STYLE[group.kind])}
              style={{ left: percent(group.from), width: percent(group.to - group.from + 1) }}
            >
              <span className="truncate">{group.kind}</span>
            </div>
          ))}
        {bands?.slice(1).map((band) => (
          <span key={band.from} className="bg-background absolute inset-y-0 w-0.5" style={{ left: percent(band.from) }} />
        ))}
      </div>
      {bands?.map((band) => {
        if (band.to < minWidth) return null
        const folded = band.hiddenColumnIds.join(", ") || "none"
        return (
          <button
            key={band.from}
            type="button"
            title={`${band.kind}, ${band.from}–${band.to} px. In row details: ${folded}`}
            aria-label={`Set table width to ${band.to} pixels, ${band.kind} layout with ${folded} in row details`}
            className="hover:bg-foreground/10 focus-visible:ring-ring/50 absolute top-0 h-6 cursor-pointer rounded-sm outline-none transition-colors focus-visible:ring-[3px]"
            style={{ left: percent(band.from), width: percent(band.to - band.from + 1) }}
            onClick={() => onWidthSelect(band.to)}
          />
        )
      })}
      {ticks.map((tick) => (
        <span
          key={tick}
          aria-hidden="true"
          className="text-muted-foreground absolute top-7 -translate-x-1/2 font-mono text-[10px] tabular-nums first:translate-x-0"
          style={{ left: percent(tick) }}
        >
          {tick}
        </span>
      ))}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-1 bottom-5 w-0 border-l-2 border-dashed border-foreground/60"
        style={{ left: percent(width) }}
      >
        <span
          className={cn(
            "bg-foreground text-background absolute -top-0.5 rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums",
            width > maxWidth * LABEL_FLIP_RATIO ? "right-1" : "left-1.5"
          )}
        >
          {width}
        </span>
      </span>
    </div>
  )
}

export function DemoCanvas({
  toolbarEnd,
  status,
  children,
}: {
  toolbarEnd: React.ReactNode
  status: (layout: PleatLayout | null, events: number) => React.ReactNode
  children: (onLayoutChange: (layout: PleatLayout) => void) => React.ReactNode
}) {
  // Updating the ruler and status should never feed another render back into the table.
  const [layout, setLayout] = React.useState<PleatLayout | null>(null)
  const [events, setEvents] = React.useState(0)
  const content = React.useMemo(() => children((next) => {
    setLayout(next)
    setEvents((count) => count + 1)
  }), [children])
  const [width, setWidth] = React.useState<number | null>(null)
  const [stageRef, stageWidth] = useElementWidth<HTMLDivElement>()
  const frameRef = React.useRef<HTMLDivElement>(null)
  const maxWidth = Math.max(0, stageWidth - HANDLE_ROOM)
  const frameWidth = Math.min(width ?? maxWidth, maxWidth)
  const bands = React.useMemo(
    () => layout?.columns.length && maxWidth > 0 ? layoutBands(layout, maxWidth) : null,
    [layout, maxWidth]
  )
  const presets = WIDTH_PRESETS.filter((preset) => preset.width < maxWidth || preset.value === FULL_WIDTH)

  return (
    <section
      aria-label="Table demo"
      className="bg-muted/40 flex min-w-0 flex-col bg-[radial-gradient(var(--color-border)_1px,transparent_1px)] bg-size-[18px_18px] lg:min-h-0"
    >
      <div className="flex flex-wrap items-center gap-3 px-4 pt-4 sm:px-7">
        <SegmentedControl
          label="Width presets"
          value={width === null ? FULL_WIDTH : width}
          options={presets}
          onChange={(value) => setWidth(value === FULL_WIDTH ? null : value)}
        />
        <div className="ms-auto">{toolbarEnd}</div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pt-5 pb-8 sm:px-7">
        <div ref={stageRef}>
          {maxWidth > 0 && (
            <WidthRuler
              bands={bands}
              maxWidth={maxWidth}
              minWidth={minFrameWidth(maxWidth)}
              width={frameWidth}
              onWidthSelect={(next) => setWidth(next >= maxWidth ? null : next)}
            />
          )}
        </div>
        <div ref={frameRef} className="relative flex flex-col gap-4" style={{ width: frameWidth || "100%" }}>
          {content}
          {maxWidth > 0 && (
            <ResizeHandle width={frameWidth} maxWidth={maxWidth} frameRef={frameRef} onWidthChange={setWidth} />
          )}
        </div>
      </div>
      <div className="bg-background flex min-h-10 flex-wrap items-center gap-x-3 gap-y-1 border-t px-4 py-2 text-sm sm:px-5">
        {status(layout, events)}
      </div>
    </section>
  )
}
