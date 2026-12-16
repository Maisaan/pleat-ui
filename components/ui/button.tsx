import * as React from "react"

import { cn } from "@/lib/utils"

// Stand-in with shadcn Button's props so the registry typechecks; replace via `npx shadcn add button`.
type ButtonProps = React.ComponentProps<"button"> & {
  variant?: "default" | "ghost" | "outline"
  size?: "default" | "sm" | "icon"
}

function Button({ className, variant = "default", size = "default", ...props }: ButtonProps) {
  return <button data-slot="button" data-variant={variant} data-size={size} className={cn(className)} {...props} />
}

export { Button }
