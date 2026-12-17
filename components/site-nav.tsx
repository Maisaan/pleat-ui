"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

const navLinkClass =
  "text-muted-foreground hover:text-foreground aria-[current]:border-foreground aria-[current]:text-foreground flex items-center border-b-2 border-transparent px-1 pt-0.5"

export function SiteNav({ homeHref }: { homeHref: string }) {
  const pathname = usePathname()

  return (
    <nav aria-label="Main" className="flex h-full gap-5 text-sm font-medium">
      <a href={homeHref} aria-current={pathname === "/" ? "page" : undefined} className={navLinkClass}>
        Demo
      </a>
      <Link href="/docs" aria-current={pathname === "/docs" ? "page" : undefined} className={navLinkClass}>
        Docs
      </Link>
    </nav>
  )
}
