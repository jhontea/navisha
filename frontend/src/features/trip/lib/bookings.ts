import { daysBetween } from "@/lib/calendar"

type Stay = { id: string; name: string; check_in: string; check_out: string }

export interface NightRun<T> {
  stay: T
  /** Index of the first night in the trip's days. */
  from: number
  nights: number
}

/** Which stay each night of the trip is spent in, joined into runs. The last day has no night. */
export function nightRuns<T extends Stay>(days: { date: string }[], stays: T[]): NightRun<T>[] {
  // Latest check-in first: where stays overlap, the one just moved to wins.
  const latestFirst = [...stays].sort((a, b) => b.check_in.localeCompare(a.check_in))
  const runs: NightRun<T>[] = []
  days.slice(0, -1).forEach(({ date }, i) => {
    const stay = latestFirst.find((s) => s.check_in <= date && date < s.check_out)
    if (!stay) return
    const last = runs.at(-1)
    if (last && last.stay.id === stay.id && last.from + last.nights === i) last.nights++
    else runs.push({ stay, from: i, nights: 1 })
  })
  return runs
}

/** "All 4 nights are booked", "2 of 4 nights are booked". */
export function nightsHeading(booked: number, total: number): string {
  if (total <= 0) return "A day trip, no nights to book"
  if (total === 1) return booked ? "Your night is booked" : "Your night isn’t booked yet"
  return `${booked === total ? "All" : `${booked} of`} ${total} nights are booked`
}

const PLURAL: Record<string, string> = { bus: "buses", ferry: "ferries" }

/** "2 flights, 1 train, 1 stay"; null when nothing is booked. */
export function bookingCounts(transports: { type: string }[], stayCount: number): string | null {
  const byType = new Map<string, number>()
  for (const { type } of transports) byType.set(type, (byType.get(type) ?? 0) + 1)
  const parts = [...byType].map(([type, n]) =>
    type === "other" ? `${n} other transport` : `${n} ${n === 1 ? type : (PLURAL[type] ?? `${type}s`)}`,
  )
  if (stayCount) parts.push(`${stayCount} ${stayCount === 1 ? "stay" : "stays"}`)
  return parts.join(", ") || null
}

/** "2026-12-25T13:20:00Z" -> "2026-12-25T13:20", the wall-clock time on the ticket. */
const minute = (value?: string | null) => value?.slice(0, 16) ?? ""

/**
 * Transport that is over at `now` ("YYYY-MM-DDTHH:MM", local). Compared as written on the ticket,
 * so it can be some hours off for a trip in another time zone. Undated transport is never over.
 */
export function splitTransport<T extends { departure_datetime: string | null; arrival_datetime: string | null }>(
  transports: T[],
  now: string,
): { ahead: T[]; earlier: T[] } {
  const ahead: T[] = []
  const earlier: T[] = []
  for (const t of transports) {
    const start = minute(t.departure_datetime)
    const end = minute(t.arrival_datetime)
    const over = end > start ? end : start
    ;(over && over < now ? earlier : ahead).push(t)
  }
  return { ahead, earlier }
}

/** Heading of the stay shown first: "Tonight", "Checking out today" or "Next stay". */
export function stayHeading(stay: { check_in: string; check_out: string }, today: string): string {
  if ((daysBetween(today, stay.check_in) ?? 1) > 0) return "Next stay"
  return stay.check_out === today ? "Checking out today" : "Tonight"
}

/** The booking a `#booking-<id>` link points at, if it is in `ids`; else null. */
export function linkedBooking(hash: string, ids: string[]): string | null {
  const id = hash.startsWith("#booking-") ? hash.slice("#booking-".length) : ""
  return id && ids.includes(id) ? id : null
}
