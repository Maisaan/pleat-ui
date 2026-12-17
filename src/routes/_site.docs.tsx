import { createFileRoute, Link, Outlet } from "@tanstack/react-router"

export const Route = createFileRoute("/_site/docs")({
  component: DocsLayout,
})

const NAV_LINK_CLASS =
  "text-muted-foreground hover:bg-muted/60 hover:text-foreground aria-[current]:bg-muted aria-[current]:text-foreground block rounded-md px-2.5 py-1.5 aria-[current]:font-medium"

function DocsLayout() {
  return (
    <main className="mx-auto grid max-w-7xl items-start gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-12 lg:py-10">
      <nav aria-label="Docs" className="flex flex-wrap gap-x-8 gap-y-4 text-sm lg:sticky lg:top-24 lg:flex-col">
        <div>
          <h2 className="mb-1 px-2.5 text-xs font-semibold">Get started</h2>
          <Link to="/docs/" activeOptions={{ exact: true, includeHash: false }} className={NAV_LINK_CLASS}>Quick start</Link>
        </div>
        <div>
          <h2 className="mb-1 px-2.5 text-xs font-semibold">Responsive layout</h2>
          <Link to="/docs/core/" className={NAV_LINK_CLASS}>Headless core</Link>
          <Link to="/docs/react/" className={NAV_LINK_CLASS}>React</Link>
        </div>
        <div>
          <h2 className="mb-1 px-2.5 text-xs font-semibold">TanStack Table v9</h2>
          <Link to="/docs/table/" className={NAV_LINK_CLASS}>PleatTable</Link>
          <Link to="/docs/pagination/" className={NAV_LINK_CLASS}>PleatTablePagination</Link>
        </div>
        <div>
          <h2 className="mb-1 px-2.5 text-xs font-semibold">TanStack guides</h2>
          <Link to="/docs/columns/" className={NAV_LINK_CLASS}>Columns</Link>
          <Link to="/docs/sorting/" className={NAV_LINK_CLASS}>Sorting</Link>
          <Link to="/docs/selection/" className={NAV_LINK_CLASS}>Row selection</Link>
        </div>
      </nav>
      <Outlet />
    </main>
  )
}
