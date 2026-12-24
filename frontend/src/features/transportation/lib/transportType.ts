import type { StickerName } from "@/components/Sticker"

const STICKERS: Record<string, StickerName> = {
  flight: "flight",
  bus: "bus",
  train: "train",
  ferry: "ship",
  ship: "ship",
  car: "car",
}

/** The sticker of a transport type; null for "other". */
export function transportSticker(type: string): StickerName | null {
  return STICKERS[type.toLowerCase()] ?? null
}

const LABELS: Record<string, string> = {
  flight: "Flight",
  bus: "Bus",
  train: "Train",
  ferry: "Ferry",
  ship: "Ship",
  car: "Car",
  other: "Transport",
}

export function transportTypeLabel(type: string | undefined): string {
  return LABELS[type?.toLowerCase() ?? "other"] ?? "Transport"
}

/** "GA 874: CGK → HND": the label (or type) and the route, for calendar events and the printed itinerary. */
export function transportTitle(t: { label: string; type: string; from_location: string; to_location: string }): string {
  const name = t.label || transportTypeLabel(t.type)
  const route = [t.from_location, t.to_location].filter(Boolean).join(" → ")
  return route ? `${name}: ${route}` : name
}
