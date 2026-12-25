export function getInclusiveDayCount(startDate: string, endDate: string) {
  const start = parseISODateParts(startDate)
  const end = parseISODateParts(endDate)
  if (!start || !end) return null

  const startUTC = Date.UTC(start.year, start.month - 1, start.day)
  const endUTC = Date.UTC(end.year, end.month - 1, end.day)
  if (endUTC < startUTC) return null
  return Math.floor((endUTC - startUTC) / 86_400_000) + 1
}

/**
 * "Fri 20 – Mon 23 Nov", "Fri 30 Oct – Sun 1 Nov"; years only when the range
 * crosses one ("Wed 30 Dec 2026 – Fri 1 Jan 2027"). Empty for bad dates.
 */
export function formatFriendlyRange(startDate: string, endDate: string) {
  const start = parseISODateParts(startDate)
  const end = parseISODateParts(endDate)
  if (!start || !end) return ""

  const fmt = (p: NonNullable<typeof start>, opts: Intl.DateTimeFormatOptions) =>
    new Date(Date.UTC(p.year, p.month - 1, p.day))
      .toLocaleDateString("en-GB", { timeZone: "UTC", ...opts })
      .replace(",", "")
  const day = { weekday: "short", day: "numeric" } as const
  const full = { ...day, month: "short" } as const

  if (startDate === endDate) return fmt(start, full)
  if (start.year !== end.year) {
    return `${fmt(start, { ...full, year: "numeric" })} – ${fmt(end, { ...full, year: "numeric" })}`
  }
  if (start.month !== end.month) return `${fmt(start, full)} – ${fmt(end, full)}`
  return `${fmt(start, day)} – ${fmt(end, full)}`
}

/** "YYYY-MM-DD" moved by whole days (calendar math in UTC); "" for a bad date. */
export function addDaysISO(date: string, days: number) {
  const p = parseISODateParts(date)
  if (!p) return ""
  return new Date(Date.UTC(p.year, p.month - 1, p.day + days)).toISOString().slice(0, 10)
}

function parseISODateParts(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  }
}

/** Days dated before `startDate` or after `endDate` (ISO dates compare as text). */
export function daysOutsideRange<T extends { date: string }>(days: T[], startDate: string, endDate: string) {
  return days.filter((day) => day.date < startDate || day.date > endDate)
}

/** "Day 1", "Day 8 and Day 9", "Day 1, Day 6 to Day 9": runs of 3+ numbers become a range. */
export function formatDayNumbers(numbers: number[]) {
  const runs: number[][] = []
  for (const n of [...numbers].sort((a, b) => a - b)) {
    const run = runs.at(-1)
    if (run && run[run.length - 1] === n - 1) run.push(n)
    else runs.push([n])
  }
  const parts = runs.flatMap((run) =>
    run.length > 2 ? [`Day ${run[0]} to Day ${run[run.length - 1]}`] : run.map((n) => `Day ${n}`),
  )
  return new Intl.ListFormat("en-GB").format(parts)
}

/**
 * D2: "Move plans with the dates" starts ticked when the trip keeps its length
 * or the new dates do not overlap the old ones.
 */
export function shiftsByDefault(oldStart: string, oldEnd: string, start: string, end: string) {
  const sameLength = getInclusiveDayCount(oldStart, oldEnd) === getInclusiveDayCount(start, end)
  return sameLength || end < oldStart || start > oldEnd
}

/**
 * Saved days a save would delete. Moved with the dates, the first days are kept and the
 * last ones cut; otherwise every day outside the new dates goes.
 * `savedStart` is the stored start date, which a stale page may not show.
 */
export function droppedDays<T extends { date: string }>(
  days: T[],
  savedStart: string,
  start: string,
  end: string,
  shift: boolean,
) {
  if (!shift) return daysOutsideRange(days, start, end)
  const length = getInclusiveDayCount(start, end) ?? 0
  return daysOutsideRange(days, savedStart, addDaysISO(savedStart, length - 1))
}
