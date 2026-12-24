import { api } from "@/lib/api"
import type {
  Activity,
  ActivityListResponse,
  TripActivityListResponse,
  CreateActivityInput,
  ReorderInput,
  UpdateActivityInput,
} from "./types"

export const activityApi = {
  list: (dayId: string, signal?: AbortSignal) =>
    api.get<ActivityListResponse>(`/days/${dayId}/activities`, { signal }),

  listByTrip: (tripId: string, signal?: AbortSignal) =>
    api.get<TripActivityListResponse>(`/trips/${tripId}/activities`, { signal }),

  create: (dayId: string, input: CreateActivityInput) =>
    api.post<Activity>(`/days/${dayId}/activities`, input),

  // Atomic: 1-20 items, all saved or none. Returns the day's full list in final order.
  createBatch: (dayId: string, items: CreateActivityInput[]) =>
    api.post<ActivityListResponse>(`/days/${dayId}/activities/batch`, { items }),

  // 1-100 ids; ids already on the target day stay put. Returns the target day's full list in final order.
  move: (targetDayId: string, ids: string[]) =>
    api.post<ActivityListResponse>(`/days/${targetDayId}/activities/move`, { ids }),

  update: (id: string, input: UpdateActivityInput) =>
    api.put<Activity>(`/activities/${id}`, input),

  delete: (id: string) => api.delete<void>(`/activities/${id}`),

  reorder: (dayId: string, input: ReorderInput) =>
    api.put<void>(`/days/${dayId}/activities/reorder`, input),
}
