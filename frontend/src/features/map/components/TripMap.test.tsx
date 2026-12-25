import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import type { Activity } from "@/features/activity/types"
import type { UnpinnedPlace } from "../hooks/useTripLocations"
import { UnpinnedPlaces } from "./TripMap"

const place: UnpinnedPlace = {
  id: "a1",
  dayId: "d1",
  dayNumber: 2,
  title: "Night market",
  time: "19:00",
  sticker: "pin",
  activity: { id: "a1" } as Activity,
}

describe("UnpinnedPlaces", () => {
  it("offers Place it as a button that opens the form here, not a link away", () => {
    const html = renderToStaticMarkup(<UnpinnedPlaces places={[place]} onPlace={() => {}} />)
    expect(html).toContain("Not on the map yet")
    expect(html).toMatch(/<button[^>]*aria-label="Place it on the map: Night market"/)
    expect(html).toContain("Place it")
    expect(html).not.toContain("href=")
  })

  it("is not shown when every place is on the map", () => {
    expect(renderToStaticMarkup(<UnpinnedPlaces places={[]} onPlace={() => {}} />)).toBe("")
  })
})
