"use client"

import { useEffect, useRef } from "react"

import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import type { Accommodation } from "@/features/accommodation/types"
import { TransportArt } from "@/features/transportation/components/TransportArt"
import { transportSticker } from "@/features/transportation/lib/transportType"
import type { Transportation } from "@/features/transportation/types"
import { formatWeekdayDate } from "@/lib/calendar"
import { cn } from "@/lib/utils"
import { bookingCounts, nightRuns, nightsHeading } from "../lib/bookings"

const SHELL = "grid gap-4 md:grid-cols-[22.5rem_minmax(0,1fr)] md:items-center"

/** The trip's days with the stay of each night drawn under them, and the transport between. */
export function NightsCard({
  days,
  stays,
  transports,
  today,
}: {
  days: { date: string }[]
  stays: Accommodation[]
  transports: Transportation[]
  today: string
}) {
  const scroller = useRef<HTMLDivElement>(null)
  const nights = Math.max(0, days.length - 1)
  const runs = nightRuns(days, stays)
  const booked = runs.reduce((sum, r) => sum + r.nights, 0)
  const todayIndex = days.findIndex((d) => d.date === today)
  const rides = days.flatMap(({ date }, i) => {
    // A ride in the middle of a stay would cover the stay's name; the list below has it.
    if (runs.some((r) => i > r.from && i < r.from + r.nights)) return []
    const ride = transports.find((t) => t.departure_datetime?.slice(0, 10) === date)
    return ride ? [{ i, ride }] : []
  })
  const at = (index: number) => `${((index + 0.5) / days.length) * 100}%`

  // A long trip scrolls sideways on phones: start with today in view.
  useEffect(() => {
    const el = scroller.current
    if (el && todayIndex > 0) el.scrollLeft = (el.scrollWidth * (todayIndex + 0.5)) / days.length - el.clientWidth / 2
  }, [todayIndex, days.length])

  return (
    <Card render={<section aria-labelledby="nights-heading" />} className={SHELL}>
      <div>
        <h2 id="nights-heading" className="font-display text-2xl font-extrabold text-balance text-foreground">
          {nightsHeading(booked, nights)}
        </h2>
        <p className="text-xs text-muted-foreground md:text-sm">{bookingCounts(transports, stays.length) ?? "Nothing booked yet"}</p>
      </div>
      <div
        ref={scroller}
        className="-mx-2 overflow-x-auto px-2 pb-1 scrollbar-none"
        // Scrolls only on long trips; a keyboard needs to reach it then.
        tabIndex={days.length > 7 ? 0 : undefined}
        role={days.length > 7 ? "region" : undefined}
        aria-label={days.length > 7 ? "Trip days and stays" : undefined}
      >
        <div style={{ minWidth: `${days.length * 2.75}rem` }}>
          <ol className="flex text-center text-xs text-muted-foreground md:text-sm">
            {days.map(({ date }, i) => {
              const isToday = i === todayIndex
              return (
                <li key={date} aria-current={isToday ? "date" : undefined} className="flex-1">
                  <span
                    className={cn(
                      "mx-auto block w-fit rounded-full px-2 text-xl font-extrabold tabular-nums md:px-3",
                      isToday ? "bg-primary text-primary-foreground" : "text-foreground",
                    )}
                  >
                    {Number(date.slice(8, 10))}
                  </span>
                  {isToday ? "Today" : formatWeekdayDate(date)?.slice(0, 3)}
                </li>
              )
            })}
          </ol>
          <div className={cn("relative mt-2 h-8 md:h-10", runs.length + rides.length === 0 && "hidden")}>
            <ul className="contents" aria-label="Where you sleep">
              {runs.map((run) => (
                <li
                  key={`${run.stay.id}-${run.from}`}
                  className="absolute top-1/2 -translate-y-1/2 truncate rounded-full border-x-2 border-card bg-primary-soft px-5 py-1 text-center text-xs font-extrabold text-primary-soft-foreground md:px-7 md:text-sm"
                  style={{ left: at(run.from), width: `${(run.nights / days.length) * 100}%` }}
                >
                  {run.stay.name}
                  <span className="sr-only">
                    , {run.nights} {run.nights === 1 ? "night" : "nights"} from {formatWeekdayDate(days[run.from].date)}
                  </span>
                </li>
              ))}
            </ul>
            {rides.map(({ i, ride }) => (
              <span key={ride.id} aria-hidden="true" className="absolute top-0 -translate-x-1/2" style={{ left: at(i) }}>
                <TransportArt type={ride.type} className={transportSticker(ride.type) ? undefined : "rounded-full bg-card"} />
              </span>
            ))}
          </div>
        </div>
      </div>
    </Card>
  )
}

/** Same size as the card with one stay in it. */
export function NightsSkeleton() {
  return (
    <Card className={SHELL} aria-hidden="true">
      <div>
        <Skeleton variant="text" className="h-8 w-64 max-w-full" />
        <Skeleton variant="text" className="mt-1.5 w-28" />
      </div>
      <div>
        <Skeleton variant="text" className="h-11" />
        <Skeleton variant="text" className="mt-2 h-8 md:h-10" />
      </div>
    </Card>
  )
}
