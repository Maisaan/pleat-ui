import * as React from "react"

import { cn } from "@/lib/utils"

const MIN_FRAME_WIDTH = 240
const KEY_STEP = 10
const KEY_STEP_LARGE = 50
export const HANDLE_ROOM = 20

export function minFrameWidth(maxWidth: number) {
  return Math.min(MIN_FRAME_WIDTH, maxWidth)
}

export function useElementWidth<T extends HTMLElement>() {
  const ref = React.useRef<T>(null)
  const [width, setWidth] = React.useState(0)
  React.useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return [ref, width] as const
}

export function ResizeHandle({
  width,
  maxWidth,
  frameRef,
  onWidthChange,
}: {
  width: number
  maxWidth: number
  frameRef: React.RefObject<HTMLDivElement | null>
  onWidthChange: (width: number | null) => void
}) {
  const [dragging, setDragging] = React.useState(false)
  const grabOffsetRef = React.useRef(0)
  const minWidth = minFrameWidth(maxWidth)

  function setClamped(next: number) {
    const clamped = Math.round(Math.max(minWidth, Math.min(maxWidth, next)))
    onWidthChange(clamped >= maxWidth ? null : clamped)
  }

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Table width"
      aria-orientation="horizontal"
      aria-valuemin={minWidth}
      aria-valuemax={maxWidth}
      aria-valuenow={width}
      aria-valuetext={`${width} pixels`}
      className="group focus-visible:ring-ring/50 absolute inset-y-0 -end-5 flex w-5 cursor-ew-resize touch-none items-start justify-center rounded-md outline-none focus-visible:ring-[3px]"
      onKeyDown={(event) => {
        const step = event.shiftKey ? KEY_STEP_LARGE : KEY_STEP
        const next = {
          ArrowLeft: width - step,
          ArrowDown: width - step,
          ArrowRight: width + step,
          ArrowUp: width + step,
          Home: minWidth,
          End: maxWidth,
        }[event.key]
        if (next === undefined) return
        event.preventDefault()
        setClamped(next)
      }}
      onPointerDown={(event) => {
        const frame = frameRef.current
        if (!frame) return
        event.currentTarget.setPointerCapture(event.pointerId)
        grabOffsetRef.current = event.clientX - frame.getBoundingClientRect().right
        setDragging(true)
      }}
      onPointerMove={(event) => {
        const frame = frameRef.current
        if (dragging && frame) setClamped(event.clientX - frame.getBoundingClientRect().left - grabOffsetRef.current)
      }}
      onPointerUp={() => setDragging(false)}
      onPointerCancel={() => setDragging(false)}
    >
      <span
        className={cn(
          "bg-foreground/30 group-hover:bg-foreground mt-20 h-14 w-1.5 rounded-full transition-colors",
          dragging && "bg-foreground"
        )}
      />
    </div>
  )
}
