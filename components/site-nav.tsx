"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

import { cn } from "@/lib/utils"

const NAV_SECTIONS = [
  {
    title: "Components",
    items: [
      { title: "Table", href: "/" },
      { title: "Pagination", href: "/pagination" },
    ],
  },
]

export function SiteNav({ className }: { className?: string }) {
  const pathname = usePathname()

  return (
    <nav aria-label="Docs" className={className}>
      {NAV_SECTIONS.map((section) => (
        <div key={section.title} className="flex flex-col gap-1">
          <h2 className="text-muted-foreground px-2 text-xs font-medium">{section.title}</h2>
          <ul className="flex flex-wrap gap-1 md:flex-col">
            {section.items.map((item) => {
              const isActive = pathname === item.href
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "hover:bg-accent hover:text-accent-foreground flex h-8 items-center rounded-md px-2 text-sm",
                      isActive ? "bg-accent text-accent-foreground font-medium" : "text-muted-foreground"
                    )}
                  >
                    {item.title}
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )
}
