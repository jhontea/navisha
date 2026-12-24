import type { StickerName } from "@/components/Sticker"
import { isPlaceKind, placeKindFromName } from "@/features/location/placeKind"

// Not kinds of place in the form or the API, but they have a sticker. Hotels first: "Airport Hotel".
const HOTEL_NAME = /hotel\b|\b(inn|hostel|suites)\b/i
const AIRPORT_NAME = /\b(airport|bandara)\b/i

/**
 * The sticker of an activity: its place's kind, guessed from its name when missing
 * (older activities). A pin still becomes a hotel or plane when the name says so.
 * Takes the activities of a shared trip too.
 */
export function activitySticker(activity: { payload: object | null }): StickerName {
  const place = activity.payload as { place_kind?: unknown; location_name?: string } | null
  const name = place?.location_name ?? ""
  const kind = isPlaceKind(place?.place_kind) ? place.place_kind : placeKindFromName(name)
  if (kind !== "pin") return kind
  return HOTEL_NAME.test(name) ? "hotel" : AIRPORT_NAME.test(name) ? "flight" : "pin"
}
