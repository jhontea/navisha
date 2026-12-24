import { expect, it } from "vitest"

import { activitySticker } from "./activitySticker"

it("uses the place's kind and falls back to pin", () => {
  expect(activitySticker({ payload: { location_name: "Senso-ji", place_kind: "temple" } })).toBe("temple")
  expect(activitySticker({ payload: { location_name: "Kota Tua Jakarta" } })).toBe("pin")
  expect(activitySticker({ payload: { location_name: "Masjid Nabawi" } })).toBe("mosque")
  expect(activitySticker({ payload: { location_name: "Masjid Nabawi", place_kind: "pin" } })).toBe("pin")
  expect(activitySticker({ payload: { place_kind: "hotel" } })).toBe("pin")
  expect(activitySticker({ payload: { content: "Bring cash" } })).toBe("pin")
  expect(activitySticker({ payload: null })).toBe("pin")
})
