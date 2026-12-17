import examples from "virtual:examples"

import { cn } from "@/lib/utils"
import { CopyButton } from "@/components/copy-button"

export function CodeBlock({
  name,
  title,
  className,
}: {
  name: keyof typeof examples
  title?: string
  className?: string
}) {
  const { code, html, lang } = examples[name]

  return (
    <figure className={cn("bg-muted/50 relative min-w-0 overflow-hidden rounded-lg border", className)}>
      {title && (
        <figcaption className="text-muted-foreground border-b px-4 py-3 pe-12 font-mono text-xs [overflow-wrap:anywhere]">{title}</figcaption>
      )}
      <CopyButton value={code} className="bg-muted hover:bg-accent absolute end-2 top-2" />
      <div
        className={cn(
          "[&_pre]:overflow-x-auto [&_pre]:py-3.5 [&_pre]:ps-4 [&_pre]:pe-12 [&_pre]:text-[13px] [&_pre]:leading-relaxed",
          lang === "bash" && "[&_pre]:whitespace-pre-wrap [&_pre]:[overflow-wrap:anywhere]"
        )}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </figure>
  )
}
