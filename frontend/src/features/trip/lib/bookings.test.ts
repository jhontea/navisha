import { describe, expect, it } from "vitest"

import { bookingCounts, linkedBooking, nightRuns, nightsHeading, splitTransport, stayHeading } from "./bookings"

const days = ["21", "22", "23", "24", "25"].map((d) => ({ date: `2026-12-${d}` }))
const stay = (id: string, from: string, to: string) => ({ id, name: id, check_in: `2026-12-${from}`, check_out: `2026-12-${to}` })

describe("nightRuns", () => {
  it("covers every night but the last day", () => {
    expect(nightRuns(days, [stay("a", "21", "25")])).toMatchObject([{ from: 0, nights: 4 }])
  })

  it("leaves gaps open and clips stays to the trip", () => {
    expect(nightRuns(days, [stay("a", "19", "22"), stay("b", "24", "28")])).toMatchObject([
      { stay: { id: "a" }, from: 0, nights: 1 },
      { stay: { id: "b" }, from: 3, nights: 1 },
    ])
  })

  it("counts an overlapping night once, for the stay moved to", () => {
    const runs = nightRuns(days, [stay("b", "22", "24"), stay("a", "21", "25")])
    expect(runs.map((r) => [r.stay.id, r.from, r.nights])).toEqual([["a", 0, 1], ["b", 1, 2], ["a", 3, 1]])
  })

  it("has no nights on a day trip", () => {
    expect(nightRuns(days.slice(0, 1), [stay("a", "21", "25")])).toEqual([])
  })
})

describe("nightsHeading", () => {
  it("says how many nights are booked", () => {
    expect(nightsHeading(4, 4)).toBe("All 4 nights are booked")
    expect(nightsHeading(0, 4)).toBe("0 of 4 nights are booked")
    expect(nightsHeading(1, 1)).toBe("Your night is booked")
    expect(nightsHeading(0, 0)).toBe("A day trip, no nights to book")
  })
})

describe("bookingCounts", () => {
  it("counts per kind", () => {
    expect(bookingCounts([{ type: "flight" }, { type: "bus" }, { type: "flight" }, { type: "bus" }], 1)).toBe("2 flights, 2 buses, 1 stay")
    expect(bookingCounts([{ type: "other" }], 0)).toBe("1 other transport")
    expect(bookingCounts([], 0)).toBeNull()
  })
})

describe("splitTransport", () => {
  const ride = (departure_datetime: string | null, arrival_datetime: string | null) => ({ departure_datetime, arrival_datetime })
  it("keeps transport under way and undated transport ahead", () => {
    const over = ride("2026-12-21T05:30:00", "2026-12-21T14:30:00")
    const onTheWay = ride("2026-12-23T08:00:00", "2026-12-23T11:00:00")
    const undated = ride(null, null)
    expect(splitTransport([over, onTheWay, undated], "2026-12-23T09:00")).toEqual({ ahead: [onTheWay, undated], earlier: [over] })
  })
  it("uses the departure when the arrival is missing or earlier (date line)", () => {
    expect(splitTransport([ride("2026-12-23T08:00:00", null)], "2026-12-23T09:00").earlier).toHaveLength(1)
    expect(splitTransport([ride("2026-12-23T18:00:00", "2026-12-23T10:00:00")], "2026-12-23T12:00").ahead).toHaveLength(1)
  })
})

describe("stayHeading", () => {
  it("follows the day", () => {
    const s = stay("a", "21", "25")
    expect(stayHeading(s, "2026-12-20")).toBe("Next stay")
    expect(stayHeading(s, "2026-12-21")).toBe("Tonight")
    expect(stayHeading(s, "2026-12-25")).toBe("Checking out today")
  })
})

describe("linkedBooking", () => {
  it("returns the id a #booking- link points at, when that booking is listed", () => {
    expect(linkedBooking("#booking-a", ["a", "b"])).toBe("a")
  })
  it("ignores a missing, deleted or foreign hash", () => {
    expect(linkedBooking("", ["a"])).toBeNull()
    expect(linkedBooking("#booking-", ["a"])).toBeNull()
    expect(linkedBooking("#booking-gone", ["a"])).toBeNull()
    expect(linkedBooking("#day-a", ["a"])).toBeNull()
  })
})
