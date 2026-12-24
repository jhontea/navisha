import { describe, expect, it } from "vitest"

import { getDefaultTripCover, resolveTripCover } from "./cover"

describe("getDefaultTripCover", () => {
  it.each([
    ["Seoul, South Korea", "navisha-seoul.png"],
    ["Busan, Korea Selatan", "navisha-seoul.png"],
    ["Madinah & Makkah, Saudi Arabia", "navisha-madinah.png"],
    ["Makkah & Madinah, Saudi Arabia", "navisha-makkah.png"],
    ["Madinah Saudi Arabia", "navisha-madinah.png"],
    ["Mecca, Saudi Arabia", "navisha-makkah.png"],
    ["Riyadh, Saudi Arabia", "navisha-saudi-arabia.png"],
    ["Jeddah", "navisha-saudi-arabia.png"],
    ["Tokyo, Japan", "navisha-tokyo.png"],
  ])("%s -> %s", (destination, file) => {
    expect(getDefaultTripCover(destination)).toContain(`/trip-covers/${file}`)
  })

  it("returns no cover for an unknown destination", () => {
    expect(getDefaultTripCover("Reykjavik, Iceland")).toBe("")
  })
})

describe("cover version", () => {
  const base = "https://assets.navisha.cloud"
  const small = `${base}/cdn-cgi/image/width=480,fit=cover,quality=75,format=auto`

  it.each([
    ["an old saved cover", `${base}/cdn-cgi/image/width=1600,fit=cover,quality=75,format=auto/trip-covers/navisha-tokyo.png`],
    ["a cover saved with an older version", `${base}/trip-covers/navisha-tokyo.png?v=1`],
  ])("asks for the current image of %s", (_, saved) => {
    expect(resolveTripCover(saved, "Tokyo", 480)).toBe(`${small}/trip-covers/navisha-tokyo.png?v=2`)
  })

  it("leaves covers without a version and uploads alone", () => {
    expect(resolveTripCover(`${base}/trip-covers/unlisted.png`, "Tokyo", 480)).toBe(`${small}/trip-covers/unlisted.png`)
    expect(resolveTripCover(`${base}/uploads/a.jpg?x=1`, "Tokyo", 480)).toBe(`${small}/uploads/a.jpg?x=1`)
  })
})
