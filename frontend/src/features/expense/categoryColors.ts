import type { StickerName } from "@/components/Sticker"

/**
 * Canonical category map: chart color (the --cat-* tokens, docs/DESIGN.md §12), sticker and
 * label. The color is only ever a bar or a dot next to the label, never text.
 */
export const CATEGORY_COLORS: Record<string, { bar: string; sticker: StickerName; label: string }> = {
  accommodation: { bar: "bg-cat-stay", sticker: "hotel", label: "Stay" },
  transport: { bar: "bg-cat-transport", sticker: "flight", label: "Transport" },
  food: { bar: "bg-cat-food", sticker: "food", label: "Food" },
  activity: { bar: "bg-cat-activity", sticker: "ticket", label: "Activity" },
  souvenir: { bar: "bg-cat-gift", sticker: "gift", label: "Gift" },
  shopping: { bar: "bg-cat-shopping", sticker: "shopping", label: "Shopping" },
  other: { bar: "bg-cat-other", sticker: "pin", label: "Other" },
}

/**
 * Fixed display order for charts and legends. The palette is validated for
 * color-vision deficiency in this order (adjacent pairs), so charts must not
 * re-sort segments by amount.
 */
export const CATEGORY_ORDER = [
  "accommodation",
  "transport",
  "food",
  "activity",
  "souvenir",
  "shopping",
  "other",
] as const

export function categoryRank(category: string): number {
  const i = (CATEGORY_ORDER as readonly string[]).indexOf(category.toLowerCase())
  return i === -1 ? CATEGORY_ORDER.length : i
}

export function getCategoryColor(category?: string) {
  if (!category) return CATEGORY_COLORS.other
  return CATEGORY_COLORS[category.toLowerCase()] ?? CATEGORY_COLORS.other
}
