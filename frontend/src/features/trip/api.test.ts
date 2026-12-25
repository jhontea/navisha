import { describe, expect, it, vi } from "vitest"

const post = vi.fn()
vi.mock("@/lib/api", () => ({ api: { post: (...args: unknown[]) => post(...args) }, ApiError: class {} }))

import { tripApi } from "./api"

describe("generateDayPreview", () => {
  it("sends the chosen language with the instruction", () => {
    tripApi.generateDayPreview("t1", "d1", "More food.", "en")
    expect(post).toHaveBeenCalledWith("/trips/t1/days/d1/generate-preview", { instruction: "More food.", language: "en" })
  })
})
