import { useState } from "react"
import { createRoot } from "react-dom/client"
import { createColumnHelper, rowSelectionFeature, tableFeatures, useTable } from "@tanstack/react-table"

import {
  PleatTableView,
  type PleatViewColumn,
} from "@/registry/new-york/blocks/pleat-table/components/pleat-table-view"
import {
  memoRowCell,
  PleatTable,
  pleatTableFeatures,
} from "@/registry/new-york/blocks/pleat-table/components/pleat-table"

const renders = { plain: 0, pure: 0, reactive: 0 }
Object.assign(window, { renders })

const data = Array.from({ length: 50 }, (_, i) => ({ id: String(i), name: "Ada" }))
type Person = (typeof data)[number]
const columns = [
  {
    id: "name",
    role: "title",
    header: "Name",
    cell: (row) => {
      renders.plain++
      return row.name
    },
  },
] satisfies PleatViewColumn<Person>[]

const features = tableFeatures({ ...pleatTableFeatures, rowSelectionFeature })
const helper = createColumnHelper<typeof features, Person>()
const tableColumns = helper.columns([
  helper.accessor("name", {
    header: "Name",
    cell: memoRowCell((person) => {
      renders.pure++
      return person.name
    }),
  }),
  helper.display({
    id: "selection",
    header: "Selection",
    cell: ({ table, row }) => {
      renders.reactive++
      if (row.getIsSelected()) return "Selected"
      return table.getIsSomeRowsSelected() ? "Another row selected" : "No selection"
    },
  }),
])

const getRowId = (person: Person) => person.id

function Fixture() {
  const [rows, setRows] = useState(data)
  const [count, setCount] = useState(0)
  const table = useTable({ features, columns: tableColumns, data: rows, getRowId }, () => ({}))
  return (
    <>
      <button type="button" onClick={() => setCount(count + 1)}>
        Parent {count}
      </button>
      <button type="button" onClick={() => setRows([{ ...rows[0], name: "Grace" }, ...rows.slice(1)])}>
        Edit
      </button>
      <button type="button" onClick={() => table.getRowModel().rows[0].toggleSelected()}>
        Select
      </button>
      <button type="button" onClick={() => setRows([...rows].reverse())}>
        Reverse
      </button>
      <PleatTableView id="plain" data={rows} columns={columns} getRowId={(person) => person.id} />
      <PleatTable id="tanstack" table={table} />
    </>
  )
}

createRoot(document.body).render(<Fixture />)
