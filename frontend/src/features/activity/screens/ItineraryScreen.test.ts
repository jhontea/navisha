import { describe, expect, it } from "vitest"
import type { Day } from "@/features/trip/types"
import { initialDay } from "./ItineraryScreen"

const day = (id: string, date: string, n: number): Day => ({ id, trip_id: "t", date, day_number: n, title: "", notes: "" })
const days = [day("a", "2026-12-24", 1), day("b", "2026-12-25", 2), day("c", "2026-12-26", 3)]

describe("initialDay", () => {
  it("opens the day the hash names", () => {
    expect(initialDay(days, "#day-c", "2026-12-25")).toBe("c")
  })

  it("falls back to today for a missing or unknown day", () => {
    expect(initialDay(days, "", "2026-12-25")).toBe("b")
    expect(initialDay(days, "#day-gone", "2026-12-25")).toBe("b")
    expect(initialDay(days, "#booking-a", "2026-12-25")).toBe("b")
  })

  it("falls back to Day 1 outside the trip, and to nothing without days", () => {
    expect(initialDay(days, "", "2027-01-10")).toBe("a")
    expect(initialDay([], "#day-a", "2026-12-25")).toBeNull()
  })
})
