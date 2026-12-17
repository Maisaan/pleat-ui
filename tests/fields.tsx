import { createRoot } from "react-dom/client"
import {
  createColumnHelper,
  createSortedRowModel,
  rowSortingFeature,
  sortFn_alphanumeric,
  tableFeatures,
  useTable,
} from "@tanstack/react-table"

import {
  PleatTable,
  PleatTableSortHeader,
  pleatTableFeatures,
} from "@/registry/new-york/blocks/pleat-table/components/pleat-table"

type Order = { id: string; customer: string; status: string; team: string; total: number; note: string }

const features = tableFeatures({
  ...pleatTableFeatures,
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric },
})
const helper = createColumnHelper<typeof features, Order>()
const columns = helper.columns([
  helper.accessor("customer", { header: "Customer" }),
  helper.accessor("status", { header: "Status", enableHiding: false }),
  helper.accessor("team", { header: "Team", meta: { priority: 1 } }),
  helper.accessor("total", {
    header: ({ column }) => <PleatTableSortHeader column={column} />,
    meta: { priority: 2, align: "end", label: "Total" },
  }),
  helper.accessor("note", { header: "Note", meta: { role: "details" } }),
])

const orders: Order[] = [
  {
    id: "1",
    customer: "Aisha Rahman",
    status: "Paid",
    team: "Payments",
    total: 1200,
    note: "Deliver to the side entrance.",
  },
  { id: "2", customer: "Ibrahim Nasser", status: "Open", team: "Discovery", total: 80, note: "" },
]

function Fixture() {
  const table = useTable({ features, columns, data: orders, getRowId: (order) => order.id })
  Object.assign(window, { fixtureTable: table })
  return (
    <div id="frame" style={{ width: 800 }}>
      <PleatTable id="fields" table={table} fieldLayout="rows" rowClassName="custom-row" />
    </div>
  )
}

createRoot(document.body).render(<Fixture />)
