import { codeToHtml } from "shiki"

import { cn } from "@/lib/utils"
import { CopyButton } from "@/components/copy-button"

export async function CodeBlock({
  code,
  lang = "tsx",
  title,
  className,
}: {
  code: string
  lang?: "tsx" | "bash"
  title?: string
  className?: string
}) {
  const html = await codeToHtml(code, {
    lang,
    themes: { light: "github-light", dark: "github-dark" },
    defaultColor: false,
  })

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
