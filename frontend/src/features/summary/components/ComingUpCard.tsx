"use client"

import Link from "next/link"
import { ChevronRight } from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { useAccommodations } from "@/features/accommodation/hooks/useAccommodations"
import { EntryArt } from "@/features/activity/components/timeline/EntryArt"
import { useTransportations } from "@/features/transportation/hooks/useTransportations"
import type { TripOverviewResponse } from "@/features/trip/overview"
import { formatShortRange } from "@/lib/calendar"
import { comingUp } from "../lib/overview"
import { ComingUpSkeleton } from "./SummarySkeleton"

/** The days after today: one that is still open, and the next bookings. */
export function ComingUpCard({ overview, today }: { overview: TripOverviewResponse; today: string }) {
  const { trip } = overview
  const transports = useTransportations(trip.id)
  const stays = useAccommodations(trip.id)
  if (transports.isLoading || stays.isLoading) return <ComingUpSkeleton />

  const next = comingUp({
    days: trip.days,
    today,
    activityCounts: overview.activity_count_by_day ?? {},
    transports: transports.data?.items ?? [],
    stays: stays.data?.items ?? [],
  })
  if (!next) return null
  const failed = (transports.isError && !transports.data) || (stays.isError && !stays.data)

  return (
    <Card render={<section aria-labelledby="coming-up-heading" />} className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="coming-up-heading" className="font-display text-xl font-extrabold text-foreground">
          Coming up
        </h2>
        <p className="shrink-0 text-xs text-muted-foreground md:text-sm">{formatShortRange(next.from, next.to)}</p>
      </div>
      {/* Without the bookings, a travel day could look open. */}
      {next.openDay && !failed && (
        <Link
          href={`/trips/${trip.id}#day-${next.openDay.id}`}
          className="flex items-center gap-3 rounded-xl bg-primary-soft px-4 py-3 text-sm text-primary-soft-foreground transition-colors hover:bg-primary-soft-hover"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-xl font-extrabold tracking-tight">Day {next.openDay.day_number} is open</span>
            Plan {new Date(next.openDay.date + "T00:00:00").toLocaleDateString("en-GB", { weekday: "long" })}
          </span>
          <ChevronRight className="size-5 shrink-0 text-primary" aria-hidden="true" />
        </Link>
      )}
      {next.rows.length > 0 ? (
        <ul>
          {next.rows.map(({ date, entry, row }) => (
            <li key={row.key} className="grid grid-cols-[2rem_minmax(0,1fr)] items-center gap-x-2 py-2 md:grid-cols-[3rem_2.5rem_minmax(0,1fr)] md:gap-x-4 md:py-3">
              <span className="hidden text-sm font-extrabold text-foreground tabular-nums md:block">{row.start}</span>
              <EntryArt entry={entry} row={row} />
              <div className="wrap-anywhere">
                <h3 className="line-clamp-2 text-sm tracking-tight text-foreground md:text-base">{row.title}</h3>
                <p className="line-clamp-2 text-xs text-muted-foreground tabular-nums md:text-sm">
                  {row.start && <span className="mr-2 font-extrabold text-primary md:hidden">{row.start} </span>}
                  {[formatShortRange(date, null), row.meta].filter(Boolean).join(" · ")}
                </p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{failed ? "Couldn’t load your bookings." : "No bookings for these days."}</p>
      )}
      <Link href={`/trips/${trip.id}/bookings`} className={buttonVariants({ variant: "soft" })}>
        See bookings
      </Link>
    </Card>
  )
}
