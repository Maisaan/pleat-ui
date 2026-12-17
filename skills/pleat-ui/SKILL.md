---
name: pleat-ui
description: Add or configure Pleat UI responsive tables, which fold less important columns into expandable row details instead of scrolling sideways. Use when building a data table that must work on narrow screens, when a project imports PleatTable, PleatTableView, usePleatLayout or computePleatLayout, or when the user mentions Pleat.
---

# Pleat UI

Pleat measures a table's columns and picks a layout for the available width:

- `table`: every column fits.
- `collapsed`: optional columns that don't fit move into row details, opened per row.
- `stacked`: required columns sit under the title; all optional columns move into details.

Full docs as Markdown: https://maisaan.github.io/pleat-ui/llms.txt

## 1. Pick the package

| The project uses | Install | Docs |
| --- | --- | --- |
| TanStack Table v9 (or wants sorting, selection, pagination) | `npx shadcn@latest add https://maisaan.github.io/pleat-ui/r/table.json` | https://maisaan.github.io/pleat-ui/docs/table.md |
| React without TanStack | `npx shadcn@latest add https://maisaan.github.io/pleat-ui/r/table-react.json` | https://maisaan.github.io/pleat-ui/docs/react.md |
| Server-rendered HTML (ASP.NET, Rails, Django, Laravel), no framework | Download https://maisaan.github.io/pleat-ui/pleat/pleat.min.js, load it with a `<script>` tag and wrap the table in `<div data-pleat>` | https://maisaan.github.io/pleat-ui/docs/html.md |
| Another framework, or custom markup | `npx shadcn@latest add https://maisaan.github.io/pleat-ui/r/table-core.json` | https://maisaan.github.io/pleat-ui/docs/core.md |

The shadcn items need a React 19, Tailwind CSS v4 and shadcn/ui project. Check `components.json` first. If it has a `@pleat` registry, use `npx shadcn@latest add @pleat/table` instead of the URL.

Pagination is a separate item: `table-pagination` (TanStack only).

## 2. Assign column roles

Ask what each column is for before writing columns. Every column gets one role:

| Role | Use for | TanStack Table | PleatTableView / core |
| --- | --- | --- | --- |
| Title | The row's name or subject. Exactly one. | The first unpinned column that reads a value. Put it first. | `role: "title"` |
| Required | Fields people must always see, like status. Keep to one or two. | `enableHiding: false` | `role: "required"` |
| Optional | Everything else. | Default. Order with `meta.priority`. | `role: "optional", priority` |
| Pinned | Checkboxes and row menus. | `initialState.columnPinning` | `role: "pinned", side` |

Priority: lower numbers stay visible longer. Columns without a priority fold first. Give the most useful secondary fields priority 1, 2, 3.

## 3. Wire it up (TanStack)

```tsx
import { createColumnHelper, tableFeatures, useTable } from "@tanstack/react-table"
import { PleatTable, pleatTableFeatures } from "@/components/pleat-table"

const features = tableFeatures({ ...pleatTableFeatures })
const columnHelper = createColumnHelper<typeof features, Issue>()
const columns = columnHelper.columns([
  columnHelper.accessor("title", { header: "Issue" }),
  columnHelper.accessor("status", { header: "Status", enableHiding: false }),
  columnHelper.accessor("assignee", { header: "Assignee", meta: { priority: 1 } }),
])
const getRowId = (issue: Issue) => issue.id

export function IssueTable({ issues }: { issues: Issue[] }) {
  const table = useTable({ features, columns, data: issues, getRowId })
  return <PleatTable table={table} />
}
```

Always spread `pleatTableFeatures` into the features. Add other TanStack features beside it.

## Rules

- Use a stable `getRowId` (a record ID, not the index). Open rows and selection follow it.
- Define `columns` outside the component or in `useMemo`.
- Replace edited records with new objects; never mutate them in place.
- Use `memoRowCell(record => …)` only for cells that read nothing but the record. Selection checkboxes and anything reading table state use a regular `cell`.
- Set `meta.label` when a header is a component (for example `PleatTableSortHeader`). It names the field in row details and the sort menu.
- Set `meta.width` (pixels) on fixed-width columns to skip measurement.
- Pleat renders one header row. Don't rely on header groups.
- Don't add horizontal scrolling or `overflow-x-auto` wrappers around a Pleat table. Folding replaces it.
- Pleat measures auto-sized columns on the current page and keeps each column's widest width until the data changes, so sorting and paging never shrink columns. Set `meta.width` when a column must never widen.

## Verify

Render the table and narrow its container. Optional columns should fold in priority order, then required columns should move under the title. Open a row to check folded fields appear in details.
