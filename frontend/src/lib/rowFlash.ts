/**
 * Briefly tint a list row after it is saved or brought back by Undo, so the
 * eye finds it (docs/DESIGN.md §6). Rows opt in with `data-row-id={id}` on the
 * element that carries their background; globals.css styles `[data-flash]`.
 *
 * The tint comes on at once, holds for FLASH_ON_MS, then fades over
 * FLASH_FADE_MS. With reduced motion the fade is instant (global rule), so the
 * row is simply tinted for a second.
 */

export const FLASH_ON_MS = 1000
export const FLASH_FADE_MS = 600
// A new row renders after the cache update, or not at all (filtered, other page).
const FIND_FOR_MS = 2000

const timers = new WeakMap<Element, ReturnType<typeof setTimeout>>()

/**
 * `reveal`: a link brought the user to this row (e.g. Itinerary → Bookings). Opens it
 * when folded and moves focus to it, unless the user is already focused somewhere.
 */
export function flashRow(id: string, { reveal = false }: { reveal?: boolean } = {}) {
  if (typeof document === "undefined") return
  const until = Date.now() + FIND_FOR_MS
  const find = () => {
    // Ids are server UUIDs, safe inside the quoted selector.
    // Skip a copy that is animating out (an edited row that moved to another group).
    const el = [...document.querySelectorAll(`[data-row-id="${id}"]`)].find((e) => !e.closest("[data-exiting]"))
    if (el) {
      if (reveal) open(el)
      light(el)
    } else if (Date.now() < until) requestAnimationFrame(find)
  }
  // Wait for TanStack Query's notify (setTimeout 0) and then a frame, so an edited row
  // that moved (e.g. an expense whose date changed) has re-rendered before we find it.
  setTimeout(() => requestAnimationFrame(find), 0)
}

function open(el: Element) {
  const folded = el.tagName === "DETAILS"
  if (folded) (el as HTMLDetailsElement).open = true
  // Data can land seconds after the page opens: never take focus the user already moved.
  const active = document.activeElement
  if (active && active !== document.body) return
  const target = (folded ? el.querySelector("summary") : el) as HTMLElement | null
  if (!target) return
  if (!folded) {
    target.setAttribute("tabindex", "-1")
    // Only for this arrival: a later click on the card's text should not focus the whole card.
    target.addEventListener("blur", () => target.removeAttribute("tabindex"), { once: true })
  }
  target.focus({ preventScroll: true })
}

function light(el: Element) {
  clearTimeout(timers.get(el))
  // "on" has no transition, so a second flash during the fade re-tints at once.
  el.setAttribute("data-flash", "on")
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  el.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" })
  timers.set(
    el,
    setTimeout(() => {
      el.setAttribute("data-flash", "off")
      timers.set(el, setTimeout(() => el.removeAttribute("data-flash"), FLASH_FADE_MS))
    }, FLASH_ON_MS),
  )
}
