import { QueryClient, QueryClientProvider, QueryObserver } from "@tanstack/react-query"
import { renderToStaticMarkup } from "react-dom/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { Activity, ActivityListResponse } from "../types"
import { activityApi } from "../api"
import { dayLoadFailure } from "../lib/timeline"
import { refreshTripActivities, tripActivitiesQuery, useActivities } from "./useActivities"
import { ApiError } from "@/lib/api"

vi.mock("../api", () => ({ activityApi: { list: vi.fn(), listByTrip: vi.fn() } }))

const act = (id: string) => ({ id, title: id }) as Activity
const tripKey = ["activities", "trip", "t1"]
const listKey = (dayId: string) => ["activities", "list", dayId]

function Day({ dayId }: { dayId: string }) {
  const query = useActivities(dayId, "t1")
  return <>{JSON.stringify({ items: query.data?.items.map((a) => a.id) ?? null, loading: query.isLoading, failure: dayLoadFailure([query], true) })}</>
}

const render = (qc: QueryClient, dayId: string) =>
  JSON.parse(renderToStaticMarkup(<QueryClientProvider client={qc}><Day dayId={dayId} /></QueryClientProvider>).replace(/&quot;/g, '"'))

let qc: QueryClient
beforeEach(() => {
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  vi.mocked(activityApi.list).mockReset()
  vi.mocked(activityApi.listByTrip).mockReset()
})

describe("useActivities", () => {
  it("starts a day from the trip-wide list, and a day absent from it as empty", () => {
    qc.setQueryData(tripKey, { items_by_day: { d1: [act("a"), act("b")] } })
    expect(render(qc, "d1")).toEqual({ items: ["a", "b"], loading: false, failure: null })
    expect(render(qc, "d2")).toEqual({ items: [], loading: false, failure: null })
  })

  it("stays loading without the trip-wide list", () => {
    expect(render(qc, "d1")).toMatchObject({ items: null, loading: true })
  })

  it("keeps a day's own list over the trip-wide one", () => {
    qc.setQueryData(tripKey, { items_by_day: { d1: [act("a")] } })
    qc.setQueryData(listKey("d1"), { items: [act("own")] })
    expect(render(qc, "d1").items).toEqual(["own"])
  })

  it("fills a day that failed to load once the trip-wide list is there (no load error)", async () => {
    await qc.fetchQuery({ queryKey: listKey("d1"), queryFn: () => Promise.reject(new Error("500")), staleTime: 0 }).catch(() => {})
    qc.setQueryData(tripKey, { items_by_day: { d1: [act("a")] } })
    expect(render(qc, "d1")).toEqual({ items: ["a"], loading: false, failure: null })
  })

  it("does not bring back a day deleted elsewhere (404)", async () => {
    await qc.fetchQuery({ queryKey: listKey("d1"), queryFn: () => Promise.reject(new ApiError(404, "not_found", "not found")), staleTime: 0 }).catch(() => {})
    qc.setQueryData(tripKey, { items_by_day: { d1: [act("a")] } })
    expect(render(qc, "d1").items).toBeNull()
  })

  it("lets an optimistic change work on the starting list", () => {
    const updatedAt = Date.now() - 60_000
    qc.setQueryData(tripKey, { items_by_day: { d1: [act("a"), act("b")] } }, { updatedAt })
    render(qc, "d1")
    expect(qc.getQueryState(listKey("d1"))?.dataUpdatedAt).toBe(updatedAt)
    qc.setQueryData<ActivityListResponse>(listKey("d1"), (current) => current && { items: current.items.filter((a) => a.id !== "a") })
    expect(render(qc, "d1").items).toEqual(["b"])
  })
})

describe("tripActivitiesQuery", () => {
  const old = Date.now() - 60_000

  it("drops unused day lists of the trip saved before the request, so the new trip-wide list shows", async () => {
    qc.setQueryData(["trips", "detail", "t1"], { id: "t1", days: [{ id: "d1" }, { id: "d2" }, { id: "empty" }] })
    qc.setQueryData(listKey("d2"), { items: [act("yesterday")] }, { updatedAt: old })
    qc.setQueryData(listKey("empty"), { items: [act("moved-away")] }, { updatedAt: old })
    qc.setQueryData(listKey("other-trip"), { items: [act("x")] }, { updatedAt: old })
    qc.setQueryData(listKey("newer"), { items: [act("n")] }, { updatedAt: Date.now() + 60_000 })
    qc.setQueryData(listKey("d1"), { items: [act("shown")] }, { updatedAt: old })
    const shown = new QueryObserver(qc, { queryKey: listKey("d1"), enabled: false }).subscribe(() => {})
    vi.mocked(activityApi.listByTrip).mockResolvedValue({ items_by_day: { d1: [act("a")], d2: [act("this-morning")], newer: [] } })

    await qc.prefetchQuery(tripActivitiesQuery("t1"))

    expect(qc.getQueryData(listKey("d2"))).toBeUndefined()
    expect(qc.getQueryData(listKey("empty"))).toBeUndefined()
    expect(qc.getQueryData(listKey("other-trip"))).toBeDefined()
    expect(qc.getQueryData(listKey("newer"))).toBeDefined()
    expect(qc.getQueryData(listKey("d1"))).toEqual({ items: [act("shown")] })
    expect(render(qc, "d2").items).toEqual(["this-morning"])
    expect(render(qc, "empty").items).toEqual([])
    shown()
  })

  it("keeps every day list when the request fails", async () => {
    qc.setQueryData(["trips", "detail", "t1"], { id: "t1", days: [{ id: "d2" }] })
    qc.setQueryData(listKey("d2"), { items: [act("saved")] }, { updatedAt: old })
    vi.mocked(activityApi.listByTrip).mockRejectedValue(new Error("offline"))

    await qc.prefetchQuery(tripActivitiesQuery("t1"))

    expect(qc.getQueryData(listKey("d2"))).toEqual({ items: [act("saved")] })
  })
})

describe("refreshTripActivities", () => {
  it("waits for a GET already running, then asks again, without cancelling it", async () => {
    let finishFirst!: (v: unknown) => void
    vi.mocked(activityApi.listByTrip)
      .mockReturnValueOnce(new Promise((resolve) => (finishFirst = resolve)) as never)
      .mockResolvedValueOnce({ items_by_day: { d3: [act("copy")] } })
    const running = qc.fetchQuery(tripActivitiesQuery("t1"))
    refreshTripActivities(qc, "t1")
    finishFirst({ items_by_day: {} })
    await expect(running).resolves.toEqual({ items_by_day: {} })
    await vi.waitFor(() => expect(qc.getQueryData(tripKey)).toEqual({ items_by_day: { d3: [act("copy")] } }))
    expect(activityApi.listByTrip).toHaveBeenCalledTimes(2)
  })

  it("asks nothing when the trip-wide list was never loaded", () => {
    refreshTripActivities(qc, "t1")
    expect(activityApi.listByTrip).not.toHaveBeenCalled()
  })
})
