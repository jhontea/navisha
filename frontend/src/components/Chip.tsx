import { forwardRef, type ButtonHTMLAttributes, type ComponentType } from "react"

import { cn } from "@/lib/utils"

type ChipProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type"> & {
  /** Selected state, exposed as aria-pressed. Leave out for a plain action chip. */
  pressed?: boolean
  icon?: ComponentType<{ className?: string }>
  /** Extra classes for the icon, e.g. a category tint. */
  iconClassName?: string
}

/** Choice or filter pill: soft, solid when chosen. Use instead of a hand-styled <button aria-pressed>. */
export const Chip = forwardRef<HTMLButtonElement, ChipProps>(function Chip(
  { pressed, icon: Icon, iconClassName, className, children, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      aria-pressed={pressed}
      className={cn(
        "inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-primary-soft px-4 text-sm font-extrabold whitespace-nowrap text-primary-soft-foreground transition-colors hover:bg-primary-soft-hover disabled:cursor-not-allowed disabled:bg-border disabled:text-muted-foreground",
        pressed && "bg-primary text-primary-foreground hover:bg-primary-hover",
        className,
      )}
      {...props}
    >
      {Icon && (
        <Icon
          // A category tint would be unreadable on the solid selected chip.
          className={cn("size-5 shrink-0", !pressed && iconClassName)}
          aria-hidden="true"
        />
      )}
      {children}
    </button>
  )
})
