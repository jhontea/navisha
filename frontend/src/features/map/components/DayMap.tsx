"use client"

import { MapPin } from "lucide-react"

import type { Day } from "@/features/trip/types"
import { useOnceTrue } from "@/lib/useMediaQuery"
import { useOnline } from "@/lib/useOnline"
import { cn } from "@/lib/utils"
import { useTripLocations } from "../hooks/useTripLocations"
import { MAP_ENABLED, MapCanvas, MapMessage } from "./MapCanvas"

/**
 * Map of a single day's places, used beside the itinerary on desktop.
 * Markers follow the day's activity order; selection is shared with the
 * timeline (click a card to move to its marker, click a marker to highlight
 * the card).
 */
export function DayMap({
  tripId,
  days,
  dayId,
  selectedActivityId,
  onSelectActivity,
}: {
  tripId: string
  days: Day[]
  dayId: string | null
  selectedActivityId: string | null
  onSelectActivity: (activityId: string) => void
}) {
  const { isLoading, isError, byDay } = useTripLocations(tripId, days)
  const day = days.find((d) => d.id === dayId) ?? null
  const visibleByDay = byDay.filter((d) => d.dayId === dayId)
  const isEmpty = visibleByDay.every((d) => d.points.length === 0)

  // Once a map is up, keep it mounted when the day has nothing to show:
  // unmounting and coming back would load (and bill) a new map.
  const mapMounted = useOnceTrue(!isEmpty)
  const online = useOnline()

  if (!MAP_ENABLED) return null

  return (
    <div className="relative h-full" role="group" aria-label={day ? `Day ${day.day_number} map` : "Map"}>
      {isLoading ? (
        <div className="h-full animate-pulse bg-skeleton" aria-hidden="true" />
      ) : isError ? (
        online ? (
          <p className="p-pad text-sm text-destructive">Couldn’t load the places for this map. Reload the page to try again.</p>
        ) : (
          <MapMessage>Map needs a connection</MapMessage>
        )
      ) : (
        <>
          {mapMounted && (
            <MapCanvas visibleByDay={visibleByDay} selectedActivityId={selectedActivityId} onSelectActivity={onSelectActivity} />
          )}
          {isEmpty && (
            <div
              className={cn(
                "flex flex-col items-center justify-center gap-2 p-6 text-center",
                mapMounted ? "absolute inset-0 z-10 bg-card/90" : "h-full",
              )}
            >
              <MapPin className="size-6 text-muted-foreground" aria-hidden="true" />
              <p className="text-sm text-muted-foreground">
                {day ? `No places with a location on Day ${day.day_number} yet.` : "Open a day to see it on the map."}
              </p>
            </div>
          )}
        </>
      )}
    </div>
  )
}
