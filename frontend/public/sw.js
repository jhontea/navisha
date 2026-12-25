// Static chunks keep one cache across deploys: saved trip pages still point at
// the chunks of the build they came from, so those must outlive the deploy.
const STATIC_CACHE = "navisha-static-v1"
const STATIC_PREFIX = "/_next/static/"
// Stickers and fonts: few, renamed only when the file changes, and loaded by no saved page's HTML.
const MEDIA_PREFIX = "/_next/static/media/"
const STATIC_REF = /\/_next\/static\/[^"'\s\\)]+/g
const STATIC_MAX_ENTRIES = 400
// Bump when the saved-page format changes; activate drops older page caches.
// Logout and session expiry delete it from the page (lib/queryPersistence.ts).
const PAGES_CACHE = "navisha-pages-v1"
// Its own cache: logout clears saved pages, but the fallback must stay.
const OFFLINE_CACHE = "navisha-offline-v2"
const OFFLINE_URL = "/offline.html"
// /trips, /trips/:id and its map/bookings/budget/summary tabs (the itinerary is /trips/:id).
const OFFLINE_PAGE = /^\/trips(?:\/(?!new$|generate$)[^/]+(?:\/(?:map|bookings|budget|summary))?)?\/?$/
const TRIP_PAGE = /^\/trips\/(?!new$|generate$)([^/]+)(?:\/(?:map|bookings|budget|summary))?\/?$/
const TRIP_TABS = ["", "/map", "/bookings", "/budget", "/summary"]
// The other tabs of a trip are fetched again at most once a day.
const TAB_MAX_AGE_MS = 24 * 60 * 60 * 1000
// Low priority: the page being opened is still loading its own scripts.
const BACKGROUND = { credentials: "same-origin", priority: "low" }
// Trips whose tabs are being saved, so a navigation and its RSC request do not save them twice.
const savingTrips = new Set()
// Scripts fetched for a tab whose page is not saved yet: no saved page names them, but pruning must keep them.
const savingStatic = new Set()

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(OFFLINE_CACHE)
      .then((cache) => cache.add(OFFLINE_URL))
      // Without the fallback the worker is still worth installing.
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  )
})

// Drops the oldest chunks past the cap, but never one a saved page still loads, nor media.
async function pruneStatic() {
  const cache = await caches.open(STATIC_CACHE)
  const keys = await cache.keys()
  if (keys.length <= STATIC_MAX_ENTRIES) return

  const pages = await caches.open(PAGES_CACHE)
  const html = await Promise.all((await pages.keys()).map((key) => pages.match(key).then((r) => r.text())))
  const used = new Set([...html.flatMap((text) => text.match(STATIC_REF) ?? []), ...[...savingStatic].flatMap((paths) => [...paths])])
  // keys() lists in insertion order, so the oldest chunks come first.
  const stale = keys.filter((key) => {
    const path = new URL(key.url).pathname
    return !used.has(path) && !path.startsWith(MEDIA_PREFIX)
  })
  await Promise.all(stale.slice(0, keys.length - STATIC_MAX_ENTRIES).map((key) => cache.delete(key)))
}

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("navisha-") && ![STATIC_CACHE, PAGES_CACHE, OFFLINE_CACHE].includes(key))
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

async function offlineFallback() {
  return (await caches.match(OFFLINE_URL)) ?? Response.error()
}

// Never keep a redirect (e.g. to /login) or an error page.
function isSavable(response) {
  return response.ok && !response.redirected && response.type === "basic"
}

async function savePage(url, response) {
  if (!isSavable(response)) return
  await (await caches.open(PAGES_CACHE)).put(url.origin + url.pathname, response)
  await saveTrip(url)
}

// Saves the /_next/static files a page loads that are not saved yet. False when one failed.
// `keep` collects their paths, protected from pruning until the caller is done.
async function saveStatic(html, keep) {
  // Only browsers without modules run noModule scripts (polyfills).
  const skip = new Set((html.match(/<script[^>]*\snomodule[^>]*>/gi) ?? []).flatMap((tag) => tag.match(STATIC_REF) ?? []))
  const paths = [...new Set(html.match(STATIC_REF) ?? [])].filter((path) => !skip.has(path))
  for (const path of paths) keep.add(path)
  const cache = await caches.open(STATIC_CACHE)
  let added = false
  try {
    for (const path of paths) {
      const url = new URL(path, self.location.origin).href
      if (await cache.match(url)) continue
      const response = await fetch(url, BACKGROUND)
      if (!response.ok) return false
      await cache.put(url, response)
      added = true
    }
  } catch {
    return false
  } finally {
    if (added) await pruneStatic().catch(() => undefined)
  }
  return true
}

function isFresh(response) {
  // No Date header: NaN, so it counts as old.
  return Date.now() - Date.parse(response.headers.get("Date") ?? "") < TAB_MAX_AGE_MS
}

// After a trip page is saved: its scripts, then every other tab of the trip with its scripts,
// one at a time. A tab is saved only with all its scripts, so a saved tab always opens offline.
async function saveTrip(url) {
  const tripId = TRIP_PAGE.exec(url.pathname)?.[1]
  if (!tripId || savingTrips.has(tripId) || self.navigator.connection?.saveData) return
  savingTrips.add(tripId)
  const keep = new Set()
  savingStatic.add(keep)
  const page = url.origin + url.pathname
  // Logout deletes the pages cache; match() never creates it again, open() would.
  const stillSaved = () => caches.match(page, { cacheName: PAGES_CACHE })
  try {
    const saved = await stillSaved()
    if (!saved) return
    await saveStatic(await saved.text(), keep)

    for (const tab of TRIP_TABS) {
      const tabUrl = `${url.origin}/trips/${tripId}${tab}`
      if (tabUrl === page) continue
      try {
        const cached = await caches.match(tabUrl, { cacheName: PAGES_CACHE })
        if (cached && isFresh(cached)) continue
        const response = await fetch(tabUrl, BACKGROUND)
        // Sent to login: the session ended, so the other tabs would be too.
        if (response.redirected) return
        if (!isSavable(response)) continue
        if (!(await saveStatic(await response.clone().text(), keep))) continue
        // shortcut: a logout between this check and put() can still leave one page; acceptable, it is ms wide.
        if (!(await stillSaved())) return
        await (await caches.open(PAGES_CACHE)).put(tabUrl, response)
      } catch (error) {
        // Storage is full: the other tabs would fail the same way. Offline: the next open tries again.
        if (error?.name === "QuotaExceededError") return
      }
    }
  } catch {
    // The page itself stays saved; the next open fills in the rest.
  } finally {
    savingTrips.delete(tripId)
    savingStatic.delete(keep)
  }
}

async function navigate(event, url) {
  const savable = OFFLINE_PAGE.test(url.pathname)
  try {
    const response = await fetch(event.request)
    if (savable) event.waitUntil(savePage(url, response.clone()).catch(() => undefined))
    return response
  } catch {
    const cached = savable
      ? await caches.match(url.origin + url.pathname, { cacheName: PAGES_CACHE, ignoreSearch: true, ignoreVary: true })
      : undefined
    return cached ?? offlineFallback()
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request
  if (request.method !== "GET") return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  if (request.mode === "navigate") {
    event.respondWith(navigate(event, url))
    return
  }

  // An in-app link loads only RSC data, never the page HTML. Fetch the HTML
  // alongside so a trip opened that way can also be reopened offline.
  if (request.headers.get("RSC") === "1" && !request.headers.has("Next-Router-Prefetch") && OFFLINE_PAGE.test(url.pathname)) {
    event.waitUntil(
      fetch(url.origin + url.pathname, { credentials: "same-origin" })
        .then((response) => savePage(url, response))
        .catch(() => undefined),
    )
    return
  }

  if (!url.pathname.startsWith(STATIC_PREFIX)) return

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached

      return fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone()
          event.waitUntil(
            caches
              .open(STATIC_CACHE)
              .then((cache) => cache.put(request, copy))
              .then(pruneStatic),
          )
        }
        return response
      })
    }),
  )
})
