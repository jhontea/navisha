import { afterEach, describe, expect, it, vi } from "vitest"

import { pickLoginArt } from "./loginArt"

afterEach(() => vi.unstubAllGlobals())

function visit(search: string, storage: Pick<Storage, "getItem" | "setItem">) {
  const documentElement = { dataset: {} as Record<string, string> }
  vi.stubGlobal("location", { search })
  vi.stubGlobal("document", { documentElement })
  vi.stubGlobal("localStorage", storage)
  // The way the page runs it: from its source text.
  new Function(`(${pickLoginArt.toString()})()`)()
  return documentElement.dataset.loginArt
}

function memory() {
  const data = new Map<string, string>()
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) }
}

describe("pickLoginArt", () => {
  it("alternates per visit, starting with the calendar", () => {
    const storage = memory()
    expect([1, 2, 3].map(() => visit("", storage))).toEqual(["calendar", "map", "calendar"])
  })

  it("lets ?art= choose without using up a turn, and ignores other values", () => {
    const storage = memory()
    expect(visit("?art=map", storage)).toBe("map")
    expect(visit("?art=nope", storage)).toBe("calendar")
  })

  it("shows the calendar when storage is blocked", () => {
    const blocked = () => {
      throw new Error("SecurityError")
    }
    expect(visit("", { getItem: blocked, setItem: blocked })).toBe("calendar")
  })
})
