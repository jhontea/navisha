import { describe, expect, it } from "vitest"

import type { DayLocations, LocationPoint } from "../hooks/useTripLocations"
import { mapMarkers, pickLevels } from "./markers"

const point = (activityId: string, lat: number, lng: number, extra: Partial<LocationPoint> = {}): LocationPoint => ({
  activityId, lat, lng, kind: "place", dayId: "d1", dayNumber: 1, title: activityId, time: "10:00", meta: "", sticker: "pin",
  directionsUrl: null, locationName: activityId, approximate: false, ...extra,
})
const hotel = (activityId: string) => point(activityId, 35.7, 139.7, { kind: "stay", title: "Inn", time: null, sticker: "hotel" })
const day = (n: number, points: LocationPoint[]): DayLocations => ({ dayId: `d${n}`, dayNumber: n, points })

describe("mapMarkers", () => {
  it("numbers the places of a day, not its hotel", () => {
    const [stay, a, b] = mapMarkers([day(1, [hotel("stay:1:night"), point("a", 1, 1), point("b", 2, 2, { time: null })])], "time", "b")
    expect(stay).toMatchObject({ number: null, label: "Stay", ariaLabel: "Your stay, Inn" })
    expect(a).toMatchObject({ number: 1, label: "10:00", ariaLabel: "Day 1, stop 1, 10:00 a", selected: false })
    expect(b).toMatchObject({ number: 2, label: "", ariaLabel: "Day 1, stop 2, b", selected: true })
  })

  it("shows a hotel once for all its days, selected through any of them", () => {
    const markers = mapMarkers([day(1, [hotel("stay:1:check_in")]), day(2, [hotel("stay:1:night"), point("a", 1, 1)])], "day", "stay:1:night")
    expect(markers.map((m) => m.label)).toEqual(["Stay", "Day 2"])
    expect(markers[0]).toMatchObject({ ids: ["stay:1:check_in", "stay:1:night"], selected: true })
  })
})

describe("pickLevels", () => {
  const levels = (points: LocationPoint[], selected: string | null, zoom = 16, sticker = 48) =>
    Object.fromEntries(pickLevels(mapMarkers([day(1, points)], "time", selected), zoom, sticker))

  it("draws everything when there is room", () => {
    expect(levels([point("a", 35.71, 139.79), point("b", 35.72, 139.81)], null)).toEqual({ a: "full", b: "full" })
  })

  it("steps crowded markers down, but never the selected one", () => {
    const crowd = [point("a", 35.71, 139.79), point("b", 35.71001, 139.79001), point("c", 35.71002, 139.79)]
    expect(levels(crowd, "c")).toEqual({ a: "dot", b: "dot", c: "full" })
  })

  it("gives a hotel its label before the places around it", () => {
    expect(levels([point("a", 35.7, 139.70001), hotel("h")], null)).toEqual({ a: "dot", h: "full" })
  })

  it("leaves stickers out at size 0", () => {
    expect(levels([point("a", 35.71, 139.79)], "a", 16, 0)).toEqual({ a: "label" })
  })
})
