"use client"

import Link from "next/link"
import { ViewTransition, type ReactNode } from "react"
import { ChevronRight, MapPin, Navigation, StickyNote } from "lucide-react"

import { MoneyText } from "@/components/MoneyText"
import { Sticker } from "@/components/Sticker"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { useAccommodations } from "@/features/accommodation/hooks/useAccommodations"
import { EntryArt } from "@/features/activity/components/timeline/EntryArt"
import { useDayTimeline } from "@/features/activity/hooks/useDayTimeline"
import { dayProgress, dayRow, type DayRowData } from "@/features/activity/lib/dayRow"
import { interleaveTimeline, type TimelineEntry } from "@/features/activity/lib/timeline"
import { useNow } from "@/lib/useNow"
import { TRIP_COVER_SHARE } from "../lib/cover"
import { featuredStay, formatTripRange, tripTimingLabel } from "../lib/home"
import { buildMapsDirectionsToUrl } from "../lib/mapsUrl"
import { getTripDateMetrics, toLocalISODate } from "../lib/status"
import { splitTripTitle } from "../lib/title"
import { useTripOverview, type TripOverviewResponse } from "../overview"
import type { Day, Trip } from "../types"
import { TripCover, useOpenTripLink } from "./TripCard"
import { FeaturedDaySkeleton, FeaturedSheetSkeleton, FeaturedSideSkeleton } from "./TripsSkeleton"

const MAX_ROWS = 4
const COLUMNS = "md:grid md:grid-cols-[minmax(0,1.27fr)_minmax(0,1fr)] md:gap-4"

/**
 * The trip in progress, or the next one, with its day: today, or the first day of a trip that
 * has not started (docs/DESIGN.md §5 FeaturedTrip).
 */
export function FeaturedTrip({ trip }: { trip: Trip }) {
  const { data: overview, isError, refetch } = useTripOverview(trip.id)
  const today = toLocalISODate(useNow())
  const days = overview?.trip.days ?? []
  const day = days.find((d) => d.date === today) ?? days[0]

  if (overview && day) return <TripDay trip={trip} overview={overview} day={day} />
  return (
    <div className={COLUMNS}>
      <TripArticle trip={trip}>
        {isError || overview ? (
          <div className="flex flex-col gap-4">
            <p className="text-muted-foreground">{isError ? "Couldn't load the plans for this trip." : "This trip has no days yet."}</p>
            <div className="flex flex-wrap gap-2 *:flex-1">
              <OpenTripButton trip={trip} variant="default">
                Open trip
              </OpenTripButton>
              {isError && (
                <Button variant="soft" onClick={() => void refetch()}>
                  Try again
                </Button>
              )}
            </div>
          </div>
        ) : (
          <FeaturedSheetSkeleton />
        )}
      </TripArticle>
      {!isError && !overview && <FeaturedSideSkeleton />}
    </div>
  )
}

/** The cover with the trip's title, and a white sheet over its bottom edge. */
function TripArticle({ trip, children }: { trip: Trip; children: ReactNode }) {
  const { main, rest } = splitTripTitle(trip.title)
  return (
    <article className="-mx-edge flex flex-col overflow-hidden bg-card md:mx-0 md:rounded-3xl md:shadow-card">
      <div className="relative h-85 p-pad text-on-cover md:h-auto md:flex-[1_0_26.25rem]">
        <ViewTransition name={`trip-cover-${trip.id}`} share={TRIP_COVER_SHARE} default="none">
          <TripCover
            trip={trip}
            priority
            sizes="(min-width: 60rem) 680px, 100vw"
            className="absolute inset-0 h-full w-full [&_img]:object-[78%_50%]"
          />
        </ViewTransition>
        <div className="absolute inset-0 bg-linear-to-b from-shade/80 via-shade/55 via-35% to-shade/0 to-70%" aria-hidden="true" />
        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="line-clamp-4 font-display text-2xl font-extrabold text-balance wrap-anywhere md:text-4xl">
              {main}
              {rest && <span className="font-bold text-on-cover-muted"> {rest}</span>}
            </h1>
            <p className="mt-1 text-sm text-on-cover-muted tabular-nums md:text-base">{formatTripRange(trip.start_date, trip.end_date)}</p>
          </div>
          <span className="shrink-0 rounded-full bg-cover-button px-3 py-1 text-xs font-extrabold text-cover-button-foreground">
            {tripTimingLabel(getTripDateMetrics(trip.start_date, trip.end_date))}
          </span>
        </div>
      </div>
      <div className="relative -mt-8 rounded-t-3xl bg-card p-pad">{children}</div>
    </article>
  )
}

function OpenTripButton({ trip, variant, children }: { trip: Trip; variant: "default" | "soft"; children: ReactNode }) {
  return (
    <Link href={`/trips/${trip.id}`} {...useOpenTripLink(trip)} className={buttonVariants({ variant })}>
      {children}
    </Link>
  )
}

function DirectionsButton({ url, name }: { url: string; name: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Directions to ${name}`}
      title="Directions"
      className={buttonVariants({ variant: "soft", size: "icon" })}
    >
      <Navigation className="fill-current" aria-hidden="true" />
    </a>
  )
}

function TripDay({ trip, overview, day }: { trip: Trip; overview: TripOverviewResponse; day: Day }) {
  const timeline = useDayTimeline(trip.id, day.id, day.date)
  const { data: stays } = useAccommodations(trip.id)
  const now = useNow()

  const isToday = day.date === toLocalISODate(now)
  const items = interleaveTimeline(timeline.activities, timeline.staticItems).map((entry) => ({ entry, row: dayRow(entry) }))
  const { done, current } = dayProgress(items.map((i) => i.row), isToday ? now.toTimeString().slice(0, 5) : null)
  // Before the trip starts, its first timed plan takes the place of the next one.
  const main = isToday ? items.find((i) => i.row.key === current?.key) : (items.find((i) => i.row.start) ?? items[0])
  const rest = items.filter((i) => i !== main && !done.has(i.row.key))
  const earlier = items.filter((i) => done.has(i.row.key)).at(-1)
  const stay = featuredStay(stays?.items ?? [], day.date)
  const stayDirections =
    stay && buildMapsDirectionsToUrl({ lat: stay.lat, lng: stay.lng, name: stay.name, address: stay.location_name })

  const date = new Date(day.date + "T00:00:00")
  const weekday = (isToday ? now : date).toLocaleDateString("en-GB", { weekday: "long" })
  const shortDate = date.toLocaleDateString("en-GB", { day: "numeric", month: "short" })
  const directions = isToday ? main?.row.directionsUrl : null

  return (
    <div className={COLUMNS}>
      <TripArticle trip={trip}>
        {timeline.isLoading ? (
          <FeaturedSheetSkeleton />
        ) : (
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-6">
            <div className="flex min-w-0 flex-col gap-2 wrap-anywhere">
              <p className="flex flex-wrap items-center justify-between gap-x-3">
                <span className="text-sm font-extrabold text-primary">{isToday ? (current?.label ?? "Today") : "First up"}</span>
                <span className="text-xs text-muted-foreground tabular-nums md:text-sm">
                  {weekday} · {isToday ? now.toTimeString().slice(0, 5) : shortDate}
                </span>
              </p>
              <h2 className="line-clamp-3 font-display text-2xl font-extrabold text-foreground">
                {main?.row.start && <span className="text-primary tabular-nums">{main.row.start} </span>}
                {main?.row.title ?? (items.length === 0 ? "No plans yet" : "Nothing more at a set time")}
              </h2>
              {main?.row.meta && (
                <p className="flex items-start gap-1 text-xs text-muted-foreground md:text-sm">
                  {main.row.directionsUrl && <MapPin className="mt-px size-4 shrink-0 text-primary" aria-hidden="true" />}
                  <span className="line-clamp-2">{main.row.meta}</span>
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2 *:flex-1 md:flex-col md:*:flex-none">
              {directions && (
                <a href={directions} target="_blank" rel="noopener noreferrer" aria-label={`Directions to ${main!.row.title}`} className={buttonVariants()}>
                  <Navigation className="fill-current" aria-hidden="true" />
                  Directions
                </a>
              )}
              <OpenTripButton trip={trip} variant={directions ? "soft" : "default"}>
                {isToday ? "Open today’s plan" : "Open trip"}
              </OpenTripButton>
            </div>
          </div>
        )}
      </TripArticle>

      <div className="flex min-w-0 flex-col gap-4">
        {timeline.isLoading ? (
          <FeaturedDaySkeleton />
        ) : (
          // On phones the day joins the trip card above it, edge to edge.
          <Card
            render={<section aria-labelledby="featured-day" />}
            className="-mx-edge rounded-t-none rounded-b-3xl pt-0 md:mx-0 md:rounded-xl md:pt-pad"
          >
            <div className="flex items-baseline justify-between gap-3 border-t pt-3 md:border-0 md:pt-0">
              <h2 id="featured-day" className="min-w-0 font-display text-xl font-extrabold wrap-anywhere text-foreground">
                {day.title || `Day ${day.day_number}`}
              </h2>
              <span className="shrink-0 text-xs text-muted-foreground md:text-sm">{shortDate}</span>
            </div>
            {rest.slice(0, MAX_ROWS).map((item) => (
              <CardRow key={item.row.key} {...item} />
            ))}
            {rest.length === 0 && (
              <p className="py-2 text-sm text-muted-foreground">{items.length === 0 ? "Nothing planned for this day." : "Nothing else planned."}</p>
            )}
            <div className="mt-3 flex items-center justify-between gap-3 border-t pt-3">
              <div className="min-w-0">
                {rest.length > MAX_ROWS && (
                  <p className="text-sm text-muted-foreground">
                    {rest.length - MAX_ROWS} more {rest.length - MAX_ROWS === 1 ? "plan" : "plans"}
                  </p>
                )}
                {earlier && rest.length <= MAX_ROWS && (
                  <>
                    <p className="text-xs text-muted-foreground tabular-nums md:text-sm">Earlier · {earlier.row.start}</p>
                    <p className="line-clamp-2 text-sm wrap-anywhere text-foreground">{earlier.row.title}</p>
                  </>
                )}
              </div>
              <Link href={`/trips/${trip.id}/map?day=${day.id}`} className={buttonVariants({ variant: "soft" })}>
                Day map
                <ChevronRight aria-hidden="true" />
              </Link>
            </div>
          </Card>
        )}

        {day.notes && (
          <Card
            render={<Link href={`/trips/${trip.id}`} />}
            className="flex items-center gap-3 bg-primary-soft px-4 py-3 text-primary-soft-foreground shadow-none [a,button]:hover:bg-primary-soft-hover"
          >
            <StickyNote className="size-5 shrink-0 text-primary" aria-hidden="true" />
            <span className="min-w-0">
              <span className="block text-xs text-muted-foreground md:text-sm">Day note</span>
              <span className="line-clamp-3 text-sm wrap-anywhere">{day.notes}</span>
            </span>
          </Card>
        )}

        {stay && (
          <Card render={<section aria-label="Your stay" />} className="flex items-center gap-3">
            <Sticker name="hotel" />
            <div className="min-w-0 flex-1">
              <p className="line-clamp-1 text-xs text-muted-foreground md:text-sm">
                {["Your stay", stay.location_name !== stay.name && stay.location_name].filter(Boolean).join(" · ")}
              </p>
              <h2 className="line-clamp-2 font-display text-xl font-extrabold wrap-anywhere text-foreground">{stay.name}</h2>
            </div>
            {stayDirections && <DirectionsButton url={stayDirections} name={stay.name} />}
          </Card>
        )}

        <BudgetCard overview={overview} />
      </div>
    </div>
  )
}

/** A later plan of the day. On phones the time goes under the name, before the address. */
function CardRow({ entry, row }: { entry: TimelineEntry; row: DayRowData }) {
  return (
    <article className="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-x-2 py-2 md:grid-cols-[3rem_2.5rem_minmax(0,1fr)_auto] md:gap-x-4 md:py-3">
      <p className="hidden font-extrabold text-foreground tabular-nums md:block">{row.start}</p>
      <EntryArt entry={entry} row={row} />
      <div className="wrap-anywhere">
        <h3 className="text-sm font-extrabold text-foreground md:text-base">{row.title}</h3>
        {(row.start || row.meta) && (
          <p className="line-clamp-2 text-xs text-muted-foreground md:text-sm">
            {row.start && <span className="mr-2 font-extrabold text-primary tabular-nums md:hidden">{row.start} </span>}
            {row.meta}
          </p>
        )}
      </div>
      {row.directionsUrl && <DirectionsButton url={row.directionsUrl} name={row.title} />}
    </article>
  )
}

function BudgetCard({ overview }: { overview: TripOverviewResponse }) {
  const { id, budget, base_currency: currency } = overview.trip
  const spent = overview.expense_summary?.total_base ?? 0
  const over = budget > 0 && spent > budget
  return (
    <Card render={<section aria-labelledby="featured-budget" />}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 id="featured-budget" className="text-xs font-bold text-muted-foreground md:text-sm">
            {budget <= 0 ? "Spent" : over ? "Over budget by" : "Budget left"}
          </h2>
          <MoneyText amount={budget <= 0 ? spent : Math.abs(budget - spent)} currency={currency} className="text-xl font-extrabold text-foreground" />
          <p className="text-xs text-muted-foreground md:text-sm">
            {budget <= 0 ? (
              "No budget set"
            ) : (
              <>
                <MoneyText amount={spent} currency={currency} /> of <MoneyText amount={budget} currency={currency} /> spent
              </>
            )}
          </p>
        </div>
        <Link href={`/trips/${id}/budget?add`} className={buttonVariants({ variant: "soft" })}>
          Add expense
        </Link>
      </div>
      {budget > 0 && <Progress value={spent} max={budget} label="Budget used" tone={over ? "danger" : "default"} className="mt-3" />}
    </Card>
  )
}
