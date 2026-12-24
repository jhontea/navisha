import { cn } from "@/lib/utils"
import { addDaysISO, getInclusiveDayCount } from "../lib/dates"

/** Read-only weekday and date tiles for the first `max` days of a range. To pick a day, use DateCircles. */
export function DateTiles({ start, end, max, className }: { start: string; end: string; max: number; className?: string }) {
  const count = Math.min(getInclusiveDayCount(start, end) ?? 0, max)
  if (!count) return null
  return (
    <ol className={cn("flex flex-wrap gap-1", className)}>
      {Array.from({ length: count }, (_, i) => {
        const date = addDaysISO(start, i)
        return (
          <li key={date}>
            <DateTile date={date} />
          </li>
        )
      })}
    </ol>
  )
}

/** One tile: "Sun" over "24". */
export function DateTile({ date, className }: { date: string; className?: string }) {
  return (
    <span
      className={cn(
        "block min-w-11 rounded-lg bg-primary-soft p-1 text-center text-xs text-primary-soft-foreground",
        className,
      )}
    >
      {new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" })}
      <b className="block text-xl font-extrabold tabular-nums">{Number(date.slice(8))}</b>
    </span>
  )
}
