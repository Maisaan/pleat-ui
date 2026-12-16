"use client"

import * as React from "react"
import { Check, Copy } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/registry/new-york/ui/button"

const COPIED_RESET_MS = 2000

export function CopyButton({ value, className }: { value: string; className?: string }) {
  const [hasCopied, setHasCopied] = React.useState(false)

  React.useEffect(() => {
    if (!hasCopied) return
    const timeout = setTimeout(() => setHasCopied(false), COPIED_RESET_MS)
    return () => clearTimeout(timeout)
  }, [hasCopied])

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className={cn("size-7", className)}
      onClick={async () => {
        await navigator.clipboard.writeText(value)
        setHasCopied(true)
      }}
    >
      <span className="sr-only">{hasCopied ? "Copied" : "Copy"}</span>
      {hasCopied ? <Check /> : <Copy />}
    </Button>
  )
}
