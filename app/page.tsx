import { PleatTablePlayground } from "@/components/pleat-table-playground"
import { OpenInV0Button } from "@/components/open-in-v0-button"
import { ThemeToggle } from "@/components/theme-toggle"
import { REGISTRY_URL } from "@/lib/site"

export default function Home() {
  return (
    <div className="mx-auto flex min-h-svh max-w-5xl flex-col gap-8 px-4 py-8">
      <header className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-3xl font-bold tracking-tight">Pleat Table</h1>
          <ThemeToggle />
        </div>
        <p className="text-muted-foreground">
          A TanStack Table that never scrolls sideways. Columns collapse into expandable rows, then
          stack under the title.
        </p>
      </header>
      <main className="flex flex-col gap-4 rounded-lg border p-4">
        <div className="flex items-center justify-between gap-4">
          <code className="text-muted-foreground min-w-0 text-sm [overflow-wrap:anywhere]">
            npx shadcn@latest add {REGISTRY_URL}/table.json
          </code>
          <OpenInV0Button name="table" className="w-fit" />
        </div>
        <PleatTablePlayground />
        <p className="text-muted-foreground text-sm">
          Optional pagination bar:{" "}
          <code className="[overflow-wrap:anywhere]">
            npx shadcn@latest add {REGISTRY_URL}/table-pagination.json
          </code>
        </p>
      </main>
    </div>
  )
}
