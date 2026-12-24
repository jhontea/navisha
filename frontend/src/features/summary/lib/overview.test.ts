import { describe, expect, it } from "vitest"

import type { Accommodation } from "@/features/accommodation/types"
import type { Transportation } from "@/features/transportation/types"
import { comingUp, daySentence } from "./overview"

describe("daySentence", () => {
  const temple = { title: "Temple", start: "10:00" }
  const lunch = { title: "Lunch", start: "12:30" }
  it("lists the timed plans", () => {
    expect(daySentence([], 0)).toBe("")
    expect(daySentence([temple], 0)).toBe("Temple at 10:00.")
    expect(daySentence([temple, lunch], 0)).toBe("Temple at 10:00, then Lunch at 12:30.")
    expect(daySentence([temple, lunch], 2)).toBe("Temple at 10:00, Lunch at 12:30, then 2 more.")
  })
})

describe("comingUp", () => {
  const days = ["21", "22", "23", "24"].map((d) => ({ id: d, date: `2026-12-${d}` }))
  const transports = [
    { id: "t", type: "flight", label: "XX1", from_location: "", to_location: "", operator: "", reference_number: "", departure_datetime: "2026-12-24T13:20:00", arrival_datetime: null },
  ] as Transportation[]
  const stays = [{ id: "s", name: "Hotel", location_name: "", check_in: "2026-12-21", check_out: "2026-12-24", check_out_time: "09:00" }] as Accommodation[]
  const at = (today: string, activityCounts: Record<string, number> = {}) => comingUp({ days, today, activityCounts, transports, stays })

  it("finds the first open day and the next bookings in order", () => {
    const next = at("2026-12-21", { "22": 2 })
    expect(next).toMatchObject({ from: "2026-12-22", to: "2026-12-24", openDay: { id: "23" } })
    expect(next?.rows.map((r) => r.row.title)).toEqual(["Hotel", "XX1"])
  })

  it("does not call a travel day open", () => {
    expect(at("2026-12-23")?.openDay).toBeUndefined()
  })

  it("is null on the last day", () => {
    expect(at("2026-12-24")).toBeNull()
  })
})
