import * as React from "react"
import { Tabs } from "radix-ui"

import { CodeBlock } from "@/components/code-block"
import { HANDLE_ROOM, ResizeHandle, useElementWidth } from "@/components/resize-handle"
import type examples from "virtual:examples"

export const TABS_CLASS = "overflow-hidden rounded-xl border"
export const TAB_LIST_CLASS = "flex gap-1 border-b p-2"
export const TAB_CLASS =
  "text-muted-foreground hover:text-foreground data-[state=active]:bg-muted data-[state=active]:text-foreground focus-visible:ring-ring/50 rounded-md px-3 py-1.5 text-sm font-medium outline-none focus-visible:ring-[3px]"

export function ComponentPreview({
  code,
  codeTitle,
  initialWidth = null,
  children,
}: {
  code: keyof typeof examples
  codeTitle: string
  initialWidth?: number | null
  children: React.ReactNode
}) {
  const [width, setWidth] = React.useState(initialWidth)
  const [stageRef, stageWidth] = useElementWidth<HTMLDivElement>()
  const frameRef = React.useRef<HTMLDivElement>(null)
  const maxWidth = Math.max(0, stageWidth - HANDLE_ROOM)
  const frameWidth = Math.min(width ?? maxWidth, maxWidth)

  return (
    <Tabs.Root defaultValue="preview" className={TABS_CLASS}>
      <Tabs.List aria-label="Example" className={TAB_LIST_CLASS}>
        <Tabs.Trigger value="preview" className={TAB_CLASS}>
          Preview
        </Tabs.Trigger>
        <Tabs.Trigger value="code" className={TAB_CLASS}>
          Code
        </Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="preview" forceMount className="bg-muted/40 p-4 data-[state=inactive]:hidden sm:p-6">
        <div ref={stageRef}>
          <div ref={frameRef} className="relative" style={{ width: frameWidth || "100%" }}>
            {children}
            {maxWidth > 0 && (
              <ResizeHandle width={frameWidth} maxWidth={maxWidth} frameRef={frameRef} onWidthChange={setWidth} />
            )}
          </div>
        </div>
      </Tabs.Content>
      <Tabs.Content value="code">
        <CodeBlock name={code} title={codeTitle} className="rounded-none border-0" />
      </Tabs.Content>
    </Tabs.Root>
  )
}
