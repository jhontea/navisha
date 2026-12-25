"use client"

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"
import { tripApi } from "../api"
import type {
  CreateTripInput,
  Day,
  Trip,
  TripDetail,
  TripDraft,
  UpdateTripInput,
  DashboardTripsResponse,
  TripListResponse,
} from "../types"
import type { TripOverviewResponse } from "../overview"
import { tripWeatherKey } from "../weather"
import type { InfiniteData } from "@tanstack/react-query"
import { ApiError } from "@/lib/api"


const LIMIT = 20

export function useUpcomingTrips(limit = 6, enabled = true) {
  return useQuery({
    queryKey: ["trips", "upcoming", limit],
    queryFn: () => tripApi.listUpcoming(limit),
    staleTime: 2 * 60 * 1000,
    enabled,
  })
}

export function useFilteredTrips(from?: string, to?: string) {
  return useInfiniteQuery({
    queryKey: ["trips", "filtered", from ?? "", to ?? ""],
    queryFn: ({ pageParam }) =>
      tripApi.listFiltered({ cursor: pageParam, limit: 12, from, to }),
    initialPageParam: "",
    getNextPageParam: (last) => last.next_cursor || undefined,
  })
}

export function useTrips(enabled = true) {
  return useInfiniteQuery({
    queryKey: ["trips", "list"],
    queryFn: ({ pageParam }) =>
      tripApi.list({ cursor: pageParam, limit: LIMIT }),
    initialPageParam: "",
    getNextPageParam: (last) => last.next_cursor || undefined,
    enabled,
  })
}

export function useDashboardTrips() {
  const queryClient = useQueryClient()

  return useQuery({
    queryKey: ["trips", "dashboard"],
    queryFn: async () => {
      let dashboard: DashboardTripsResponse
      try {
        dashboard = await tripApi.dashboard()
      } catch (error) {
        if (!(error instanceof ApiError) || (error.status !== 404 && error.status !== 501)) {
          throw error
        }
        const [upcoming, trips] = await Promise.all([
          tripApi.listUpcoming(6),
          tripApi.list({ limit: LIMIT }),
        ])
        dashboard = { upcoming, trips }
      }

      queryClient.setQueryData(["trips", "upcoming", 6], dashboard.upcoming)
      queryClient.setQueryData<InfiniteData<TripListResponse, string>>(
        ["trips", "list"],
        (current) => current
          ? {
              ...current,
              pages: [dashboard.trips, ...current.pages.slice(1)],
            }
          : { pages: [dashboard.trips], pageParams: [""] },
      )
      return dashboard
    },
    staleTime: 2 * 60 * 1000,
    retry: false,
  })
}

export function useTrip(id: string, enabled = true) {
  return useQuery({
    queryKey: ["trips", "detail", id],
    queryFn: () => tripApi.get(id),
    enabled: enabled && !!id,
  })
}

/**
 * The trip without its days, for the trip hero. Starts from the cached lists so the hero is
 * in the navigation commit, which the cover morph needs. Pages that read days use useTrip.
 */
export function useTripHero(id: string) {
  const qc = useQueryClient()
  return useQuery<Trip>({
    queryKey: ["trips", "detail", id],
    queryFn: () => tripApi.get(id),
    enabled: !!id,
    placeholderData: () =>
      [
        ...(qc.getQueryData<{ items: Trip[] }>(["trips", "upcoming", 6])?.items ?? []),
        ...(qc.getQueryData<InfiniteData<TripListResponse, string>>(["trips", "list"])?.pages.flatMap((p) => p.items) ?? []),
      ].find((t) => t.id === id),
  })
}

export function useCreateTrip() {
  const qc = useQueryClient()
  return useMutation({
    meta: { handlesError: true }, // TripForm (NewTripScreen) shows the error inline
    mutationFn: (input: CreateTripInput) => tripApi.create(input),
    onSuccess: () => {
      // Invalidate all trip list variants so dashboard + trips page update immediately
      qc.invalidateQueries({ queryKey: ["trips"], refetchType: 'active' })
    },
  })
}

export function useDuplicateTrip(id: string) {
  const qc = useQueryClient()
  return useMutation({
    meta: { handlesError: true }, // DuplicateTripForm shows the error inline
    mutationFn: (input: Parameters<typeof tripApi.duplicate>[1]) => tripApi.duplicate(id, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["trips"], refetchType: 'active' })
    },
  })
}

export function useUpdateTrip(id: string) {
  const qc = useQueryClient()
  return useMutation({
    meta: { handlesError: true }, // TripForm (TripShell) and BudgetForm show the error inline
    mutationFn: (input: UpdateTripInput) => tripApi.update(id, input),
    onSuccess: (updated) => {
      qc.setQueryData<TripDetail>(["trips", "detail", id], (current) =>
        current ? { ...current, ...updated, days: current.days } : current,
      )
      qc.setQueryData<TripOverviewResponse>(["trips", "overview", id], (current) =>
        current ? { ...current, trip: { ...current.trip, ...updated, days: current.trip.days } } : current,
      )
      qc.invalidateQueries({ queryKey: ["trips", "upcoming"], refetchType: "none" })
      qc.invalidateQueries({ queryKey: ["trips", "list"], refetchType: "none" })
      qc.invalidateQueries({ queryKey: ["trips", "filtered"], refetchType: "none" })
      qc.invalidateQueries({ queryKey: ["trips", "dashboard"], refetchType: "active" })
      qc.invalidateQueries({ queryKey: ["summary", id], refetchType: "active" })
      // New dates add or drop days server-side (new ids), and a new base currency
      // reconverts every expense, so the merged copies above are not enough.
      qc.invalidateQueries({ queryKey: ["trips", "detail", id], refetchType: "active" })
      qc.invalidateQueries({ queryKey: ["trips", "overview", id], refetchType: "active" })
      qc.invalidateQueries({ queryKey: ["activities", "trip", id], refetchType: "active" })
      qc.invalidateQueries({ queryKey: ["trips", "travel", id] })
      qc.invalidateQueries({ queryKey: ["expenses", "list", id], refetchType: "active" })
      qc.invalidateQueries({ queryKey: ["expenses", "summary", id], refetchType: "active" })
      // Plans that moved with the dates: bookings, and weather (its key has no dates).
      qc.invalidateQueries({ queryKey: ["transportations", "list", id], refetchType: "active" })
      qc.invalidateQueries({ queryKey: ["accommodations", "list", id], refetchType: "active" })
      qc.invalidateQueries({ queryKey: tripWeatherKey(id) })
    },
  })
}

export function useDeleteTrip() {
  const qc = useQueryClient()
  return useMutation({
    meta: { handlesError: true }, // TripShell toasts its own message
    mutationFn: (id: string) => tripApi.delete(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["trips"], refetchType: 'active' })
    },
  })
}

// useCreateTripFromDraft persists an approved draft (trip + days + activities).
export function useCreateTripFromDraft() {
  const qc = useQueryClient()
  return useMutation({
    meta: { handlesError: true }, // GenerateTripScreen shows formError
    mutationFn: (params: { start_date: string; end_date: string; draft: TripDraft; cover_image_url?: string; description?: string }) =>
      tripApi.createFromDraft(params),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["trips"], refetchType: 'active' })
    },
  })
}

// Invalidates the parent trip detail so the inline day notes value stays

// in sync with what we just persisted. tripId comes from the page that owns
// the DayPanel.
export function useUpdateDayNotes(tripId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ dayId, notes }: { dayId: string; notes: string }) =>
      tripApi.updateDayNotes(dayId, notes),
    onSuccess: (updated) => updateDayCaches(qc, tripId, updated),
  })
}

export function useUpdateDayTitle(tripId: string) {
  const qc = useQueryClient()
  return useMutation({
    meta: { handlesError: true }, // DayPanel shows the error inline
    mutationFn: ({ dayId, title }: { dayId: string; title: string }) =>
      tripApi.updateDayTitle(dayId, title),
    onSuccess: (updated) => updateDayCaches(qc, tripId, updated),
  })
}

function updateDayCaches(qc: ReturnType<typeof useQueryClient>, tripId: string, updated: Day) {
  const updateDays = (days: Day[]) => days.map((day) => (day.id === updated.id ? updated : day))
  qc.setQueryData<TripDetail>(["trips", "detail", tripId], (current) =>
    current ? { ...current, days: updateDays(current.days) } : current,
  )
  qc.setQueryData<TripOverviewResponse>(["trips", "overview", tripId], (current) =>
    current ? { ...current, trip: { ...current.trip, days: updateDays(current.trip.days) } } : current,
  )
}

// ── AI Daily Quota ──
// Shared across all AI features (generate trip, summary).
// No refetchInterval — polling every 60s wastes requests for users who aren't
// using AI. Instead, quota is invalidated on success of any AI mutation
// (useGenerateJob, useGenerateSummary) so the badge refreshes only when
// it actually changes. staleTime 5min matches global default.
export function useAutogenQuota() {
  return useQuery({
    queryKey: ["autogen", "quota"],
    queryFn: () => tripApi.quota(),
    staleTime: 5 * 60 * 1000,
  })
}
