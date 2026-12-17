import { createFileRoute } from "@tanstack/react-router"
import * as React from "react"
import {
  createColumnHelper,
  createSortedRowModel,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_text,
  tableFeatures,
  useTable,
} from "@tanstack/react-table"

import { longIssues, shortIssues } from "@/registry/new-york/blocks/pleat-table-demo/sample-issues"
import {
  PleatTable,
  pleatTableFeatures,
  PleatTableSortHeader,
} from "@/registry/new-york/blocks/pleat-table/components/pleat-table"
import { PleatTableView } from "@/registry/new-york/blocks/pleat-table/components/pleat-table-view"
import { PleatTableDemo } from "@/registry/new-york/blocks/pleat-table-demo/pleat-table-demo"

type StressRow = Record<string, string> & { id: string }

type ColSpec = {
  id: string
  header?: string
  required?: boolean
  priority?: number
  width?: number
  minWidth?: number
  pin?: "start" | "end"
  render?: (value: string, row: StressRow) => React.ReactNode
}

type Scenario = { columns: ColSpec[]; rows: StressRow[] }

const features = tableFeatures({
  ...pleatTableFeatures,
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, text: sortFn_text },
})
const columnHelper = createColumnHelper<typeof features, StressRow>()

const LONG_URL =
  "https://example.com/a/really/long/path/without/any/spaces/whatsoever/0123456789abcdef0123456789abcdef0123456789abcdef?query=aaaaaaaaaaaaaaaaaaaaaaaaaaaa"
const LONG_ID = "8f14e45fceea167a5a36dedd4bea2543c9f0f895fb98ab9159f51fd0297e236d"

function makeRows(count: number, fill: (index: number) => Record<string, string>): StressRow[] {
  return Array.from({ length: count }, (_, index) => ({ id: `r${index}`, ...fill(index) }))
}

const basicColumns = (extra: Partial<Record<string, Partial<ColSpec>>> = {}): ColSpec[] =>
  [
    { id: "name", header: "Name" },
    { id: "status", header: "Status", required: true },
    { id: "owner", header: "Owner", priority: 1 },
    { id: "region", header: "Region", priority: 2 },
    { id: "amount", header: "Amount", priority: 3 },
  ].map((column) => ({ ...column, ...extra[column.id] }))

const basicRow = (index: number) => ({
  name: `Item ${index} with a moderately long name`,
  status: index % 2 ? "Active" : "Paused",
  owner: `Owner ${index}`,
  region: "eu-west-1",
  amount: `$${(index * 1234.5).toFixed(2)}`,
})

function GrowsLater({ text }: { text: string }) {
  const [grown, setGrown] = React.useState(false)
  React.useEffect(() => {
    const timer = setTimeout(() => setGrown(true), 1200)
    return () => clearTimeout(timer)
  }, [])
  return <span data-grown={grown || undefined}>{grown ? `${text} ${text} ${text} grown-wide-content` : text}</span>
}

function LateImage({ size }: { size: number }) {
  const [src, setSrc] = React.useState<string | null>(null)
  React.useEffect(() => {
    const timer = setTimeout(
      () =>
        setSrc(
          `data:image/svg+xml;utf8,${encodeURIComponent(
            `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="40"><rect width="${size}" height="40" fill="teal"/></svg>`
          )}`
        ),
      1200
    )
    return () => clearTimeout(timer)
  }, [size])
  return src ? <img src={src} alt="" /> : null
}

export const SCENARIOS: Record<string, () => Scenario> = {
  basic: () => ({ columns: basicColumns(), rows: makeRows(5, basicRow) }),
  empty: () => ({ columns: basicColumns(), rows: [] }),
  one: () => ({ columns: basicColumns(), rows: makeRows(1, basicRow) }),
  big500: () => ({ columns: basicColumns(), rows: makeRows(500, basicRow) }),
  big2000: () => ({ columns: basicColumns(), rows: makeRows(2000, basicRow) }),
  onecol: () => ({ columns: [{ id: "name", header: "Name" }], rows: makeRows(3, basicRow) }),
  onecolLong: () => ({ columns: [{ id: "name", header: "Name" }], rows: makeRows(3, () => ({ name: LONG_URL })) }),
  twocol: () => ({ columns: basicColumns().slice(0, 2), rows: makeRows(3, basicRow) }),
  wide24: () => ({
    columns: [
      { id: "name", header: "Name" },
      ...Array.from({ length: 23 }, (_, index) => ({
        id: `c${index}`,
        header: `Column ${index}`,
        priority: index % 5,
        required: index < 2,
      })),
    ],
    rows: makeRows(6, (row) => ({
      name: `Row ${row}`,
      ...Object.fromEntries(Array.from({ length: 23 }, (_, index) => [`c${index}`, `value ${row}-${index}`])),
    })),
  }),
  allRequired: () => ({
    columns: basicColumns().map((column) => (column.id === "name" ? column : { ...column, required: true })),
    rows: makeRows(4, basicRow),
  }),
  noOptional: () => ({ columns: basicColumns().slice(0, 2), rows: makeRows(4, basicRow) }),
  allPinned: () => ({
    columns: basicColumns().map((column, index) => ({ ...column, pin: index < 2 ? "start" : "end" })),
    rows: makeRows(4, basicRow),
  }),
  pinnedLong: () => ({
    columns: basicColumns({ owner: { pin: "end" } }),
    rows: makeRows(3, (index) => ({ ...basicRow(index), owner: LONG_ID })),
  }),
  tinyTitle: () => ({
    columns: basicColumns({ name: { header: "#" } }),
    rows: makeRows(4, (index) => ({ ...basicRow(index), name: `${index}` })),
  }),
  hugeWidthOptional: () => ({ columns: basicColumns({ region: { width: 2000 } }), rows: makeRows(3, basicRow) }),
  hugeWidthRequired: () => ({ columns: basicColumns({ status: { width: 2000 } }), rows: makeRows(3, basicRow) }),
  hugeWidthPinned: () => ({
    columns: basicColumns({ amount: { width: 2000, pin: "end" } }),
    rows: makeRows(3, basicRow),
  }),
  hugeTitleMin: () => ({ columns: basicColumns({ name: { minWidth: 2000 } }), rows: makeRows(3, basicRow) }),
  longStrings: () => ({
    columns: basicColumns(),
    rows: makeRows(3, (index) => ({
      name: LONG_URL,
      status: LONG_ID,
      owner: LONG_URL,
      region: LONG_ID,
      amount: `${10 ** (15 + index)}`,
    })),
  }),
  longRequired: () => ({
    columns: basicColumns(),
    rows: makeRows(3, (index) => ({ ...basicRow(index), status: LONG_ID })),
  }),
  intl: () => ({
    columns: basicColumns(),
    rows: [
      {
        id: "a",
        name: "مرحبا بالعالم هذا عنوان طويل جدا باللغة العربية",
        status: "نشط",
        owner: "محمد",
        region: "الشرق الأوسط",
        amount: "١٢٣٬٤٥٦",
      },
      {
        id: "b",
        name: "这是一个非常长的中文标题用于测试表格布局的换行行为没有空格",
        status: "进行中",
        owner: "张伟",
        region: "亚太地区",
        amount: "¥123,456",
      },
      {
        id: "c",
        name: "👨‍👩‍👧‍👦🏳️‍🌈🧑🏽‍🚀 Emoji heavy row 🎉🎉🎉🎉🎉🎉",
        status: "✅ Done",
        owner: "🙂🙂🙂",
        region: "🌍",
        amount: "💰1,000,000",
      },
    ],
  }),
  multiline: () => ({
    columns: basicColumns({
      owner: {
        pin: "end",
        render: (value) => (
          <div>
            <div>{value}</div>
            <div className="text-muted-foreground text-xs">second line</div>
            <div className="text-xs">third line</div>
          </div>
        ),
      },
      status: {
        render: (value) => (
          <div>
            <div>{value}</div>
            <div className="text-xs">since Monday</div>
          </div>
        ),
      },
    }),
    rows: makeRows(3, basicRow),
  }),
  growing: () => ({
    columns: basicColumns({ region: { render: (value) => <GrowsLater text={value} /> } }),
    rows: makeRows(3, basicRow),
  }),
  images: () => ({
    columns: basicColumns({ region: { render: () => <LateImage size={320} /> } }),
    rows: makeRows(3, basicRow),
  }),
  manyDetails: () => ({
    columns: [
      { id: "name", header: "Name" },
      ...Array.from({ length: 30 }, (_, index) => ({
        id: `d${index}`,
        header: `Detail field number ${index}`,
        priority: index,
      })),
    ],
    rows: makeRows(3, (row) => ({
      name: `Row ${row}`,
      ...Object.fromEntries(
        Array.from({ length: 30 }, (_, index) => [`d${index}`, index === 3 ? LONG_ID : `value ${index}`])
      ),
    })),
  }),
  dupIds: () => ({
    columns: basicColumns({
      status: {
        render: (value, row) => (
          <label htmlFor={`chk-${row.id}`}>
            <input id={`chk-${row.id}`} type="checkbox" /> {value}
          </label>
        ),
      },
    }),
    rows: makeRows(3, basicRow),
  }),
  spacedIds: () => ({
    columns: basicColumns(),
    rows: makeRows(3, basicRow).map((row, index) => ({ ...row, id: `row ${index}` })),
  }),
}

function buildColumns(specs: ColSpec[]) {
  return columnHelper.columns(
    specs.map((spec) =>
      columnHelper.accessor((row) => row[spec.id] ?? "", {
        id: spec.id,
        header: spec.header ?? spec.id,
        enableHiding: spec.required ? false : undefined,
        meta: { priority: spec.priority, width: spec.width, minWidth: spec.minWidth },
        cell: spec.render
          ? ({ getValue, row }) => spec.render?.(getValue(), row.original)
          : ({ getValue }) => getValue(),
      })
    )
  )
}

function ScenarioTable({ scenario, rows }: { scenario: Scenario; rows: StressRow[] }) {
  const columns = React.useMemo(() => buildColumns(scenario.columns), [scenario.columns])
  const pinning = {
    start: scenario.columns.filter((column) => column.pin === "start").map((column) => column.id),
    end: scenario.columns.filter((column) => column.pin === "end").map((column) => column.id),
  }
  const table = useTable({
    features,
    columns,
    data: rows,
    getRowId: (row) => row.id,
    initialState: { columnPinning: pinning },
  })
  return <PleatTable table={table} className="rounded-md border" />
}

const SORTABLE_COLUMNS = columnHelper.columns([
  columnHelper.accessor("name", { header: PleatTableSortHeader, meta: { label: "Name" } }),
  columnHelper.accessor("status", { header: PleatTableSortHeader, enableHiding: false, meta: { label: "Status" } }),
  columnHelper.accessor("owner", { header: PleatTableSortHeader, meta: { label: "Owner", priority: 1 } }),
  columnHelper.accessor("amount", { header: PleatTableSortHeader, meta: { label: "Amount", priority: 2 } }),
])

function MutatingTable() {
  const [rows, setRows] = React.useState(() => makeRows(6, basicRow))
  const table = useTable({
    features,
    columns: SORTABLE_COLUMNS,
    data: rows,
    getRowId: (row) => row.id,
  })
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2 text-xs">
        <button
          type="button"
          id="remove-first"
          className="rounded border px-2"
          onClick={() => setRows((current) => current.slice(1))}
        >
          remove first
        </button>
        <button
          type="button"
          id="reverse"
          className="rounded border px-2"
          onClick={() => setRows((current) => [...current].reverse())}
        >
          reverse
        </button>
        <button type="button" id="reset" className="rounded border px-2" onClick={() => setRows(makeRows(6, basicRow))}>
          reset
        </button>
        <button
          type="button"
          id="swap-long"
          className="rounded border px-2"
          onClick={() => setRows(makeRows(3, (index) => ({ ...basicRow(index), owner: LONG_ID, name: LONG_URL })))}
        >
          long data
        </button>
        <button type="button" id="clear" className="rounded border px-2" onClick={() => setRows([])}>
          clear
        </button>
      </div>
      <PleatTable table={table} className="rounded-md border" />
    </div>
  )
}

const GROUPED_COLUMNS = columnHelper.columns([
  columnHelper.accessor("name", { header: "Name" }),
  columnHelper.group({
    id: "a-very-long-group-header-that-is-wider-than-its-children",
    header: "A very long group header label that is much wider than its two children",
    columns: columnHelper.columns([
      columnHelper.accessor("owner", { header: "Owner", meta: { priority: 1 } }),
      columnHelper.accessor("region", { header: "Region", meta: { priority: 2 } }),
    ]),
  }),
])

function GroupedTable() {
  const table = useTable({ features, columns: GROUPED_COLUMNS, data: makeRows(3, basicRow), getRowId: (row) => row.id })
  return <PleatTable table={table} className="rounded-md border" />
}

function NoRowIdTable() {
  const [data] = React.useState(() => makeRows(6, basicRow))
  const table = useTable({ features, columns: SORTABLE_COLUMNS, data })
  return <PleatTable table={table} className="rounded-md border" />
}

function VisibilityTable() {
  const [hideOwner, setHideOwner] = React.useState(false)
  const [data] = React.useState(() => makeRows(4, basicRow))
  const table = useTable({
    features,
    columns: SORTABLE_COLUMNS,
    data,
    getRowId: (row) => row.id,
    state: { columnVisibility: { owner: !hideOwner, name: true } },
  })
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        id="toggle-owner"
        className="w-fit rounded border px-2 text-xs"
        onClick={() => setHideOwner((hidden) => !hidden)}
      >
        toggle owner
      </button>
      <PleatTable table={table} className="rounded-md border" />
    </div>
  )
}

// Deliberately declare the start pin last and forward a ref through the public view.
function PlainReactTable() {
  const ref = React.useRef<HTMLDivElement>(null)
  return (
    <PleatTableView
      ref={ref}
      data={[{ id: "1", name: "Ada", status: "Active", email: "ada@example.com" }]}
      getRowId={(person) => person.id}
      columns={[
        { id: "name", role: "title", header: "Name", width: 180, cell: (person) => person.name },
        { id: "status", role: "required", header: "Status", width: 90, cell: (person) => person.status },
        { id: "email", role: "optional", header: "Email", cell: (person) => person.email },
        { id: "id", role: "pinned", header: "ID", width: 40, cell: (person) => person.id },
      ]}
    />
  )
}

function StressBody({ name }: { name: string }) {
  if (name === "react") return <PlainReactTable />
  if (name === "grouped") return <GroupedTable />
  if (name === "noRowId") return <NoRowIdTable />
  if (name === "visibility") return <VisibilityTable />
  if (name === "demoShort") return <PleatTableDemo initialIssues={shortIssues} />
  if (name === "demoLong") return <PleatTableDemo initialIssues={longIssues} />
  if (name === "mutate") return <MutatingTable />
  const scenario = SCENARIOS[name]
  if (!scenario) return <p>Unknown scenario {name}</p>
  return <ScenarioBody scenario={scenario()} />
}

function ScenarioBody({ scenario }: { scenario: Scenario }) {
  const [frozen] = React.useState(scenario)
  return <ScenarioTable scenario={frozen} rows={frozen.rows} />
}

export const Route = createFileRoute("/stress/layout")({
  validateSearch: (search) => ({
    s: typeof search.s === "string" ? search.s : "basic",
    w: typeof search.w === "number" || typeof search.w === "string" ? search.w : "100%",
    box: search.box === "scroll" ? "scroll" : "",
  }),
  ssr: false,
  scripts: () => [{ src: `${import.meta.env.BASE_URL}stress-layout-sweep.js` }],
  component: LayoutStress,
})

function LayoutStress() {
  const { s, w, box } = Route.useSearch()
  const [scenario, setScenario] = React.useState<string>()

  React.useEffect(() => {
    Object.assign(window, { __setScenario: setScenario })
    return () => {
      Reflect.deleteProperty(window, "__setScenario")
    }
  }, [])

  const name = scenario ?? s
  const isScrollBox = box === "scroll"
  return (
    <div className="p-4">
      <style>{`.classic-scroll::-webkit-scrollbar{width:15px}.classic-scroll::-webkit-scrollbar-thumb{background:#999}`}</style>
      <p className="text-muted-foreground mb-2 text-xs">scenario: {name}</p>
      <div
        id="stress-frame"
        className={isScrollBox ? "classic-scroll overflow-y-auto border" : undefined}
        style={{ width: w, height: isScrollBox ? 300 : undefined }}
      >
        <StressBody key={name} name={name} />
      </div>
    </div>
  )
}
