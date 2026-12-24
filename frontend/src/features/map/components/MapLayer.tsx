"use client"

import { useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode } from "react"
import { createPortal } from "react-dom"
import { Minus, Plus } from "lucide-react"

import { IconButton } from "@/components/IconButton"
import { hasValidCoords } from "@/features/trip/lib/mapsUrl"
import { MD_MEDIA_QUERY, useMediaQuery } from "@/lib/useMediaQuery"
import { useTheme } from "@/lib/useTheme"
import { centerOn, fitCamera, type Camera, type LatLng, type Padding } from "../lib/camera"
import { framePoints } from "../lib/mapViewport"
import { halfLabel, mapMarkers, pickLevels } from "../lib/markers"
import type { MapRendererProps } from "./MapCanvas"
import { MapMarker, MARKER_ANCHOR } from "./MapMarker"

/**
 * What a map provider has to offer. Everything drawn on the map lives in <MapLayer>, so
 * Google Maps and MapLibre look and behave the same. Zoom levels are Google's.
 */
export interface MapAdapter {
  element: HTMLElement
  camera: () => Camera
  move: (camera: Camera, animate: boolean) => void
  /** Calls back when the map comes to rest; returns the unsubscribe. */
  onIdle: (callback: () => void) => () => void
  /** Puts `element` on the map with its bottom centre MARKER_ANCHOR px below `at`. */
  addMarker: (element: HTMLElement, at: LatLng) => { setZIndex: (zIndex: number) => void; remove: () => void }
  addLine: (path: LatLng[], color: string) => () => void
}

/** A map the provider has given up on throws on any call; cleaning up must not take the page down. */
export function quietly(cleanup: () => void) {
  try {
    cleanup()
  } catch {
    // Nothing left to clean up.
  }
}

// Room for the markers (they stand above their point), the day pills and the panel over the map.
const PADDING: Record<"page" | "card", Record<"wide" | "narrow", Padding>> = {
  page: { wide: { top: 170, right: 90, bottom: 48, left: 470 }, narrow: { top: 170, right: 64, bottom: 48, left: 56 } },
  card: { wide: { top: 100, right: 72, bottom: 48, left: 56 }, narrow: { top: 100, right: 56, bottom: 48, left: 56 } },
}
/** Closest view a pick zooms in to from far away. */
const PICK_ZOOM = 14

/** Markers, the line of each day, the framing and the zoom buttons, on either provider. */
export function MapLayer({
  adapter,
  visibleByDay,
  home = [],
  labels = "time",
  layout = "card",
  selectedActivityId = null,
  focusActivityId = selectedActivityId,
  onSelectActivity,
  showAll,
  onOutsideChange,
}: MapRendererProps & { adapter: MapAdapter }) {
  const wide = useMediaQuery(MD_MEDIA_QUERY)
  const theme = useTheme()
  const markers = useMemo(() => mapMarkers(visibleByDay, labels, selectedActivityId), [visibleByDay, labels, selectedActivityId])
  // Room at the sides for the widest label, so a long name is not cut off at the edge.
  const side = Math.max(0, ...markers.map(halfLabel)) + 8
  const pad = useMemo(() => {
    const base = PADDING[layout][wide ? "wide" : "narrow"]
    return { ...base, left: Math.max(base.left, side), right: Math.max(base.right, side) }
  }, [layout, wide, side])
  // Set by the first fit; nothing is drawn before it, so no marker jumps into place.
  const [zoom, setZoom] = useState<number | null>(null)

  const large = layout === "page" && wide && labels !== "day"
  // All days on a phone is too dense for stickers (approved mockup).
  const stickerSize = large ? 48 : labels === "day" && !wide ? 0 : 40
  const levels = useMemo(() => pickLevels(markers, zoom ?? 0, stickerSize), [markers, zoom, stickerSize])

  const move = (camera: Camera, animate = false) => {
    adapter.move(camera, animate && !matchMedia("(prefers-reduced-motion: reduce)").matches)
    setZoom(camera.zoom)
  }

  const fit = useEffectEvent(() => {
    const visible = visibleByDay.flatMap((day) => day.points)
    const points = visible.length > 0 ? visible : home.flatMap((day) => day.points).filter((p) => hasValidCoords(p.lat, p.lng))
    if (points.length === 0) return onOutsideChange(0)
    const { framed, outside } = framePoints(points)
    onOutsideChange(visible.length > 0 ? outside : 0)
    move(fitCamera(showAll ? points : framed, { width: adapter.element.clientWidth, height: adapter.element.clientHeight }, pad))
  })
  const pointsKey = visibleByDay.flatMap((day) => day.points.map((p) => `${p.activityId}@${p.lat},${p.lng}`)).join("|")
  // eslint-disable-next-line react-hooks/set-state-in-effect -- the fit moves the map and depends on its measured size
  useEffect(() => fit(), [adapter, pointsKey, showAll, pad])

  // Refit when the map gets another width (rotation) or its first real size.
  useEffect(() => {
    let width = adapter.element.clientWidth
    const observer = new ResizeObserver(() => {
      if (adapter.element.clientWidth === width) return
      width = adapter.element.clientWidth
      fit()
    })
    observer.observe(adapter.element)
    return () => observer.disconnect()
  }, [adapter])

  useEffect(() => adapter.onIdle(() => setZoom(adapter.camera().zoom)), [adapter])

  // A pick, on the map or in the list, moves to its place.
  const focus = useEffectEvent((id: string) => {
    const point = markers.find((m) => m.ids.includes(id))
    if (!point) return
    const next = Math.max(adapter.camera().zoom, PICK_ZOOM)
    move({ zoom: next, center: centerOn(point, next, pad) }, true)
  })
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the zoom follows from moving the map
    if (focusActivityId) focus(focusActivityId)
  }, [adapter, focusActivityId])

  // Tabbing to a marker outside the free part of the map brings it into view.
  const reveal = (button: HTMLElement, at: LatLng) => {
    if (!button.matches(":focus-visible")) return
    const map = adapter.element.getBoundingClientRect()
    const box = button.getBoundingClientRect()
    const x = box.left + box.width / 2 - map.left
    const y = box.bottom - MARKER_ANCHOR - map.top
    if (x > pad.left - 2 && x < map.width - pad.right + 2 && y > pad.top - 2 && y < map.height - pad.bottom + 2) return
    const { zoom: current } = adapter.camera()
    move({ zoom: current, center: centerOn(at, current, pad) }, true)
  }

  const lines = visibleByDay.map((day) => day.points.map(({ lat, lng }) => ({ lat, lng }))).filter((path) => path.length > 1)
  const linesKey = JSON.stringify(lines)
  useEffect(() => {
    const color = getComputedStyle(document.documentElement).getPropertyValue("--map-route").trim()
    const remove = (JSON.parse(linesKey) as LatLng[][]).map((path) => adapter.addLine(path, color))
    return () => remove.forEach(quietly)
  }, [adapter, linesKey, theme])

  const zoomBy = (step: number) => {
    const camera = adapter.camera()
    move({ ...camera, zoom: Math.max(1, Math.min(20, Math.round(camera.zoom) + step)) }, true)
  }

  return (
    <>
      {zoom !== null &&
        markers.map((marker, index) => {
          const level = levels.get(marker.id) ?? "dot"
          const pick = onSelectActivity && (() => onSelectActivity(marker.ids.find((id) => id === selectedActivityId) ?? marker.id))
          return (
            <Placed
              key={marker.id}
              adapter={adapter}
              lat={marker.lat}
              lng={marker.lng}
              zIndex={marker.selected ? 1000 : level === "dot" ? 1 : 10 + index}
            >
              <MapMarker marker={marker} level={level} large={large} onSelect={pick} onFocus={(button) => reveal(button, marker)} />
            </Placed>
          )
        })}
      {/* Phones pinch to zoom; the day pills lie where the buttons would be. */}
      <div className="absolute top-4 right-4 z-10 flex flex-col gap-2 max-md:hidden">
        <IconButton label="Zoom in" icon={<Plus />} variant="white" className="shadow-overlay" onClick={() => zoomBy(1)} />
        <IconButton label="Zoom out" icon={<Minus />} variant="white" className="shadow-overlay" onClick={() => zoomBy(-1)} />
      </div>
    </>
  )
}

/** Renders its children into an element the map keeps at a coordinate. */
function Placed({ adapter, lat, lng, zIndex, children }: { adapter: MapAdapter; lat: number; lng: number; zIndex: number; children: ReactNode }) {
  const [element] = useState(() => document.createElement("div"))
  const placed = useRef<ReturnType<MapAdapter["addMarker"]> | null>(null)
  useEffect(() => {
    const marker = adapter.addMarker(element, { lat, lng })
    placed.current = marker
    return () => {
      placed.current = null
      quietly(marker.remove)
    }
  }, [adapter, element, lat, lng])
  useEffect(() => placed.current?.setZIndex(zIndex), [adapter, lat, lng, zIndex])
  return createPortal(children, element)
}
