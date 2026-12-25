import { afterEach, describe, expect, it, vi } from "vitest"

import { shareTrip } from "./share"

const withShare = (share: (data: ShareData) => Promise<void>) => vi.stubGlobal("navigator", { share })
const fail = (name: string) => () => Promise.reject(new DOMException("x", name))

describe("shareTrip", () => {
  afterEach(() => { vi.unstubAllGlobals() })

  it("sends only the trip title and link", async () => {
    const share = vi.fn(() => Promise.resolve())
    withShare(share)
    expect(await shareTrip("Weekend Singapore", "https://example.com/share/abc")).toBe("shared")
    expect(share).toHaveBeenCalledWith({ title: "Weekend Singapore", text: "Weekend Singapore", url: "https://example.com/share/abc" })
  })

  it("stays quiet when the menu is closed or already open", async () => {
    withShare(fail("AbortError"))
    expect(await shareTrip("t", "u")).toBe("cancelled")
    withShare(fail("InvalidStateError"))
    expect(await shareTrip("t", "u")).toBe("cancelled")
  })

  it("reports other failures", async () => {
    withShare(fail("NotAllowedError"))
    expect(await shareTrip("t", "u")).toBe("failed")
    withShare(() => Promise.reject(new TypeError("bad data")))
    expect(await shareTrip("t", "u")).toBe("failed")
  })
})
