import { describe, expect, it } from "vitest"

import type { Accommodation } from "@/features/accommodation/types"
import type { Transportation } from "@/features/transportation/types"
import { buildStaticItems, dateMatches, dayLoadFailure, extractDate, extractTime, interleaveTimeline, stayShownTime, toSortKey } from "./timeline"

const transport = (id: string, departure: string) =>
  ({ id, type: "flight", departure_datetime: departure }) as unknown as Transportation
const stay = (id: string, checkIn: string, checkOut: string) =>
  ({ id, name: id, check_in: checkIn, check_out: checkOut }) as unknown as Accommodation

describe("extractTime / extractDate", () => {
  it("reads the wall-clock time literally, ignoring the offset", () => {
    expect(extractTime("2026-05-10T06:30:00+00:00")).toBe("06:30")
    expect(extractTime("2026-05-10T23:59:00+09:00")).toBe("23:59")
    expect(extractDate("2026-05-10T23:59:00-05:00")).toBe("2026-05-10")
  })

  it("returns null for missing or malformed values", () => {
    expect(extractTime(undefined)).toBeNull()
    expect(extractTime("2026-05-10")).toBeNull()
    expect(extractDate("10/05/2026")).toBeNull()
  })
})

describe("toSortKey", () => {
  it("uses the time of a datetime and sorts missing values last", () => {
    expect(toSortKey("2026-05-10T06:30:00Z")).toBe("06:30")
    expect(toSortKey("09:15")).toBe("09:15")
    expect(toSortKey(null)).toBe("99:99")
  })
})

describe("dateMatches", () => {
  it("matches plain dates and datetimes on the same calendar day", () => {
    expect(dateMatches("2026-05-10", "2026-05-10")).toBe(true)
    expect(dateMatches("2026-05-10T23:00:00+09:00", "2026-05-10")).toBe(true)
    expect(dateMatches("2026-05-11T00:30:00+09:00", "2026-05-10")).toBe(false)
    expect(dateMatches(null, "2026-05-10")).toBe(false)
  })
})

describe("buildStaticItems", () => {
  it("does not show a made-up time when check-in only follows the day's arrival", () => {
    const flight = { id: "flight", type: "flight", departure_datetime: "2026-05-10T06:00:00+00:00", arrival_datetime: "2026-05-10T15:30:00+00:00" } as unknown as Transportation
    const [, checkIn] = buildStaticItems([flight], [stay("hotel", "2026-05-10", "2026-05-14")], "2026-05-10")
    expect(checkIn).toMatchObject({ kind: "accommodation", event: "check_in", at: "15:31", aroundTravel: true })
    expect(stayShownTime(checkIn as { at?: string; aroundTravel?: boolean })).toBeNull()
    // Without travel the usual 14:00 is shown, and a time the traveller set always shows.
    const plain = buildStaticItems([], [stay("hotel", "2026-05-10", "2026-05-14")], "2026-05-10")[0]
    expect(stayShownTime(plain as { at?: string; aroundTravel?: boolean })).toBe("14:00")
    const own = buildStaticItems([flight], [{ ...stay("hotel", "2026-05-10", "2026-05-14"), check_in_time: "16:00" } as Accommodation], "2026-05-10")[1]
    expect(stayShownTime(own as { at?: string; aroundTravel?: boolean })).toBe("16:00")
  })

  it("keeps only items on the day, ordered by time", () => {
    const items = buildStaticItems(
      [
        transport("evening", "2026-05-10T18:00:00+00:00"),
        transport("morning", "2026-05-10T06:30:00+00:00"),
        transport("other-day", "2026-05-11T09:00:00+00:00"),
      ],
      [stay("hotel", "2026-05-10", "2026-05-14")],
      "2026-05-10",
    )
    expect(items.map((i) => (i.kind === "transport" ? i.data.id : `${i.data.id}:${i.event}`))).toEqual([
      "morning",
      "hotel:check_in", // 14:00
      "evening",
    ])
  })

  it("uses a stay's own check-in/check-out time over the usual one", () => {
    const hotel = { ...stay("hotel", "2026-05-10", "2026-05-14"), check_in_time: "19:30", check_out_time: "10:00" }
    const checkIn = buildStaticItems([transport("bus", "2026-05-10T15:00:00+00:00")], [hotel], "2026-05-10")
    expect(checkIn.map((i) => (i.kind === "transport" ? i.data.id : `${i.data.id}:${i.at}`))).toEqual(["bus", "hotel:19:30"])
    const checkOut = buildStaticItems([], [hotel], "2026-05-14")
    expect(checkOut.map((i) => (i.kind === "accommodation" ? i.at : ""))).toEqual(["10:00"])
  })

  it("places check-out (12:00) before check-in (14:00) on a changeover day", () => {
    const items = buildStaticItems(
      [],
      [stay("first", "2026-05-10", "2026-05-14"), stay("second", "2026-05-14", "2026-05-19")],
      "2026-05-14",
    )
    expect(items.map((i) => (i.kind === "accommodation" ? `${i.data.id}:${i.event}` : ""))).toEqual([
      "first:check_out",
      "second:check_in",
    ])
  })

  it("puts check-in after the day's arrival journey (flight, then transfer bus)", () => {
    const flight = { id: "SV817", type: "flight", departure_datetime: "2027-01-10T10:00:00Z", arrival_datetime: "2027-01-10T15:55:00Z" } as unknown as Transportation
    const items = buildStaticItems(
      [flight, transport("bus", "2027-01-10T17:30:00Z")],
      [stay("anjum", "2027-01-10", "2027-01-14")],
      "2027-01-10",
    )
    expect(items.map((i) => (i.kind === "transport" ? i.data.id : `${i.data.id}:${i.event}`))).toEqual([
      "SV817",
      "bus",
      "anjum:check_in",
    ])
  })

  it("puts check-out before a morning departure", () => {
    const items = buildStaticItems(
      [transport("train", "2027-01-14T09:00:00Z")],
      [stay("anjum", "2027-01-10", "2027-01-14"), stay("nozol", "2027-01-14", "2027-01-17")],
      "2027-01-14",
    )
    expect(items.map((i) => (i.kind === "transport" ? i.data.id : `${i.data.id}:${i.event}`))).toEqual([
      "anjum:check_out",
      "train",
      "nozol:check_in",
    ])
  })

  it("returns nothing for an empty day", () => {
    expect(buildStaticItems([], [], "2026-05-10")).toEqual([])
  })
})

describe("interleaveTimeline", () => {
  const act = (id: string, start?: string) =>
    ({ id, type: "location", title: id, start_time: start }) as unknown as import("../types").Activity
  const order = (entries: ReturnType<typeof interleaveTimeline>) =>
    entries.map((e) => (e.kind === "activity" ? e.activity.id : e.kind === "transport" ? `T:${e.data.id}` : `S:${e.data.id}:${e.event}`))

  // The audit case: "Berangkat dari rumah" at 00:30 must come before an
  // 06:30 flight, and an 18:00 flight after the afternoon activities.
  it("places transport and stays between activities by time", () => {
    const statics = buildStaticItems(
      [transport("NH836", "2026-05-10T06:30:00+00:00"), transport("NH2177", "2026-05-10T18:00:00+00:00")],
      [stay("hotel", "2026-05-10", "2026-05-14")],
      "2026-05-10",
    )
    const entries = interleaveTimeline(
      [act("leave-home", "00:30"), act("lunch", "12:00"), act("museum", "15:00"), act("dinner", "20:00")],
      statics,
    )
    expect(order(entries)).toEqual([
      "leave-home",
      "T:NH836",
      "lunch",
      "S:hotel:check_in", // 14:00
      "museum",
      "T:NH2177",
      "dinner",
    ])
  })

  it("keeps the saved activity order and skips untimed activities when placing", () => {
    const statics = buildStaticItems([transport("bus", "2026-05-10T10:00:00+00:00")], [], "2026-05-10")
    const entries = interleaveTimeline([act("note"), act("late", "11:00"), act("early", "09:00")], statics)
    expect(order(entries)).toEqual(["note", "T:bus", "late", "early"])
  })

  it("appends static items with no later activity", () => {
    const statics = buildStaticItems([transport("night", "2026-05-10T23:00:00+00:00")], [], "2026-05-10")
    expect(order(interleaveTimeline([act("a", "09:00")], statics))).toEqual(["a", "T:night"])
    expect(order(interleaveTimeline([], statics))).toEqual(["T:night"])
  })
})

describe("timeline with public shared-trip records", () => {
  it("accepts trimmed transport/stay records and plain activities", () => {
    const statics = buildStaticItems(
      [{ id: "t1", type: "flight", label: "NH 836", operator: "ANA", from_location: "CGK", to_location: "NRT", departure_datetime: "2026-05-10T06:30:00", arrival_datetime: null }],
      [{ id: "s1", name: "Via Inn", location_name: "Umeda", check_in: "2026-05-10", check_out: "2026-05-14" }],
      "2026-05-10",
    )
    const entries = interleaveTimeline(
      [
        { id: "home", start_time: "00:30" },
        { id: "museum", start_time: "15:00" },
      ],
      statics,
    )
    expect(entries.map((e) => (e.kind === "activity" ? e.activity.id : `${e.kind}:${e.data.id}`))).toEqual([
      "home",
      "transport:t1",
      "accommodation:s1",
      "museum",
    ])
  })
})

describe("dayLoadFailure", () => {
  const loaded = { data: { items: [] }, isError: false, fetchStatus: "idle" }
  const failed = { data: undefined, isError: true, fetchStatus: "idle" }
  const paused = { data: undefined, isError: false, fetchStatus: "paused" }
  const loading = { data: undefined, isError: false, fetchStatus: "fetching" }
  const disabled = { data: undefined, isError: false, fetchStatus: "idle" }

  it("is null when every part loaded, is loading, or is not asked for", () => {
    expect(dayLoadFailure([loaded, loaded, loaded], true)).toBeNull()
    expect(dayLoadFailure([loading, loaded, loaded], false)).toBeNull()
    expect(dayLoadFailure([disabled, loaded, loaded], true)).toBeNull()
  })

  it("keeps old data that failed to refresh as loaded", () => {
    expect(dayLoadFailure([{ ...loaded, isError: true }, loaded, loaded], true)).toBeNull()
  })

  it("names a failed or paused part, by connection", () => {
    expect(dayLoadFailure([failed, loaded, loaded], true)).toBe("error")
    expect(dayLoadFailure([failed, loaded, loaded], false)).toBe("offline")
    expect(dayLoadFailure([paused, loaded, loaded], false)).toBe("offline")
    expect(dayLoadFailure([paused, loaded, loaded], true)).toBe("offline")
    expect(dayLoadFailure([failed, paused, loaded], true)).toBe("offline")
    expect(dayLoadFailure([loaded, failed, loaded], true)).toBe("error")
  })
})
