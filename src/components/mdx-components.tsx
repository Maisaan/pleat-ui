import * as React from "react"
import { Link } from "@tanstack/react-router"
import type { MDXComponents } from "mdx/types"

import { CodeBlock, CodeFrame } from "@/components/code-block"
import { ComponentPreview } from "@/components/component-preview"
import { manyIssues } from "@/components/examples/many-issues"
import { PaginatedIssueTable } from "@/components/examples/paginated-issue-table"
import { ReactIssueTable } from "@/components/examples/react-issue-table"
import { TeamIssueTable } from "@/components/examples/team-issue-table"
import { Installation } from "@/components/installation"
import { LayoutModes } from "@/components/layout-modes"
import { cn } from "@/lib/utils"

function Heading({
  as: Tag,
  id,
  className,
  children,
}: {
  as: "h2" | "h3"
  id?: string
  className: string
  children?: React.ReactNode
}) {
  return (
    <Tag id={id} className={cn("group scroll-m-24 font-semibold tracking-tight", className)}>
      {children}
      {id && (
        <a
          href={`#${id}`}
          aria-label="Link to this section"
          className="text-muted-foreground ms-2 opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
        >
          #
        </a>
      )}
    </Tag>
  )
}

function DocsLink({ href = "", children, ...props }: React.ComponentProps<"a">) {
  const className = "font-medium underline underline-offset-4"
  if (href === "/" || href.startsWith("/docs/")) {
    const [to, hash] = href.split("#")
    return (
      <Link to={to} hash={hash} className={className}>
        {children}
      </Link>
    )
  }
  if (href.startsWith("/")) {
    return (
      <a href={`${import.meta.env.BASE_URL}${href.slice(1)}`} className={className} download>
        {children}
      </a>
    )
  }
  const external = /^https?:/.test(href)
  return (
    <a href={href} className={className} {...(external && { target: "_blank", rel: "noreferrer" })} {...props}>
      {children}
    </a>
  )
}

function Pre({
  "data-code": code,
  "data-lang": lang,
  "data-title": title,
  ...props
}: React.ComponentProps<"pre"> & {
  "data-code"?: string
  "data-lang"?: string
  "data-title"?: string
}) {
  return (
    <CodeFrame code={code ?? ""} lang={lang} title={title}>
      <pre {...props} />
    </CodeFrame>
  )
}

// A list of links rendered as cards; agents see the plain list.
function Cards({ children }: { children: React.ReactNode }) {
  return (
    <div className="[&_li]:hover:bg-muted/50 [&_a]:after:absolute [&_a]:after:inset-0 [&_a]:block [&_a]:no-underline [&_a]:text-base [&_a]:text-foreground [&_li]:relative [&_li]:rounded-lg [&_li]:border [&_li]:p-4 [&_li]:text-sm [&_li]:text-muted-foreground [&_li]:leading-relaxed [&_ul]:grid [&_ul]:list-none [&_ul]:gap-3 [&_ul]:ps-0 sm:[&_ul]:grid-cols-2">
      {children}
    </div>
  )
}

function elementChildren(node: React.ReactNode) {
  return React.Children.toArray(node).filter(React.isValidElement<{ children?: React.ReactNode }>)
}

function headerLabels(tableChildren: React.ReactNode) {
  const [head] = elementChildren(tableChildren)
  const [headerRow] = elementChildren(head?.props.children)
  return elementChildren(headerRow?.props.children).map((cell) => String(cell.props.children))
}

function DocsTable({ children, ...props }: React.ComponentProps<"table">) {
  const hasTypeColumn = headerLabels(children)[1] === "Type"
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table
        className={cn(
          "w-full text-sm [&_td:first-child]:whitespace-nowrap [&_td:last-child]:min-w-36 [&_td_code]:whitespace-nowrap",
          hasTypeColumn && "[&_td:nth-child(2)_code]:text-sky-700 dark:[&_td:nth-child(2)_code]:text-sky-300"
        )}
        {...props}
      >
        {children}
      </table>
    </div>
  )
}

export const mdxComponents: MDXComponents = {
  h2: (props) => <Heading as="h2" className="mt-6 text-xl first:mt-0" {...props} />,
  h3: (props) => <Heading as="h3" className="mt-2 text-base" {...props} />,
  p: (props) => <p className="leading-relaxed" {...props} />,
  a: DocsLink,
  ul: (props) => <ul className="flex list-disc flex-col gap-1.5 ps-5 leading-relaxed" {...props} />,
  ol: (props) => <ol className="flex list-decimal flex-col gap-1.5 ps-5 leading-relaxed" {...props} />,
  pre: Pre,
  blockquote: (props) => (
    <blockquote
      className="bg-muted/40 text-muted-foreground rounded-lg border px-4 py-3 text-sm leading-relaxed [&_strong]:text-foreground"
      {...props}
    />
  ),
  table: DocsTable,
  th: (props) => (
    <th className="bg-muted/40 text-muted-foreground px-4 py-2.5 text-start text-xs font-medium" {...props} />
  ),
  td: (props) => (
    <td
      className="text-muted-foreground border-t px-4 py-3 align-top leading-relaxed [&_code]:text-foreground"
      {...props}
    />
  ),
  CodeBlock,
  ComponentPreview,
  Installation,
  LayoutModes,
  Cards,
  TeamIssueTable,
  ReactIssueTable,
  PaginatedIssueTable: () => <PaginatedIssueTable issues={manyIssues} />,
}
