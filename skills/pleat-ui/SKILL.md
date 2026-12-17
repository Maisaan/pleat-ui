---

name: pleat-ui
description: Add or configure Pleat UI responsive tables, which fold less important columns into expandable row details instead of scrolling sideways. Use when building a data table that must work on narrow screens, when a project imports PleatTable, PleatTableView, usePleatLayout or computePleatLayout, or when the user mentions Pleat.
---

# Pleat UI

Pleat measures a table's columns and picks a layout for the available width:

- `table`: every column fits.
- `collapsed`: optional columns that don't fit move into row details, opened per row.
- `stacked`: required columns sit under the title; all optional columns move into details.

Full docs as Markdown: https://maisaan.github.io/pleat-ui/llms-full.txt

## 1. Pick the package

| The project uses                                                     | Install                                                                                                                                | Docs                                             |
| -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| TanStack Table v9 (or wants sorting, selection, pagination)          | `npx shadcn@latest add https://maisaan.github.io/pleat-ui/r/table.json`                                                                | https://maisaan.github.io/pleat-ui/docs/table.md |
| React without TanStack                                               | `npx shadcn@latest add https://maisaan.github.io/pleat-ui/r/table-react.json`                                                          | https://maisaan.github.io/pleat-ui/docs/react.md |
| Server-rendered HTML (ASP.NET, Rails, Django, Laravel), no framework | Download https://maisaan.github.io/pleat-ui/pleat/pleat.min.js, load it with a `<script>` tag and wrap the table in `<div data-pleat>` | https://maisaan.github.io/pleat-ui/docs/html.md  |
| Another framework, or custom markup                                  | `npx shadcn@latest add https://maisaan.github.io/pleat-ui/r/table-core.json`                                                           | https://maisaan.github.io/pleat-ui/docs/core.md  |

The React components need React 19, Tailwind CSS 4.1 or later and shadcn/ui. The hook only needs React. The core and HTML modules have no runtime dependencies. Check `components.json` first. If it has a `@pleat` registry, use `npx shadcn@latest add @pleat/table` instead of the URL.

Before installing a React component, check the installed versions of `react` and `tailwindcss` (the lockfile or `node_modules/<package>/package.json`, not the range in `package.json`). Tailwind 4.0 builds without errors but leaves out a class Pleat uses, so long words and URLs stop wrapping inside cells. If either is too old, tell the user and offer to upgrade instead of installing.

Pagination is a separate item: `table-pagination` (TanStack only).

In an existing project:

- If shadcn asks to overwrite `table.tsx`, `button.tsx` or `native-select.tsx`, answer no. Pleat works with the project's versions.
- `table-react` doesn't need TanStack Table. Don't install it for `PleatTableView`.
- The items add `lucide-react`. If the project has its own icon set, swap the icon imports in the added Pleat files and remove the package.
- In a monorepo, run shadcn from the folder that holds `components.json`.

## 2. Assign column roles

Ask what each column is for before writing columns. Every column gets one role:

| Role     | Use for                                                                                                 | TanStack Table                                              | PleatTableView / core        |
| -------- | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ---------------------------- |
| Title    | The row's name or subject. Exactly one.                                                                 | The first unpinned column that reads a value. Put it first. | `role: "title"`              |
| Required | Fields people must always see, like status. Keep to one or two.                                         | `enableHiding: false`                                       | `role: "required"`           |
| Optional | Everything else.                                                                                        | Default. Order with `meta.priority`.                        | `role: "optional", priority` |
| Pinned   | Checkboxes and row menus.                                                                               | `initialState.columnPinning`                                | `role: "pinned", side`       |
| Details  | Long content that belongs below the row, like notes or line items. Opens at full width in every layout. | `meta: { role: "details" }`                                 | `role: "details"`            |

Priority: lower numbers stay visible longer. Columns without a priority fold first. Give the most useful secondary fields priority 1, 2, 3.

## 3. Wire it up (TanStack)

```tsx
"use client"

import { createColumnHelper, useTable } from "@tanstack/react-table"
import { PleatTable, pleatTableFeatures } from "@/components/pleat-table"

type Issue = { id: string; title: string; status: string; assignee: string }
const columnHelper = createColumnHelper<typeof pleatTableFeatures, Issue>()
const columns = columnHelper.columns([
  columnHelper.accessor("title", { header: "Issue" }),
  columnHelper.accessor("status", { header: "Status", enableHiding: false }),
  columnHelper.accessor("assignee", { header: "Assignee", meta: { priority: 1 } }),
])
const getRowId = (issue: Issue) => issue.id

export function IssueTable({ issues }: { issues: Issue[] }) {
  const table = useTable({ features: pleatTableFeatures, columns, data: issues, getRowId })
  return <PleatTable table={table} />
}
```

Pass `pleatTableFeatures` directly for basic tables. For extra features, spread it into `tableFeatures({ ...pleatTableFeatures, ... })` and use the combined features in both the column helper and the table.

## Rules

- For `PleatTableView`, string or numeric `row.id` works automatically. Other keys require `getRowId`. Expansion IDs are strings.
- With TanStack, use a stable `getRowId` (a record ID, not the index). Open rows and selection follow it.
- Define `columns` outside the component or in `useMemo`.
- Replace edited records with new objects; never mutate them in place.
- Use `memoRowCell(record => …)` only for cells that read nothing but the record. Selection checkboxes and anything reading table state use a regular `cell`.
- Set `meta.label` when a header is a component (for example `PleatTableSortHeader`). It names the field in row details and the sort menu.
- Set `meta.width` (pixels) on fixed-width columns to skip measurement.
- Pleat renders one header row. Don't rely on header groups.
- Right-align number columns with `meta: { align: "end" }` (`align: "end"` on a `PleatTableView` column).
- Row clicks toggle details. For navigation, put a link in the title cell. Don't add `onClick` to rows.
- Restyle rows with `rowClassName` before editing the Pleat files. Put width-changing styles (padding, font size) on the table's `className`, `td`/`th`, `[data-pleat-column]` or `[data-pleat-expander]`, never on `[data-slot="table"]`: the hidden measuring copy must match. Pad the outer edges with `[data-pleat-edge-start]` and `[data-pleat-edge-end]`, never `:first-child`/`:last-child` or a column ID: Pleat reserves the inset for whichever cell is at the edge.
- For a compact card on phones (each required field on its own line, label left, value right), set `fieldLayout="rows"` instead of editing the Pleat files. It applies to expanded details too.
- In tests, find rows with role queries or `tbody [data-slot="table-row"]`. A plain `tbody tr` also matches the hidden measuring copy and its edge probe.
- Don't add horizontal scrolling or `overflow-x-auto` wrappers around a Pleat table. Folding replaces it.
- Pleat measures auto-sized columns on the current page and keeps each column's widest width until the data changes, so sorting and paging never shrink columns. Set `meta.width` when a column must never widen.

## Server-rendered HTML

- Load `pleat.min.js` once and wrap each table in `<div data-pleat>`. Tables added later (htmx, fetch) mount automatically.
- Roles come from headers: the first column with header text is the title, other text headers are optional, empty headers are pinned. Override with `data-pleat-role` (`title`, `required`, `optional`, `pinned`, `details`) and order folding with `data-pleat-priority`.
- Every body and footer row needs one cell per column. No `rowspan`, header groups or `colspan` totals rows.
- Style the table by class or element, never by `#id > table`: the hidden measuring copy must match.
- `Pleat.getPleatTable(container)` returns `layout`, `refresh()`, `resetWidths()`, `isExpanded(tr)`, `setExpanded(tr, open)` and `destroy()`. Rows fire a cancelable `pleat:toggle` event.
- With htmx history, destroy tables on `htmx:beforeHistorySave` and finish the handler with `queueMicrotask(() => Pleat.mountPleatTables())` so partial swaps keep tables interactive.
- Full reference: https://maisaan.github.io/pleat-ui/docs/html.md, including the common patterns (stripes, filters, sorting).

## Verify

Render the table and narrow its container. Optional columns should fold in priority order, then required columns should move under the title. Open a row to check folded fields appear in details. Check that no cell overflows and the console has no Pleat warning. For HTML, `Pleat.getPleatTable(container).layout.columns` shows each column's role and width.
