"use client"

import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query"
import { activityApi } from "../api"
import type {
  ActivityListResponse,
  CreateActivityInput,
  ReorderInput,
  TodoPayload,
  TripActivityListResponse,
  UpdateActivityInput,
} from "../types"
import { removeTripActivities, replaceTripActivity } from "../lib/tripActivities"
import type { TripOverviewResponse } from "@/features/trip/overview"
import type { TripDetail } from "@/features/trip/types"
import { flashRow } from "@/lib/rowFlash"
import { insertAtOrderIndex, isSortedByStartTime, sortByStartTime } from "../lib/order"
import { addToLoadedList } from "@/lib/listCache"
import { isGoneError } from "@/lib/queryPersistence"

const listKey = (dayId: string) => ["activities", "list", dayId] as const
const tripKey = (tripId: string) => ["activities", "trip", tripId] as const

/**
 * A day starts from the trip-wide list when it has none of its own, so it shows at once and offline.
 * Days without activities are absent from items_by_day: there the day is empty, not missing.
 */
export function useActivities(dayId: string, tripId: string) {
  const qc = useQueryClient()
  return useQuery({
    queryKey: listKey(dayId),
    queryFn: ({ signal }) => activityApi.list(dayId, signal),
    enabled: !!dayId,
    initialData: () => {
      // The day was deleted elsewhere: the trip-wide copy would bring it back.
      if (isGoneError(qc.getQueryState(listKey(dayId))?.error)) return undefined
      const trip = qc.getQueryData<TripActivityListResponse>(tripKey(tripId))
      return trip && { items: trip.items_by_day?.[dayId] ?? [] }
    },
    initialDataUpdatedAt: () => qc.getQueryState(tripKey(tripId))?.dataUpdatedAt,
    staleTime: 0, // always refetch — activities mutate frequently (reorder, add, delete)
    structuralSharing: false, // reorder changes item order; structuralSharing may suppress re-render
  })
}

export function tripActivitiesQuery(tripId: string) {
  return queryOptions({
    queryKey: tripKey(tripId),
    queryFn: async ({ signal, client }) => {
      const startedAt = Date.now()
      const data = await activityApi.listByTrip(tripId, signal)
      dropOlderDayLists(client, tripId, data, startedAt)
      return data
    },
    enabled: !!tripId,
  })
}

/**
 * Day lists saved before this trip-wide list was asked for are older than it: drop the unused ones,
 * so a day changed on another device reads the new version (initialData above), also offline.
 */
export function dropOlderDayLists(qc: QueryClient, tripId: string, data: TripActivityListResponse, startedAt: number) {
  const days = new Set([
    ...Object.keys(data.items_by_day ?? {}),
    // Empty days are only in the trip's day list.
    ...(qc.getQueryData<TripDetail>(["trips", "detail", tripId])?.days ?? []).map((day) => day.id),
  ])
  const cache = qc.getQueryCache()
  for (const query of cache.findAll({ queryKey: ["activities", "list"] })) {
    if (
      days.has(String(query.queryKey[2])) &&
      query.getObserversCount() === 0 &&
      query.state.fetchStatus === "idle" &&
      query.state.dataUpdatedAt < startedAt
    ) cache.remove(query)
  }
}

/**
 * Asks for the trip-wide list again after a change its response did not return, even with nothing on
 * screen: days start from it (useActivities), offline too. A GET already running has the list from
 * before the change, so wait for it rather than cancel it (others may await it).
 */
export function refreshTripActivities(qc: QueryClient, tripId: string) {
  const options = tripActivitiesQuery(tripId)
  const state = qc.getQueryState(options.queryKey)
  if (!state) return
  const running = state.fetchStatus === "fetching" ? qc.fetchQuery(options).catch(() => {}) : Promise.resolve()
  void running.then(() => qc.fetchQuery({ ...options, staleTime: 0 })).catch(() => {})
}

export function useTripActivities(tripId: string) {
  return useQuery(tripActivitiesQuery(tripId))
}

function invalidateActivityViews(
  qc: ReturnType<typeof useQueryClient>,
  dayId: string,
  tripId: string,
) {
  qc.invalidateQueries({ queryKey: tripKey(tripId), refetchType: "active" })
  qc.invalidateQueries({ queryKey: ["trips", "overview", tripId], refetchType: "none" })
  // The first pinned activity of a day can set its forecast location.
  qc.invalidateQueries({ queryKey: ["trips", "weather", tripId] })
  qc.invalidateQueries({ queryKey: ["trips", "travel", tripId] })
}

export function useCreateActivity(dayId: string, tripId: string) {
  const qc = useQueryClient()
  return useMutation({
    meta: { handlesError: true }, // ActivityForm shows the error inline
    mutationFn: (input: CreateActivityInput) => activityApi.create(dayId, input),
    onSuccess: (created) => {
      flashRow(created.id)
      // The server slots it in by start time, shifting later activities.
      // A list that never loaded stays empty (not "[created]", a whole day); the refetch below fills it.
      qc.setQueryData<ActivityListResponse>(listKey(dayId), (current) => addToLoadedList(current, (items) => insertAtOrderIndex(items, created)))
      qc.invalidateQueries({ queryKey: listKey(dayId), refetchType: "active" })
      updateOverviewActivityCount(qc, tripId, dayId, 1)
      invalidateActivityViews(qc, dayId, tripId)
    },
  })
}

export function useCreateActivitiesBatch(dayId: string, tripId: string) {
  const qc = useQueryClient()
  return useMutation({
    meta: { handlesError: true }, // DayAIPlanner toasts its own message
    mutationFn: (items: CreateActivityInput[]) => activityApi.createBatch(dayId, items),
    onSuccess: (list, items) => {
      // The response is the day's full list in final order, so no extra GET.
      qc.setQueryData<ActivityListResponse>(listKey(dayId), list)
      updateOverviewActivityCount(qc, tripId, dayId, items.length)
      invalidateActivityViews(qc, dayId, tripId)
    },
  })
}

/** Moves activities of `dayId` to another day of the trip. */
export function useMoveActivities(dayId: string, tripId: string) {
  const qc = useQueryClient()
  return useMutation({
    meta: { handlesError: true }, // DayPickerSheet shows the error inline
    mutationFn: ({ targetDayId, ids }: { targetDayId: string; ids: string[] }) => activityApi.move(targetDayId, ids),
    onSuccess: (list, { targetDayId, ids }) => {
      // The response is the target day's full list in final order, so no extra GET there;
      // a GET still running would overwrite it with the list from before the move.
      void qc.cancelQueries({ queryKey: listKey(targetDayId) })
      qc.setQueryData<ActivityListResponse>(listKey(targetDayId), list)
      const moved = new Set(ids)
      qc.setQueryData<ActivityListResponse>(listKey(dayId), (current) =>
        current ? { items: current.items.filter((item) => !moved.has(item.id)) } : current,
      )
      // A GET that started before the move would bring the rows back; refetch after it.
      qc.invalidateQueries({ queryKey: listKey(dayId), refetchType: "active" })
      updateOverviewActivityCount(qc, tripId, targetDayId, ids.length)
      updateOverviewActivityCount(qc, tripId, dayId, -ids.length)
      invalidateActivityViews(qc, dayId, tripId)
    },
  })
}

export function useUpdateActivity(id: string, dayId: string, tripId: string) {
  const qc = useQueryClient()
  return useMutation({
    meta: { handlesError: true }, // ActivityForm shows the error inline
    mutationFn: (input: UpdateActivityInput) => activityApi.update(id, input),
    onSuccess: (updated) => {
      qc.setQueryData<ActivityListResponse>(listKey(dayId), (current) =>
        current ? { items: current.items.map((item) => item.id === updated.id ? updated : item) } : current,
      )
      // The Map is built on the trip-wide list: a placed activity gets its pin before the refetch lands.
      qc.setQueryData<TripActivityListResponse>(tripKey(tripId), (current) => replaceTripActivity(current, dayId, updated))
      // A new start time can move the row; order_index has gaps, so refetch the day.
      // Flash after that: flashRow also scrolls to the row, so it must be in its final place.
      qc.invalidateQueries({ queryKey: listKey(dayId), refetchType: "active" }).then(() => flashRow(updated.id))
      invalidateActivityViews(qc, dayId, tripId)
    },
  })
}

/** Ticks or unticks one to-do item straight from the timeline. */
export function useToggleTodoItem(dayId: string, tripId: string) {
  const qc = useQueryClient()
  const mutationKey = ["activities", "todo", dayId]
  const latest = (activityId: string) =>
    qc.getQueryData<ActivityListResponse>(listKey(dayId))?.items.find((a) => a.id === activityId)
  return useMutation({
    mutationKey,
    // One save at a time per day, each sending the latest ticks from the cache,
    // so a quick second tap cannot overwrite the first.
    scope: { id: `todo-${dayId}` },
    onMutate: async ({ activityId, itemId }: { activityId: string; itemId: string }) => {
      await qc.cancelQueries({ queryKey: listKey(dayId) })
      qc.setQueryData<ActivityListResponse>(listKey(dayId), (current) =>
        current
          ? {
              items: current.items.map((a) =>
                a.id !== activityId
                  ? a
                  : {
                      ...a,
                      payload: {
                        items: (a.payload as TodoPayload).items.map((i) => (i.id === itemId ? { ...i, completed: !i.completed } : i)),
                      },
                    },
              ),
            }
          : current,
      )
    },
    mutationFn: ({ activityId }: { activityId: string; itemId: string }) => {
      const activity = latest(activityId)
      if (!activity) throw new Error("activity not in cache")
      // The server overwrites both times on every update, so send the current ones back.
      return activityApi.update(activity.id, {
        title: activity.title,
        start_time: activity.start_time,
        end_time: activity.end_time,
        payload: activity.payload ?? undefined,
      })
    },
    onSettled: () => {
      // Refetch only after the last queued tick, so a stale response never flips a newer tick back.
      if (qc.isMutating({ mutationKey }) > 1) return
      qc.invalidateQueries({ queryKey: listKey(dayId) })
      invalidateActivityViews(qc, dayId, tripId)
    },
  })
}

export function useDeleteActivity(dayId: string, tripId: string) {
  const qc = useQueryClient()
  return useMutation({
    meta: { handlesError: true }, // scheduleDelete (lib/pendingDeletes) toasts its own message
    mutationFn: (id: string) => activityApi.delete(id),
    onSuccess: (_, deletedId) => {
      qc.setQueryData<ActivityListResponse>(listKey(dayId), (current) =>
        current ? { items: current.items.filter((item) => item.id !== deletedId) } : current,
      )
      // The day list may be gone (dropped while waiting on Undo); its next start must not bring the row back.
      qc.setQueryData<TripActivityListResponse>(tripKey(tripId), (current) => removeTripActivities(current, dayId, [deletedId]))
      if (qc.getQueryState(tripKey(tripId))?.fetchStatus === "fetching") refreshTripActivities(qc, tripId)
      updateOverviewActivityCount(qc, tripId, dayId, -1)
      invalidateActivityViews(qc, dayId, tripId)
    },
  })
}

export function useReorderActivities(dayId: string, tripId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: ReorderInput) => activityApi.reorder(dayId, input),
    // Optimistic update is handled directly in DayActivities.onDragEnd
    // via qc.setQueryData — faster and bypasses TanStack Mutation lifecycle.
    onSettled: () => {
      qc.invalidateQueries({ queryKey: listKey(dayId), refetchType: "active" })
      invalidateActivityViews(qc, dayId, tripId)
    },
  })
}

/** "Sort by time" for a day: reorders its activities by start time. */
export function useSortDayByTime(dayId: string, tripId: string) {
  const qc = useQueryClient()
  const { data } = useActivities(dayId, tripId)
  const reorder = useReorderActivities(dayId, tripId)
  const items = data?.items ?? []
  return {
    canSort: items.length > 1 && !isSortedByStartTime(items),
    isPending: reorder.isPending,
    sort: () => {
      const sorted = sortByStartTime(items)
      qc.setQueryData<ActivityListResponse>(listKey(dayId), { items: sorted })
      return reorder.mutateAsync({ ids: sorted.map((a) => a.id) })
    },
  }
}

function updateOverviewActivityCount(
  qc: ReturnType<typeof useQueryClient>,
  tripId: string,
  dayId: string,
  delta: number,
) {
  qc.setQueryData<TripOverviewResponse>(["trips", "overview", tripId], (current) =>
    current
      ? {
          ...current,
          activity_count_by_day: {
            ...current.activity_count_by_day,
            [dayId]: Math.max(0, (current.activity_count_by_day[dayId] ?? 0) + delta),
          },
        }
      : current,
  )
}
