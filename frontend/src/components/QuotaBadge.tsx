"use client"

import { useAutogenQuota } from "@/features/trip/hooks/useTrips"
import { formatWIB } from "@/lib/calendar"
import { cn } from "@/lib/utils"

/**
 * AI uses left today and when they reset (WIB), under any AI button.
 * Hidden when the quota is disabled or loading.
 */
export function QuotaBadge({ className }: { className?: string }) {
  const { data } = useAutogenQuota()
  if (!data || data.disabled || data.limit <= 0) return null
  const remaining = Math.max(0, data.remaining)

  return (
    <span className={cn("text-xs text-muted-foreground tabular-nums md:text-sm", remaining === 0 && "font-extrabold text-foreground", className)}>
      {remaining} of {data.limit} AI uses left today · resets {formatWIB(data.resets_at)} WIB
    </span>
  )
}
