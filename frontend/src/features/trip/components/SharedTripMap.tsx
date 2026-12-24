"use client"

import { useMemo } from "react"

import { activitySticker } from "@/features/activity/lib/activitySticker"
import { MapCanvas } from "@/features/map/components/MapCanvas"
import type { DayLocations, LocationPoint } from "@/features/map/hooks/useTripLocations"
import { hasValidCoords } from "../lib/mapsUrl"
import type { PublicTripDay } from "../types"

/** Map for a shared trip: one day with the places' names, or every day when `dayId` is null. */
export function SharedTripMap({
  days,
  dayId,
  selectedActivityId,
  onSelectActivity,
}: {
  days: PublicTripDay[]
  dayId: string | null
  selectedActivityId: string | null
  onSelectActivity: (activityId: string) => void
}) {
  const visibleByDay = useMemo<DayLocations[]>(
    () =>
      days
        .filter((day) => dayId === null || day.id === dayId)
        .map((day) => ({
          dayId: day.id,
          dayNumber: day.day_number,
          points: day.activities
            // Activities without coordinates have no place on the map.
            .filter((activity) => hasValidCoords(activity.payload.lat, activity.payload.lng))
            .map((activity): LocationPoint => ({
              activityId: activity.id,
              kind: "place",
              dayId: day.id,
              dayNumber: day.day_number,
              title: activity.title,
              time: activity.start_time?.slice(0, 5) || null,
              meta: "",
              sticker: activitySticker(activity),
              directionsUrl: null,
              lat: activity.payload.lat!,
              lng: activity.payload.lng!,
              locationName: activity.payload.location_name?.trim() || activity.title,
              approximate: false,
            })),
        })),
    [days, dayId],
  )

  return (
    <MapCanvas
      visibleByDay={visibleByDay}
      labels={dayId === null ? "day" : "name"}
      selectedActivityId={selectedActivityId}
      onSelectActivity={onSelectActivity}
    />
  )
}
