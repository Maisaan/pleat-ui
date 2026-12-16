"use client"

import * as React from "react"

import { longIssues, shortIssues } from "@/components/sample-issues"
import { PleatTableDemo } from "@/registry/new-york/blocks/pleat-table-demo/pleat-table-demo"
import { Button } from "@/registry/new-york/ui/button"

const WIDTH_PRESETS = [
  { label: "Phone", width: 320 },
  { label: "Tablet", width: 560 },
  { label: "Full", width: null },
] as const

export function PleatTablePlayground() {
  const [width, setWidth] = React.useState<number | null>(null)
  const [showLongContent, setShowLongContent] = React.useState(false)

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <label className="text-muted-foreground flex items-center gap-2">
          <input
            type="checkbox"
            className="accent-primary size-4"
            checked={showLongContent}
            onChange={(event) => setShowLongContent(event.target.checked)}
          />
          Long content and empty values
        </label>
        <span className="flex-1" />
        {WIDTH_PRESETS.map((preset) => (
          <Button
            key={preset.label}
            variant={width === preset.width ? "secondary" : "outline"}
            size="sm"
            onClick={() => setWidth(preset.width)}
          >
            {preset.label}
          </Button>
        ))}
      </div>
      <div className="rounded-lg border border-dashed p-3">
        <div
          className="max-w-full min-w-60 resize-x overflow-hidden"
          style={{ width: width ?? "100%" }}
        >
          <PleatTableDemo
            key={showLongContent ? "long" : "short"}
            initialIssues={showLongContent ? longIssues : shortIssues}
          />
        </div>
      </div>
      <p className="text-muted-foreground text-xs">Drag the bottom-right corner to resize.</p>
    </div>
  )
}
