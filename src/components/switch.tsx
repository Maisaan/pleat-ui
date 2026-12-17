import type * as React from "react"

import { cn } from "@/lib/utils"

export function Switch({ className, ...props }: Omit<React.ComponentProps<"input">, "type" | "role">) {
  return (
    <input
      type="checkbox"
      // biome-ignore lint/a11y/useAriaPropsForRole: a native checkbox exposes its checked state; aria-checked would conflict
      role="switch"
      className={cn(
        "bg-input checked:bg-primary focus-visible:ring-ring/50 dark:before:bg-background dark:checked:before:bg-primary-foreground relative h-5 w-9 shrink-0 cursor-pointer appearance-none rounded-full transition-colors outline-none before:absolute before:top-0.5 before:left-0.5 before:size-4 before:rounded-full before:bg-white before:shadow-xs before:transition-transform checked:before:translate-x-4 focus-visible:ring-[3px]",
        className
      )}
      {...props}
    />
  )
}
