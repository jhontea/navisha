"use client"

import { useEffect, useState } from "react"
import dynamic from "next/dynamic"
import { List, Map as MapIcon, MapPin } from "lucide-react"

import { DateCircles } from "@/components/DateCircles"
import { SegmentedControl } from "@/components/SegmentedControl"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { MD_MEDIA_QUERY, useMediaQuery, useOnceTrue } from "@/lib/useMediaQuery"
import { cn } from "@/lib/utils"
import { HERO_COVER_WIDTHS, resolveTripCover, tripCoverSrcSet } from "../../lib/cover"
import { formatTripRange } from "../../lib/home"
import { hasValidCoords } from "../../lib/mapsUrl"
import { defaultOpenDayId } from "../../lib/sharedTrip"
import { getTripDateMetrics } from "../../lib/status"
import { splitTripTitle } from "../../lib/title"
import type { PublicItinerary, PublicTripDay } from "../../types"
import { SharedDay } from "./SharedDay"

const SharedTripMap = dynamic(() => import("../SharedTripMap").then((m) => m.SharedTripMap), {
  ssr: false,
  loading: () => <div className="h-full animate-pulse bg-skeleton" aria-hidden="true" />,
})

const EXPIRY_FORMAT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" })

const hasPlaces = (day: PublicTripDay) => day.activities.some((a) => hasValidCoords(a.payload.lat, a.payload.lng))

/** Read-only shared trip: cover, one day at a time, and its map (beside it from md). */
export function SharedTripView({ trip }: { trip: PublicItinerary }) {
  const [dayId, setDayId] = useState(trip.days[0]?.id ?? null)
  const [allDays, setAllDays] = useState(false)
  const [view, setView] = useState<"list" | "map">("list")
  const [selected, setSelected] = useState<string | null>(null)
  const wide = useMediaQuery(MD_MEDIA_QUERY)

  // Day 1 when rendered, then today's day once the browser knows the date (the server
  // may be in another time zone).
  useEffect(() => {
    const id = defaultOpenDayId(trip.days)
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the date is only known in the browser
    if (id) setDayId(id)
  }, [trip.days])

  const day = trip.days.find((d) => d.id === dayId) ?? trip.days[0]
  const tripHasPlaces = trip.days.some(hasPlaces)

  const pickDay = (id: string) => {
    setSelected(null)
    setAllDays(false)
    setDayId(id)
  }
  const pickOnMap = (id: string) => {
    const owner = trip.days.find((d) => d.activities.some((a) => a.id === id))
    if (owner && !allDays) {
      document.getElementById(`activity-${id}`)?.scrollIntoView({
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        block: "nearest",
      })
    }
    setSelected(id)
  }

  return (
    <>
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.12fr)] md:gap-6">
        <div className="flex min-w-0 flex-col gap-4">
          <Hero trip={trip} />
          {!day && (
            <Card>
              <p className="text-muted-foreground">This trip has no days yet.</p>
            </Card>
          )}
          {day && (
            <DateCircles
              aria-label="Trip day"
              days={trip.days.map((d) => ({ id: d.id, date: d.date, hasItems: d.activities.length > 0 }))}
              value={day.id}
              onChange={pickDay}
              className="-mt-1.5 -mb-4"
            />
          )}
          {tripHasPlaces && (
            <SegmentedControl
              aria-label="View"
              surface="page"
              className="md:hidden"
              value={view}
              onChange={setView}
              options={[
                { value: "list", label: "Itinerary", icon: List },
                { value: "map", label: "Map", icon: MapIcon },
              ]}
            />
          )}
          {day && (
            <div className={cn(tripHasPlaces && view === "map" && "max-md:hidden")}>
              <SharedDay
                day={day}
                transportations={trip.transportations ?? []}
                accommodations={trip.accommodations ?? []}
                selectedActivityId={wide ? selected : null}
                onSelectActivity={wide ? setSelected : undefined}
              />
            </div>
          )}
        </div>
        {day && tripHasPlaces && (
          <DayMapCard
            trip={trip}
            day={day}
            allDays={allDays}
            onToggleAll={() => {
              setSelected(null)
              setAllDays(!allDays)
            }}
            // A hidden map is still loaded (and billed), so phones load it when it is opened.
            visible={wide || view === "map"}
            selected={selected}
            onSelect={pickOnMap}
          />
        )}
      </div>
      <p className="mt-6 text-center text-xs text-muted-foreground md:text-sm">
        Read-only copy shared from Navisha · Link expires {EXPIRY_FORMAT.format(new Date(trip.expires_at))}
      </p>
    </>
  )
}

function Hero({ trip }: { trip: PublicItinerary }) {
  const cover = resolveTripCover(trip.cover_image_url, trip.description, 1600)
  const nights = Math.max(0, getTripDateMetrics(trip.start_date, trip.end_date).totalDays - 1)
  const { main, rest } = splitTripTitle(trip.title)

  return (
    <header className="bg-cover-fallback relative flex min-h-50 flex-col items-start gap-1 overflow-hidden rounded-3xl p-pad text-on-cover md:min-h-65">
      {cover && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={cover}
          srcSet={tripCoverSrcSet(trip.cover_image_url, trip.description, HERO_COVER_WIDTHS)}
          sizes="(min-width: 60rem) 570px, 100vw"
          alt=""
          width={1904}
          height={1000}
          fetchPriority="high"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover object-[78%_50%]"
        />
      )}
      <div className="absolute inset-0 bg-linear-to-b from-shade/80 via-shade/55 to-shade/10" aria-hidden="true" />
      <span className="relative mb-1 rounded-full bg-cover-button px-3 py-1 text-xs font-extrabold text-cover-button-foreground">
        Shared itinerary · View only
      </span>
      <h1 className="relative line-clamp-4 font-display text-2xl font-extrabold text-balance wrap-anywhere md:text-4xl">
        {main}
        {rest && <span className="font-bold text-on-cover-muted"> {rest}</span>}
      </h1>
      <p className="relative text-sm text-on-cover-muted tabular-nums md:text-base">
        {[formatTripRange(trip.start_date, trip.end_date), `${nights} ${nights === 1 ? "night" : "nights"}`, trip.description].filter(Boolean).join(" · ")}
      </p>
    </header>
  )
}

/** The day's places, or every day's. As tall as the itinerary beside it, up to the screen. */
function DayMapCard({
  trip,
  day,
  allDays,
  onToggleAll,
  visible,
  selected,
  onSelect,
}: {
  trip: PublicItinerary
  day: PublicTripDay
  allDays: boolean
  onToggleAll: () => void
  visible: boolean
  selected: string | null
  onSelect: (activityId: string) => void
}) {
  const empty = !allDays && !hasPlaces(day)
  // Stays mounted across days without places: a new map is a new billed load.
  const mounted = useOnceTrue(visible && !empty)

  return (
    <div className={cn("min-w-0", !visible && "max-md:hidden")}>
      <Card
        render={<section aria-labelledby="shared-map" />}
        className={cn("flex flex-col overflow-hidden p-0 md:sticky md:top-6", !empty && "md:h-full md:max-h-[calc(100dvh-3rem)] md:min-h-140")}
      >
        <div className="flex items-center justify-between gap-3 py-3 pr-3 pl-pad">
          <h2 id="shared-map" className="font-display text-xl font-extrabold text-foreground">
            Day map <span className="font-bold text-muted-foreground">{allDays ? "All days" : `Day ${day.day_number}`}</span>
          </h2>
          <Button variant="soft" onClick={onToggleAll}>
            {allDays ? `Day ${day.day_number}` : "All days"}
          </Button>
        </div>
        {/* 16px corners at the bottom: Google's own links there may not be clipped. */}
        <div className={cn("overflow-hidden rounded-b-lg bg-map-land", empty ? "invisible h-0" : "h-85 md:h-auto md:min-h-0 md:flex-1")}>
          {mounted && (
            <SharedTripMap days={trip.days} dayId={allDays ? null : day.id} selectedActivityId={selected} onSelectActivity={onSelect} />
          )}
        </div>
        {empty && (
          <p className="mx-pad mb-pad flex items-center gap-3 rounded-xl bg-primary-soft px-4 py-3 text-sm text-primary-soft-foreground">
            <MapPin className="size-5 shrink-0 text-primary" aria-hidden="true" />
            No places with a location on Day {day.day_number}.
          </p>
        )}
      </Card>
    </div>
  )
}
