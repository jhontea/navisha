import { describe, expect, it } from "vitest"
import { QueryClient } from "@tanstack/react-query"

import { ApiError } from "./api"
import { createBoundedState, hydrateSnapshot, isGoneError } from "./queryPersistence"

const MINUTE = 60 * 1000
const DAY = 24 * 60 * MINUTE

/** Runs a refresh of `key` that fails with `error`, leaving any data in place. */
async function failRefresh(client: QueryClient, key: string[], error: Error) {
  await client
    .fetchQuery({ queryKey: key, queryFn: () => Promise.reject(error), retry: false, staleTime: 0 })
    .catch(() => undefined)
}

describe("createBoundedState", () => {
  it("keeps trip data for a week, drops older data and converter results", () => {
    const now = Date.now()
    const client = new QueryClient()
    client.setQueryData(["trips", "detail", "fresh"], { id: "fresh" }, { updatedAt: now - 31 * MINUTE })
    client.setQueryData(["trips", "detail", "week"], { id: "week" }, { updatedAt: now - 6 * DAY })
    client.setQueryData(["trips", "detail", "old"], { id: "old" }, { updatedAt: now - 8 * DAY })
    client.setQueryData(["auth", "me"], { id: "user" }, { updatedAt: now })
    client.setQueryData(["currency", "convert", "IDR", "JPY", 100], { result: 1 }, { updatedAt: now })

    const keys = createBoundedState(client, now).queries.map((q) => q.queryKey[2] ?? q.queryKey[0])
    expect(keys).toEqual(["fresh", "week"])
  })

  it("keeps data whose refresh failed, saved as ordinary data with its own age", async () => {
    const now = Date.now()
    const client = new QueryClient()
    client.setQueryData(["trips", "detail", "a"], { id: "a" }, { updatedAt: now - 10 * MINUTE })
    await failRefresh(client, ["trips", "detail", "a"], new TypeError("Failed to fetch"))
    client.setQueryData(["expenses", "list", "a"], { items: [] }, { updatedAt: now - MINUTE })
    await failRefresh(client, ["expenses", "list", "a"], new ApiError(500, "INTERNAL", "boom"))
    expect(client.getQueryState(["trips", "detail", "a"])?.status).toBe("error")

    const queries = createBoundedState(client, now).queries
    expect(queries).toHaveLength(2)
    const trip = queries.find((q) => q.queryKey[0] === "trips")!
    expect(trip.state).toMatchObject({
      status: "success",
      error: null,
      fetchFailureCount: 0,
      data: { id: "a" },
      dataUpdatedAt: now - 10 * MINUTE,
    })
  })

  it("drops data the server says is gone, and failures that never had data", async () => {
    const now = Date.now()
    const client = new QueryClient()
    client.setQueryData(["trips", "detail", "deleted"], { id: "deleted" }, { updatedAt: now })
    await failRefresh(client, ["trips", "detail", "deleted"], new ApiError(404, "NOT_FOUND", "gone"))
    client.setQueryData(["trips", "detail", "revoked"], { id: "revoked" }, { updatedAt: now })
    await failRefresh(client, ["trips", "detail", "revoked"], new ApiError(403, "FORBIDDEN", "no"))
    await failRefresh(client, ["trips", "detail", "never"], new TypeError("Failed to fetch"))

    expect(createBoundedState(client, now).queries).toEqual([])
  })

  it("still drops data older than a week even if its refresh failed just now", async () => {
    const now = Date.now()
    const client = new QueryClient()
    client.setQueryData(["trips", "detail", "old"], { id: "old" }, { updatedAt: now - 8 * DAY })
    await failRefresh(client, ["trips", "detail", "old"], new TypeError("Failed to fetch"))

    expect(createBoundedState(client, now).queries).toEqual([])
  })
})

describe("hydrateSnapshot", () => {
  function savedState(key: string[], data: unknown) {
    const source = new QueryClient()
    source.setQueryData(key, data)
    return createBoundedState(source)
  }

  it("fills a query that already failed without data, as ordinary data", async () => {
    const client = new QueryClient()
    await failRefresh(client, ["trips", "detail", "a"], new TypeError("Failed to fetch"))

    hydrateSnapshot(client, savedState(["trips", "detail", "a"], { id: "a" }))

    expect(client.getQueryState(["trips", "detail", "a"])).toMatchObject({ status: "success", error: null, data: { id: "a" } })
  })

  it("does not bring back a trip the server already answered 404 for", async () => {
    const client = new QueryClient()
    await failRefresh(client, ["trips", "detail", "a"], new ApiError(404, "NOT_FOUND", "gone"))

    hydrateSnapshot(client, savedState(["trips", "detail", "a"], { id: "a" }))

    expect(client.getQueryData(["trips", "detail", "a"])).toBeUndefined()
    expect(client.getQueryState(["trips", "detail", "a"])?.status).toBe("error")
  })
})

describe("isGoneError", () => {
  it("is true only for 404 and 403", () => {
    expect(isGoneError(new ApiError(404, "", ""))).toBe(true)
    expect(isGoneError(new ApiError(403, "", ""))).toBe(true)
    expect(isGoneError(new ApiError(500, "", ""))).toBe(false)
    expect(isGoneError(new ApiError(401, "", ""))).toBe(false)
    expect(isGoneError(new TypeError("Failed to fetch"))).toBe(false)
    expect(isGoneError(null)).toBe(false)
  })
})
