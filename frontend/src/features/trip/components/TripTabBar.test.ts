import { QueryClient } from "@tanstack/react-query"
import { describe, expect, it, vi } from "vitest"

import { prefetchTripData } from "./TripTabBar"

const { calls, answer } = vi.hoisted(() => {
  const calls: string[] = []
  const answer = (name: string) => () => {
    calls.push(name)
    return Promise.resolve(name === "overview" ? { trip: {}, expense_summary: {} } : { items: [] })
  }
  return { calls, answer }
})

vi.mock("@/features/trip/api", () => ({ tripApi: { get: answer("detail") } }))
vi.mock("@/features/transportation/api", () => ({ transportationApi: { list: answer("transports") } }))
vi.mock("@/features/accommodation/api", () => ({ accommodationApi: { list: answer("stays") } }))
vi.mock("@/features/expense/api", () => ({ expenseApi: { list: answer("expenses"), summary: answer("expenseSummary") } }))
vi.mock("@/features/activity/api", () => ({ activityApi: { listByTrip: answer("activities") } }))
vi.mock("@/features/trip/overview", () => ({
  tripOverviewQuery: (tripId: string) => ({ queryKey: ["trips", "overview", tripId], queryFn: answer("overview") }),
}))
vi.mock("@/features/summary/api", () => ({ summaryApi: { get: answer("summary") } }))

describe("prefetchTripData", () => {
  it("fetches one tab's data on intent, and every tab's data at idle without retries", async () => {
    const client = new QueryClient()
    await prefetchTripData(client, "t1", "bookings")
    expect(calls.splice(0)).toEqual(["detail", "transports", "stays"])

    await prefetchTripData(client, "t1")
    // Transports and stays are still fresh from the tab intent.
    expect(calls.splice(0).sort()).toEqual(["activities", "expenses", "overview", "summary"])
    expect(client.getQueryCache().find({ queryKey: ["expenses", "list", "t1"] })?.options.retry).toBe(false)

    await prefetchTripData(client, "t1")
    expect(calls).toEqual([])
  })
})
