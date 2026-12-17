import { toJsxRuntime } from "hast-util-to-jsx-runtime"
import * as React from "react"
import { Fragment, jsx, jsxs } from "react/jsx-runtime"
import examples from "virtual:examples"

import { cn } from "@/lib/utils"
import { CopyButton } from "@/components/copy-button"
import { Button } from "@/registry/new-york/ui/button"

type HighlightedCode = (typeof examples)[keyof typeof examples]

export function CodeFrame({
  code,
  lang,
  title,
  collapsible = false,
  className,
  children,
}: {
  code: string
  lang?: string
  title?: string
  collapsible?: boolean
  className?: string
  children: React.ReactNode
}) {
  const [expanded, setExpanded] = React.useState(!collapsible)
  const bodyId = React.useId()

  return (
    <figure className={cn("bg-muted/50 relative min-w-0 overflow-hidden rounded-lg border", className)}>
      {title && (
        <figcaption className="text-muted-foreground border-b px-4 py-3 pe-12 font-mono text-xs [overflow-wrap:anywhere]">
          {title}
        </figcaption>
      )}
      <CopyButton value={code} className="bg-muted hover:bg-accent absolute end-2 top-2 z-10" />
      <div
        id={bodyId}
        className={cn(
          "[&_pre]:overflow-x-auto [&_pre]:py-3.5 [&_pre]:ps-4 [&_pre]:pe-12 [&_pre]:text-[13px] [&_pre]:leading-relaxed",
          lang === "bash" && "[&_pre]:whitespace-pre-wrap [&_pre]:[overflow-wrap:anywhere]",
          collapsible && (expanded ? "max-h-[36rem] overflow-y-auto" : "max-h-64 overflow-hidden")
        )}
      >
        {children}
      </div>
      {collapsible && (
        <div
          className={cn(
            "flex justify-center p-2",
            !expanded && "from-muted absolute inset-x-0 bottom-0 bg-gradient-to-t to-transparent pt-16"
          )}
        >
          <Button
            variant="outline"
            size="sm"
            aria-expanded={expanded}
            aria-controls={bodyId}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? "Collapse" : "Expand"}
          </Button>
        </div>
      )}
    </figure>
  )
}

export function CodeView({
  source: { code, hast, lang },
  ...props
}: {
  source: HighlightedCode
  title?: string
  collapsible?: boolean
  className?: string
}) {
  return (
    <CodeFrame code={code} lang={lang} {...props}>
      <div>{toJsxRuntime(hast, { Fragment, jsx, jsxs })}</div>
    </CodeFrame>
  )
}

export function CodeBlock({
  name,
  title,
  className,
}: {
  name: keyof typeof examples
  title?: string
  className?: string
}) {
  return <CodeView source={examples[name]} title={title} className={className} />
}
