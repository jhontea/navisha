import * as React from "react"

import { cn } from "@/lib/utils"

type InputProps = React.ComponentProps<"input"> & {
  /**
   * default: bordered field.
   * bare: no border, background or focus ring, for an input sitting inside a
   * wrapper that draws them (icon + input groups, inline amount fields).
   */
  variant?: "default" | "bare"
}

/**
 * The one field look (docs/DESIGN.md §5): 48px, 16px radius, 16px text (smaller text makes iOS
 * zoom in), 1px line, 2px when invalid. Shared by Input, Textarea, NativeSelect and SelectTrigger.
 */
export const fieldClass =
  "min-h-12 w-full min-w-0 rounded-lg border border-input bg-card px-4 py-2 text-base text-foreground transition-colors placeholder:text-muted-foreground hover:border-primary focus-visible:border-primary focus-visible:-outline-offset-1 focus-visible:outline-primary disabled:border-border disabled:bg-border disabled:text-muted-foreground aria-invalid:border-destructive aria-invalid:shadow-[inset_0_0_0_1px_hsl(var(--destructive))]"

/** The same field drawn by a wrapper around `variant="bare"` inputs (icon or unit + input). */
export const fieldGroupClass =
  "flex min-h-12 w-full min-w-0 items-center rounded-lg border border-input bg-card transition-colors hover:border-primary focus-within:border-primary focus-within:outline-3 focus-within:-outline-offset-1 focus-within:outline-primary has-[input:disabled]:border-border has-[input:disabled]:bg-border has-aria-invalid:border-destructive has-aria-invalid:shadow-[inset_0_0_0_1px_hsl(var(--destructive))]"

const VARIANT: Record<NonNullable<InputProps["variant"]>, string> = {
  default: cn("flex", fieldClass),
  bare: "flex h-auto w-full min-w-0 border-0 bg-transparent p-0 text-base placeholder:text-muted-foreground focus-visible:outline-hidden disabled:text-muted-foreground",
}

// Native <input> wrapped in forwardRef so React Hook Form's register() ref attaches.
const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, variant = "default", ...props }, ref) => (
    <input
      ref={ref}
      type={type}
      data-slot="input"
      className={cn(VARIANT[variant], className)}
      {...props}
    />
  ),
)
Input.displayName = "Input"

export { Input }
