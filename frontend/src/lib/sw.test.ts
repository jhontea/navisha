import { readFileSync } from "node:fs"
import { join } from "node:path"
import { runInNewContext } from "node:vm"
import { beforeEach, describe, expect, it } from "vitest"

// Runs public/sw.js against a fake `self`, `caches` and `fetch`, without a browser.
const SOURCE = readFileSync(join(__dirname, "../../public/sw.js"), "utf8")
const ORIGIN = "https://app.test"
const PAGES = "navisha-pages-v1"
const STATIC = "navisha-static-v1"
const DAY = 24 * 60 * 60 * 1000

type Options = { status?: number; redirected?: boolean; date?: number | null }

/** A same-origin ("basic") response, which Node's Response cannot make by itself. */
function respond(body: string, { status = 200, redirected = false, date = Date.now() }: Options = {}): Response {
  const headers = date === null ? undefined : { Date: new Date(date).toUTCString() }
  const response = new Response(body, { status, headers })
  Object.defineProperties(response, { type: { value: "basic" }, redirected: { value: redirected } })
  response.clone = () => respond(body, { status, redirected, date })
  return response
}

class FakeCache {
  entries = new Map<string, Response>()
  failPut: Error | null = null
  private key = (request: string | Request) => new URL(typeof request === "string" ? request : request.url, ORIGIN).href
  async match(request: string | Request) {
    return this.entries.get(this.key(request))?.clone()
  }
  async put(request: string | Request, response: Response) {
    if (this.failPut) throw this.failPut
    this.entries.set(this.key(request), response)
  }
  async add(request: string) {
    this.entries.set(this.key(request), respond("offline"))
  }
  async keys() {
    return [...this.entries.keys()].map((url) => new Request(url))
  }
  async delete(request: string | Request) {
    return this.entries.delete(this.key(request))
  }
}

class FakeCaches {
  store = new Map<string, FakeCache>()
  async open(name: string) {
    if (!this.store.has(name)) this.store.set(name, new FakeCache())
    return this.store.get(name)!
  }
  async has(name: string) {
    return this.store.has(name)
  }
  async delete(name: string) {
    return this.store.delete(name)
  }
  async keys() {
    return [...this.store.keys()]
  }
  async match(request: string | Request, options?: { cacheName?: string }) {
    const names = options?.cacheName ? [options.cacheName] : [...this.store.keys()]
    for (const name of names) {
      const hit = await this.store.get(name)?.match(request)
      if (hit) return hit
    }
    return undefined
  }
}

const tabHtml = (tab: string) =>
  `<link rel="stylesheet" href="/_next/static/css/app.css"><script src="/_next/static/chunks/main.js" async></script>` +
  `<script src="/_next/static/chunks/${tab || "itinerary"}.js" async></script>` +
  `<script src="/_next/static/chunks/polyfills.js" noModule=""></script>`

const TABS = ["", "/map", "/bookings", "/budget", "/summary"]

let caches: FakeCaches
let fetched: { url: string; init?: RequestInit }[]
// Per URL: how fetch answers; defaults to a page or a script.
let routes: Map<string, () => Response | Promise<Response>>
let listeners: Record<string, (event: unknown) => void>
let saveData: boolean

async function fakeFetch(input: string | Request, init?: RequestInit) {
  const url = new URL(typeof input === "string" ? input : input.url, ORIGIN)
  fetched.push({ url: url.pathname, init })
  const route = routes.get(url.pathname)
  if (route) return route()
  if (url.pathname.startsWith("/_next/static/")) return respond("script")
  const tab = TABS.find((t) => url.pathname.endsWith(t) && t) ?? ""
  return respond(tabHtml(tab.slice(1)))
}

function load() {
  listeners = {}
  const self = {
    location: new URL(`${ORIGIN}/sw.js`),
    navigator: { connection: { saveData } },
    addEventListener: (type: string, listener: (event: unknown) => void) => (listeners[type] = listener),
    skipWaiting: async () => {},
    clients: { claim: async () => {} },
  }
  runInNewContext(SOURCE, { self, caches, fetch: fakeFetch, Response, Request, URL, Date, Set, Promise })
}

/** Dispatches a fetch event and waits for everything it started. */
async function dispatch(path: string, kind: "navigate" | "rsc" | "static") {
  const pending: Promise<unknown>[] = []
  let response: Promise<Response> | undefined
  const headers = new Headers(kind === "rsc" ? { RSC: "1" } : {})
  listeners.fetch({
    request: { method: "GET", url: ORIGIN + path, mode: kind === "navigate" ? "navigate" : "cors", headers },
    waitUntil: (promise: Promise<unknown>) => pending.push(promise),
    respondWith: (promise: Promise<Response>) => (response = promise),
  })
  const result = await response
  // waitUntil can be called again from inside a promise it was given.
  for (let i = 0; i < pending.length; i++) await pending[i]
  return result
}

const pages = () => [...(caches.store.get(PAGES)?.entries.keys() ?? [])].map((url) => new URL(url).pathname).sort()
const statics = () => [...(caches.store.get(STATIC)?.entries.keys() ?? [])].map((url) => new URL(url).pathname)
const tabFetches = () => fetched.filter((f) => !f.url.startsWith("/_next/")).map((f) => f.url)
const allTabs = (id: string) => TABS.map((tab) => `/trips/${id}${tab}`).sort()

beforeEach(() => {
  caches = new FakeCaches()
  fetched = []
  routes = new Map()
  saveData = false
  load()
})

describe("sw.js: saving every tab of an opened trip", () => {
  it("saves the other four tabs and the scripts they load, never noModule ones", async () => {
    await dispatch("/trips/t1", "navigate")

    expect(pages()).toEqual(allTabs("t1"))
    expect(statics()).toEqual(
      expect.arrayContaining(["/_next/static/css/app.css", "/_next/static/chunks/main.js", "/_next/static/chunks/itinerary.js", "/_next/static/chunks/map.js"]),
    )
    expect(statics()).not.toContain("/_next/static/chunks/polyfills.js")
    // Each shared script is fetched once, and the other tabs at low priority.
    expect(fetched.filter((f) => f.url === "/_next/static/chunks/main.js")).toHaveLength(1)
    expect(fetched.find((f) => f.url === "/trips/t1/budget")?.init).toMatchObject({ priority: "low" })
  })

  it("starts the same way from an in-app link (RSC request)", async () => {
    await dispatch("/trips/t1/budget", "rsc")
    expect(pages()).toEqual(allTabs("t1"))
  })

  it("fetches the other tabs again only once they are a day old, or have no Date", async () => {
    await dispatch("/trips/t1", "navigate")
    fetched = []
    await dispatch("/trips/t1", "navigate")
    expect(tabFetches()).toEqual(["/trips/t1"])

    const old = caches.store.get(PAGES)!
    old.entries.set(`${ORIGIN}/trips/t1/map`, respond(tabHtml("map"), { date: Date.now() - 2 * DAY }))
    old.entries.set(`${ORIGIN}/trips/t1/summary`, respond(tabHtml("summary"), { date: null }))
    fetched = []
    await dispatch("/trips/t1", "navigate")
    expect(tabFetches()).toEqual(["/trips/t1", "/trips/t1/map", "/trips/t1/summary"])
  })

  it("never saves an error page, and stops when sent to login", async () => {
    routes.set("/trips/t1/map", () => respond("oops", { status: 500 }))
    await dispatch("/trips/t1", "navigate")
    expect(pages()).toEqual(allTabs("t1").filter((p) => !p.endsWith("/map")))

    caches = new FakeCaches()
    load()
    fetched = []
    routes.set("/trips/t1/map", () => respond("login", { redirected: true }))
    await dispatch("/trips/t1", "navigate")
    expect(pages()).toEqual(["/trips/t1"])
    expect(tabFetches()).toEqual(["/trips/t1", "/trips/t1/map"])
  })

  it.each([
    ["a 404", () => respond("gone", { status: 404 })],
    ["no connection", () => Promise.reject(new TypeError("Failed to fetch"))],
  ])("skips a tab whose script fails (%s), keeps the others, and tries it again next time", async (_, fail) => {
    routes.set("/_next/static/chunks/budget.js", fail)
    await dispatch("/trips/t1", "navigate")
    expect(pages()).toEqual(allTabs("t1").filter((p) => !p.endsWith("/budget")))

    routes.delete("/_next/static/chunks/budget.js")
    await dispatch("/trips/t1", "navigate")
    expect(pages()).toEqual(allTabs("t1"))
  })

  it("stops without bringing the pages back when logout clears them mid-way", async () => {
    routes.set("/trips/t1/bookings", async () => {
      await caches.delete(PAGES)
      return respond(tabHtml("bookings"))
    })
    await dispatch("/trips/t1", "navigate")
    expect(await caches.has(PAGES)).toBe(false)
    expect(tabFetches()).not.toContain("/trips/t1/budget")
  })

  it("stops when storage is full", async () => {
    await caches.open(PAGES)
    routes.set("/trips/t1/map", () => {
      caches.store.get(PAGES)!.failPut = Object.assign(new Error("full"), { name: "QuotaExceededError" })
      return respond(tabHtml("map"))
    })
    await dispatch("/trips/t1", "navigate")
    expect(tabFetches()).toEqual(["/trips/t1", "/trips/t1/map"])
  })

  it("saves only the opened page when the browser asks to save data", async () => {
    saveData = true
    load()
    await dispatch("/trips/t1", "navigate")
    expect(pages()).toEqual(["/trips/t1"])
  })

  it("runs one save per trip at a time, and can run it again after one failed", async () => {
    await Promise.all([dispatch("/trips/t1", "navigate"), dispatch("/trips/t1", "rsc")])
    expect(tabFetches().filter((url) => url === "/trips/t1/map")).toHaveLength(1)

    caches = new FakeCaches()
    load()
    fetched = []
    routes.set("/trips/t2/map", () => Promise.reject(new TypeError("Failed to fetch")))
    routes.set("/_next/static/chunks/main.js", () => Promise.reject(new TypeError("Failed to fetch")))
    await dispatch("/trips/t2", "navigate")
    routes.clear()
    await dispatch("/trips/t2", "navigate")
    expect(pages()).toEqual(allTabs("t2"))
  })

  it("leaves /trips and /trips/new alone", async () => {
    await dispatch("/trips", "navigate")
    await dispatch("/trips/new", "navigate")
    expect(pages()).toEqual(["/trips"])
  })
})

describe("sw.js: offline", () => {
  it("opens a saved Map tab, and the fallback for pages that are never saved", async () => {
    await caches.open("navisha-offline-v2").then((cache) => cache.add("/offline.html"))
    await dispatch("/trips/t1", "navigate")
    routes.set("/trips/t1/map", () => Promise.reject(new TypeError("Failed to fetch")))
    routes.set("/trips/new", () => Promise.reject(new TypeError("Failed to fetch")))

    expect(await (await dispatch("/trips/t1/map", "navigate"))!.text()).toBe(tabHtml("map"))
    expect(await (await dispatch("/trips/new", "navigate"))!.text()).toBe("offline")
  })
})

describe("sw.js: pruning static files", () => {
  it("drops the oldest chunk past the cap, but never media", async () => {
    const cache = await caches.open(STATIC)
    for (let i = 0; i < 5; i++) await cache.put(`/_next/static/media/sticker-${i}.svg`, respond("svg"))
    for (let i = 0; i < 395; i++) await cache.put(`/_next/static/chunks/old-${i}.js`, respond("js"))

    await dispatch("/_next/static/chunks/new.js", "static")

    expect(statics()).toHaveLength(400)
    expect(statics()).toContain("/_next/static/media/sticker-0.svg")
    expect(statics()).not.toContain("/_next/static/chunks/old-0.js")
  })

  it("keeps a tab's new scripts while its page is not saved yet, even with a full cache", async () => {
    const cache = await caches.open(STATIC)
    const old = Array.from({ length: 400 }, (_, i) => `/_next/static/chunks/old-${i}.js`)
    for (const path of old) await cache.put(path, respond("js"))
    // Another saved trip still loads every one of them, so none can go.
    await (await caches.open(PAGES)).put(`${ORIGIN}/trips/t0`, respond(old.map((src) => `<script src="${src}"></script>`).join("")))

    await dispatch("/trips/t1", "navigate")

    expect(pages()).toEqual(["/trips/t0", ...allTabs("t1")])
    for (const tab of ["itinerary", "map", "bookings", "budget", "summary"]) expect(statics()).toContain(`/_next/static/chunks/${tab}.js`)
  })
})
