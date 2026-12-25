"use client"

import { queryOptions, useQuery } from "@tanstack/react-query"
import { api } from "@/lib/api"
import type { ExpenseSummary } from "@/features/expense/types"
import type { TripDetail } from "./types"

export interface TripOverviewResponse {
  trip: TripDetail
  activity_count_by_day: Record<string, number>
  accommodation_count: number
  transportation_count: number
  expense_summary: ExpenseSummary
}

export const tripOverviewKey = (tripId: string) => ["trips", "overview", tripId] as const

export const tripOverviewApi = {
  get: (tripId: string, signal?: AbortSignal) =>
    api.get<TripOverviewResponse>(`/trips/${tripId}/overview`, { signal, cache: "no-cache" }),
}

export function tripOverviewQuery(tripId: string) {
  return queryOptions({
    queryKey: tripOverviewKey(tripId),
    queryFn: async ({ signal, client }) => {
      const overview = await tripOverviewApi.get(tripId, signal)
      // Cancelled after the answer came (an expense save): don't write a summary from before the save.
      signal.throwIfAborted()

      // The compact overview response can safely seed the shared trip and
      // expense-summary caches without retaining large domain payloads.
      client.setQueryData(["trips", "detail", tripId], overview.trip)
      client.setQueryData(["expenses", "summary", tripId], overview.expense_summary)

      return overview
    },
    staleTime: 5 * 60 * 1000,
  })
}

export function useTripOverview(tripId: string, enabled = true) {
  return useQuery({ ...tripOverviewQuery(tripId), enabled: enabled && Boolean(tripId) })
}
