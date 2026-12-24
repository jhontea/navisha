import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, describe, expect, it, vi } from "vitest"

import { SessionCta } from "./SessionCta"
import { fetchHasSession, LandingSessionContext } from "./session"

afterEach(() => vi.unstubAllGlobals())

describe("fetchHasSession", () => {
  it("is true on 200", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true }))
    expect(await fetchHasSession()).toBe(true)
  })

  it("is false on 401 and never throws", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 401 }))
    expect(await fetchHasSession()).toBe(false)
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network")))
    expect(await fetchHasSession()).toBe(false)
  })
})

describe("SessionCta", () => {
  const render = (signedIn: boolean) =>
    renderToStaticMarkup(
      <LandingSessionContext.Provider value={signedIn}>
        <SessionCta>Start planning</SessionCta>
      </LandingSessionContext.Provider>,
    )

  it("signed out leads to the sign-in page", () => {
    expect(render(false)).toContain("Start planning")
    expect(render(false)).toContain('href="/login"')
  })

  it("signed in goes to the trips", () => {
    expect(render(true)).toContain("Go to my trips")
    expect(render(true)).toContain('href="/trips"')
  })
})
