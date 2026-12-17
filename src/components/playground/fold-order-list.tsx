import * as React from "react"
import { GripVertical } from "lucide-react"

import { cn } from "@/lib/utils"
import { SegmentedControl } from "@/components/segmented-control"

export type ColumnMode = "auto" | "always" | "hidden"

const MODE_OPTIONS: { value: ColumnMode; label: string; title: string }[] = [
  { value: "auto", label: "Auto", title: "Moves into row details when space runs out" },
  { value: "always", label: "Show", title: "Always visible; moves below the title on small screens" },
  { value: "hidden", label: "Hide", title: "Removed from the table" },
]

function moveItem(order: string[], id: string, toIndex: number) {
  const next = order.filter((item) => item !== id)
  next.splice(toIndex, 0, id)
  return next
}

export function FoldOrderList({
  order,
  labels,
  modes,
  onOrderChange,
  onModeChange,
}: {
  order: string[]
  labels: Record<string, string>
  modes: Record<string, ColumnMode>
  onOrderChange: (order: string[]) => void
  onModeChange: (id: string, mode: ColumnMode) => void
}) {
  const listRef = React.useRef<HTMLOListElement>(null)
  const [draggingId, setDraggingId] = React.useState<string | null>(null)
  const [announcement, setAnnouncement] = React.useState("")
  const refocusGripRef = React.useRef<string | null>(null)

  // Reordering moves DOM nodes, which drops keyboard focus from the grip that was moved.
  React.useEffect(() => {
    const id = refocusGripRef.current
    if (!id) return
    refocusGripRef.current = null
    listRef.current?.querySelector<HTMLButtonElement>(`[data-grip="${id}"]`)?.focus()
  })

  function move(id: string, toIndex: number) {
    const clamped = Math.max(0, Math.min(order.length - 1, toIndex))
    if (order.indexOf(id) === clamped) return
    onOrderChange(moveItem(order, id, clamped))
    setAnnouncement(`${labels[id]} moved to position ${clamped + 1} of ${order.length}`)
  }

  function indexAtPointer(clientY: number) {
    const items = Array.from(listRef.current?.children ?? [])
    const index = items.findIndex((item) => {
      const { top, height } = item.getBoundingClientRect()
      return clientY < top + height / 2
    })
    return index === -1 ? items.length - 1 : index
  }

  return (
    <>
      <ol
        ref={listRef}
        aria-label="Fold order"
        className="flex flex-col"
        onPointerMove={(event) => {
          if (draggingId) move(draggingId, indexAtPointer(event.clientY))
        }}
        onPointerUp={() => setDraggingId(null)}
        onPointerCancel={() => setDraggingId(null)}
        onLostPointerCapture={() => setDraggingId(null)}
      >
        {order.map((id, index) => (
          <li
            key={id}
            className={cn(
              "flex h-10 items-center gap-1.5 border-b last:border-b-0",
              draggingId === id && "bg-muted -mx-2 rounded-md border-transparent px-2"
            )}
          >
            <button
              type="button"
              data-grip={id}
              aria-label={`Move ${labels[id]}, position ${index + 1} of ${order.length}`}
              aria-keyshortcuts="ArrowUp ArrowDown"
              className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 -ms-1 grid size-7 cursor-grab touch-none place-items-center rounded-md outline-none focus-visible:ring-[3px] active:cursor-grabbing"
              onKeyDown={(event) => {
                const step = { ArrowUp: -1, ArrowDown: 1 }[event.key]
                if (!step) return
                event.preventDefault()
                refocusGripRef.current = id
                move(id, index + step)
              }}
              onPointerDown={(event) => {
                // Capture on the list: React moves the grip's row while reordering, and a moved node loses capture.
                listRef.current?.setPointerCapture(event.pointerId)
                setDraggingId(id)
              }}
            >
              <GripVertical className="size-4" />
            </button>
            <span className="min-w-0 flex-1 truncate text-sm">{labels[id]}</span>
            <SegmentedControl
              size="sm"
              label={`${labels[id]} visibility`}
              value={modes[id]}
              options={MODE_OPTIONS}
              onChange={(mode) => onModeChange(id, mode)}
            />
          </li>
        ))}
      </ol>
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </>
  )
}
