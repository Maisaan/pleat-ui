import Link from "next/link"

import { SiteNav } from "@/components/site-nav"
import { ThemeToggle } from "@/components/theme-toggle"

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="bg-background/95 sticky top-0 z-20 border-b backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4">
          <Link href="/" className="font-semibold tracking-tight">
            Pleat UI
          </Link>
          <ThemeToggle />
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-4 md:grid md:grid-cols-[11rem_minmax(0,1fr)] md:gap-10">
        <aside className="border-b py-4 md:sticky md:top-14 md:h-[calc(100svh-3.5rem)] md:border-b-0 md:py-8">
          <SiteNav />
        </aside>
        <main className="flex min-w-0 flex-col gap-10 py-8">{children}</main>
      </div>
    </>
  )
}
