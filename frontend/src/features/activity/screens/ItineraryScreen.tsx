"use client"

import { ViewTransition } from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { useParams } from "next/navigation"
import { CalendarX, ChevronDown, ChevronRight } from "lucide-react"

import { DateCircles } from "@/components/DateCircles"
import { EmptyState } from "@/components/EmptyState"
import { useTrip } from "@/features/trip/hooks/useTrips"
import { useTripOverview } from "@/features/trip/overview"
import { useTripWeather } from "@/features/trip/weather"
import { toLocalISODate } from "@/features/trip/lib/status"
import type { Day } from "@/features/trip/types"
import { DayPanel } from "@/features/activity/components/DayPanel"
import { ItinerarySkeleton } from "@/features/activity/components/DayActivitiesSkeleton"
import { ItineraryFocusProvider, useItineraryFocus } from "@/features/activity/ItineraryFocus"
import { TripOverview } from "@/features/trip/components/TripOverview"
import { Notice } from "@/components/Notice"
import { MAP_ENABLED } from "@/features/map/components/MapCanvas"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { MD_MEDIA_QUERY, useMediaQuery } from "@/lib/useMediaQuery"
import { useNow } from "@/lib/useNow"

// The side map only renders on wide screens; keep map libraries out of the
// initial bundle.
const DayMap = dynamic(() => import("@/features/map/components/DayMap").then((m) => m.DayMap), {
  ssr: false,
  loading: () => <div className="h-full animate-pulse bg-skeleton" aria-hidden="true" />,
})

/** The selected day on the map: the map itself on desktop, a link to the Map tab everywhere. */
function DayMapCard({ tripId, days }: { tripId: string; days: Day[] }) {
  const { activeDayId, selectedActivityId, selectActivity } = useItineraryFocus()
  // Mount only on wide screens: a hidden map is still loaded (and billed).
  const isWide = useMediaQuery(MD_MEDIA_QUERY)
  const day = days.find((d) => d.id === activeDayId) ?? days[0]
  const link = (
    <Link
      href={`/trips/${tripId}/map?day=${day.id}`}
      aria-label={`Day map, Day ${day.day_number}`}
      className={buttonVariants({ variant: isWide ? "soft" : "white", className: "w-full" })}
    >
      Day map
      <ChevronRight aria-hidden="true" />
    </Link>
  )
  if (!isWide || !MAP_ENABLED) return link
  return (
    // The bottom corners of the map are 16px, so Google's own links in them are not clipped.
    <Card className="p-0">
      <div className="h-[clamp(16rem,calc(100dvh-26rem),26.5rem)] overflow-hidden rounded-t-xl rounded-b-lg">
        <DayMap
          tripId={tripId}
          days={days}
          dayId={activeDayId}
          selectedActivityId={selectedActivityId}
          onSelectActivity={selectActivity}
        />
      </div>
      <div className="p-3">{link}</div>
    </Card>
  )
}

/** The day a `#day-<id>` hash names (a link, or the day last picked), else today's while the trip runs, else Day 1. */
export function initialDay(days: Day[], hash: string, today: string): string | null {
  const linked = days.find((d) => hash === `#day-${d.id}`)
  return (linked ?? days.find((d) => d.date === today) ?? days[0])?.id ?? null
}

function DayView({
  tripId,
  days,
  destination,
  tripBaseCurrency,
}: {
  tripId: string
  days: Day[]
  destination: string
  tripBaseCurrency: string
}) {
  const { activeDayId, pickedDayId, setActiveDayId, selectActivity } = useItineraryFocus()
  const { data: overview } = useTripOverview(tripId)
  const counts = overview?.activity_count_by_day ?? {}
  const day = days.find((d) => d.id === activeDayId) ?? days[0]
  const today = toLocalISODate(useNow())
  const { data: weather } = useTripWeather(tripId, days[0].date, days[days.length - 1].date)

  return (
    <>
      <div className="sticky top-[env(safe-area-inset-top)] z-20 -mx-edge bg-background/95 px-edge backdrop-blur-sm md:static md:mx-0 md:bg-transparent md:px-0 md:backdrop-blur-none [view-transition-name:trip-days]">
        <DateCircles
          aria-label="Trip day"
          days={days.map((d) => ({ id: d.id, date: d.date, hasItems: (counts[d.id] ?? 0) > 0 }))}
          today={today}
          value={pickedDayId ?? day.id}
          onChange={(id) => {
            selectActivity(null)
            setActiveDayId(id)
          }}
        />
      </div>

      {/* Keyed by day: switching days remounts the panel (fresh title edit / select state)
          and pairs old and new panel for the day crossfade (DESIGN.md §6). */}
      <ViewTransition key={day.id} name="trip-day" share="auto" default="none">
        <div data-vt-fallback>
          <DayPanel
            tripId={tripId}
            dayId={day.id}
            dayNumber={day.day_number}
            date={day.date}
            title={day.title ?? ""}
            notes={day.notes ?? ""}
            destination={destination}
            tripBaseCurrency={tripBaseCurrency}
            days={days}
            isToday={day.date === today}
            weather={weather?.days.find((w) => w.date === day.date)}
          />
        </div>
      </ViewTransition>
    </>
  )
}

export function ItineraryScreen() {
  const params = useParams<{ id: string }>()
  const id = params.id

  const { data: trip, isLoading, isError, isFetching, refetch } = useTrip(id)

  if (isLoading) {
    return <ItinerarySkeleton />
  }

  if (isError || !trip) {
    return (
      <main className="mx-auto w-full max-w-max-width px-edge pt-4 md:pt-6">
        <Notice tone="error" title="Couldn't load the itinerary">
          Check your connection and try again.
          <Button variant="white" className="mt-3 flex" disabled={isFetching} onClick={() => void refetch()}>
            {isFetching ? "Trying again…" : "Try again"}
          </Button>
        </Notice>
      </main>
    )
  }

  return (
    <ItineraryFocusProvider initialDayId={initialDay(trip.days, window.location.hash, toLocalISODate())}>
      <main className="mx-auto grid w-full max-w-max-width grid-cols-[minmax(0,1fr)] items-start gap-6 px-edge pt-4 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:pt-6">
        {/* The day pills bring 6px above them for their shadow; on desktop they line up with the map. */}
        <div className="min-w-0 md:-mt-1.5">
          {trip.days.length === 0 ? (
            <Card>
              <EmptyState icon={CalendarX} title="No days yet" description="Set the trip dates to get one day per date." />
            </Card>
          ) : (
            <DayView tripId={id} days={trip.days} destination={trip.description} tripBaseCurrency={trip.base_currency} />
          )}
        </div>

        {/* On phones this waits for the day: shown later it is new content, pushed down it is a layout shift. */}
        <aside
          aria-label="Map and trip overview"
          className="flex min-w-0 flex-col gap-4 max-md:in-[main:has([data-day-loading])]:hidden md:sticky md:top-34"
        >
          {trip.days.length > 0 && <DayMapCard tripId={id} days={trip.days} />}
          <Card
            render={<details open />}
            className="group"
          >
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-lg [&::-webkit-details-marker]:hidden">
              <h2 className="font-display text-xl font-extrabold text-foreground">Trip overview</h2>
              <ChevronDown className="size-5 text-primary transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <TripOverview tripId={id} />
          </Card>
        </aside>
      </main>
    </ItineraryFocusProvider>
  )
}
