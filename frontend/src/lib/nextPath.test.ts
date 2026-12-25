import { describe, expect, it } from "vitest"

import { safeNextPath } from "./nextPath"

describe("safeNextPath", () => {
  it.each([
    ["/trips/1/budget?add", "/trips/1/budget?add"],
    ["/trips/1/budget?add&x=1#day-2", "/trips/1/budget?add&x=1#day-2"],
    ["/trips?sort=new", "/trips?sort=new"],
    ["/trips/1/map", "/trips/1/map"],
    // Normalised: non-ASCII is percent-encoded, dot segments resolved.
    ["/trips/1/notes?q=café", "/trips/1/notes?q=caf%C3%A9"],
    ["/trips/./1/map", "/trips/1/map"],
  ])("keeps %s", (raw, want) => {
    expect(safeNextPath(raw)).toBe(want)
  })

  it.each([
    ["missing", undefined],
    ["array (repeated ?next=)", ["/trips/1", "/trips/2"]],
    ["empty", ""],
    ["relative", "trips/1"],
    ["absolute URL", "https://evil.com/trips"],
    ["protocol-relative", "//evil.com"],
    ["backslash", "/\\evil.com"],
    ["backslash later", "/trips\\..\\..\\evil"],
    ["dot segment to //", "/.//evil.com"],
    ["dot-dot segment to //", "/a/..//evil.com"],
    ["tab (dropped by the parser)", "/\t/evil.com"],
    ["newline", "/trips\n/1"],
    ["null byte", "/trips\u0000"],
    ["too long", "/" + "a".repeat(512)],
    ["too long once encoded", "/" + "é".repeat(200)],
    ["home", "/"],
    ["plain trips", "/trips"],
    ["login", "/login"],
    ["login with its own next", "/login?next=/trips/1"],
    ["callback", "/auth/callback"],
  ])("rejects %s", (_label, raw) => {
    expect(safeNextPath(raw)).toBeNull()
  })

  it("survives being encoded into ?next= and read back", () => {
    const path = "/trips/1/budget?add&x=1#day-2"
    const login = new URL(`/login?${new URLSearchParams({ next: path })}`, "http://x.test")
    const button = `/auth/google?next=${encodeURIComponent(safeNextPath(login.searchParams.get("next"))!)}`
    expect(new URL(button, "http://x.test").searchParams.get("next")).toBe(path)
  })
})
