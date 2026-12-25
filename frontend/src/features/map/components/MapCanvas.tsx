"use client"

import { useState } from "react"
import dynamic from "next/dynamic"
import { MapPin } from "lucide-react"

import { ErrorBoundary } from "@/components/ErrorBoundary"
import { Button } from "@/components/ui/button"
import { useOnline } from "@/lib/useOnline"
import { MAP_PROVIDER } from "@/features/location/config"
import type { DayLocations } from "../hooks/useTripLocations"
import type { MarkerLabels } from "../lib/markers"

/**
 * What every map renderer receives. MapLibre (default) and Google Maps both
 * implement it; callers only use <MapCanvas>, never a renderer directly.
 */
export interface MapRendererProps {
  /** Stops grouped by day, in itinerary order, joined by one line per day. */
  visibleByDay: DayLocations[]
  /** What to frame while no place shows, e.g. the rest of the trip on an empty day. */
  home?: DayLocations[]
  /** What the markers say: `day` when several days show. */
  labels?: MarkerLabels
  /** `page` keeps the framed places clear of the panel and day pills over the map. */
  layout?: "page" | "card"
  /** The highlighted marker; it always keeps its label. */
  selectedActivityId?: string | null
  /** The place to move to. Follows the selection unless given. */
  focusActivityId?: string | null
  /** A marker was chosen. Without it, markers are pictures instead of buttons. */
  onSelectActivity?: (activityId: string) => void
  /** Frame every place, including far-away ones <MapCanvas> would leave out of the view. */
  showAll: boolean
  /** Reports how many places the current view leaves out (see framePoints). */
  onOutsideChange: (outside: number) => void
}

const GOOGLE_MAPS_API_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? ""

/** False when maps are turned off, or Google is selected without an API key. */
export const MAP_ENABLED = MAP_PROVIDER !== "disabled" && !(MAP_PROVIDER === "google" && !GOOGLE_MAPS_API_KEY)

const loading = () => <div className="h-full animate-pulse bg-skeleton" aria-hidden="true" />

// Each renderer is its own chunk, loaded only for the configured provider.
const Renderer =
  MAP_PROVIDER === "google"
    ? dynamic(() => import("./GoogleMapCanvas").then((m) => m.GoogleMapCanvas), { ssr: false, loading })
    : dynamic(() => import("./MapLibreCanvas").then((m) => m.MapLibreCanvas), { ssr: false, loading })

/** Stands in for the map when there is none. `page` keeps it out from under the panel and the day pills. */
export function MapMessage({ layout, alert, children }: { layout?: "page" | "card"; alert?: boolean; children: string }) {
  return (
    <div
      role={alert ? "alert" : undefined}
      className={`flex h-full flex-col items-center justify-center gap-2 bg-map-land p-6 text-center ${layout === "page" ? "pt-20 md:pl-115" : ""}`}
    >
      <MapPin className="size-6 text-muted-foreground" aria-hidden="true" />
      <p className="text-sm text-muted-foreground">{children}</p>
    </div>
  )
}

/** The map for a set of places, drawn by the configured provider (NEXT_PUBLIC_MAP_PROVIDER). */
export function MapCanvas(props: Omit<MapRendererProps, "showAll" | "onOutsideChange">) {
  const dayKey = props.visibleByDay.map((d) => d.dayId).join("|")
  // Show all applies to the days it was pressed on; another day filter starts framed again.
  const [showAllFor, setShowAllFor] = useState<string | null>(null)
  if (showAllFor !== null && showAllFor !== dayKey) setShowAllFor(null)
  const [outside, setOutside] = useState(0)
  const showAll = showAllFor === dayKey
  // Map tiles are never saved for offline use.
  const online = useOnline()
  if (!MAP_ENABLED || !online) {
    return <MapMessage layout={props.layout}>{MAP_ENABLED ? "Map needs a connection" : "The map is turned off for this deployment."}</MapMessage>
  }
  return (
    // A map that fails, at any moment, stays a problem of this box.
    <ErrorBoundary fallback={<MapMessage layout={props.layout} alert>Couldn’t load the map. Reload the page to try again.</MapMessage>}>
      <div className="relative h-full">
        <Renderer {...props} showAll={showAll} onOutsideChange={setOutside} />
        {outside > 0 && !showAll && (
          <Button
            variant="white"
            onClick={() => setShowAllFor(dayKey)}
            className={`absolute bottom-8 z-10 shadow-overlay ${props.layout === "page" ? "left-4 md:left-112" : "left-4"}`}
          >
            {outside} {outside === 1 ? "place" : "places"} outside the view · Show all
          </Button>
        )}
      </div>
    </ErrorBoundary>
  )
}
