"use client"

import { useAutogenQuota } from "@/features/trip/hooks/useTrips"
import { cn } from "@/lib/utils"

/** Format UTC ISO string to WIB time (HH:MM). */
function toWIB(iso: string): string {
  const d = new Date(iso)
  // WIB = UTC+7
  const wib = new Date(d.getTime() + 7 * 60 * 60 * 1000)
  return wib.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" })
}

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
      {remaining} of {data.limit} AI uses left today · resets {toWIB(data.resets_at)} WIB
    </span>
  )
}
