import { cn } from "@/lib/utils"
import beach from "./stickers/beach.svg"
import bus from "./stickers/bus.svg"
import cafe from "./stickers/cafe.svg"
import car from "./stickers/car.svg"
import flight from "./stickers/flight.svg"
import food from "./stickers/food.svg"
import gift from "./stickers/gift.svg"
import hotel from "./stickers/hotel.svg"
import mosque from "./stickers/mosque.svg"
import note from "./stickers/note.svg"
import park from "./stickers/park.svg"
import pin from "./stickers/pin.svg"
import ship from "./stickers/ship.svg"
import shopping from "./stickers/shopping.svg"
import temple from "./stickers/temple.svg"
import ticket from "./stickers/ticket.svg"
import todo from "./stickers/todo.svg"
import tower from "./stickers/tower.svg"
import train from "./stickers/train.svg"

const STICKERS = { beach, bus, cafe, car, flight, food, gift, hotel, mosque, note, park, pin, ship, shopping, temple, ticket, todo, tower, train }

export type StickerName = keyof typeof STICKERS
export const STICKER_NAMES = Object.keys(STICKERS) as StickerName[]

let preloaded: HTMLImageElement[] | undefined

/**
 * Loads every sticker (~28 KB): a day switch waits for a new image and shows the day's loading
 * skeleton meanwhile, and offline a day never opened would have none. Held so they stay in memory.
 */
export function preloadStickers() {
  preloaded ??= Object.values(STICKERS).map(({ src }) => Object.assign(new Image(), { src }))
  return Promise.all(preloaded.map((image) => image.decode()))
}

/**
 * One of the 19 approved stickers (docs/DESIGN.md §5); do not redraw or recolour them. An
 * <img> per file, so ids inside an SVG (clip paths) can never clash between copies.
 * Decorative by default; pass `alt` only when no text nearby says the same.
 * Sizes: `default` 32px on phones and 40px from md, `lg` 48px and 64px.
 */
export function Sticker({
  name,
  size = "default",
  alt = "",
  className,
}: {
  name: StickerName
  size?: "default" | "lg"
  alt?: string
  className?: string
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- small static SVG, nothing to optimise
    <img
      src={STICKERS[name].src}
      alt={alt}
      aria-hidden={alt ? undefined : true}
      width={40}
      height={40}
      draggable={false}
      className={cn("shrink-0", size === "lg" ? "size-12 md:size-16" : "size-8 md:size-10", className)}
    />
  )
}
