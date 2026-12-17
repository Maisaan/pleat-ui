import { StrictMode, Suspense, useState } from "react"
import { flushSync } from "react-dom"
import { createRoot } from "react-dom/client"

import {
  PleatTableView,
  type PleatViewColumn,
} from "@/registry/new-york/blocks/pleat-table/components/pleat-table-view"

const data = [{ id: 1 }]
const columns = [
  { id: "name", header: "Name", role: "title", cell: () => "Title" },
  {
    id: "status",
    header: "Status",
    role: "optional",
    cell: () => <span className="summary">Long explanatory text for screen readers</span>,
  },
] satisfies PleatViewColumn<{ id: number }>[]

const pending = new Promise<never>(() => {})

function Table({ suspended }: { suspended: boolean }) {
  if (suspended) throw pending
  return <PleatTableView data={data} columns={columns} widthsKey="dataset" />
}

function Fixture() {
  const [suspended, setSuspended] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setSuspended(!suspended)}>
        Toggle
      </button>
      <Suspense fallback="Loading">
        <Table suspended={suspended} />
      </Suspense>
    </>
  )
}

const container = document.createElement("div")
container.id = "mount"
const frame = document.querySelector("iframe")
const target = frame?.contentDocument ?? document
if (location.hash !== "#detached") target.body.append(container)
const root = createRoot(container)
flushSync(() =>
  root.render(
    <StrictMode>
      <Fixture />
    </StrictMode>
  )
)
if (!container.isConnected) requestAnimationFrame(() => target.body.append(container))
