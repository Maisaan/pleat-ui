import * as React from "react"
import { createRoot } from "react-dom/client"
import { createColumnHelper, rowExpandingFeature, tableFeatures, useTable } from "@tanstack/react-table"

import { PleatTable, pleatTableFeatures } from "@/registry/new-york/blocks/pleat-table/components/pleat-table"
import { PleatTableView, type PleatViewColumn } from "@/registry/new-york/blocks/pleat-table/components/pleat-table-view"

type Person = { id: string; name: string; city: string }

const people: Person[] = [
  { id: "1", name: "Ada", city: "London" },
  { id: "2", name: "Grace", city: "Arlington" },
]

const viewColumns: PleatViewColumn<Person>[] = [
  { id: "name", role: "title", header: "Name", cell: (person) => person.name },
  { id: "city", role: "details", header: "City", cell: (person) => person.city },
]

const fixture: {
  viewChanges: string[][]
  locked: boolean
  setViewExpanded?: (expanded: ReadonlySet<string>) => void
} = { viewChanges: [], locked: false }
Object.assign(window, { fixture })

function Controlled() {
  const [expanded, setExpanded] = React.useState<ReadonlySet<string>>(new Set(["2"]))
  fixture.setViewExpanded = setExpanded
  return (
    <PleatTableView
      id="controlled"
      data={people}
      columns={viewColumns}
      getRowId={(person) => person.id}
      expanded={expanded}
      onExpandedChange={(next) => {
        fixture.viewChanges.push([...next])
        if (!fixture.locked) setExpanded(next)
      }}
    />
  )
}

const features = tableFeatures({ ...pleatTableFeatures, rowExpandingFeature })
const helper = createColumnHelper<typeof features, Person>()
const columns = helper.columns([
  helper.accessor("name", { header: "Name" }),
  helper.accessor("city", { header: "City", meta: { role: "details" } }),
])

function WithTanStack() {
  const table = useTable({ features, columns, data: people, getRowId: (person) => person.id })
  Object.assign(window, { expandingTable: table })
  return <PleatTable id="tanstack" table={table} />
}

createRoot(document.body).render(
  <>
    <Controlled />
    <WithTanStack />
  </>
)
