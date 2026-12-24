import type { StickerName } from "@/components/Sticker"
import { isPlaceKind, placeKindFromName } from "@/features/location/placeKind"

/**
 * The sticker of an activity: its place's kind, guessed from its name when missing
 * (older activities), or `pin`.
 * Takes the activities of a shared trip too.
 */
export function activitySticker(activity: { payload: object | null }): StickerName {
  const place = activity.payload as { place_kind?: unknown; location_name?: string } | null
  return isPlaceKind(place?.place_kind) ? place.place_kind : placeKindFromName(place?.location_name)
}
