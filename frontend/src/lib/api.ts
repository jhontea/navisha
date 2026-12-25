import { toast } from "@/lib/toast"
import { clearPersistedQueries } from "@/lib/queryPersistence"
import { safeNextPath } from "@/lib/nextPath"

export const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8090/api/v1"

interface FetchOptions extends RequestInit {
  params?: Record<string, string>
}

class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message)
    this.name = "ApiError"
  }
}

export const OFFLINE_MESSAGE = "You're offline. Changes can't be saved right now."

/** A write refused because there is no connection; nothing reached the server. */
class OfflineError extends ApiError {
  constructor() {
    super(0, "OFFLINE", OFFLINE_MESSAGE)
    this.name = "OfflineError"
  }
}

export function isOfflineError(err: unknown): err is OfflineError {
  return err instanceof OfflineError
}

// One toast for a burst of refused writes (e.g. several deletes flushed at once).
let offlineToastOpen = false
function refuseOffline(): OfflineError {
  if (!offlineToastOpen) {
    offlineToastOpen = true
    const ms = 3500
    toast(OFFLINE_MESSAGE, "error", ms)
    setTimeout(() => (offlineToastOpen = false), ms)
  }
  return new OfflineError()
}

/** Read the CSRF token from the non-HTTP-only csrf_token cookie. */
function getCSRFToken(): string {
  if (typeof document === "undefined") return ""
  const match = document.cookie.match(/(?:^|;\s*)csrf_token=([^;]*)/)
  return match ? decodeURIComponent(match[1]) : ""
}

// ponytail: single-flight refresh — concurrent 401s all share one /auth/refresh call
let refreshInFlight: Promise<boolean> | null = null
async function refreshSession(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight
  refreshInFlight = (async () => {
    try {
      // /auth/refresh is a POST, so the CSRF middleware requires the header too.
      const headers: Record<string, string> = { "Content-Type": "application/json" }
      const csrfToken = getCSRFToken()
      if (csrfToken) headers["X-CSRF-Token"] = csrfToken
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers,
      })
      // 409: another tab refreshed with the same cookie a moment ago; its new
      // cookies are already set, so retrying the request will succeed.
      return res.ok || res.status === 409
    } catch {
      return false
    } finally {
      refreshInFlight = null
    }
  })()
  return refreshInFlight
}

// Set to true while the user is intentionally logging out so the 401 handler
// below doesn't mistake the cleared cookies for a session-expiry and toast/
// redirect. Call setLoggingOut(true) *before* the logout call; reset is
// optional — the page navigates away either way.
let isLoggingOut = false
export function setLoggingOut(value: boolean): void {
  isLoggingOut = value
}

// ponytail: guard against multiple 401s all toasting + redirecting at once
let bailing = false
/** Notify the user the session has expired, then bounce to /login. */
function bailToLoginOnError(): never {
  if (bailing) return new Promise<never>(() => {}) as never
  bailing = true
  if (typeof window !== "undefined") {
    // Session expiry bypasses the explicit logout flow. Remove all cached
    // account data before another user can sign in on this browser.
    void clearPersistedQueries()
    toast("Your session has expired. Redirecting to login…", "info", 2500)
    // Let the toast paint before the reload so the user sees the message.
    window.setTimeout(() => {
      // Full reload on purpose: clears in-memory state and the cached session.
      // Read the address now, not when the 401 arrived: the user may have moved on.
      const { pathname, search, hash } = window.location
      const next = safeNextPath(pathname + search + hash)
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- hard navigation is required here
      window.location.href = `/login?${new URLSearchParams({ reason: "session-expired", ...(next && { next }) })}`
    }, 1200)
  }
  // Block the rejected promise from resolving after the redirect fires.
  return new Promise<never>(() => {}) as never
}

async function request<T>(path: string, options: FetchOptions = {}): Promise<T> {
  const { params, signal, ...init } = options

  // ponytail: while the user is intentionally logging out, suppress all
  // other requests — cookies are about to be (or already are) gone, and any
  // fetch here would just 401 and pollute the console. The logout call itself
  // is exempt (path==="/auth/logout"). Pending TanStack queries get rejected
  // immediately, which is fine: clear() / unmount absorbs them.
  if (isLoggingOut && path !== "/auth/logout") {
    throw new ApiError(0, "LOGGING_OUT", "Session ending")
  }

  // Offline: refuse writes before fetch (no write queue). Auth calls and
  // location lookups (POSTs that only read) keep their own error handling.
  const guardOffline =
    !!init.method && init.method !== "GET" && !path.startsWith("/auth/") && !path.startsWith("/locations/")
  if (guardOffline && typeof navigator !== "undefined" && !navigator.onLine) {
    throw refuseOffline()
  }

  const url = new URL(`${API_BASE}${path}`)
  if (params) {
    Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v))
  }

  // Include CSRF token in mutation requests (Double Submit Cookie pattern).
  const csrfToken = getCSRFToken()
  const headers: Record<string, string> = {
    ...(init.headers as Record<string, string>),
  }
  // A JSON Content-Type makes even a cross-origin GET a non-simple CORS
  // request, adding an OPTIONS round trip. Only requests with a body need it.
  if (init.body !== undefined && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json"
  }
  if (csrfToken && init.method && init.method !== "GET") {
    headers["X-CSRF-Token"] = csrfToken
  }

  const send = async () => {
    try {
      return await fetch(url.toString(), {
        ...init,
        cache: init.cache ?? "no-store",
        credentials: "include",
        headers,
        signal: signal ?? null,
      })
    } catch (err) {
      // navigator.onLine can say online with no internet; fetch then rejects
      // with a TypeError (an abort is a DOMException and passes through).
      if (guardOffline && err instanceof TypeError) throw refuseOffline()
      throw err
    }
  }

  let res = await send()

  // ponytail: 401 → try /auth/refresh once, then retry the original request.
  // If refresh fails, the session is gone — surface it to the user instead of
  // silently failing. Skip for the /auth/refresh path itself to avoid recursion.
  // Skip when the user is intentionally logging out — those 401s are expected.
  if (res.status === 401 && path !== "/auth/refresh" && !isLoggingOut) {
    const ok = await refreshSession()
    if (ok) {
      // Replay the original request with fresh cookies.
      res = await send()
    } else {
      bailToLoginOnError()
    }
  }

  if (!res.ok) {
    let code = "UNKNOWN_ERROR"
    let message = `HTTP ${res.status}`
    try {
      const body = await res.json()
      // Echo wraps custom errors as { message: <payload> }. The payload may be
      // a plain string or an object { code, message }. Handle both, plus the
      // older { code, error } shape.
      const payload = body.message ?? body
      if (typeof payload === "object" && payload !== null) {
        code = payload.code ?? body.code ?? code
        message = payload.message ?? body.error ?? message
      } else if (typeof payload === "string") {
        message = payload
        code = body.code ?? code
      }
    } catch {}
    throw new ApiError(res.status, code, message)
  }


  // 204 No Content
  if (res.status === 204) return undefined as T

  return res.json()
}

export const api = {
  get: <T>(path: string, options?: FetchOptions) =>
    request<T>(path, { ...options, method: "GET" }),

  post: <T>(path: string, body?: unknown, options?: FetchOptions) =>
    request<T>(path, {
      ...options,
      method: "POST",
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),

  put: <T>(path: string, body?: unknown, options?: FetchOptions) =>
    request<T>(path, {
      ...options,
      method: "PUT",
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),

  // keepalive lets a delete that is flushed while the page closes (undo
  // window, lib/pendingDeletes.ts) still reach the server.
  delete: <T>(path: string, options?: FetchOptions) =>
    request<T>(path, { keepalive: true, ...options, method: "DELETE" }),
}

export { ApiError }
