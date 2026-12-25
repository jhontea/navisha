import { describe, expect, it } from "vitest"

import { hasBody } from "./ActivityRow"

describe("hasBody", () => {
  it("is false for a note or to-do with nothing to show", () => {
    expect(hasBody({ type: "note", payload: null })).toBe(false)
    expect(hasBody({ type: "note", payload: {} as never })).toBe(false)
    expect(hasBody({ type: "note", payload: { content: "" } })).toBe(false)
    expect(hasBody({ type: "todo", payload: {} as never })).toBe(false)
    expect(hasBody({ type: "todo", payload: { items: [] } })).toBe(false)
  })

  it("is true when there is content", () => {
    expect(hasBody({ type: "note", payload: { content: "Bring cash" } })).toBe(true)
    expect(hasBody({ type: "todo", payload: { items: [{ id: "1", text: "Pack", completed: false }] } })).toBe(true)
  })
})
