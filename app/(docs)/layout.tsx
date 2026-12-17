import { SiteNav } from "@/components/site-nav"
import { ThemeToggle } from "@/components/theme-toggle"

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  // Next's client router requests /<repo>.txt for the root of a static export.
  const homeHref = `${process.env.PAGES_BASE_PATH ?? ""}/`

  return (
    <>
      <header className="bg-background/95 sticky top-0 z-20 border-b backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:gap-10 sm:px-8">
          <a href={homeHref} className="flex items-center gap-2 font-semibold tracking-tight">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6 fill-current">
              <path d="M2 2h20v11h-9v9H2zM15 15h7v7h-7z" />
            </svg>
            Pleat UI
          </a>
          <SiteNav homeHref={homeHref} />
          <div className="ms-auto">
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8 sm:py-12">{children}</main>
    </>
  )
}
