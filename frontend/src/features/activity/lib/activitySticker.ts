import type { StickerName } from "@/components/Sticker"
import { isPlaceKind } from "@/features/location/placeKind"

/**
 * The sticker of an activity: its place's kind, or `pin` when that is missing or unknown.
 * Takes the activities of a shared trip too.
 */
export function activitySticker(activity: { payload: object | null }): StickerName {
  const kind = (activity.payload as { place_kind?: unknown } | null)?.place_kind
  return isPlaceKind(kind) ? kind : "pin"
}
