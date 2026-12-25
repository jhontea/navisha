import { describe, expect, it } from "vitest"

import { addToLoadedList } from "./listCache"

describe("addToLoadedList", () => {
  it("leaves a list that never loaded empty", () => {
    expect(addToLoadedList<{ items: string[] }>(undefined, (items) => [...items, "new"])).toBeUndefined()
  })

  it("adds to a loaded list and keeps its other fields", () => {
    expect(addToLoadedList({ items: ["a"], total: 1 }, (items) => [...items, "b"])).toEqual({ items: ["a", "b"], total: 1 })
  })
})
