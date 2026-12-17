import * as React from "react"
import { Check, Copy } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/registry/new-york/ui/button"

const COPIED_RESET_MS = 2000

export function CopyButton({
  value,
  label,
  className,
}: {
  value: string | (() => Promise<string>)
  label?: string
  className?: string
}) {
  const [status, setStatus] = React.useState<"Copied" | "Copy failed" | null>(null)

  React.useEffect(() => {
    if (!status) return
    const timeout = setTimeout(() => setStatus(null), COPIED_RESET_MS)
    return () => clearTimeout(timeout)
  }, [status])

  async function copy() {
    try {
      if (typeof value === "string") {
        await navigator.clipboard.writeText(value)
      } else {
        // Safari needs the write to start during the click, before the fetch resolves.
        const text = value().then((body) => new Blob([body], { type: "text/plain" }))
        await navigator.clipboard.write([new ClipboardItem({ "text/plain": text })])
      }
      setStatus("Copied")
    } catch {
      setStatus("Copy failed")
    }
  }

  return (
    <Button
      type="button"
      variant={label ? "outline" : "ghost"}
      size={label ? "sm" : "icon"}
      className={cn(!label && "size-7", className)}
      onClick={copy}
    >
      {status === "Copied" ? <Check /> : <Copy />}
      <span className={label ? undefined : "sr-only"} aria-live="polite">
        {status ?? label ?? "Copy"}
      </span>
    </Button>
  )
}
