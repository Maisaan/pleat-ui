import * as React from "react"

import { cn } from "@/lib/utils"

type SegmentedOption<T extends string | number> = {
  value: T
  label: React.ReactNode
  title?: string
}

export function SegmentedControl<T extends string | number>({
  label,
  value,
  options,
  onChange,
  size = "default",
  className,
}: {
  label: string
  value: T
  options: SegmentedOption<T>[]
  onChange: (value: T) => void
  size?: "default" | "sm"
  className?: string
}) {
  const name = React.useId()

  return (
    <div role="radiogroup" aria-label={label} className={cn("bg-muted inline-flex rounded-lg p-0.5", className)}>
      {options.map((option) => (
        <label
          key={option.value}
          title={option.title}
          className={cn(
            "text-muted-foreground hover:text-foreground has-checked:bg-background has-checked:text-foreground has-focus-visible:ring-ring/50 flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md whitespace-nowrap select-none has-checked:shadow-xs has-focus-visible:ring-[3px] [&_svg]:size-4",
            size === "sm" ? "h-7 px-2 text-xs" : "h-8 px-3 text-sm"
          )}
        >
          <input
            type="radio"
            name={name}
            className="sr-only"
            checked={option.value === value}
            onChange={() => onChange(option.value)}
          />
          {option.label}
        </label>
      ))}
    </div>
  )
}
