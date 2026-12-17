import { createFileRoute, Link, Outlet } from "@tanstack/react-router"

import { ThemeToggle } from "@/components/theme-toggle"

export const Route = createFileRoute("/_site")({
  component: SiteLayout,
})

function SiteLayout() {
  return (
    <>
      <header className="bg-background/95 sticky top-0 z-20 border-b backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:gap-10 sm:px-8">
          <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <span
              aria-hidden="true"
              className="size-6 bg-current mask-contain"
              style={{ maskImage: `url(${import.meta.env.BASE_URL}icon.svg)` }}
            />
            Pleat UI
          </Link>
          <nav aria-label="Main" className="flex h-full gap-5 text-sm font-medium">
            {(["/", "/docs/"] as const).map((to) => (
              <Link
                key={to}
                to={to}
                activeOptions={{ exact: true }}
                className="text-muted-foreground hover:text-foreground aria-[current]:border-foreground aria-[current]:text-foreground flex items-center border-b-2 border-transparent px-1 pt-0.5"
              >
                {to === "/" ? "Demo" : "Docs"}
              </Link>
            ))}
          </nav>
          <div className="ms-auto">
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8 sm:py-12">
        <Outlet />
      </main>
    </>
  )
}
