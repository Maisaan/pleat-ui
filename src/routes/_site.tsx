import { createFileRoute, Link, Outlet } from "@tanstack/react-router"
import { Github } from "lucide-react"

import { ThemeToggle } from "@/components/theme-toggle"
import { REPO_URL } from "@/lib/site"
import { Button } from "@/registry/new-york/ui/button"

export const Route = createFileRoute("/_site")({
  component: SiteLayout,
})

const NAV_LINK_CLASS =
  "text-muted-foreground hover:text-foreground aria-[current]:border-foreground aria-[current]:text-foreground flex items-center border-b-2 border-transparent px-1 pt-0.5"

function SiteLayout() {
  return (
    <>
      <header className="bg-background/95 sticky top-0 z-20 border-b backdrop-blur">
        <div className="flex h-16 items-center gap-6 px-4 sm:gap-10 sm:px-6">
          <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <span
              aria-hidden="true"
              className="size-6 bg-current mask-contain"
              style={{ maskImage: `url(${import.meta.env.BASE_URL}icon.svg)` }}
            />
            Pleat UI
          </Link>
          <nav aria-label="Main" className="flex h-full gap-5 text-sm font-medium">
            <Link to="/" activeOptions={{ exact: true }} className={NAV_LINK_CLASS}>
              Demo
            </Link>
            <Link to="/docs/" className={NAV_LINK_CLASS}>
              Docs
            </Link>
          </nav>
          <div className="ms-auto flex items-center gap-1">
            <Button variant="ghost" size="icon" asChild>
              <a href={REPO_URL} target="_blank" rel="noreferrer" aria-label="GitHub repository">
                <Github />
              </a>
            </Button>
            <ThemeToggle />
          </div>
        </div>
      </header>
      <Outlet />
    </>
  )
}
