"use client"

import { useEffect, useMemo, useState, useSyncExternalStore } from "react"
import {
  APILoadingStatus,
  APIProvider,
  Map as GoogleMap,
  useApiLoadingStatus,
  useMap,
} from "@vis.gl/react-google-maps"
import { LoaderCircle } from "lucide-react"

import { hasValidCoords } from "@/features/trip/lib/mapsUrl"
import { useTheme } from "@/lib/useTheme"
import type { LocationPoint } from "../hooks/useTripLocations"
import type { MapRendererProps } from "./MapCanvas"
import { MapLayer, type MapAdapter } from "./MapLayer"
import { MARKER_ANCHOR } from "./MapMarker"

const API_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? ""
// "Navisha V3" map ID in the navisha Cloud project; the only place it is set. Its base look is
// the "Navisha V3 Light" and "Navisha V3 Dark" styles linked to it in the Cloud console; with a
// map ID, JSON `styles` set here would be ignored. A new ID needs a light and a dark style linked
// to it, and `--map-land` in globals.css set to its land colours.
const MAP_ID = "cc475d9a8bf16e26346df4bc"

/** Indonesia, for a map that mounts before it has any place to show. */
const FALLBACK_CENTER = { lat: -2.5, lng: 118 }

/** Google Maps renderer behind <MapCanvas> (NEXT_PUBLIC_MAP_PROVIDER=google). */
export function GoogleMapCanvas(props: MapRendererProps) {
  // Google cannot switch an open map between light and dark, so a theme change makes a new one.
  const theme = useTheme()
  // The map stays mounted (and keeps its view) while a day has nothing to show; a new map
  // would be a new billed load.
  const first = props.visibleByDay.flatMap((day) => day.points).find((p) => hasValidCoords(p.lat, p.lng))
  return (
    <APIProvider apiKey={API_KEY}>
      <FailedLoad />
      <GoogleMap
        mapId={MAP_ID}
        colorScheme={theme === "dark" ? "DARK" : "LIGHT"}
        style={{ width: "100%", height: "100%" }}
        defaultCenter={first ? { lat: first.lat, lng: first.lng } : FALLBACK_CENTER}
        defaultZoom={first ? 11 : 4}
        isFractionalZoomEnabled
        gestureHandling="greedy"
        // The page brings its own zoom buttons (MapLayer).
        disableDefaultUI
        // Google's own place popups would compete with our markers.
        clickableIcons={false}
      >
        <GeocodingLayer {...props} />
      </GoogleMap>
    </APIProvider>
  )
}

// Google calls this global when it refuses the key, at any moment after the script has loaded
// (the library does not listen to it). It stays refused until the page is reloaded.
let refused = false
const refusedListeners = new Set<() => void>()
Object.assign(window, {
  gm_authFailure: () => {
    refused = true
    refusedListeners.forEach((listener) => listener())
  },
})
const subscribeRefused = (listener: () => void) => {
  refusedListeners.add(listener)
  return () => refusedListeners.delete(listener)
}

/** Google refused the key or the script did not load: hand over to the error state in <MapCanvas>. */
function FailedLoad() {
  const status = useApiLoadingStatus()
  if (useSyncExternalStore(subscribeRefused, () => refused)) throw new Error("Google Maps refused the API key")
  if (status === APILoadingStatus.FAILED) throw new Error("Google Maps did not load")
  return null
}

function useGoogleAdapter(): MapAdapter | null {
  const map = useMap()
  return useMemo(() => {
    if (!map) return null
    return {
      element: map.getDiv(),
      camera: () => ({ zoom: map.getZoom() ?? 0, center: map.getCenter()?.toJSON() ?? FALLBACK_CENTER }),
      move: ({ center, zoom }, animate) => {
        if (animate && zoom === map.getZoom()) map.panTo(center)
        else map.moveCamera({ center, zoom })
      },
      onIdle: (callback) => {
        const listener = map.addListener("idle", callback)
        return () => listener.remove()
      },
      addMarker: (element, position) => {
        // Not an AdvancedMarkerElement: that moves the keyboard focus itself and skips every
        // button inside but one.
        const overlay = new google.maps.OverlayView()
        Object.assign(element.style, { position: "absolute", width: "max-content" })
        // A tap on a marker is not a tap on the map; dragging and pinching from it still move the map.
        google.maps.OverlayView.preventMapHitsFrom(element)
        overlay.onAdd = () => overlay.getPanes()?.overlayMouseTarget.append(element)
        overlay.draw = () => {
          const at = overlay.getProjection().fromLatLngToDivPixel(new google.maps.LatLng(position))
          if (at) element.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, calc(-100% + ${MARKER_ANCHOR}px))`
        }
        overlay.onRemove = () => element.remove()
        overlay.setMap(map)
        return {
          setZIndex: (zIndex) => {
            element.style.zIndex = String(zIndex)
          },
          remove: () => overlay.setMap(null),
        }
      },
      addLine: (path, strokeColor) => {
        const line = new google.maps.Polyline({ map, path, strokeColor, strokeWeight: 5, clickable: false })
        return () => line.setMap(null)
      },
    }
  }, [map])
}

function GeocodingLayer(props: MapRendererProps) {
  const map = useMap()
  const adapter = useGoogleAdapter()
  const { visibleByDay } = props
  const [resolved, setResolved] = useState<Record<string, { lat: number; lng: number }>>({})
  // pendingKey whose geocoding has finished (or given up).
  const [settledKey, setSettledKey] = useState("")
  const needGeocode = visibleByDay
    .flatMap((day) => day.points)
    .filter((point) => !hasValidCoords(point.lat, point.lng) && point.locationName.trim() !== "" && !resolved[point.activityId])
  const pendingKey = needGeocode.map((point) => point.activityId).join("|")
  const loading = map != null && pendingKey !== "" && settledKey !== pendingKey

  useEffect(() => {
    if (!map || pendingKey === "") return
    let cancelled = false
    const key = pendingKey

    const run = async () => {
      let attempts = 0
      while (attempts <= 50 && !cancelled) {
        if (window.google?.maps?.Geocoder) break
        attempts += 1
        await new Promise((resolve) => setTimeout(resolve, 100))
      }
      if (cancelled) return
      if (attempts > 50) {
        setSettledKey(key)
        return
      }

      const geocoder = new window.google.maps.Geocoder()
      const results = await Promise.allSettled(
        needGeocode.map(async (point) => {
          const response = await geocoder.geocode({ address: point.locationName })
          const location = response.results?.[0]?.geometry?.location
          return location
            ? { id: point.activityId, lat: location.lat(), lng: location.lng() }
            : null
        }),
      )
      if (cancelled) return

      const next: Record<string, { lat: number; lng: number }> = {}
      for (const result of results) {
        if (result.status === "fulfilled" && result.value) {
          next[result.value.id] = {
            lat: result.value.lat,
            lng: result.value.lng,
          }
        }
      }
      if (Object.keys(next).length > 0) {
        setResolved((current) => ({ ...current, ...next }))
      }
      setSettledKey(key)
    }

    void run()
    return () => {
      cancelled = true
    }
    // pendingKey captures the unresolved set; needGeocode is recreated.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, pendingKey])

  const displayable = useMemo(() => {
    const place = (point: LocationPoint) => (hasValidCoords(point.lat, point.lng) ? point : { ...point, ...resolved[point.activityId] })
    return visibleByDay.map((day) => ({ ...day, points: day.points.map(place).filter((p) => hasValidCoords(p.lat, p.lng)) }))
  }, [visibleByDay, resolved])

  return (
    <>
      {loading && displayable.every((day) => day.points.length === 0) && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-background/60">
          <LoaderCircle className="size-8 animate-spin text-primary" aria-hidden="true" />
          <p className="mt-2 text-sm text-muted-foreground">Resolving locations…</p>
        </div>
      )}
      {adapter && <MapLayer {...props} visibleByDay={displayable} adapter={adapter} />}
    </>
  )
}
