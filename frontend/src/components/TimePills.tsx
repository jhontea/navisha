"use client"

import { cn } from "@/lib/utils"

export interface TimePill {
  id: string
  /** "06:00 – 07:00" or "17:30" */
  label: string
  /** Read by screen readers after the time, e.g. the activity title. */
  description?: string
}

/**
 * Times of the selected day as pills (docs/DESIGN.md §5 TimePills). Picking
 * one jumps to that activity; the current one is solid blue.
 */
export function TimePills({
  items,
  value,
  onChange,
  className,
  "aria-label": ariaLabel = "Times",
}: {
  items: TimePill[]
  value: string | null
  onChange: (id: string) => void
  className?: string
  "aria-label"?: string
}) {
  return (
    <div aria-label={ariaLabel} role="group" className={cn("-mx-1.5 flex gap-2 overflow-x-auto p-1.5 scrollbar-none", className)}>
      {items.map((item) => {
        const pressed = item.id === value
        return (
          <button
            key={item.id}
            type="button"
            aria-pressed={pressed}
            aria-label={item.description ? `${item.label}, ${item.description}` : undefined}
            onClick={() => onChange(item.id)}
            className={cn(
              "h-11 shrink-0 whitespace-nowrap rounded-full px-4 text-sm font-extrabold tabular-nums transition-colors",
              pressed
                ? "bg-primary text-primary-foreground"
                : "bg-primary-soft text-primary-soft-foreground hover:bg-primary-soft-hover",
            )}
          >
            {item.label}
          </button>
        )
      })}
    </div>
  )
}
