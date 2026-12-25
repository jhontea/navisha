"use client"

import type { StickerName } from "@/components/Sticker"
import { useAccommodations } from "@/features/accommodation/hooks/useAccommodations"
import { useTripActivities } from "@/features/activity/hooks/useActivities"
import { dayRow } from "@/features/activity/lib/dayRow"
import type { Activity, LocationPayload } from "@/features/activity/types"
import { useTransportations } from "@/features/transportation/hooks/useTransportations"
import { buildMapsDirectionsToUrl, hasValidCoords } from "@/features/trip/lib/mapsUrl"
import type { Day } from "@/features/trip/types"

import { dayRoute } from "../lib/dayRoute"

export interface LocationPoint {
  /** Activity id, or "stay:<id>:<event>" for a hotel stop. */
  activityId: string
  /** A place you visit (numbered) or the hotel (not numbered). */
  kind: "place" | "stay"
  dayId: string
  dayNumber: number
  title: string
  /** "HH:MM", or null when it has no time. */
  time: string | null
  /** Second line of its row: address, or the hotel's event. */
  meta: string
  sticker: StickerName
  directionsUrl: string | null
  lat: number
  lng: number
  // Human-readable place name used to geocode accurate coordinates when
  // stored lat/lng are missing (e.g. AI-generated trips don't carry coords).
  locationName: string
  /** Pinned near the place but not confirmed (AI match to check). */
  approximate: boolean
}

export interface DayLocations {
  dayId: string
  dayNumber: number
  points: LocationPoint[]
}

/** A place that still needs a location, so it is not on the map. */
export interface UnpinnedPlace {
  id: string
  dayId: string
  dayNumber: number
  title: string
  time: string | null
  sticker: StickerName
  /** Opened in the edit form by "Place it". */
  activity: Activity
}

export interface TripLocationsResult {
  isLoading: boolean
  isError: boolean
  byDay: DayLocations[]
  unpinned: UnpinnedPlace[]
}

// Each day's places in itinerary order, with the hotel where the day starts
// or where you check in/out, so the route follows the day (airport, hotel,
// then the evening's place). A place marked needs_review is shown only when
// it has an approximate pin; one with no coordinates is listed as unpinned
// instead of being guessed on the map.
export function useTripLocations(tripId: string, days: Day[]): TripLocationsResult {
  const query = useTripActivities(tripId)
  const transportations = useTransportations(tripId).data?.items ?? []
  const stays = useAccommodations(tripId).data?.items ?? []

  const unpinned: UnpinnedPlace[] = []
  const byDay: DayLocations[] = days.map((d) => {
    const activities = query.data?.items_by_day[d.id] ?? []
    const points: LocationPoint[] = []
    const base = { dayId: d.id, dayNumber: d.day_number }
    for (const stop of dayRoute(activities, transportations, stays, d.date)) {
      if (stop.kind !== "activity") {
        const s = stop.data
        if (!hasValidCoords(s.lat, s.lng)) continue
        const row = stop.kind === "night" ? null : dayRow(stop)
        points.push({
          ...base,
          activityId: `stay:${s.id}:${stop.kind === "night" ? "night" : stop.event}`,
          kind: "stay",
          title: s.name,
          time: row?.start ?? null,
          meta: row?.meta ?? ["Your stay", s.location_name !== s.name && s.location_name].filter(Boolean).join(" · "),
          sticker: "hotel",
          directionsUrl: buildMapsDirectionsToUrl({ lat: s.lat, lng: s.lng }),
          lat: s.lat!,
          lng: s.lng!,
          locationName: s.name,
          approximate: false,
        })
        continue
      }
      const a = stop.activity
      if (a.type !== "location" || !a.payload) continue
      const p = a.payload as LocationPayload
      const row = dayRow(stop)
      const place = { ...base, title: a.title, time: row.start, sticker: row.sticker ?? "pin" }
      if (!hasValidCoords(p.lat, p.lng)) {
        if (p.location_verification === "needs_review") {
          unpinned.push({ ...place, id: a.id, activity: a })
          continue
        }
        if (!p.location_name?.trim()) continue // nothing to pin or geocode
      }
      points.push({
        ...place,
        activityId: a.id,
        kind: "place",
        meta: row.meta,
        directionsUrl: row.directionsUrl,
        lat: p.lat ?? 0,
        lng: p.lng ?? 0,
        locationName: p.location_name ?? a.title,
        approximate: p.location_verification === "needs_review",
      })
    }
    return { ...base, points }
  })

  // Offline without saved places the query waits (paused): that is no data, not an empty trip.
  return { isLoading: query.isLoading, isError: !query.data && (query.isError || query.isPaused), byDay, unpinned }
}
