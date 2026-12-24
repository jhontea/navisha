import { Car, Footprints, Plus } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { tightText, travelLabel, travelText, type TravelLeg } from "../../lib/travel"

/**
 * Dashed line between two rows: the travel time ("12 min walk", in warning colour when the time
 * is too short) and, today, an hour or more of free time with a button to fill it.
 */
export function GapLine({
  leg,
  gap,
  onFill,
  hidden,
}: {
  leg?: TravelLeg
  gap: { start: string; end: string } | null
  onFill: () => void
  hidden?: boolean
}) {
  const Icon = leg?.mode === "walk" ? Footprints : Car
  const tight = leg?.tight && leg.gap_minutes != null
  return (
    <div
      className={cn(
        "ml-6 flex items-center justify-between gap-2 border-l-2 border-dashed border-primary-soft-pressed pl-3 text-xs text-muted-foreground md:text-sm",
        !gap && "py-2",
        hidden && "invisible",
      )}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 py-1">
        {gap && (
          <span className="tabular-nums">
            <span className="sr-only">Free time </span>
            {gap.start} – {gap.end}
          </span>
        )}
        {leg && (
          <span className={cn("flex items-center gap-1.5", tight && "text-warning")}>
            <Icon className="size-4 shrink-0" aria-hidden="true" />
            <span aria-hidden="true">
              {travelText(leg)}
              {tight && ` · ${tightText(leg)}`}
            </span>
            <span className="sr-only">{travelLabel(leg)}</span>
          </span>
        )}
      </div>
      {gap && (
        <Button variant="ghost" onClick={onFill} aria-label={`Fill gap, ${gap.start} to ${gap.end}`}>
          <Plus aria-hidden="true" />
          Fill gap
        </Button>
      )}
    </div>
  )
}
