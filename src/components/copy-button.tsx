import * as React from "react"
import { Check, Copy } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/registry/new-york/ui/button"

const COPIED_RESET_MS = 2000

export function CopyButton({ value, label, className }: { value: string; label?: string; className?: string }) {
  const [hasCopied, setHasCopied] = React.useState(false)

  React.useEffect(() => {
    if (!hasCopied) return
    const timeout = setTimeout(() => setHasCopied(false), COPIED_RESET_MS)
    return () => clearTimeout(timeout)
  }, [hasCopied])

  const icon = hasCopied ? <Check /> : <Copy />
  return (
    <Button
      type="button"
      variant={label ? "outline" : "ghost"}
      size={label ? "sm" : "icon"}
      className={cn(!label && "size-7", className)}
      onClick={async () => {
        await navigator.clipboard.writeText(value)
        setHasCopied(true)
      }}
    >
      {icon}
      {label ? (
        <span aria-live="polite">{hasCopied ? "Copied" : label}</span>
      ) : (
        <span className="sr-only">{hasCopied ? "Copied" : "Copy"}</span>
      )}
    </Button>
  )
}
