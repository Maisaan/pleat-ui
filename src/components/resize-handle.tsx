import * as React from "react"

import { cn } from "@/lib/utils"

const MIN_FRAME_WIDTH = 240
const KEY_STEP = 10
const KEY_STEP_LARGE = 50
export const HANDLE_ROOM = 20

export function minFrameWidth(maxWidth: number) {
  return Math.min(MIN_FRAME_WIDTH, maxWidth)
}

export function useElementSize<T extends HTMLElement>() {
  const ref = React.useRef<T>(null)
  const [size, setSize] = React.useState({ width: 0, height: 0 })
  React.useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) =>
      setSize({ width: Math.floor(entry.contentRect.width), height: Math.ceil(entry.contentRect.height) })
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return [ref, size] as const
}

export function useElementWidth<T extends HTMLElement>() {
  const [ref, { width }] = useElementSize<T>()
  return [ref, width] as const
}

type PointerToWidth = (clientX: number) => number

export function WidthSlider({
  width,
  maxWidth,
  onWidthChange,
  startDrag,
  className,
  children,
}: {
  width: number
  maxWidth: number
  onWidthChange: (width: number) => void
  startDrag: (element: HTMLElement, clientX: number) => PointerToWidth | null
  className?: string
  children?: (dragging: boolean) => React.ReactNode
}) {
  const [dragging, setDragging] = React.useState(false)
  const pointerToWidthRef = React.useRef<PointerToWidth | null>(null)
  const minWidth = minFrameWidth(maxWidth)

  function setClamped(next: number) {
    onWidthChange(Math.round(Math.max(minWidth, Math.min(maxWidth, next))))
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
      className={cn(
        "group focus-visible:ring-ring/50 cursor-ew-resize rounded-md outline-none focus-visible:ring-[3px]",
        className
      )}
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
        const pointerToWidth = startDrag(event.currentTarget, event.clientX)
        if (!pointerToWidth) return
        event.currentTarget.setPointerCapture(event.pointerId)
        pointerToWidthRef.current = pointerToWidth
        setDragging(true)
        setClamped(pointerToWidth(event.clientX))
      }}
      onPointerMove={(event) => {
        if (dragging && pointerToWidthRef.current) setClamped(pointerToWidthRef.current(event.clientX))
      }}
      onPointerUp={() => setDragging(false)}
      onPointerCancel={() => setDragging(false)}
    >
      {children?.(dragging)}
    </div>
  )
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
  return (
    <WidthSlider
      width={width}
      maxWidth={maxWidth}
      onWidthChange={(next) => onWidthChange(next >= maxWidth ? null : next)}
      className="absolute inset-y-0 -inset-e-5 flex w-5 touch-none items-start justify-center"
      startDrag={(_, clientX) => {
        const frame = frameRef.current
        if (!frame) return null
        const grabOffset = clientX - frame.getBoundingClientRect().right
        return (x) => x - frame.getBoundingClientRect().left - grabOffset
      }}
    >
      {(dragging) => (
        <span
          className={cn(
            "bg-foreground/30 group-hover:bg-foreground mt-20 h-14 w-1.5 rounded-full transition-colors",
            dragging && "bg-foreground"
          )}
        />
      )}
    </WidthSlider>
  )
}
