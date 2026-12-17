import { createFileRoute } from "@tanstack/react-router"
import * as React from "react"
import { createPortal } from "react-dom"
import { createColumnHelper, useTable } from "@tanstack/react-table"

import { shortIssues } from "@/registry/new-york/blocks/pleat-table-demo/sample-issues"
import { PleatTable } from "@/registry/new-york/blocks/pleat-table/components/pleat-table"
import { columns, features, type Issue } from "@/registry/new-york/blocks/pleat-table-demo/columns"

function NoteField({ issueKey }: { issueKey: string }) {
  const id = React.useId()
  return (
    <span className="inline-flex items-center gap-1">
      <label htmlFor={id} className="text-xs">
        Note
      </label>
      <input id={id} name={`note-${issueKey}`} defaultValue={issueKey} className="w-16 border text-xs" />
    </span>
  )
}

function PortalMenu({ issueKey }: { issueKey: string }) {
  const [open, setOpen] = React.useState(false)
  return (
    <>
      <button
        type="button"
        id={`menu-trigger-${issueKey}`}
        className="border px-1 text-xs"
        onClick={() => setOpen((o) => !o)}
      >
        Menu
      </button>
      {open &&
        createPortal(
          <div role="menu" data-portal-menu={issueKey} className="fixed right-2 bottom-2 border bg-white p-2 text-xs">
            <div role="menuitem" tabIndex={-1} data-menuitem={issueKey}>
              Archive {issueKey}
            </div>
            <p data-menutext={issueKey}>Plain text in portal</p>
          </div>,
          document.body
        )}
    </>
  )
}

const helper = createColumnHelper<typeof features, Issue>()

const stressColumns = [
  ...columns.slice(0, -1),
  helper.display({
    id: "link",
    header: "Link",
    meta: { priority: 5 },
    cell: ({ row }) => (
      <a href={`#${row.original.key}`} className="underline">
        Open
      </a>
    ),
  }),
  helper.display({
    id: "note",
    header: "Note",
    meta: { priority: 5 },
    cell: ({ row }) => <NoteField issueKey={row.original.key} />,
  }),
  helper.display({
    id: "radio",
    header: "Pick",
    meta: { priority: 6 },
    cell: ({ row }) => (
      <span className="inline-flex gap-1 text-xs">
        <label>
          <input type="radio" name={`pick-${row.original.key}`} value="a" defaultChecked /> A
        </label>
        <label>
          <input type="radio" name={`pick-${row.original.key}`} value="b" /> B
        </label>
      </span>
    ),
  }),
  helper.display({
    id: "required",
    header: "Req",
    meta: { priority: 6 },
    cell: ({ row }) => (
      <input
        aria-label={`Required ${row.original.key}`}
        name={`req-${row.original.key}`}
        required={row.original.key === "ENG-412"}
        className="w-12 border text-xs"
      />
    ),
  }),
  helper.display({
    id: "static-id",
    header: "Anchor",
    meta: { priority: 6 },
    cell: ({ row }) => <span id={`anchor-${row.original.key}`}>#{row.original.key}</span>,
  }),
  helper.display({
    id: "portal",
    header: "Portal",
    meta: { priority: 7 },
    cell: ({ row }) => <PortalMenu issueKey={row.original.key} />,
  }),
  helper.display({
    id: "role-button",
    header: "RoleBtn",
    meta: { priority: 7 },
    cell: ({ row }) => (
      // biome-ignore lint/a11y/useSemanticElements: stress-tests a custom control that isn't a <button>
      <span role="button" tabIndex={0} data-rolebtn={row.original.key} className="text-xs underline">
        Custom
      </span>
    ),
  }),
  ...columns.slice(-1),
]

export const Route = createFileRoute("/stress/a11y")({
  component: StressA11y,
})

function StressA11y() {
  const [width, setWidth] = React.useState<number | null>(null)
  const [dir, setDir] = React.useState<"ltr" | "rtl">("ltr")
  const [dark, setDark] = React.useState(false)
  const [submitted, setSubmitted] = React.useState("")

  const table = useTable({
    features,
    columns: stressColumns,
    data: shortIssues,
    getRowId: (issue) => issue.key,
    initialState: {
      columnPinning: { start: ["select"], end: ["actions"] },
      sorting: [{ id: "dueInDays", desc: false }],
    },
  })

  return (
    <div
      className={
        dark ? "dark bg-background text-foreground min-h-svh p-4" : "bg-background text-foreground min-h-svh p-4"
      }
    >
      <div className="mb-3 flex flex-wrap gap-2 text-sm">
        {[1000, 700, 560, 420, 320].map((w) => (
          <button type="button" key={w} id={`w-${w}`} className="rounded border px-2" onClick={() => setWidth(w)}>
            {w}
          </button>
        ))}
        <button type="button" id="w-full" className="rounded border px-2" onClick={() => setWidth(null)}>
          full
        </button>
        <button
          type="button"
          id="toggle-dir"
          className="rounded border px-2"
          onClick={() => setDir((d) => (d === "ltr" ? "rtl" : "ltr"))}
        >
          dir: {dir}
        </button>
        <button type="button" id="toggle-dark" className="rounded border px-2" onClick={() => setDark((d) => !d)}>
          dark: {String(dark)}
        </button>
      </div>
      <form
        id="stress-form"
        onSubmit={(event) => {
          event.preventDefault()
          setSubmitted(JSON.stringify([...new FormData(event.currentTarget).entries()]))
        }}
      >
        <div dir={dir} style={{ width: width ?? "100%" }}>
          <PleatTable table={table} className="rounded-md border" />
        </div>
        <button id="submit" type="submit" className="mt-2 rounded border px-2">
          Submit
        </button>
      </form>
      <pre id="submitted" className="mt-2 text-xs whitespace-pre-wrap">
        {submitted}
      </pre>
    </div>
  )
}
