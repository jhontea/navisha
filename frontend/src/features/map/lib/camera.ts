// Web Mercator by hand, so Google Maps and MapLibre frame the same view and the zoom is known
// before the map moves. Zoom levels here are Google's (a 256px world at 0; MapLibre's are 1 lower).

export interface LatLng {
  lat: number
  lng: number
}
export interface Camera {
  center: LatLng
  zoom: number
}
/** Pixels kept clear for the panel, the day pills and the markers' own height. */
export interface Padding {
  top: number
  right: number
  bottom: number
  left: number
}
interface Size {
  width: number
  height: number
}

/** Deepest zoom a fit may reach, so a few close points don't fill the screen with one street. */
export const MAX_FIT_ZOOM = 17
const SINGLE_POINT_ZOOM = 15

/** Pixel position in the whole world at `zoom`. */
export function project({ lat, lng }: LatLng, zoom: number): { x: number; y: number } {
  const size = 256 * 2 ** zoom
  const sin = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180)
  return { x: (lng / 360 + 0.5) * size, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size }
}

function unproject(x: number, y: number, zoom: number): LatLng {
  const size = 256 * 2 ** zoom
  const lng = (x / size - 0.5) * 360
  return {
    lat: (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / size))) * 180) / Math.PI,
    lng: ((((lng + 180) % 360) + 360) % 360) - 180,
  }
}

/** Centre that puts `point` in the middle of the area the padding leaves free. */
export function centerOn(point: LatLng, zoom: number, pad: Padding): LatLng {
  const p = project(point, zoom)
  return unproject(p.x + (pad.right - pad.left) / 2, p.y + (pad.bottom - pad.top) / 2, zoom)
}

/** The view that shows every point inside the padding. */
export function fitCamera(points: LatLng[], size: Size, pad: Padding): Camera {
  // Across the antimeridian (Tokyo to Hawaii) the short way round is the one to frame.
  const lngs = points.map((p) => p.lng)
  const wraps = Math.max(...lngs) - Math.min(...lngs) > 180
  const at = points.map((p) => project(wraps && p.lng < 0 ? { ...p, lng: p.lng + 360 } : p, 0))
  const xs = at.map((p) => p.x)
  const ys = at.map((p) => p.y)
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const room = (total: number, used: number) => Math.max(40, total - used)
  const zoom = Math.max(
    1,
    Math.min(
      right === left && bottom === top ? SINGLE_POINT_ZOOM : MAX_FIT_ZOOM,
      Math.log2(room(size.width, pad.left + pad.right) / (right - left || 1e-9)),
      Math.log2(room(size.height, pad.top + pad.bottom) / (bottom - top || 1e-9)),
    ),
  )
  return { zoom, center: centerOn(unproject((left + right) / 2, (top + bottom) / 2, 0), zoom, pad) }
}
