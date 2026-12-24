import { dayRow, type DayRowData } from "@/features/activity/lib/dayRow"
import { buildStaticItems, type TimelineEntry } from "@/features/activity/lib/timeline"
import type { Accommodation } from "@/features/accommodation/types"
import type { Transportation } from "@/features/transportation/types"

const MAX_ROWS = 3

/** The day in one sentence from its timed plans: "Senso-ji Temple at 10:00, then Tokyo Skytree at 15:00." */
export function daySentence(rows: Pick<DayRowData, "title" | "start">[], more: number): string {
  const parts = rows.map((r) => `${r.title} at ${r.start}`)
  if (more > 0) parts.push(`${more} more`)
  if (parts.length < 2) return parts.length ? `${parts[0]}.` : ""
  return `${parts.slice(0, -1).join(", ")}, then ${parts.at(-1)}.`
}

export interface ComingUpRow {
  date: string
  entry: TimelineEntry
  row: DayRowData
}

/** After `today`: the first day with nothing on it, and the next bookings. Null without days left. */
export function comingUp<D extends { id: string; date: string }>({
  days,
  today,
  activityCounts,
  transports,
  stays,
}: {
  days: D[]
  today: string
  activityCounts: Record<string, number>
  transports: Transportation[]
  stays: Accommodation[]
}): { from: string; to: string; openDay: D | undefined; rows: ComingUpRow[] } | null {
  const ahead = days.filter((d) => d.date > today)
  if (ahead.length === 0) return null
  const bookings = ahead.map((day) => ({ day, items: buildStaticItems(transports, stays, day.date) }))
  return {
    from: ahead[0].date,
    to: ahead[ahead.length - 1].date,
    openDay: bookings.find(({ day, items }) => !activityCounts[day.id] && items.length === 0)?.day,
    rows: bookings
      .flatMap(({ day, items }) => items.map((entry) => ({ date: day.date, entry, row: dayRow(entry) })))
      .slice(0, MAX_ROWS),
  }
}
