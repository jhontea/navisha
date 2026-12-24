"use client"

import Link from "next/link"
import { MapIcon } from "lucide-react"

import { LoadError } from "@/components/LoadError"
import { buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { EntryArt } from "@/features/activity/components/timeline/EntryArt"
import { useActivities } from "@/features/activity/hooks/useActivities"
import { useDayTimeline } from "@/features/activity/hooks/useDayTimeline"
import { dayProgress, dayRow } from "@/features/activity/lib/dayRow"
import { interleaveTimeline } from "@/features/activity/lib/timeline"
import { tripTimingLabel } from "@/features/trip/lib/home"
import { getTripDateMetrics, toLocalISODate } from "@/features/trip/lib/status"
import type { Day, TripDetail } from "@/features/trip/types"
import { useNow } from "@/lib/useNow"
import { cn } from "@/lib/utils"
import { TodaySkeleton } from "./SummarySkeleton"

const MAX_STOPS = 3

/** Today at a glance, or the first day of a trip that has not started. */
export function TodayCard({ trip, day }: { trip: TripDetail; day: Day }) {
  const timeline = useDayTimeline(trip.id, day.id, day.date)
  // The timeline reads a failed day as an empty one.
  const plans = useActivities(day.id)
  const failed = plans.isError && !plans.data
  const now = useNow()
  if (timeline.isLoading) return <TodaySkeleton />

  const isToday = day.date === toLocalISODate(now)
  const items = interleaveTimeline(timeline.activities, timeline.staticItems).map((entry) => ({ entry, row: dayRow(entry) }))
  const timed = items.filter((i) => i.row.start)
  const { current } = dayProgress(items.map((i) => i.row), isToday ? now.toTimeString().slice(0, 5) : null)
  // From the plan going on now; at the end of the day, its last ones.
  const next = isToday ? timed.findIndex((i) => i.row.key === current?.key) : 0
  const over = isToday && timed.length > 0 && next === -1
  const from = Math.max(0, Math.min(next === -1 ? Infinity : next, timed.length - MAX_STOPS))
  const stops = timed.slice(from, from + MAX_STOPS)

  const metrics = getTripDateMetrics(trip.start_date, trip.end_date, now)
  const more = timed.length - from - stops.length
  const text = over
    ? "That was the last plan for today."
    : items.length === 0
      ? "Nothing planned for this day yet."
      : "Nothing planned at a set time."

  return (
    <Card render={<section aria-labelledby="today-heading" />} className="overflow-hidden p-0">
      <div className="bg-primary-soft p-3">
        <span className="inline-block rounded-full bg-card px-3 py-1 text-xs font-extrabold text-primary-soft-foreground">
          {isToday ? `Day ${day.day_number} of ${metrics.totalDays} · Today` : `${tripTimingLabel(metrics)} · Day ${day.day_number}`}
        </span>
        {!failed && stops.length > 0 && (
          <ol aria-hidden="true" className="flex px-1 pt-4 pb-1 md:px-5 md:pb-3">
            {stops.map(({ entry, row }, i) => (
              <li
                key={row.key}
                className={cn(
                  "relative grid min-w-0 flex-1 justify-items-center gap-1 text-sm font-extrabold text-foreground tabular-nums",
                  // From the middle of this picture to the middle of the next one.
                  i < stops.length - 1 &&
                    "before:absolute before:top-6 before:left-1/2 before:w-full before:border-t-2 before:border-dashed before:border-input md:before:top-8",
                )}
              >
                <EntryArt
                  entry={entry}
                  row={row}
                  className="relative size-12 rounded-full bg-primary-soft md:size-16 [&_svg]:size-7 md:[&_svg]:size-8"
                />
                {row.start}
              </li>
            ))}
          </ol>
        )}
      </div>
      <div className="flex flex-col gap-3 p-pad">
        <div>
          <p className="text-xs text-muted-foreground md:text-sm">
            {new Date(day.date + "T00:00:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" })}
          </p>
          <h2 id="today-heading" className="line-clamp-3 font-display text-2xl font-extrabold wrap-anywhere text-foreground md:text-4xl">
            {day.title || `Day ${day.day_number}`}
          </h2>
        </div>
        {failed ? (
          <LoadError title="Couldn’t load the plans for this day" retrying={plans.isFetching} onRetry={() => void plans.refetch()} />
        ) : over || stops.length === 0 ? (
          <p className="text-base leading-relaxed text-foreground">{text}</p>
        ) : (
          <ol className="grid gap-1.5 text-base text-foreground">
            {stops.map(({ row }) => (
              <li key={row.key} className="grid grid-cols-[3.25rem_minmax(0,1fr)]">
                <span className="font-extrabold text-primary tabular-nums">{row.start}</span>
                <span className="line-clamp-2 wrap-anywhere">{row.title}</span>
              </li>
            ))}
            {more > 0 && <li className="pl-[3.25rem] text-sm text-muted-foreground">{more} more</li>}
          </ol>
        )}
        {isToday && (
          <div className="flex gap-1" role="img" aria-label={`Day ${metrics.currentDay} of ${metrics.totalDays}`}>
            {trip.days.map((d) => (
              <span
                key={d.id}
                className={cn(
                  "h-2 flex-1 rounded-full",
                  d.date < day.date ? "bg-primary-soft-pressed" : d.id === day.id ? "bg-primary" : "bg-primary-soft",
                )}
              />
            ))}
          </div>
        )}
        <div className="flex gap-3 *:flex-auto *:px-3 md:*:flex-none md:*:px-6">
          <Link href={`/trips/${trip.id}#day-${day.id}`} className={buttonVariants()}>
            {isToday ? "Open today’s plan" : "Open first day"}
          </Link>
          <Link href={`/trips/${trip.id}/map?day=${day.id}`} className={buttonVariants({ variant: "soft" })}>
            <MapIcon aria-hidden="true" />
            Day map
          </Link>
        </div>
      </div>
    </Card>
  )
}
