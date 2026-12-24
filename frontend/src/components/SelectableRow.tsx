import type { ReactNode } from "react"
import { Check } from "lucide-react"

import { cn } from "@/lib/utils"

/**
 * A row the user ticks to keep (AI suggestions, generated draft activities):
 * any content followed by a checkbox mark, toggled as a whole.
 */
export function SelectableRow({
  selected,
  onToggle,
  disabled,
  children,
}: {
  selected: boolean
  onToggle: () => void
  disabled?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onToggle}
      disabled={disabled}
      className={cn(
        "flex min-h-11 w-full items-start gap-3 rounded-xl p-3 text-left transition-colors hover:bg-primary-soft focus-visible:outline-offset-0 disabled:cursor-not-allowed disabled:text-muted-foreground",
        !selected && "text-muted-foreground",
      )}
    >
      {children}
      <span
        className={cn(
          "ml-auto grid size-6 shrink-0 place-items-center rounded-sm border-2 transition-colors",
          selected ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card",
          disabled && "border-primary-soft-pressed bg-border text-muted-foreground",
        )}
        aria-hidden="true"
      >
        {selected && <Check className="size-4" strokeWidth={4} />}
      </span>
    </button>
  )
}
