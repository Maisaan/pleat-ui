import * as React from "react"
import { Check, ChevronDown, Copy, ExternalLink, FileText } from "lucide-react"
import { DropdownMenu } from "radix-ui"

import { SITE_URL } from "@/lib/site"
import { Button } from "@/registry/new-york/ui/button"

const COPIED_RESET_MS = 2000
const ITEM_CLASS =
  "focus:bg-accent flex cursor-default items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-none select-none [&_svg]:size-4 [&_svg]:text-muted-foreground"

function askPrompt(markdownUrl: string) {
  return `Read ${markdownUrl} so I can ask questions about it.`
}

export function CopyPage({ markdownPath }: { markdownPath: string }) {
  const [hasCopied, setHasCopied] = React.useState(false)
  const localUrl = `${import.meta.env.BASE_URL}${markdownPath.slice(1)}`
  const publicUrl = `${SITE_URL}${markdownPath}`
  const prompt = encodeURIComponent(askPrompt(publicUrl))

  React.useEffect(() => {
    if (!hasCopied) return
    const timeout = setTimeout(() => setHasCopied(false), COPIED_RESET_MS)
    return () => clearTimeout(timeout)
  }, [hasCopied])

  async function copyMarkdown() {
    // Safari only allows clipboard writes started by the click, so hand it the pending fetch.
    const text = fetch(localUrl).then(async (response) => new Blob([await response.text()], { type: "text/plain" }))
    await navigator.clipboard.write([new ClipboardItem({ "text/plain": text })])
    setHasCopied(true)
  }

  return (
    <div className="flex w-fit">
      <Button variant="outline" size="sm" className="rounded-e-none" onClick={copyMarkdown}>
        {hasCopied ? <Check /> : <Copy />}
        <span aria-live="polite">{hasCopied ? "Copied" : "Copy page"}</span>
      </Button>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <Button variant="outline" size="sm" className="rounded-s-none border-s-0 px-2" aria-label="More page options">
            <ChevronDown />
          </Button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content align="end" sideOffset={4} className="bg-background z-30 min-w-52 rounded-lg border p-1 shadow-md">
            <DropdownMenu.Item asChild className={ITEM_CLASS}>
              <a href={localUrl} target="_blank" rel="noreferrer"><FileText /> View as Markdown</a>
            </DropdownMenu.Item>
            <DropdownMenu.Item asChild className={ITEM_CLASS}>
              <a href={`https://claude.ai/new?q=${prompt}`} target="_blank" rel="noreferrer"><ExternalLink /> Open in Claude</a>
            </DropdownMenu.Item>
            <DropdownMenu.Item asChild className={ITEM_CLASS}>
              <a href={`https://chatgpt.com/?q=${prompt}`} target="_blank" rel="noreferrer"><ExternalLink /> Open in ChatGPT</a>
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </div>
  )
}
