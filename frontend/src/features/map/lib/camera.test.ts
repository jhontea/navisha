import { describe, expect, it } from "vitest"

import { centerOn, fitCamera, MAX_FIT_ZOOM, project } from "./camera"

const size = { width: 1200, height: 690 }
const pad = { top: 170, right: 90, bottom: 48, left: 470 }
const senso = { lat: 35.71476, lng: 139.79665 }
const skytree = { lat: 35.71006, lng: 139.8107 }
const shinjuku = { lat: 35.69497, lng: 139.70188 }

/** Where a point lands on screen. */
const onScreen = (p: typeof senso, cam: ReturnType<typeof fitCamera>) => {
  const [a, c] = [project(p, cam.zoom), project(cam.center, cam.zoom)]
  return { x: a.x - c.x + size.width / 2, y: a.y - c.y + size.height / 2 }
}

describe("fitCamera", () => {
  it("keeps every point inside the padding, touching it on the tight side", () => {
    const cam = fitCamera([senso, skytree, shinjuku], size, pad)
    const at = [senso, skytree, shinjuku].map((p) => onScreen(p, cam))
    for (const { x, y } of at) {
      expect(x).toBeGreaterThan(pad.left - 1)
      expect(x).toBeLessThan(size.width - pad.right + 1)
      expect(y).toBeGreaterThan(pad.top - 1)
      expect(y).toBeLessThan(size.height - pad.bottom + 1)
    }
    expect(Math.min(...at.map((p) => p.x))).toBeCloseTo(pad.left, 0)
    expect(Math.max(...at.map((p) => p.x))).toBeCloseTo(size.width - pad.right, 0)
  })

  it("stops at the zoom limit for points a few metres apart, and stays wider for one point", () => {
    expect(fitCamera([senso, { ...senso, lat: senso.lat + 0.00001 }], size, pad).zoom).toBe(MAX_FIT_ZOOM)
    expect(fitCamera([senso], size, pad).zoom).toBe(15)
  })

  it("goes the short way round the antimeridian", () => {
    const cam = fitCamera([{ lat: 35, lng: 139 }, { lat: 21, lng: -157 }], size, { top: 0, right: 0, bottom: 0, left: 0 })
    expect(cam.center.lng).toBeCloseTo(171, 0)
  })

  it("survives a map smaller than its padding", () => {
    expect(Number.isFinite(fitCamera([senso, skytree], { width: 0, height: 0 }, pad).zoom)).toBe(true)
  })
})

describe("centerOn", () => {
  it("puts the point in the middle of the free area", () => {
    const at = onScreen(senso, { zoom: 15, center: centerOn(senso, 15, pad) })
    expect(at.x).toBeCloseTo((pad.left + size.width - pad.right) / 2, 1)
    expect(at.y).toBeCloseTo((pad.top + size.height - pad.bottom) / 2, 1)
  })
})
