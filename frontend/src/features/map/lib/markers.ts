import type { StickerName } from "@/components/Sticker"
import type { DayLocations } from "../hooks/useTripLocations"
import { project, type LatLng } from "./camera"

/** How much of a marker is drawn: sticker, label and dot; label and dot; or the dot alone. */
export type MarkerLevel = "full" | "label" | "dot"

/** What the label says: the start time, the place's name, or the day. */
export type MarkerLabels = "time" | "name" | "day"

export interface MapMarkerData extends LatLng {
  /** The first point it stands for. */
  id: string
  /** Every point it stands for: a hotel is one marker for all its days. */
  ids: string[]
  stay: boolean
  sticker: StickerName
  /** Its place in the day's order; null for a hotel and when several days show. */
  number: number | null
  label: string
  ariaLabel: string
  selected: boolean
}

const MAX_NAME = 22
const shorten = (name: string) => (name.length > MAX_NAME ? `${name.slice(0, MAX_NAME - 1).trimEnd()}…` : name)

/** The markers of the shown days, in itinerary order. */
export function mapMarkers(days: DayLocations[], labels: MarkerLabels, selectedId: string | null): MapMarkerData[] {
  const markers: MapMarkerData[] = []
  for (const day of days) {
    let stop = 0
    for (const p of day.points) {
      const stay = p.kind === "stay"
      const selected = p.activityId === selectedId
      if (!stay) stop++
      const same = stay && markers.find((m) => m.stay && m.lat === p.lat && m.lng === p.lng)
      if (same) {
        same.ids.push(p.activityId)
        same.selected ||= selected
        continue
      }
      markers.push({
        id: p.activityId,
        ids: [p.activityId],
        lat: p.lat,
        lng: p.lng,
        stay,
        sticker: p.sticker,
        number: stay || labels !== "time" ? null : stop,
        label: stay ? "Stay" : labels === "day" ? `Day ${day.dayNumber}` : labels === "name" ? shorten(p.locationName) : (p.time ?? ""),
        ariaLabel: stay
          ? `Your stay, ${p.title}`
          : `Day ${day.dayNumber}, stop ${stop}, ${p.time ? `${p.time} ` : ""}${p.title}`,
        selected,
      })
    }
  }
  return markers
}

type Box = [left: number, top: number, right: number, bottom: number]
const hits = (a: Box, b: Box) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]

// Pixels above the dot's centre, as MapMarker draws them.
const LABEL_TOP = 42
const LABEL_BOTTOM = 14
const DOT = 10
/** Half the label's width: the text at 14px bold, its padding, and the number. */
export const halfLabel = (m: Pick<MapMarkerData, "label" | "number">) => (m.label.length * 8.5 + (m.label ? 24 : 8) + (m.number === null ? 0 : 20)) / 2

/**
 * How much of each marker to draw so that none covers another. The selected one is always
 * complete; then labels for whoever fits (hotels first), then stickers in the space left.
 */
export function pickLevels(
  markers: MapMarkerData[],
  zoom: number,
  /** Sticker size in px; 0 draws none. */
  sticker: number,
): Map<string, MarkerLevel> {
  const rank = (m: MapMarkerData) => (m.selected ? 0 : m.stay ? 1 : 2)
  const order = markers.map((m) => ({ m, ...project(m, zoom) })).sort((a, b) => rank(a.m) - rank(b.m))
  const taken = order.map(({ m, x, y }) => ({ id: m.id, box: [x - DOT, y - DOT, x + DOT, y + DOT] as Box }))
  const take = (m: MapMarkerData, box: Box) => {
    if (!m.selected && taken.some((t) => t.id !== m.id && hits(t.box, box))) return false
    taken.push({ id: m.id, box })
    return true
  }
  const stickerBox = (x: number, y: number): Box => [x - sticker / 2, y - LABEL_TOP - sticker, x + sticker / 2, y - LABEL_TOP]

  const levels = new Map<string, MarkerLevel>()
  for (const { m, x, y } of order) {
    const half = halfLabel(m)
    const fits = take(m, [x - half, y - LABEL_TOP, x + half, y - LABEL_BOTTOM])
    levels.set(m.id, !fits ? "dot" : m.selected && sticker && take(m, stickerBox(x, y)) ? "full" : "label")
  }
  for (const { m, x, y } of order) {
    if (sticker && levels.get(m.id) === "label" && take(m, stickerBox(x, y))) levels.set(m.id, "full")
  }
  return levels
}
