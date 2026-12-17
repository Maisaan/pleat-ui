import * as React from "react"
import { Link } from "@tanstack/react-router"
import { ChevronLeft, ChevronRight, SquarePen } from "lucide-react"
import type { MDXContent } from "mdx/types"
import docsPages from "virtual:docs"

import { CopyPage } from "@/components/copy-page"
import { mdxComponents } from "@/components/mdx-components"
import type { DocsSlug } from "@/lib/docs-nav"
import { REPO_URL } from "@/lib/site"

const HEADING_ROOT_MARGIN = "-96px 0px -65% 0px"

function docsPage(slug: DocsSlug) {
  const page = docsPages.find((candidate) => candidate.slug === slug)
  if (!page) throw new Error(`No docs page for ${slug}`)
  return page
}

export function docsHead(slug: DocsSlug) {
  const page = docsPage(slug)
  return {
    meta: [{ title: `${page.title} · Pleat UI` }, { name: "description", content: page.description }],
    links: [
      { rel: "alternate", type: "text/markdown", href: `${import.meta.env.BASE_URL}${page.markdownPath.slice(1)}` },
    ],
  }
}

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
    for (const heading of headings) observer.observe(heading)
    return () => observer.disconnect()
  }, [idList])

  return activeId
}

function TableOfContents({ toc, activeId }: { toc: { id: string; title: string }[]; activeId?: string }) {
  return (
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
  )
}

function PageLink({ slug, direction }: { slug?: string; direction: "previous" | "next" }) {
  const page = docsPages.find((candidate) => candidate.slug === slug)
  if (!page) return <span />
  const next = direction === "next"
  return (
    <Link
      to={page.path}
      className={`hover:bg-muted/50 flex flex-col gap-1 rounded-lg border p-4 text-sm ${next ? "items-end text-end" : ""}`}
    >
      <span className="text-muted-foreground flex items-center gap-1">
        {!next && <ChevronLeft className="size-4" />}
        {next ? "Next" : "Previous"}
        {next && <ChevronRight className="size-4" />}
      </span>
      <span className="font-medium">{page.title}</span>
    </Link>
  )
}

export function DocsPage({ slug, content: Content }: { slug: DocsSlug; content: MDXContent }) {
  const page = docsPage(slug)
  const index = docsPages.indexOf(page)
  const activeId = useActiveHeading(page.toc.map((entry) => entry.id))

  return (
    <div className="grid min-w-0 items-start gap-10 xl:grid-cols-[minmax(0,1fr)_12rem]">
      <article className="flex max-w-3xl min-w-0 flex-col gap-10">
        <header className="flex flex-col gap-3">
          <p className="text-muted-foreground text-sm">{page.group}</p>
          <h1 className="text-3xl font-bold tracking-tight">{page.title}</h1>
          <p className="text-muted-foreground text-lg">{page.description}</p>
          <CopyPage markdownPath={page.markdownPath} />
        </header>
        {page.toc.length > 1 && (
          <details className="rounded-lg border px-4 py-3 text-sm xl:hidden">
            <summary className="cursor-pointer font-medium">On this page</summary>
            <nav aria-label="On this page" className="mt-3">
              <TableOfContents toc={page.toc} />
            </nav>
          </details>
        )}
        <div className="flex min-w-0 flex-col gap-4 [&_:not(pre)>code]:bg-muted [&_:not(pre)>code]:rounded [&_:not(pre)>code]:px-1 [&_:not(pre)>code]:py-0.5 [&_:not(pre)>code]:font-mono [&_:not(pre)>code]:text-[0.88em] [&_:not(pre)>code]:[overflow-wrap:break-word]">
          <Content components={mdxComponents} />
        </div>
        <nav aria-label="Pages" className="grid grid-cols-2 gap-4 border-t pt-8">
          <PageLink slug={docsPages[index - 1]?.slug} direction="previous" />
          <PageLink slug={docsPages[index + 1]?.slug} direction="next" />
        </nav>
      </article>
      <aside className="hidden flex-col gap-4 text-sm xl:sticky xl:top-24 xl:flex">
        <nav aria-label="On this page">
          <h2 className="mb-2 font-medium">On this page</h2>
          <TableOfContents toc={page.toc} activeId={activeId} />
        </nav>
        <a
          href={`${REPO_URL}/blob/main/${page.source}`}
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

export function DocsNav() {
  const linkClass =
    "text-muted-foreground hover:bg-muted/60 hover:text-foreground aria-[current]:bg-muted aria-[current]:text-foreground block rounded-md px-2.5 py-1.5 aria-[current]:font-medium"
  const groups: Record<string, typeof docsPages> = {}
  for (const page of docsPages) {
    groups[page.group] ??= []
    groups[page.group].push(page)
  }

  return (
    <nav aria-label="Docs" className="flex flex-wrap gap-x-8 gap-y-4 text-sm lg:sticky lg:top-24 lg:flex-col">
      {Object.entries(groups).map(([group, pages]) => (
        <div key={group}>
          <h2 className="mb-1 px-2.5 text-xs font-semibold">{group}</h2>
          {pages.map((page) => (
            <Link
              key={page.slug}
              to={page.path}
              activeOptions={{ exact: true, includeHash: false }}
              className={linkClass}
            >
              {page.title}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  )
}
