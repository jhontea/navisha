import type { ReactNode } from "react"

/** One timeline row of a shared trip: time column, icon on a vertical rail, and the card. */
export function TimelineRow({ time, icon, children }: { time?: string | null; icon: ReactNode; children: ReactNode }) {
  return (
    <div className="relative grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-1.5 sm:grid-cols-[3.5rem_2.75rem_minmax(0,1fr)] sm:gap-x-2">
      {/* Phones skip the time column: each card already shows its time. */}
      <div className="hidden items-start justify-end pt-2.5 sm:flex">
        {time && (
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-bold tabular-nums text-foreground">{time}</span>
        )}
      </div>
      <div className="relative flex justify-center before:absolute before:inset-y-0 before:left-1/2 before:w-0.5 before:-translate-x-1/2 before:rounded-full before:bg-border">
        <div className="relative z-10 pt-0.5">{icon}</div>
      </div>
      <div className="min-w-0 pb-3">{children}</div>
    </div>
  )
}
