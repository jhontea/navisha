import { describe, expect, it } from "vitest"

import type { Activity } from "../types"
import { removeTripActivities, replaceTripActivity } from "./tripActivities"

const act = (id: string, title = id) => ({ id, title }) as Activity

describe("replaceTripActivity", () => {
  it("swaps the saved activity on its day and keeps the others", () => {
    const other = [act("c")]
    const next = replaceTripActivity({ items_by_day: { d1: [act("a"), act("b")], d2: other } }, "d1", act("b", "saved"))
    expect(next?.items_by_day.d1.map((a) => a.title)).toEqual(["a", "saved"])
    expect(next?.items_by_day.d2).toBe(other)
  })

  it("leaves an empty cache or an unknown day alone", () => {
    expect(replaceTripActivity(undefined, "d1", act("a"))).toBeUndefined()
    const current = { items_by_day: { d1: [act("a")] } }
    expect(replaceTripActivity(current, "d9", act("a"))).toBe(current)
  })
})

describe("removeTripActivities", () => {
  it("drops the ids from their day and keeps the others", () => {
    const other = [act("c")]
    const next = removeTripActivities({ items_by_day: { d1: [act("a"), act("b")], d2: other } }, "d1", ["a"])
    expect(next?.items_by_day.d1.map((a) => a.id)).toEqual(["b"])
    expect(next?.items_by_day.d2).toBe(other)
  })

  it("leaves an empty cache or an unknown day alone", () => {
    expect(removeTripActivities(undefined, "d1", ["a"])).toBeUndefined()
    const current = { items_by_day: { d1: [act("a")] } }
    expect(removeTripActivities(current, "d9", ["a"])).toBe(current)
  })
})
