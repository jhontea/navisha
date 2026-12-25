import type { Activity, TripActivityListResponse } from "../types"

/** The trip-wide list with one saved activity swapped in, so views built on it update before the refetch. */
export function replaceTripActivity(
  current: TripActivityListResponse | undefined,
  dayId: string,
  updated: Activity,
): TripActivityListResponse | undefined {
  const day = current?.items_by_day[dayId]
  if (!current || !day) return current
  return { items_by_day: { ...current.items_by_day, [dayId]: day.map((a) => (a.id === updated.id ? updated : a)) } }
}
