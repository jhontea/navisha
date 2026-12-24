import type { StickerName } from "@/components/Sticker"
import { parsePlace } from "@/features/transportation/lib/place"
import { transportSticker, transportTypeLabel } from "@/features/transportation/lib/transportType"
import { buildMapsDirectionsToUrl } from "@/features/trip/lib/mapsUrl"
import type { Activity, LocationPayload, TodoPayload } from "../types"
import { activitySticker } from "./activitySticker"
import { addressAfterName } from "./place"
import { dateMatches, extractTime, stayShownTime, type TimelineEntry, type TimelineStay, type TimelineTransport } from "./timeline"
import { shortDuration } from "./travel"

/** What one timeline entry shows in a row, on the itinerary and on the Trips page. */
export interface DayRowData {
  key: string
  title: string
  /** Second line, without the times. */
  meta: string
  /** "HH:MM", or null when the entry has no time. */
  start: string | null
  end: string | null
  /** Ends on a later day (an overnight flight), so it is never over today. */
  endsLater?: boolean
  /** Null: a line icon instead (to-dos and transport without a sticker). */
  sticker: StickerName | null
  directionsUrl: string | null
}

const join = (parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(" · ")
const hhmm = (value?: string | null) => value?.slice(0, 5) || null

/** The fields a row needs. Full API records have them, and so do the trimmed ones of a shared trip. */
export type DayRowEntry = TimelineEntry<
  Pick<Activity, "id" | "title" | "start_time" | "end_time"> & { type: string; payload: object | null },
  TimelineTransport,
  TimelineStay & { lat?: number | null; lng?: number | null }
>

export function dayRow(entry: DayRowEntry): DayRowData {
  if (entry.kind === "transport") {
    const t = entry.data
    const from = parsePlace(t.from_location)
    const to = parsePlace(t.to_location)
    const start = extractTime(t.departure_datetime)
    const arrival = extractTime(t.arrival_datetime)
    const sameDay = dateMatches(t.arrival_datetime, t.departure_datetime?.slice(0, 10) ?? "")
    const type = transportTypeLabel(t.type)
    return {
      key: `transport:${t.id}`,
      title: t.label || (to ? `${type} to ${to.name}` : type),
      meta: join([
        from && to && `${from.code ?? from.name} – ${to.code ?? to.name}`,
        arrival && !sameDay && `Arrives ${arrival} on a later day`,
        t.operator,
        t.reference_number,
      ]),
      start,
      end: sameDay ? arrival : null,
      endsLater: Boolean(arrival) && !sameDay,
      sticker: transportSticker(t.type),
      directionsUrl: buildMapsDirectionsToUrl({ name: t.from_location }),
    }
  }

  if (entry.kind === "accommodation") {
    const a = entry.data
    const checkIn = entry.event === "check_in"
    const around = entry.aroundTravel && (checkIn ? " after arrival" : " before departure")
    return {
      key: `accommodation:${a.id}:${entry.event}`,
      title: a.name,
      meta: join([`${checkIn ? "Check-in" : "Check-out"}${around || ""}`, a.location_name !== a.name && a.location_name, a.confirmation_number]),
      start: stayShownTime(entry),
      end: null,
      sticker: "hotel",
      directionsUrl: buildMapsDirectionsToUrl({ lat: a.lat, lng: a.lng, name: a.name, address: a.location_name }),
    }
  }

  const a = entry.activity
  const row = { key: `activity:${a.id}`, title: a.title, meta: "", start: hhmm(a.start_time), end: hhmm(a.end_time), sticker: null, directionsUrl: null }
  if (a.type === "location") {
    const p = a.payload as LocationPayload | null
    const name = p?.location_name?.trim()
    const sameName = name?.toLowerCase() === a.title.trim().toLowerCase()
    return {
      ...row,
      meta: join([!sameName && name, addressAfterName(p?.location_name, p?.address)]),
      sticker: activitySticker(a),
      // A place that still needs review may be the wrong one, so no directions to it.
      directionsUrl:
        p && p.location_verification !== "needs_review"
          ? buildMapsDirectionsToUrl({ lat: p.lat, lng: p.lng, name: p.location_name, address: p.address })
          : null,
    }
  }
  if (a.type === "todo") {
    const items = (a.payload as TodoPayload | null)?.items ?? []
    return { ...row, meta: `${items.filter((i) => i.completed).length} of ${items.length} done` }
  }
  return { ...row, sticker: "note" }
}

type Timed = Pick<DayRowData, "key" | "start" | "end" | "endsLater">

/** "HH:MM" as minutes since midnight. */
const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))
/** How long an entry without an end time counts as going on. */
const OPEN_END_MINUTES = 60

export interface DayProgress {
  /** Keys of the entries that are over. */
  done: Set<string>
  /** The entry going on, or the next one: "Now" or "Next in 40 min". */
  current: { key: string; label: string } | null
}

/** Where the day is at `now` ("HH:MM"); null for any day but today. */
export function dayProgress(rows: Timed[], now: string | null): DayProgress {
  const progress: DayProgress = { done: new Set(), current: null }
  if (!now) return progress
  const at = minutes(now)
  for (const row of rows) {
    if (!row.start) continue
    const start = minutes(row.start)
    const end = row.end ? minutes(row.end) : start + OPEN_END_MINUTES
    if (!row.endsLater && end <= at) progress.done.add(row.key)
    else progress.current ??= { key: row.key, label: start > at ? `Next in ${shortDuration(start - at)}` : "Now" }
  }
  return progress
}

const MIN_GAP_MINUTES = 60

/** Free time between two neighbouring entries, when the first has an end time and it is an hour or more. */
export function gapBetween(a: Timed, b: Timed | undefined): { start: string; end: string } | null {
  if (!a.end || !b?.start || minutes(b.start) - minutes(a.end) < MIN_GAP_MINUTES) return null
  return { start: a.end, end: b.start }
}
