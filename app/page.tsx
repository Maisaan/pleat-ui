import { PleatTablePlayground } from "@/components/pleat-table-playground"
import { OpenInV0Button } from "@/components/open-in-v0-button"

export default function Home() {
  return (
    <div className="mx-auto flex min-h-svh max-w-5xl flex-col gap-8 px-4 py-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold tracking-tight">Pleat Table</h1>
        <p className="text-muted-foreground">
          A TanStack Table that never scrolls sideways. Columns collapse into expandable rows, then
          stack under the title.
        </p>
      </header>
      <main className="flex flex-col gap-4 rounded-lg border p-4">
        <div className="flex items-center justify-between gap-4">
          <code className="text-muted-foreground text-sm">npx shadcn@latest add &lt;registry-url&gt;/r/pleat-table.json</code>
          <OpenInV0Button name="pleat-table" className="w-fit" />
        </div>
        <PleatTablePlayground />
      </main>
    </div>
  )
}
