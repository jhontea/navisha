"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import * as maplibregl from "maplibre-gl"
import type { StyleSpecification } from "maplibre-gl"
// Import CSS only where maplibre-gl is actually used, not in root layout.
import "maplibre-gl/dist/maplibre-gl.css"

import { hasValidCoords } from "@/features/trip/lib/mapsUrl"
import type { MapRendererProps } from "./MapCanvas"
import { MapLayer, type MapAdapter } from "./MapLayer"
import { MARKER_ANCHOR } from "./MapMarker"

// maplibre-gl 6 derives its worker URL from its own import.meta.url, a file the
// bundler never emits (404, blank map). Point it at an emitted copy instead.
maplibregl.setWorkerUrl(
  new URL("../../../../node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href,
)

const DEFAULT_TILE_URL = "/api/map-tiles/{z}/{x}/{y}"
const TILE_URL = process.env.NEXT_PUBLIC_MAP_TILE_URL || DEFAULT_TILE_URL
const TILE_ATTRIBUTION =
  process.env.NEXT_PUBLIC_MAP_ATTRIBUTION ||
  "© OpenStreetMap contributors © CARTO"

// OpenFreeMap provides free, unlimited vector tiles with no API key and
// allows commercial use. Its "positron" style matches the CARTO light look
// the app previously used. The raster proxy (TILE_URL) remains as a fallback
// when the style cannot be fetched.
const OPENFREEMAP_STYLE_URL =
  process.env.NEXT_PUBLIC_MAP_STYLE_URL || "https://tiles.openfreemap.org/styles/positron"

const RASTER_FALLBACK: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: [TILE_URL],
      tileSize: 256,
      minzoom: 0,
      maxzoom: 19,
      attribution: TILE_ATTRIBUTION,
    },
  },
  layers: [{ id: "osm", type: "raster", source: "osm" }],
}

let lineCount = 0

/** MapLibre's zoom counts from a 512px world, one level below Google's. */
function libreAdapter(map: maplibregl.Map): MapAdapter {
  return {
    element: map.getContainer(),
    camera: () => {
      const { lat, lng } = map.getCenter()
      return { zoom: map.getZoom() + 1, center: { lat, lng } }
    },
    move: ({ center, zoom }, animate) => {
      const camera = { center, zoom: zoom - 1 }
      if (animate) map.easeTo({ ...camera, duration: 500 })
      else map.jumpTo(camera)
    },
    onIdle: (callback) => {
      map.on("moveend", callback)
      return () => map.off("moveend", callback)
    },
    addMarker: (element, at) => {
      const marker = new maplibregl.Marker({ element, anchor: "bottom", offset: [0, MARKER_ANCHOR] }).setLngLat(at).addTo(map)
      return {
        setZIndex: (zIndex) => {
          element.style.zIndex = String(zIndex)
        },
        remove: () => marker.remove(),
      }
    },
    addLine: (path, color) => {
      const id = `route-${lineCount++}`
      map.addSource(id, {
        type: "geojson",
        data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: path.map((p) => [p.lng, p.lat]) } },
      })
      map.addLayer({
        id,
        type: "line",
        source: id,
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": color, "line-width": 5 },
      })
      return () => {
        map.removeLayer(id)
        map.removeSource(id)
      }
    },
  }
}

/** MapLibre renderer behind <MapCanvas>: the fallback provider. Its base map is light in both themes. */
export function MapLibreCanvas(props: MapRendererProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<maplibregl.Map | null>(null)
  const [tileError, setTileError] = useState(false)
  const adapter = useMemo(() => map && libreAdapter(map), [map])
  const displayable = useMemo(
    () => props.visibleByDay.map((day) => ({ ...day, points: day.points.filter((p) => hasValidCoords(p.lat, p.lng)) })),
    [props.visibleByDay],
  )
  const hasPoints = displayable.some((day) => day.points.length > 0)

  useEffect(() => {
    let created: maplibregl.Map | null = null
    let cancelled = false
    // Prefer the OpenFreeMap vector style (free, no key, same Positron look).
    // If it cannot be fetched, fall back to the same-origin raster proxy.
    fetch(OPENFREEMAP_STYLE_URL, { signal: AbortSignal.timeout(8_000) })
      .then((response) => (response.ok ? (response.json() as Promise<StyleSpecification>) : RASTER_FALLBACK))
      .catch(() => RASTER_FALLBACK)
      .then((style) => {
        if (cancelled || !containerRef.current) return
        created = new maplibregl.Map({ container: containerRef.current, style, center: [118, -2.5], zoom: 3, attributionControl: {} })
        created.on("error", (event) => event.error && setTileError(true))
        created.once("load", () => setMap(created))
      })
      // No WebGL.
      .catch(() => setTileError(true))
    return () => {
      cancelled = true
      created?.remove()
    }
  }, [])

  return (
    <div className="relative h-full w-full">
      <div ref={containerRef} className="h-full w-full" />
      {adapter && <MapLayer {...props} visibleByDay={displayable} adapter={adapter} />}
      {(tileError || !hasPoints) && (
        <p role="status" className="absolute bottom-8 left-1/2 z-10 w-max max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-full bg-card px-4 py-2 text-xs text-foreground shadow-overlay">
          {tileError ? "Some map tiles couldn’t be loaded." : "Pick these places again to put them on the map."}
        </p>
      )}
    </div>
  )
}
