import { Sticker } from "@/components/Sticker"
import { cn } from "@/lib/utils"
import type { MapMarkerData, MarkerLevel } from "../lib/markers"

/** From the bottom edge of a marker to the centre of its dot, which sits on the coordinate. */
export const MARKER_ANCHOR = 22

/**
 * One place on a map: its sticker, a label and a dot, for both map providers. Crowded
 * markers drop the sticker, then the label (`pickLevels` in lib/markers.ts, which knows
 * these sizes). The label is always in the accessible name.
 */
export function MapMarker({
  marker: { stay, sticker, number, label, ariaLabel, selected },
  level,
  large,
  onSelect,
  onFocus,
}: {
  marker: MapMarkerData
  level: MarkerLevel
  /** 48px stickers instead of 40px. */
  large: boolean
  onSelect?: () => void
  onFocus?: (button: HTMLElement) => void
}) {
  const badge = "grid h-5 min-w-5 place-items-center rounded-full text-xs font-extrabold leading-none"
  const content = (
    <>
      {level === "full" && (
        <Sticker
          name={sticker}
          className={cn(
            "origin-[50%_92%] transition-[scale] duration-200 motion-reduce:transition-none",
            large ? "size-12 md:size-12" : "size-10",
            selected && "scale-120",
          )}
        />
      )}
      {level !== "dot" && (
        <span
          className={cn(
            "relative mb-1 flex h-7 items-center gap-1 rounded-full pr-3 text-sm font-extrabold whitespace-nowrap shadow-overlay",
            number === null ? "pl-3" : label ? "pl-1" : "px-1",
            selected ? "bg-primary text-primary-foreground" : "bg-card text-foreground",
          )}
        >
          {number !== null && (
            <span className={cn(badge, selected ? "bg-primary-foreground text-primary" : "bg-primary text-primary-foreground")}>{number}</span>
          )}
          {label}
        </span>
      )}
      {level === "dot" && number !== null ? (
        <span className={cn(badge, "size-5 bg-primary text-primary-foreground ring-2 ring-card")}>{number}</span>
      ) : level === "dot" && stay ? (
        <span className="size-5 rounded-sm border-5 border-map-route bg-map-hole" />
      ) : (
        <span className="size-5 rounded-full border-5 border-map-route bg-map-hole" />
      )}
    </>
  )
  // 44px to tap, also for a lone dot.
  const box = cn("flex min-w-11 flex-col items-center pb-3 font-sans", level === "dot" && "pt-3")
  if (!onSelect) {
    return (
      <span role="img" aria-label={ariaLabel} className={box}>
        {content}
      </span>
    )
  }
  return (
    // eslint-disable-next-line no-restricted-syntax -- a marker, not a Button: the picture itself is the target
    <button
      type="button"
      aria-label={ariaLabel}
      aria-pressed={selected}
      onClick={onSelect}
      onFocus={(event) => onFocus?.(event.currentTarget)}
      className={cn(box, "cursor-pointer rounded-lg")}
    >
      {content}
    </button>
  )
}
