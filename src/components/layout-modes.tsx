import { IssueTable } from "@/components/examples/issue-table"

const MODES = [
  { kind: "table", width: 420, caption: "Table: every column fits." },
  { kind: "collapsed", width: 260, caption: "Collapsed: Labels and Assignee fold into row details." },
  { kind: "stacked", width: 200, caption: "Stacked: Status moves under the title." },
] as const

export function LayoutModes() {
  return (
    <div className="bg-muted/40 flex flex-col gap-6 overflow-x-auto rounded-xl border p-4 sm:p-6">
      {MODES.map((mode) => (
        <figure key={mode.kind} className="flex flex-col gap-2" style={{ width: mode.width }}>
          <IssueTable />
          <figcaption className="text-muted-foreground text-sm">{mode.caption}</figcaption>
        </figure>
      ))}
    </div>
  )
}
