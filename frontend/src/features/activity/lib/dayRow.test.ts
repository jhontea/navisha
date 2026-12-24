import { describe, expect, it } from "vitest"

import type { Transportation } from "@/features/transportation/types"
import type { Activity } from "../types"
import { dayProgress, dayRow, gapBetween } from "./dayRow"

const place = (payload: object, extra: Partial<Activity> = {}): Activity =>
  ({ id: "a1", type: "location", title: "Senso-ji Temple", start_time: "10:00", end_time: "11:30", payload, ...extra }) as Activity
const transport = (extra: Partial<Transportation>): Transportation =>
  ({ id: "t1", type: "flight", label: "GA874", operator: "", reference_number: "QX7P2L", from_location: "Jakarta (CGK)", to_location: "Tokyo (HND)", ...extra }) as Transportation

describe("dayRow", () => {
  it("does not repeat the title in the address and points directions at the pin", () => {
    const row = dayRow({
      kind: "activity",
      activity: place({ location_name: "Senso-ji Temple", address: "Senso-ji Temple, 2-3-1 Asakusa", lat: 35.7, lng: 139.8, place_kind: "temple" }),
    })
    expect(row).toMatchObject({ start: "10:00", end: "11:30", meta: "2-3-1 Asakusa", sticker: "temple" })
    expect(row.directionsUrl).toContain("destination=35.7%2C139.8")
  })

  it("gives no directions to a place that still needs review", () => {
    const row = dayRow({ kind: "activity", activity: place({ location_name: "Cafe", address: "", lat: 1, lng: 1, location_verification: "needs_review" }) })
    expect(row).toMatchObject({ meta: "Cafe", directionsUrl: null })
  })

  it("shows notes with their sticker and to-dos with a line icon", () => {
    expect(dayRow({ kind: "activity", activity: place({ content: "x" }, { type: "note" }) }).sticker).toBe("note")
    const todo = place({ items: [{ id: "1", text: "x", completed: true }, { id: "2", text: "y", completed: false }] }, { type: "todo", start_time: "", end_time: "" })
    expect(dayRow({ kind: "activity", activity: todo })).toMatchObject({ sticker: null, start: null, meta: "1 of 2 done" })
  })

  it("keeps the arrival of an overnight flight out of today's end time", () => {
    const same = dayRow({ kind: "transport", data: transport({ departure_datetime: "2026-12-21T07:00:00Z", arrival_datetime: "2026-12-21T14:30:00Z" }) })
    expect(same).toMatchObject({ end: "14:30", meta: "CGK – HND · QX7P2L", sticker: "flight" })
    const overnight = dayRow({ kind: "transport", data: transport({ type: "bus", departure_datetime: "2026-12-21T22:00:00Z", arrival_datetime: "2026-12-22T06:10:00Z" }) })
    expect(overnight).toMatchObject({ end: null, endsLater: true, sticker: "bus" })
    expect(overnight.meta).toContain("Arrives 06:10 on a later day")
  })
})

describe("dayProgress", () => {
  const rows = [
    { key: "note", start: null, end: null },
    { key: "breakfast", start: "08:00", end: null },
    { key: "temple", start: "10:00", end: "11:30" },
    { key: "lunch", start: "12:30", end: "13:30" },
  ]
  it("marks what is over and names the next plan", () => {
    const p = dayProgress(rows, "09:20")
    expect([...p.done]).toEqual(["breakfast"])
    expect(p.current).toEqual({ key: "temple", label: "Next in 40 min" })
  })
  it("stays on a plan until it ends, or an hour when it has no end", () => {
    expect(dayProgress(rows, "11:29").current).toEqual({ key: "temple", label: "Now" })
    expect(dayProgress(rows, "08:59").current).toEqual({ key: "breakfast", label: "Now" })
  })
  it("has nothing current after the last plan or on another day", () => {
    expect(dayProgress(rows, "20:00").current).toBeNull()
    expect(dayProgress(rows, null)).toEqual({ done: new Set(), current: null })
  })
  it("never ends an overnight trip today", () => {
    expect(dayProgress([{ key: "bus", start: "22:00", end: null, endsLater: true }], "23:50").current?.label).toBe("Now")
  })
})

describe("gapBetween", () => {
  const a = { key: "a", start: "10:00", end: "11:30" }
  it("needs an end time and at least an hour", () => {
    expect(gapBetween(a, { key: "b", start: "12:30", end: null })).toEqual({ start: "11:30", end: "12:30" })
    expect(gapBetween(a, { key: "b", start: "12:29", end: null })).toBeNull()
    expect(gapBetween({ ...a, end: null }, { key: "b", start: "15:00", end: null })).toBeNull()
    expect(gapBetween(a, undefined)).toBeNull()
  })
})
