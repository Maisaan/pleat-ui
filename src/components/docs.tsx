import * as React from "react"
import { SquarePen } from "lucide-react"

import { cn } from "@/lib/utils"
import { REPO_URL } from "@/lib/site"

export type TocEntry = { id: string; title: string }

const HEADING_ROOT_MARGIN = "-96px 0px -65% 0px"

function useActiveHeading(ids: string[]) {
  const [activeId, setActiveId] = React.useState(ids[0])
  const idList = ids.join(" ")

  React.useEffect(() => {
    const headings = idList.split(" ").flatMap((id) => document.getElementById(id) ?? [])
    const observer = new IntersectionObserver(
      (entries) => {
        const topmost = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
        if (topmost) setActiveId(topmost.target.id)
      },
      { rootMargin: HEADING_ROOT_MARGIN }
    )
    headings.forEach((heading) => observer.observe(heading))
    return () => observer.disconnect()
  }, [idList])

  return activeId
}

export function DocsPage({
  section,
  title,
  description,
  toc,
  source,
  children,
}: {
  section: string
  title: string
  description: string
  toc: TocEntry[]
  source: string
  children: React.ReactNode
}) {
  const activeId = useActiveHeading(toc.map((entry) => entry.id))

  return (
    <div className="grid min-w-0 items-start gap-10 xl:grid-cols-[minmax(0,1fr)_12rem]">
      <article className="flex max-w-3xl min-w-0 flex-col gap-10 [&_section]:flex [&_section]:flex-col [&_section]:gap-4 [&_section>p]:leading-relaxed">
        <header className="flex flex-col gap-2">
          <p className="text-muted-foreground text-sm">{section}</p>
          <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
          <p className="text-muted-foreground text-lg">{description}</p>
        </header>
        {children}
      </article>
      <aside className="hidden flex-col gap-4 text-sm xl:sticky xl:top-24 xl:flex">
        <nav aria-label="On this page">
          <h2 className="mb-2 font-medium">On this page</h2>
          <ul className="flex flex-col">
            {toc.map((entry) => (
              <li key={entry.id}>
                <a
                  href={`#${entry.id}`}
                  aria-current={entry.id === activeId ? "location" : undefined}
                  className="text-muted-foreground hover:text-foreground aria-[current]:border-foreground aria-[current]:text-foreground block border-s-2 py-1 ps-3 aria-[current]:font-medium"
                >
                  {entry.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <a
          href={`${REPO_URL}/blob/main/${source}`}
          target="_blank"
          rel="noreferrer"
          className="text-muted-foreground hover:text-foreground flex items-center gap-2 border-t pt-4"
        >
          <SquarePen className="size-4" /> Edit on GitHub
        </a>
      </aside>
    </div>
  )
}

export function SectionHeading({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="scroll-m-24 text-xl font-semibold tracking-tight">
      <a href={`#${id}`} className="hover:underline">
        {children}
      </a>
    </h2>
  )
}

export function InlineCode({ children }: { children: React.ReactNode }) {
  return <code className="text-foreground bg-muted rounded px-1 py-0.5 text-[0.9em] [overflow-wrap:anywhere]">{children}</code>
}

export function PropertyList({
  items,
  nameLabel = "Prop",
  className,
}: {
  items: { name: string; type: string; description: string }[]
  nameLabel?: string
  className?: string
}) {
  return (
    <div className={cn("rounded-lg border text-sm", className)}>
      <div aria-hidden className="text-muted-foreground hidden border-b px-4 py-2.5 text-xs font-medium sm:grid sm:grid-cols-[14rem_1fr] sm:gap-5">
        <span>{nameLabel}</span>
        <span>Description</span>
      </div>
      <dl className="divide-y">
        {items.map((item) => (
          <div key={item.name} className="flex flex-col gap-1.5 px-4 py-4 sm:grid sm:grid-cols-[14rem_1fr] sm:gap-5">
            <dt className="flex flex-col gap-1 font-mono text-[13px]">
              <span className="font-medium">{item.name}</span>
              <span className="text-xs text-sky-700 [overflow-wrap:anywhere] dark:text-sky-300">{item.type}</span>
            </dt>
            <dd className="text-muted-foreground leading-relaxed">{item.description}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
