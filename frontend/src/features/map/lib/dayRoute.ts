import type { Accommodation } from "@/features/accommodation/types"
import type { Activity } from "@/features/activity/types"
import { buildStaticItems, interleaveTimeline, type TimelineEntry } from "@/features/activity/lib/timeline"
import type { Transportation } from "@/features/transportation/types"

/** One stop on a day's route: a timeline entry, or the hotel you wake up in. */
export type RouteStop = Exclude<TimelineEntry, { kind: "transport" }> | { kind: "night"; data: Accommodation }

/**
 * The day's route in the order of its itinerary: the hotel you wake up in
 * (a night between check-in and check-out), then activities, check-out and
 * check-in where the timeline puts them. Transport is the line between stops,
 * not a stop. Activities are returned whatever their type; callers keep the
 * ones they can pin.
 */
export function dayRoute(
  activities: Activity[],
  transportations: Transportation[],
  stays: Accommodation[],
  date: string,
): RouteStop[] {
  const stops: RouteStop[] = []
  for (const stay of stays) {
    if (stay.check_in < date && date < stay.check_out) stops.push({ kind: "night", data: stay })
  }
  for (const entry of interleaveTimeline(activities, buildStaticItems(transportations, stays, date))) {
    if (entry.kind !== "transport") stops.push(entry)
  }
  return stops
}
