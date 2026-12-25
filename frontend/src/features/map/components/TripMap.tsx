"use client"

import { useRef, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { AlertTriangle, ChevronRight, MapPin, Navigation, Ticket } from "lucide-react"

import { ALL_DAYS, DateCircles } from "@/components/DateCircles"
import { EmptyState } from "@/components/EmptyState"
import { Notice } from "@/components/Notice"
import { Sticker } from "@/components/Sticker"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { ActivityFormSheet } from "@/features/activity/components/ActivityFormSheet"
import { DirectionsButton } from "@/features/activity/components/PlanRow"
import { dayRow } from "@/features/activity/lib/dayRow"
import type { LocationPayload } from "@/features/activity/types"
import { buildStaticItems } from "@/features/activity/lib/timeline"
import { useTransportations } from "@/features/transportation/hooks/useTransportations"
import { buildMapsDirectionsUrl, hasValidCoords, MAX_WAYPOINTS } from "@/features/trip/lib/mapsUrl"
import { toLocalISODate } from "@/features/trip/lib/status"
import type { Day } from "@/features/trip/types"
import { formatWeekdayDate } from "@/lib/calendar"
import { useNow } from "@/lib/useNow"
import { useOnline } from "@/lib/useOnline"
import { cn } from "@/lib/utils"
import { useTripLocations, type DayLocations, type LocationPoint, type UnpinnedPlace } from "../hooks/useTripLocations"
import { MapCanvas } from "./MapCanvas"
import { MAP_HEIGHT, TripMapSkeleton } from "./TripMapSkeleton"

/**
 * Map tab: the map with the day picker over it, and the places in order in a panel (over the
 * map on desktop, below it on phones, where Google's logo must stay in view). Choosing a
 * place in either one marks it in the other.
 */
export function TripMap({ tripId, days, destination }: { tripId: string; days: Day[]; destination?: string }) {
  const { isLoading, isError, byDay, unpinned } = useTripLocations(tripId, days)
  const today = toLocalISODate(useNow())
  const online = useOnline()
  // `?day=` comes from the "Day map" links; without it, every day shows.
  const [pickedDay, setPickedDay] = useState(useSearchParams().get("day"))
  const [picked, setPicked] = useState<string | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  // "Place it": the place whose edit form is open, kept after closing for the exit animation.
  const [placing, setPlacing] = useState<{ place: UnpinnedPlace; open: boolean } | null>(null)
  // Read after the sheet has closed, when the "Place it" button may be gone.
  const placedIdRef = useRef<string | null>(null)

  if (isLoading) return <TripMapSkeleton />

  const place = (p: UnpinnedPlace) => {
    placedIdRef.current = null
    setPlacing({ place: p, open: true })
  }
  const placingDay = placing && days.find((d) => d.id === placing.place.dayId)
  // Outside every view below: saving the first place swaps the empty view for the map.
  const sheet = placing && placingDay && (
    <ActivityFormSheet
      tripId={tripId}
      dayId={placingDay.id}
      dayNumber={placingDay.day_number}
      date={placingDay.date}
      destination={destination}
      form={placing.open ? { mode: "edit", activity: placing.place.activity } : null}
      onClose={() => setPlacing({ ...placing, open: false })}
      onSaved={(saved) => {
        const p = saved.payload as LocationPayload | null
        // The list only offers places of the day on screen (and the form is modal), so the pin is in view.
        if (!hasValidCoords(p?.lat, p?.lng)) return
        placedIdRef.current = saved.id
        setPicked(saved.id)
      }}
      finalFocus={() => (placedIdRef.current && document.querySelector<HTMLElement>(`[data-point="${placedIdRef.current}"] button`)) || true}
    />
  )

  return (
    <>
      {renderBody()}
      {sheet}
    </>
  )

  function renderBody() {
    if (isError) {
      return (
        <Notice tone="error" title="Couldn’t load the places for this map" className="mx-edge md:mx-0">
          {online ? "Reload the page to try again." : "They weren’t saved on this device. Connect to the internet to load them."}
        </Notice>
      )
    }
    if (byDay.every((d) => d.points.length === 0)) {
      return (
        <div className="flex flex-col gap-4 px-edge md:px-0">
          <Card>
            <EmptyState
              illustration={<Sticker name="pin" className="size-16 md:size-16" />}
              title="No places on the map yet"
              description="Add a place to a day and it shows up here, in order."
              action={
                <Link href={`/trips/${tripId}`} className={buttonVariants()}>
                  Open the itinerary
                </Link>
              }
            />
          </Card>
          <UnpinnedPlaces places={unpinned} onPlace={place} />
        </div>
      )
    }

    const day = days.find((d) => d.id === pickedDay) ?? null
    const shown = day ? byDay.filter((d) => d.dayId === day.id) : byDay.filter((d) => d.points.length > 0)
    const points = shown.flatMap((d) => d.points)
    // One day starts with its first place marked, like the list under it.
    const selected = points.some((p) => p.activityId === picked)
      ? picked
      : day
        ? ((points.find((p) => p.kind === "place") ?? points[0])?.activityId ?? null)
        : null

    const pickOnMap = (id: string) => {
      setPicked(id)
      const row = [...(listRef.current?.querySelectorAll("[data-point]") ?? [])].find((el) => el.getAttribute("data-point") === id)
      row?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "nearest" })
    }

    return (
      <div className="relative">
        <DateCircles
          aria-label="Show day"
          floating
          days={[ALL_DAYS, ...days.map((d) => ({ id: d.id, date: d.date, hasItems: byDay.some((b) => b.dayId === d.id && b.points.length > 0) }))]}
          value={day?.id ?? ALL_DAYS.id}
          onChange={(id) => {
            setPicked(null)
            setPickedDay(id)
          }}
          today={today}
          className={cn(
            "absolute inset-x-1.5 top-0 z-10 mx-0 gap-1 px-0 pt-1 md:right-20 md:left-107 md:gap-2 md:px-1.5 md:pt-4",
            // A short trip keeps its pills together; a long one uses the width up to the zoom buttons.
            days.length < 7 && "md:max-w-122",
          )}
        />
        {/* 16px corners at the bottom: Google's own links there may not be clipped. */}
        <div className={cn("overflow-hidden bg-map-land md:rounded-t-3xl md:rounded-b-lg", MAP_HEIGHT)}>
          <MapCanvas
            layout="page"
            visibleByDay={shown}
            home={byDay}
            labels={day ? "time" : "day"}
            selectedActivityId={selected}
            focusActivityId={picked}
            onSelectActivity={pickOnMap}
          />
        </div>
        {/* The land goes on behind the panel's round corners. */}
        <div className="bg-linear-to-b from-map-land from-50% to-card to-50% md:contents">
          {/* The card clips: a scrollbar on the card itself squares its corners. */}
          <div className="flex flex-col overflow-hidden rounded-t-3xl bg-card md:absolute md:top-6 md:left-6 md:z-10 md:max-h-[calc(100%-3rem)] md:w-96.5 md:rounded-xl md:shadow-overlay">
            <div
              ref={listRef}
              className="flex flex-col gap-6 px-edge pt-4 pb-6 md:overflow-y-auto md:p-4 md:[scrollbar-width:thin]"
            >
              {day ? (
                <DaySection tripId={tripId} day={day} shown={shown[0]} selected={selected} onPick={setPicked} single />
              ) : (
                // The hotel is listed at check-in and check-out, not again for every night between.
                shown
                  .map((d) => ({ ...d, points: d.points.filter((p) => !isNight(p)) }))
                  .filter((d) => d.points.length > 0)
                  .map((d) => (
                    <DaySection
                      key={d.dayId}
                      tripId={tripId}
                      day={days.find((x) => x.id === d.dayId)!}
                      shown={d}
                      selected={selected}
                      onPick={setPicked}
                    />
                  ))
              )}
              <UnpinnedPlaces places={day ? unpinned.filter((p) => p.dayId === day.id) : unpinned} onPlace={place} />
            </div>
          </div>
        </div>
      </div>
    )
  }
}

/** The night's hotel, where the day starts; not a plan of its own. */
const isNight = (point: LocationPoint) => point.activityId.endsWith(":night")

function DaySection({
  tripId,
  day,
  shown: { points },
  selected,
  onPick,
  single = false,
}: {
  tripId: string
  day: Day
  shown: DayLocations
  selected: string | null
  onPick: (id: string) => void
  /** The only day on screen: it also gets the day's directions. */
  single?: boolean
}) {
  const places = points.filter((p) => p.kind === "place")
  const onRoute = points.filter((p) => hasValidCoords(p.lat, p.lng))
  const directionsUrl = onRoute.length > 1 ? buildMapsDirectionsUrl(onRoute) : null
  const empty = points.every(isNight)

  return (
    <section aria-labelledby={`map-${day.id}`} className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 id={`map-${day.id}`} className="font-display text-xl font-extrabold text-foreground">
          Day {day.day_number} <span className="font-bold text-muted-foreground">{formatWeekdayDate(day.date)}</span>
        </h2>
        {places.length > 0 && (
          <p className="text-xs text-muted-foreground md:text-sm">{places.length === 1 ? "1 stop" : `${places.length} stops, in order`}</p>
        )}
      </div>
      {points.length > 0 && (
        <ol className="-ml-2">
          {points.map((point) => (
            <PlaceRow
              key={point.activityId}
              point={point}
              number={point.kind === "place" ? places.indexOf(point) + 1 : null}
              selected={point.activityId === selected}
              onPick={() => onPick(point.activityId)}
            />
          ))}
        </ol>
      )}
      {single && empty && (
        <>
          <p className="text-sm text-muted-foreground">
            Nothing on the map for this day yet.{points.length > 0 && " Your stay is on the map as a starting point."}
          </p>
          <Link href={`/trips/${tripId}#day-${day.id}`} className={buttonVariants()}>
            Plan {new Date(`${day.date}T00:00:00`).toLocaleDateString("en-GB", { weekday: "long" })}
          </Link>
        </>
      )}
      {single && !empty && directionsUrl && (
        <a href={directionsUrl} target="_blank" rel="noopener noreferrer" className={buttonVariants()}>
          <Navigation className="fill-current" aria-hidden="true" />
          {onRoute.length > MAX_WAYPOINTS ? `Directions for the first ${MAX_WAYPOINTS} stops` : "Directions for the whole day"}
        </a>
      )}
      <TransportNote tripId={tripId} date={day.date} />
    </section>
  )
}

function PlaceRow({
  point,
  number,
  selected,
  onPick,
}: {
  point: LocationPoint
  number: number | null
  selected: boolean
  onPick: () => void
}) {
  return (
    // Clear of the phone's floating nav when the map scrolls it into view.
    <li data-point={point.activityId} className="flex scroll-mb-28 items-center gap-1 md:scroll-my-4">
      {/* eslint-disable-next-line no-restricted-syntax -- selectable place row synced with the map */}
      <button
        type="button"
        onClick={onPick}
        aria-pressed={selected}
        className={cn(
          "flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-xl p-2 text-left transition-colors focus-visible:-outline-offset-3",
          selected ? "bg-primary-soft" : "hover:bg-primary-soft/50",
        )}
      >
        <Sticker name={point.sticker} />
        <span className="min-w-0 wrap-anywhere">
          {(number !== null || point.time) && (
            <span className="flex items-center gap-1.5 text-sm font-extrabold text-primary tabular-nums">
              {number !== null && (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary text-xs leading-none text-primary-foreground">
                  <span className="sr-only">Stop </span>
                  {number}
                </span>
              )}
              {point.time}
            </span>
          )}
          <span className="line-clamp-2 font-extrabold text-foreground">{point.title}</span>
          {point.meta && <span className="line-clamp-2 text-xs text-muted-foreground md:text-sm">{point.meta}</span>}
          {point.approximate && (
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <AlertTriangle className="size-3.5 shrink-0 text-warning" aria-hidden="true" />
              Approximate pin, check it
            </span>
          )}
        </span>
      </button>
      {point.directionsUrl && <DirectionsButton url={point.directionsUrl} name={point.title} />}
    </li>
  )
}

/** Flights and other transport are the lines between places, so they only get a pointer. */
function TransportNote({ tripId, date }: { tripId: string; date: string }) {
  const entries = buildStaticItems(useTransportations(tripId).data?.items ?? [], [], date)
  if (entries.length === 0) return null
  const rows = entries.map((entry) => dayRow(entry))
  const [{ title, start }] = rows
  return (
    <Link
      // One ticket that day: straight to it; more: the Bookings page.
      href={`/trips/${tripId}/bookings${entries.length === 1 ? `#booking-${entries[0].data.id}` : ""}`}
      className="flex min-h-11 items-center gap-3 rounded-xl bg-primary-soft px-4 py-3 text-sm text-primary-soft-foreground transition-colors hover:bg-primary-soft-hover"
    >
      <Ticket className="size-5 shrink-0 text-primary" aria-hidden="true" />
      <span className="min-w-0 flex-1 wrap-anywhere">
        {rows.length > 1 ? `${rows.length} transport bookings on this day.` : `${title}${start ? ` leaves at ${start}` : ""}.`} See Bookings for details.
      </span>
      <ChevronRight className="size-5 shrink-0 text-primary" aria-hidden="true" />
    </Link>
  )
}

export function UnpinnedPlaces({ places, onPlace }: { places: UnpinnedPlace[]; onPlace: (place: UnpinnedPlace) => void }) {
  if (places.length === 0) return null
  return (
    <section aria-labelledby="map-unpinned" className="flex flex-col gap-3 rounded-xl bg-primary-soft p-4">
      <div>
        <h2 id="map-unpinned" className="font-display text-base font-extrabold text-foreground">
          Not on the map yet
        </h2>
        <p className="text-xs text-muted-foreground md:text-sm">Pick the exact place when you know it.</p>
      </div>
      <ul className="flex flex-col gap-3">
        {places.map((place) => (
          <li key={place.id} className="flex items-center gap-3">
            <Sticker name={place.sticker} />
            <div className="min-w-0 flex-1 wrap-anywhere">
              <h3 className="line-clamp-2 font-extrabold text-foreground">{place.title}</h3>
              <p className="text-xs text-muted-foreground tabular-nums md:text-sm">
                Day {place.dayNumber}
                {place.time && ` · ${place.time}`}
              </p>
            </div>
            <Button variant="white" onClick={() => onPlace(place)} aria-label={`Place it on the map: ${place.title}`}>
              <MapPin aria-hidden="true" />
              Place it
            </Button>
          </li>
        ))}
      </ul>
    </section>
  )
}
