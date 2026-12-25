import { describe, expect, it } from "vitest"
import { NextRequest } from "next/server"

import { config, proxy } from "./proxy"

function run(path: string, cookies: string[] = []) {
  const req = new NextRequest(`http://localhost:3000${path}`, {
    headers: cookies.length ? { cookie: cookies.map((c) => `${c}=x`).join("; ") } : undefined,
  })
  return proxy(req).headers.get("location")
}

describe("proxy auth redirects", () => {
  it("sends visitors with no session cookie to /login", () => {
    expect(run("/trips")).toBe("http://localhost:3000/login")
  })

  it("lets a protected page through on the refresh cookie alone (idle past the access TTL)", () => {
    expect(run("/trips", ["refresh_token"])).toBeNull()
  })

  it("keeps /login reachable with only a refresh cookie, so a failed refresh cannot loop", () => {
    expect(run("/login", ["refresh_token"])).toBeNull()
  })

  it("moves signed-in visitors off /login", () => {
    expect(run("/login", ["access_token", "refresh_token"])).toBe("http://localhost:3000/trips")
  })

  it("keeps the page asked for in ?next=, query included", () => {
    expect(run("/trips/1/budget?add")).toBe("http://localhost:3000/login?next=%2Ftrips%2F1%2Fbudget%3Fadd")
  })

  it("leaves ?next= off when the page is not worth returning to", () => {
    expect(run("/trips")).toBe("http://localhost:3000/login")
    expect(run("/.//evil.com")).toBe("http://localhost:3000/login")
  })

  it("sends a signed-in visitor on /login?next= straight to that page", () => {
    expect(run("/login?next=%2Ftrips%2F1%2Fmap", ["access_token"])).toBe("http://localhost:3000/trips/1/map")
  })

  it.each(["https://evil.com", "//evil.com", "/.//evil.com", "/login"])(
    "ignores an unsafe or looping ?next=%s for a signed-in visitor",
    (next) => {
      expect(run(`/login?next=${encodeURIComponent(next)}`, ["access_token"])).toBe("http://localhost:3000/trips")
    },
  )

  it("keeps /login?next= reachable with only a refresh cookie", () => {
    expect(run("/login?next=%2Ftrips%2F1", ["refresh_token"])).toBeNull()
  })
})

describe("proxy matcher", () => {
  const matcher = new RegExp(`^${config.matcher[0]}$`)

  it.each(["/manifest.webmanifest", "/icons/icon-192.png", "/icons/maskable-512.png", "/apple-icon.png", "/sw.js", "/offline.html"])(
    "skips the auth check for install asset %s",
    (path) => {
      expect(matcher.test(path)).toBe(false)
    },
  )

  it.each(["/trips", "/trips/1", "/login", "/iconsfoo"])("still guards %s", (path) => {
    expect(matcher.test(path)).toBe(true)
  })
})
