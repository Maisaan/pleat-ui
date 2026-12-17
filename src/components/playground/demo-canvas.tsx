import * as React from "react"
import { Monitor, Smartphone, Tablet } from "lucide-react"

import { cn } from "@/lib/utils"
import {
  HANDLE_ROOM,
  ResizeHandle,
  WidthSlider,
  minFrameWidth,
  useElementSize,
  useElementWidth,
} from "@/components/resize-handle"
import { SegmentedControl } from "@/components/segmented-control"
import { fullTableWidth, layoutBands, type LayoutBand } from "@/components/playground/layout-bands"
import type { PleatLayout, PleatLayoutKind } from "@/registry/new-york/blocks/pleat-table/lib/pleat-layout"
import { Button } from "@/registry/new-york/ui/button"

const FULL_WIDTH = "full"
const LABEL_FLIP_RATIO = 0.85
// Below this stage width there is too little room to show more than one layout,
// so the table is laid out at a chosen width and scaled down to fit.
const ZOOM_BELOW = 640
const ZOOM_DEFAULT_WIDTH = 768
const ZOOM_FALLBACK_MAX_WIDTH = 1200
const ZOOM_WIDTH_LIMIT = 4000
const ZOOM_TABLE_ROOM = 100

// Leave some room past the point where every column fits, so the table band shows on the ruler.
function zoomMaxWidth(layout: PleatLayout | null) {
  if (!layout?.columns.length) return ZOOM_FALLBACK_MAX_WIDTH
  const tableFrom = fullTableWidth(layout, ZOOM_WIDTH_LIMIT)
  return Math.ceil((tableFrom + ZOOM_TABLE_ROOM) / 100) * 100
}

type WidthPreset = { value: number | typeof FULL_WIDTH; label: React.ReactNode }

const presetLabel = (Icon: typeof Monitor, text: string) => (
  <>
    <Icon />
    <span className="max-sm:sr-only">{text}</span>
  </>
)

const WIDTH_PRESETS: WidthPreset[] = [
  { value: FULL_WIDTH, label: presetLabel(Monitor, "Full width") },
  { value: 640, label: presetLabel(Tablet, "Tablet") },
  { value: 320, label: presetLabel(Smartphone, "Phone") },
]

const zoomPresets = (maxWidth: number): WidthPreset[] => [
  { value: 375, label: presetLabel(Smartphone, "Phone") },
  { value: ZOOM_DEFAULT_WIDTH, label: presetLabel(Tablet, "Tablet") },
  { value: maxWidth, label: presetLabel(Monitor, "Desktop") },
]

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
  pixelWidth,
  width,
  onWidthSelect,
  scrubber,
}: {
  bands: LayoutBand[] | null
  maxWidth: number
  minWidth: number
  pixelWidth: number
  width: number
  onWidthSelect: (width: number) => void
  scrubber?: React.ReactNode
}) {
  const percent = (value: number) => `${(value / maxWidth) * 100}%`
  const step = tickStep(maxWidth)
  const ticks = Array.from({ length: Math.floor(maxWidth / step) + 1 }, (_, index) => index * step)

  return (
    <div className="relative h-12 select-none" style={{ width: pixelWidth }}>
      <div
        role="img"
        aria-label={bands ? `Layouts by table width: ${describeBands(bands)}` : "Measuring layouts"}
        className="bg-muted relative h-6 overflow-hidden rounded-md"
      >
        {bands &&
          mergeByKind(bands).map((group) => (
            <div
              key={group.from}
              className={cn(
                "absolute inset-y-0 flex items-center overflow-hidden px-2 text-xs font-medium",
                KIND_STYLE[group.kind]
              )}
              style={{ left: percent(group.from), width: percent(group.to - group.from + 1) }}
            >
              <span className="truncate">{group.kind}</span>
            </div>
          ))}
        {bands?.slice(1).map((band) => (
          <span
            key={band.from}
            className="bg-background absolute inset-y-0 w-0.5"
            style={{ left: percent(band.from) }}
          />
        ))}
      </div>
      {scrubber ??
        bands?.map((band) => {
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
  footer,
  children,
}: {
  toolbarEnd: React.ReactNode
  status: (layout: PleatLayout | null, events: number) => React.ReactNode
  footer: React.ReactNode
  children: (onLayoutChange: (layout: PleatLayout) => void) => React.ReactNode
}) {
  // Updating the ruler and status should never feed another render back into the table.
  const [layout, setLayout] = React.useState<PleatLayout | null>(null)
  const [events, setEvents] = React.useState(0)
  const content = React.useMemo(
    () =>
      children((next) => {
        setLayout(next)
        setEvents((count) => count + 1)
      }),
    [children]
  )
  const [width, setWidth] = React.useState<number | null>(null)
  const [actualSize, setActualSize] = React.useState(false)
  const [stageRef, stageWidth] = useElementWidth<HTMLDivElement>()
  const [frameRef, frameSize] = useElementSize<HTMLDivElement>()
  const zoomed = stageWidth > 0 && stageWidth < ZOOM_BELOW
  const zoomMax = React.useMemo(() => zoomMaxWidth(layout), [layout])
  const maxWidth = zoomed ? zoomMax : Math.max(0, stageWidth - HANDLE_ROOM)
  const frameWidth = Math.min(width ?? (zoomed ? ZOOM_DEFAULT_WIDTH : maxWidth), maxWidth)
  const scale = zoomed && !actualSize ? Math.min(1, stageWidth / frameWidth) : 1
  const bands = React.useMemo(
    () => (layout?.columns.length && maxWidth > 0 ? layoutBands(layout, maxWidth) : null),
    [layout, maxWidth]
  )
  const presets = zoomed
    ? zoomPresets(maxWidth)
    : WIDTH_PRESETS.filter((preset) => preset.value === FULL_WIDTH || preset.value < maxWidth)

  function selectWidth(next: number) {
    setWidth(!zoomed && next >= maxWidth ? null : next)
  }

  return (
    <section
      aria-label="Table demo"
      className="bg-muted/40 flex min-w-0 flex-col bg-[radial-gradient(var(--color-border)_1px,transparent_1px)] bg-size-[18px_18px] lg:min-h-0"
    >
      <div className="flex flex-wrap items-center gap-3 px-4 pt-4 sm:px-7">
        <SegmentedControl
          label="Width presets"
          value={zoomed || width !== null ? frameWidth : FULL_WIDTH}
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
              pixelWidth={zoomed ? stageWidth : maxWidth}
              width={frameWidth}
              onWidthSelect={selectWidth}
              scrubber={
                zoomed && (
                  <WidthSlider
                    width={frameWidth}
                    maxWidth={maxWidth}
                    onWidthChange={selectWidth}
                    className="absolute inset-x-0 -top-1 bottom-0 touch-pan-y"
                    startDrag={(ruler) => {
                      const { left, width: rulerWidth } = ruler.getBoundingClientRect()
                      return (clientX) => ((clientX - left) / rulerWidth) * maxWidth
                    }}
                  />
                )
              }
            />
          )}
        </div>
        {zoomed && frameWidth > stageWidth && (
          <div className="flex items-center justify-end gap-2">
            <span className="text-muted-foreground font-mono text-xs tabular-nums">
              zoom {Math.round(scale * 100)}%
            </span>
            <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => setActualSize(!actualSize)}>
              {actualSize ? "Fit to screen" : "View at 100%"}
            </Button>
          </div>
        )}
        <div
          className={cn(zoomed && (actualSize ? "overflow-x-auto" : "overflow-hidden"))}
          style={zoomed ? { height: Math.ceil(frameSize.height * scale) } : undefined}
        >
          <div
            ref={frameRef}
            className="relative flex origin-top-left flex-col gap-4"
            style={{ width: frameWidth || "100%", transform: scale < 1 ? `scale(${scale})` : undefined }}
          >
            {content}
            {!zoomed && footer}
            {!zoomed && maxWidth > 0 && (
              <ResizeHandle width={frameWidth} maxWidth={maxWidth} frameRef={frameRef} onWidthChange={setWidth} />
            )}
          </div>
        </div>
        {zoomed && footer}
      </div>
      <div className="bg-background flex min-h-10 flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-2 text-sm max-lg:sticky max-lg:top-16 max-lg:z-10 max-lg:order-first sm:px-5 lg:border-t lg:border-b-0">
        {status(layout, events)}
      </div>
    </section>
  )
}
