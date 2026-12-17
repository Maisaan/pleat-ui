import { ChevronDown, ExternalLink, FileText } from "lucide-react"
import { DropdownMenu } from "radix-ui"

import { CopyButton } from "@/components/copy-button"
import { SITE_URL } from "@/lib/site"
import { Button } from "@/registry/new-york/ui/button"

const ITEM_CLASS =
  "focus:bg-accent flex cursor-default items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-none select-none [&_svg]:size-4 [&_svg]:text-muted-foreground"

export function CopyPage({ markdownPath }: { markdownPath: string }) {
  const localUrl = `${import.meta.env.BASE_URL}${markdownPath.slice(1)}`
  const publicUrl = `${SITE_URL}${markdownPath}`
  const prompt = encodeURIComponent(`Read ${publicUrl} so I can ask questions about it.`)

  async function markdown() {
    const response = await fetch(localUrl)
    if (!response.ok) throw new Error(`Could not load ${localUrl}`)
    return response.text()
  }

  return (
    <div className="flex w-fit">
      <CopyButton value={markdown} label="Copy page" className="rounded-e-none" />
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <Button variant="outline" size="sm" className="rounded-s-none border-s-0 px-2" aria-label="More page options">
            <ChevronDown />
          </Button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            sideOffset={4}
            className="bg-background z-30 min-w-52 rounded-lg border p-1 shadow-md"
          >
            <DropdownMenu.Item asChild className={ITEM_CLASS}>
              <a href={localUrl} target="_blank" rel="noreferrer">
                <FileText /> View as Markdown
              </a>
            </DropdownMenu.Item>
            <DropdownMenu.Item asChild className={ITEM_CLASS}>
              <a href={`https://claude.ai/new?q=${prompt}`} target="_blank" rel="noreferrer">
                <ExternalLink /> Open in Claude
              </a>
            </DropdownMenu.Item>
            <DropdownMenu.Item asChild className={ITEM_CLASS}>
              <a href={`https://chatgpt.com/?q=${prompt}`} target="_blank" rel="noreferrer">
                <ExternalLink /> Open in ChatGPT
              </a>
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </div>
  )
}
