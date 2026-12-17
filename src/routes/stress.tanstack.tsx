import { createFileRoute } from "@tanstack/react-router"
import * as React from "react"
import {
  columnGroupingFeature,
  columnOrderingFeature,
  columnResizingFeature,
  columnSizingFeature,
  createColumnHelper,
  createExpandedRowModel,
  createGroupedRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  rowExpandingFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_text,
  Subscribe,
  tableFeatures,
  useTable,
  type ColumnPinningState,
  type ColumnVisibilityState,
  type SortingState,
} from "@tanstack/react-table"

import {
  PleatTable,
  pleatTableFeatures,
  PleatTableSortHeader,
} from "@/registry/new-york/blocks/pleat-table/components/pleat-table"
import { SelectPageCheckbox, SelectRowCheckbox } from "@/registry/new-york/blocks/pleat-table-demo/selection-cells"
import { Frame, people, peopleWithChildren, type Person } from "@/stress/shared"

const minimalFeatures = tableFeatures({ ...pleatTableFeatures })
const minimalHelper = createColumnHelper<typeof minimalFeatures, Person>()
const minimalColumns = minimalHelper.columns([
  minimalHelper.accessor("name", { header: "Name" }),
  minimalHelper.accessor("role", { header: "Role", enableHiding: false }),
  minimalHelper.accessor("email", { header: "Email", meta: { priority: 1 } }),
  minimalHelper.accessor("team", { header: "Team", meta: { priority: 2 } }),
  minimalHelper.accessor("city", { header: "City", meta: { priority: 3 } }),
  minimalHelper.accessor("age", { header: "Age", meta: { priority: 4 } }),
])

function Minimal({ width }: { width: number }) {
  const table = useTable({ features: minimalFeatures, columns: minimalColumns, data: people, getRowId: (p) => p.id })
  return (
    <Frame name="minimal" width={width}>
      <PleatTable table={table} />
    </Frame>
  )
}

const fullFeatures = tableFeatures({
  ...pleatTableFeatures,
  rowSortingFeature,
  rowSelectionFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, text: sortFn_text },
})
const fullHelper = createColumnHelper<typeof fullFeatures, Person>()
const fullColumns = fullHelper.columns([
  fullHelper.display({
    id: "select",
    header: ({ table }) => <SelectPageCheckbox table={table} />,
    cell: ({ row }) => <SelectRowCheckbox row={row} label={`Select row ${row.id}`} />,
  }),
  fullHelper.accessor("name", { header: PleatTableSortHeader, meta: { label: "Name" } }),
  fullHelper.accessor("role", { header: "Role", enableHiding: false }),
  fullHelper.accessor("email", { header: PleatTableSortHeader, meta: { label: "Email", priority: 1 } }),
  fullHelper.accessor("team", { header: "Team", meta: { priority: 2 } }),
  fullHelper.accessor("city", { header: "City", meta: { priority: 3 } }),
  fullHelper.accessor("age", { header: PleatTableSortHeader, meta: { label: "Age", priority: 4 } }),
  fullHelper.display({
    id: "actions",
    header: () => (
      <button type="button" data-testid="columns-menu">
        Columns
      </button>
    ),
    cell: () => <button type="button">…</button>,
  }),
])

function EndPinnedHeader({ width }: { width: number }) {
  const table = useTable({
    features: fullFeatures,
    columns: fullColumns,
    data: people,
    getRowId: (p) => p.id,
    initialState: { columnPinning: { start: ["select"], end: ["actions"] } },
  })
  return (
    <Frame name="end-pinned-header" width={width}>
      <PleatTable table={table} />
    </Frame>
  )
}

function UnpinnedSelect({ width }: { width: number }) {
  const table = useTable({ features: fullFeatures, columns: fullColumns, data: people, getRowId: (p) => p.id })
  return (
    <Frame name="unpinned-select" width={width}>
      <PleatTable table={table} />
    </Frame>
  )
}

function MultiSort({ width }: { width: number }) {
  const table = useTable({
    features: fullFeatures,
    columns: fullColumns,
    data: people,
    getRowId: (p) => p.id,
    initialState: {
      columnPinning: { start: ["select"], end: ["actions"] },
      sorting: [
        { id: "age", desc: true },
        { id: "name", desc: false },
      ],
    },
  })
  return (
    <Frame name="multi-sort" width={width}>
      <PleatTable table={table} />
    </Frame>
  )
}

const groupedHeaderColumns = fullHelper.columns([
  fullHelper.display({
    id: "select",
    header: ({ table }) => <SelectPageCheckbox table={table} />,
    cell: ({ row }) => <SelectRowCheckbox row={row} label={`Select row ${row.id}`} />,
  }),
  fullHelper.accessor("name", { header: "Name" }),
  fullHelper.group({
    id: "contact",
    header: "Contact",
    columns: fullHelper.columns([
      fullHelper.accessor("email", { header: "Email", meta: { priority: 1 } }),
      fullHelper.accessor("city", { header: "City", meta: { priority: 2 } }),
    ]),
  }),
  fullHelper.accessor("age", { header: "Age", meta: { priority: 3 } }),
])

function GroupedHeaders({ width }: { width: number }) {
  const table = useTable({
    features: fullFeatures,
    columns: groupedHeaderColumns,
    data: people,
    getRowId: (p) => p.id,
    initialState: { columnPinning: { start: ["select"], end: [] } },
  })
  return (
    <Frame name="grouped-headers" width={width}>
      <PleatTable table={table} />
    </Frame>
  )
}

function ControlledVisibility({ width }: { width: number }) {
  const [columnVisibility, setColumnVisibility] = React.useState<ColumnVisibilityState>({})
  const [columnPinning, setColumnPinning] = React.useState<ColumnPinningState>({ start: ["select"], end: ["actions"] })
  const [sorting, setSorting] = React.useState<SortingState>([])
  const table = useTable({
    features: fullFeatures,
    columns: fullColumns,
    data: people,
    getRowId: (p) => p.id,
    state: { columnVisibility, columnPinning, sorting },
    onColumnVisibilityChange: setColumnVisibility,
    onColumnPinningChange: setColumnPinning,
    onSortingChange: setSorting,
  })
  return (
    <Frame name="controlled-visibility" width={width}>
      <div className="flex flex-wrap gap-1 text-xs">
        {["select", "name", "email", "actions", "role"].map((id) => (
          <button
            key={id}
            type="button"
            data-toggle={id}
            className="border px-1"
            onClick={() => table.getColumn(id)?.toggleVisibility()}
          >
            toggle {id}
          </button>
        ))}
        <button
          type="button"
          data-pin-end="email"
          className="border px-1"
          onClick={() => table.getColumn("email")?.pin("end")}
        >
          pin email end
        </button>
        <span data-state-json>{JSON.stringify({ columnVisibility, sorting })}</span>
      </div>
      <PleatTable table={table} />
    </Frame>
  )
}

const expandingFeatures = tableFeatures({
  ...pleatTableFeatures,
  rowExpandingFeature,
  expandedRowModel: createExpandedRowModel(),
})
const expandingHelper = createColumnHelper<typeof expandingFeatures, Person>()
const expandingColumns = expandingHelper.columns([
  expandingHelper.accessor("name", {
    header: "Name",
    cell: ({ row, getValue }) => (
      <span style={{ paddingLeft: row.depth * 16 }}>
        {row.getCanExpand() && (
          <button type="button" data-ts-expand={row.id} onClick={row.getToggleExpandedHandler()}>
            {row.getIsExpanded() ? "▾" : "▸"}
          </button>
        )}
        {getValue()}
      </span>
    ),
  }),
  expandingHelper.accessor("role", { header: "Role", enableHiding: false }),
  expandingHelper.accessor("email", { header: "Email", meta: { priority: 1 } }),
  expandingHelper.accessor("city", { header: "City", meta: { priority: 2 } }),
  expandingHelper.accessor("notes", { header: "Notes", meta: { priority: 3 } }),
])

function Expanding({ width }: { width: number }) {
  const table = useTable({
    features: expandingFeatures,
    columns: expandingColumns,
    data: peopleWithChildren,
    getSubRows: (p) => p.children,
    initialState: { expanded: true },
  })
  return (
    <Frame name="expanding" width={width}>
      <PleatTable table={table} />
    </Frame>
  )
}

function StaleIds({ width }: { width: number }) {
  const [data, setData] = React.useState(people)
  const table = useTable({ features: minimalFeatures, columns: minimalColumns, data })
  return (
    <Frame name="stale-ids" width={width}>
      <button
        type="button"
        data-remove-first
        className="border px-1 text-xs"
        onClick={() => setData((d) => d.slice(1))}
      >
        remove first row
      </button>
      <PleatTable table={table} />
    </Frame>
  )
}

const sizingFeatures = tableFeatures({ ...pleatTableFeatures, columnSizingFeature, columnResizingFeature })
const sizingHelper = createColumnHelper<typeof sizingFeatures, Person>()
const sizingColumns = sizingHelper.columns([
  sizingHelper.accessor("name", { header: "Name" }),
  sizingHelper.accessor("email", { header: "Email", size: 400, meta: { priority: 1 } }),
  sizingHelper.accessor("age", { header: "Age", meta: { priority: 2 } }),
])

function Sizing({ width }: { width: number }) {
  const table = useTable({ features: sizingFeatures, columns: sizingColumns, data: people, getRowId: (p) => p.id })
  return (
    <Frame name="sizing" width={width}>
      <PleatTable table={table} />
    </Frame>
  )
}

function NarrowSelector({ width }: { width: number }) {
  const table = useTable(
    {
      features: fullFeatures,
      columns: fullColumns,
      data: people,
      getRowId: (p) => p.id,
      initialState: { columnPinning: { start: ["select"], end: ["actions"] } },
    },
    () => ({})
  )
  return (
    <Frame name="narrow-selector" width={width}>
      <PleatTable table={table} />
    </Frame>
  )
}

function NarrowSelectorSubscribed({ width }: { width: number }) {
  const table = useTable(
    {
      features: fullFeatures,
      columns: fullColumns,
      data: people,
      getRowId: (p) => p.id,
      initialState: { columnPinning: { start: ["select"], end: ["actions"] } },
    },
    () => ({})
  )
  return (
    <Frame name="narrow-selector-subscribed" width={width}>
      <Subscribe source={table.store}>{() => <PleatTable table={table} />}</Subscribe>
    </Frame>
  )
}

const pagingFeatures = tableFeatures({
  ...pleatTableFeatures,
  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel(),
})
const pagingHelper = createColumnHelper<typeof pagingFeatures, Person>()
const pagingColumns = pagingHelper.columns([
  pagingHelper.accessor("name", { header: "Name" }),
  pagingHelper.accessor("email", { header: "Email", meta: { priority: 1 } }),
  pagingHelper.accessor("notes", { header: "Notes", meta: { priority: 2 } }),
])

function Paging({ width }: { width: number }) {
  const table = useTable({
    features: pagingFeatures,
    columns: pagingColumns,
    data: people,
    getRowId: (p) => p.id,
    initialState: { pagination: { pageIndex: 0, pageSize: 2 } },
  })
  return (
    <Frame name="paging" width={width}>
      <button type="button" data-next-page className="border px-1 text-xs" onClick={() => table.nextPage()}>
        next
      </button>
      <PleatTable table={table} />
    </Frame>
  )
}

const groupingFeatures = tableFeatures({
  ...pleatTableFeatures,
  columnGroupingFeature,
  rowExpandingFeature,
  groupedRowModel: createGroupedRowModel(),
  expandedRowModel: createExpandedRowModel(),
})
const groupingHelper = createColumnHelper<typeof groupingFeatures, Person>()
const groupingColumns = groupingHelper.columns([
  groupingHelper.accessor("name", { header: "Name" }),
  groupingHelper.accessor("email", { header: "Email", meta: { priority: 1 } }),
  groupingHelper.accessor("team", { header: "Team", meta: { priority: 2 } }),
  groupingHelper.accessor("age", { header: "Age", meta: { priority: 3 } }),
])

function Grouping({ width }: { width: number }) {
  const table = useTable({
    features: groupingFeatures,
    columns: groupingColumns,
    data: people,
    initialState: { grouping: ["team"], expanded: true },
  })
  return (
    <Frame name="grouping" width={width}>
      <PleatTable table={table} />
    </Frame>
  )
}

function AllPinned({ width }: { width: number }) {
  const table = useTable({
    features: minimalFeatures,
    columns: minimalColumns,
    data: people,
    getRowId: (p) => p.id,
    initialState: { columnPinning: { start: ["name", "role", "email", "team", "city", "age"], end: [] } },
  })
  return (
    <Frame name="all-pinned" width={width}>
      <PleatTable table={table} />
    </Frame>
  )
}

const stringMetaFeatures = tableFeatures({
  columnPinningFeature: pleatTableFeatures.columnPinningFeature,
  columnVisibilityFeature: pleatTableFeatures.columnVisibilityFeature,
  columnMeta: {} as { width?: string; priority?: "high" | "low" },
})
const stringMetaHelper = createColumnHelper<typeof stringMetaFeatures, Person>()
const stringMetaColumns = stringMetaHelper.columns([
  stringMetaHelper.accessor("name", { header: "Name" }),
  stringMetaHelper.accessor("email", { header: "Email", meta: { width: "120px", priority: "high" } }),
  stringMetaHelper.accessor("age", { header: "Age", meta: { priority: "low" } }),
])

function StringMeta({ width }: { width: number }) {
  const table = useTable({
    features: stringMetaFeatures,
    columns: stringMetaColumns,
    data: people,
    getRowId: (p) => p.id,
  })
  return (
    <Frame name="string-meta" width={width}>
      {/* @ts-expect-error -- meta that conflicts with PleatColumnMeta is rejected at compile time */}
      <PleatTable table={table} />
    </Frame>
  )
}

const orderingFeatures = tableFeatures({ ...pleatTableFeatures, columnOrderingFeature })
const orderingHelper = createColumnHelper<typeof orderingFeatures, Person>()
const renderersColumns = orderingHelper.columns([
  orderingHelper.accessor("name", {}),
  orderingHelper.accessor((p) => `${p.city} / ${p.team}`, { id: "where", meta: { priority: 1 } }),
  orderingHelper.accessor("email", { header: () => "Email (fn)", meta: { priority: 2 } }),
  orderingHelper.accessor("age", {
    header: function AgeHeader() {
      return <i>Age (component)</i>
    },
    meta: { priority: 3 },
  }),
  orderingHelper.accessor("notes", { header: "Notes", cell: undefined, meta: { priority: 4 } }),
])

function Renderers({ width }: { width: number }) {
  const table = useTable({
    features: orderingFeatures,
    columns: renderersColumns,
    data: people,
    getRowId: (p) => p.id,
    initialState: { columnOrder: ["age", "name"] },
  })
  return (
    <Frame name="renderers-ordering" width={width}>
      <PleatTable table={table} />
    </Frame>
  )
}

export const Route = createFileRoute("/stress/tanstack")({
  component: StressCases,
})

function StressCases() {
  return (
    <div className="flex flex-col gap-6 p-4">
      <Minimal width={900} />
      <Minimal width={420} />
      <Minimal width={250} />
      <EndPinnedHeader width={900} />
      <EndPinnedHeader width={320} />
      <UnpinnedSelect width={320} />
      <MultiSort width={320} />
      <GroupedHeaders width={900} />
      <GroupedHeaders width={380} />
      <ControlledVisibility width={480} />
      <Expanding width={420} />
      <StaleIds width={420} />
      <Sizing width={900} />
      <NarrowSelector width={320} />
      <NarrowSelectorSubscribed width={320} />
      <Paging width={500} />
      <Grouping width={420} />
      <AllPinned width={300} />
      <StringMeta width={700} />
      <Renderers width={380} />
    </div>
  )
}
