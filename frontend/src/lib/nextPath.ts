const BASE = "http://next.invalid"
// Control characters (the URL parser silently drops tab and newline) and backslashes.
const UNSAFE = /[\u0000-\u001f\u007f\\]/

/**
 * The in-site address to return to after signing in (path + query + hash), or
 * null when `raw` is missing, could leave the site, or is not worth returning
 * to. The normalised result is checked as well: `/.//evil.com` resolves to
 * `//evil.com`, which leaves the site when used again.
 */
export function safeNextPath(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw.startsWith("/") || raw.startsWith("//") || UNSAFE.test(raw)) return null
  const url = new URL(raw, BASE)
  if (url.origin !== BASE) return null
  const next = url.pathname + url.search + url.hash
  if (next.length > 512 || next.startsWith("//") || UNSAFE.test(next)) return null
  if (url.pathname === "/login" || url.pathname === "/auth/callback" || next === "/" || next === "/trips") return null
  return next
}
