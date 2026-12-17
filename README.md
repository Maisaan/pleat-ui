# Pleat UI

Pleat keeps tables usable in narrow containers. Optional columns fold into expandable row details. When the remaining columns stop fitting, required fields move under the row title.

[Resize the demo](https://maisaan.github.io/pleat-ui/) · [Read the docs](https://maisaan.github.io/pleat-ui/docs/) · [Markdown docs](https://maisaan.github.io/pleat-ui/llms-full.txt)

## Choose a starting point

| You have                     | Start here                                                                                                                                                                         |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| An existing HTML table       | [Download the script](https://maisaan.github.io/pleat-ui/pleat/pleat.min.js) and wrap the table in `<div data-pleat>`. [HTML guide](https://maisaan.github.io/pleat-ui/docs/html/) |
| Plain React rows             | [PleatTableView](https://maisaan.github.io/pleat-ui/docs/react/) takes data and column definitions.                                                                                |
| A TanStack Table v9 instance | [PleatTable](https://maisaan.github.io/pleat-ui/docs/table/) uses its sorting, selection, visibility, pinning and expansion state.                                                 |
| Your own renderer            | Use the [React hook](https://maisaan.github.io/pleat-ui/docs/react/#usepleatlayout) or [framework-independent layout engine](https://maisaan.github.io/pleat-ui/docs/core/).       |

The React components use React 19, Tailwind CSS 4.1 or later and shadcn/ui. Run the command for your setup in the folder containing `components.json`. The registry copies source into your project.

### Plain React

```sh
npx shadcn@latest add https://maisaan.github.io/pleat-ui/r/table-react.json
```

```tsx
"use client"

import { PleatTableView, type PleatViewColumn } from "@/components/pleat-table-view"

type Issue = { id: number; title: string; status: string; owner: string }

const columns = [
  { id: "title", role: "title", header: "Issue", cell: (row) => row.title },
  { id: "status", role: "required", header: "Status", cell: (row) => row.status },
  { id: "owner", role: "optional", header: "Owner", cell: (row) => row.owner },
] satisfies PleatViewColumn<Issue>[]

export function Issues({ issues }: { issues: Issue[] }) {
  return <PleatTableView data={issues} columns={columns} />
}
```

Use stable, unique IDs. Pass `getRowId` if your rows use another key. Give each table one title. Lower priority numbers stay visible longer. See [column roles](https://maisaan.github.io/pleat-ui/docs/concepts/#column-roles) for pinned controls and full-width detail panels.

### TanStack Table

```sh
npx shadcn@latest add https://maisaan.github.io/pleat-ui/r/table.json
```

Use `features: pleatTableFeatures` with `useTable` and render `<PleatTable table={table} />`. See the [complete example](https://maisaan.github.io/pleat-ui/docs/#add-a-table) and the guides for [sorting](https://maisaan.github.io/pleat-ui/docs/sorting/), [selection](https://maisaan.github.io/pleat-ui/docs/selection/) and [pagination](https://maisaan.github.io/pleat-ui/docs/pagination/).

## Develop locally

Use Node 26 and the pnpm version in `package.json`.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

- Edit the shipped components in `registry/new-york/blocks/`. Declare each item's files and dependencies in `registry.json`. Run `pnpm registry:build` after source changes and include the generated `public/r/` files.
- Edit docs in `src/content/docs/` and runnable examples in `src/components/examples/`. The site build generates Markdown, the agent index and the combined guide. Update `skills/pleat-ui/SKILL.md` when setup changes.
- `pnpm build:core` generates browser modules, declarations and the standalone script under `public/pleat/`. Run it again after changing those sources during development.

## Verify changes

```sh
pnpm registry:build
pnpm typecheck
pnpm lint
pnpm test
pnpm exec playwright-core install --only-shell chromium
pnpm build
pnpm test:browser
```

The browser tests read the production build from disk. For a subpath deployment, set the same `PAGES_BASE_PATH` for the build and browser tests. To verify an actual shadcn install, serve the built site locally and run `scripts/consumer-install-check.sh <empty-directory> <local-table.json-url> radix` or use `base` in a separate empty directory. This downloads a fresh app and its dependencies.
