import { cn } from "@/lib/utils"
import { getCurrencySymbol } from "@/lib/currency"

/**
 * Round badge with the currency symbol (Rp, $, ¥, …). Replaces flag emoji,
 * which Windows does not render. Decorative: the code/name is always shown
 * as text next to it.
 */
export function CurrencyBadge({ code, className }: { code: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex h-8 min-w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft-hover px-1 text-xs font-extrabold text-primary-soft-foreground",
        className,
      )}
    >
      {getCurrencySymbol(code)}
    </span>
  )
}
