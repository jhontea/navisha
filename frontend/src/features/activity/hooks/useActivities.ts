"use client"

import {
  useMutation,
  useQuery,
  useQueryClient,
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
import { replaceTripActivity } from "../lib/tripActivities"
import type { TripOverviewResponse } from "@/features/trip/overview"
import { flashRow } from "@/lib/rowFlash"
import { insertAtOrderIndex, isSortedByStartTime, sortByStartTime } from "../lib/order"
import { addToLoadedList } from "@/lib/listCache"

const listKey = (dayId: string) => ["activities", "list", dayId] as const

export function useActivities(dayId: string, enabled = true) {
  return useQuery({
    queryKey: listKey(dayId),
    queryFn: ({ signal }) => activityApi.list(dayId, signal),
    enabled: enabled && !!dayId,
    staleTime: 0, // always refetch — activities mutate frequently (reorder, add, delete)
    structuralSharing: false, // reorder changes item order; structuralSharing may suppress re-render
  })
}

export function useTripActivities(tripId: string) {
  return useQuery({
    queryKey: ["activities", "trip", tripId],
    queryFn: ({ signal }) => activityApi.listByTrip(tripId, signal),
    enabled: !!tripId,
  })
}

function invalidateActivityViews(
  qc: ReturnType<typeof useQueryClient>,
  dayId: string,
  tripId: string,
) {
  qc.invalidateQueries({ queryKey: ["activities", "trip", tripId], refetchType: "active" })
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
      qc.setQueryData<TripActivityListResponse>(["activities", "trip", tripId], (current) => replaceTripActivity(current, dayId, updated))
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
  const { data } = useActivities(dayId)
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
