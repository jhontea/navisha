import Link from "next/link"
import { memo, useLayoutEffect, useRef, ViewTransition } from "react"
import { ChevronRight, Compass } from "lucide-react"

import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { formatTripRange } from "../lib/home"
import { getTripDateMetrics, STATUS_LABEL } from "../lib/status"
import { preloadHeroCover, resolveTripCover, TRIP_COVER_SHARE, tripCoverSrcSet } from "../lib/cover"
import type { Trip } from "../types"

/** Trip cover illustration, or the dusk-navy fallback when there is none (DESIGN.md §7). */
export function TripCover({
  trip,
  sizes,
  className,
  priority = false,
  muted = false,
}: {
  trip: Pick<Trip, "cover_image_url" | "description">
  sizes: string
  className?: string
  priority?: boolean
  /** Past trips: a softer, partly grey cover so upcoming trips stand out. */
  muted?: boolean
}) {
  const src = resolveTripCover(trip.cover_image_url, trip.description, 768)
  const srcSet = tripCoverSrcSet(trip.cover_image_url, trip.description, [480, 640, 768, 960])

  return (
    <div className={cn("bg-cover-fallback relative overflow-hidden", className)}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          srcSet={srcSet}
          sizes={sizes}
          alt=""
          width={1904}
          height={1000}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          className={cn("h-full w-full object-cover", muted && "grayscale-[60%]")}
        />
      ) : (
        // The destination is already named next to every cover, so the fallback stays decorative.
        <Compass className="absolute inset-0 m-auto h-14 w-14 text-on-cover/20" strokeWidth={1.5} aria-hidden="true" />
      )}
    </div>
  )
}

/**
 * Props for a link that opens a trip with the cover morph. Scrolling to the top happens in the
 * commit that leaves: Next.js keeps the scroll when the new content is in view, which would
 * park the hero above the viewport.
 */
export function useOpenTripLink(trip: Trip) {
  const leaving = useRef(false)
  useLayoutEffect(
    () => () => {
      if (leaving.current) window.scrollTo({ top: 0, behavior: "instant" })
    },
    [],
  )
  return {
    transitionTypes: ["trip-open"],
    onPointerDown: () => preloadHeroCover(trip.cover_image_url, trip.description),
    // Next calls this only for a real navigation, not a Ctrl/Meta/Shift-click.
    onNavigate: () => {
      leaving.current = true
    },
  }
}

/** One trip in the Trips list: thumbnail, title and dates. `titleAs` keeps the heading order. */
export const TripCard = memo(function TripCard({ trip, titleAs: Title = "h3" }: { trip: Trip; titleAs?: "h2" | "h3" }) {
  const { status } = getTripDateMetrics(trip.start_date, trip.end_date)
  const openLink = useOpenTripLink(trip)

  return (
    <Card render={<Link href={`/trips/${trip.id}`} {...openLink} />} className="flex items-center gap-3">
      <ViewTransition name={`trip-cover-${trip.id}`} share={TRIP_COVER_SHARE} default="none">
        <TripCover
          trip={trip}
          muted={status === "past"}
          sizes="96px"
          className="h-16 w-21 shrink-0 rounded-lg [&_img]:object-right [&_svg]:size-7"
        />
      </ViewTransition>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground md:text-sm">{STATUS_LABEL[status]}</p>
        <Title className="line-clamp-2 font-display text-xl font-extrabold wrap-anywhere text-foreground">{trip.title}</Title>
        <p className="text-xs text-muted-foreground tabular-nums md:text-sm">{formatTripRange(trip.start_date, trip.end_date)}</p>
      </div>
      <ChevronRight className="size-5 shrink-0 text-primary" aria-hidden="true" />
    </Card>
  )
})
