"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { ResizableFrame } from "@/components/resizable-frame"
import { longIssues, shortIssues } from "@/registry/new-york/blocks/pleat-table-demo/sample-issues"
import { PleatTableDemo } from "@/registry/new-york/blocks/pleat-table-demo/pleat-table-demo"
import type { PleatLayout } from "@/registry/new-york/blocks/pleat-table/components/pleat-table"

const LAYOUT_STAGES = [
  { kind: "table", label: "Table" },
  { kind: "collapsed", label: "Collapsed" },
  { kind: "stacked", label: "Stacked" },
] as const satisfies { kind: PleatLayout["kind"]; label: string }[]

function pluralizeColumns(count: number) {
  return `${count} ${count === 1 ? "column" : "columns"}`
}

function describeLayout({ kind, hiddenColumnIds }: PleatLayout) {
  const folded = pluralizeColumns(hiddenColumnIds.length)
  switch (kind) {
    case "table":
      return "Every column fits."
    case "collapsed":
      return `${folded} moved into row details.`
    case "stacked":
      return `Must-have columns moved under the title. ${folded} in row details.`
  }
}

function LayoutStatus({ layout }: { layout: PleatLayout }) {
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="flex items-center gap-1">
        {LAYOUT_STAGES.map((stage) => (
          <span
            key={stage.kind}
            aria-current={stage.kind === layout.kind ? "step" : undefined}
            className={cn(
              "rounded-full border px-2 py-0.5",
              stage.kind === layout.kind && "bg-foreground text-background border-foreground font-medium"
            )}
          >
            {stage.label}
          </span>
        ))}
      </span>
      <span>{describeLayout(layout)}</span>
    </p>
  )
}

export function PleatTablePlayground() {
  const [showLongContent, setShowLongContent] = React.useState(false)
  const [layout, setLayout] = React.useState<PleatLayout | null>(null)

  return (
    <ResizableFrame
      controls={
        <label className="text-muted-foreground flex items-center gap-2">
          <input
            type="checkbox"
            className="accent-primary size-4"
            checked={showLongContent}
            onChange={(event) => setShowLongContent(event.target.checked)}
          />
          Long content and empty values
        </label>
      }
      status={layout && <LayoutStatus layout={layout} />}
    >
      <PleatTableDemo
        key={showLongContent ? "long" : "short"}
        initialIssues={showLongContent ? longIssues : shortIssues}
        onLayoutChange={setLayout}
      />
    </ResizableFrame>
  )
}
