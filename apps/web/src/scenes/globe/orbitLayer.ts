import {
  Cartesian3,
  Color,
  EllipsoidalOccluder,
  Material,
  PolylineCollection,
  type Scene,
} from 'cesium'
import type { Elements } from '../../domain/orbit/elements'
import { groundTrack, orbitPath, stateAt, USABLE_MS } from '../../domain/orbit/orbit'

/** Behind the satellite the line fades out. Ahead it is thin, or dashed when `dashes` is set. */
const source = `
czm_material czm_getMaterial(czm_materialInput line) {
    float s = line.st.s;
    float past = pow(clamp(s / max(at, 0.0001), 0., 1.), 1.6);
    float dash = dashes > 0. ? step(0.45, fract(s * dashes)) * (1. - smoothstep(0.92, 1., s)) : 1.;
    czm_material material = czm_getDefaultMaterial(line);
    material.diffuse = color.rgb;
    material.alpha = s < at ? past * behind : ahead * dash;
    return material;
}`

const minute = 60_000
/** Clock times are marked on the ground track at whole multiples of this. */
const markEvery = 15 * minute
/** Closer marks would sit under the satellite's own label. */
const firstMark = 4 * minute

function createLine(color: string, behind: number, ahead: number) {
  return new Material({
    fabric: {
      type: 'AtlasOrbit',
      uniforms: { color: Color.fromCssColorString(color), at: 0.5, behind, ahead, dashes: 0 },
      source,
    },
  })
}

/**
 * Draws one satellite, its orbit and its ground track. Lines are in WebGL, so Earth hides their far
 * side. The marker and the clock times are HTML above the canvas.
 */
export function createOrbitLayer(
  container: HTMLElement,
  scene: Scene,
  now: () => number,
  pixelsPerKilometre: () => number,
) {
  const lines = scene.primitives.add(new PolylineCollection()) as PolylineCollection
  const path = lines.add({ width: 2.4, material: createLine('#ffe1a8', 1, 0.5) })
  const track = lines.add({ width: 1.8, material: createLine('#ffffff', 0.4, 0.8) })
  lines.show = false

  const overlay = document.createElement('div')
  overlay.className = 'orbit-overlay'
  overlay.hidden = true
  const marker = document.createElement('span')
  marker.className = 'satellite'
  // Truss, modules and four pairs of solar arrays.
  marker.innerHTML =
    '<svg viewBox="0 0 32 20" aria-hidden="true"><path d="M2 10h28M16 5v10"/><path class="arrays" d="M3 2h3v6H3zM8 2h3v6H8zM21 2h3v6h-3zM26 2h3v6h-3zM3 12h3v6H3zM8 12h3v6H8zM21 12h3v6h-3zM26 12h3v6h-3z"/></svg><span>ISS</span>'
  overlay.append(marker)
  container.append(overlay)

  let elements: Elements | null = null
  let blurred = false
  let concealed = false
  let markerPoint: { x: number; y: number } | undefined
  let wanted = { orbit: true, track: true }
  let shown = NaN
  let position: Cartesian3 | undefined
  let below: { latitude: number; longitude: number } | undefined
  const marks: { element: HTMLElement; position?: Cartesian3 }[] = []

  function hideAll() {
    position = below = undefined
    for (const mark of marks) mark.position = undefined
    lines.show = false
  }

  function calculate(utc: number) {
    const state = elements && stateAt(elements, utc)
    if (!elements || !state) return hideAll()
    lines.show = !concealed
    path.show = wanted.orbit
    const metres = ([x, y, z]: readonly [number, number, number]) =>
      new Cartesian3(x * 1000, y * 1000, z * 1000)
    const { period } = elements

    const orbit = orbitPath(elements, utc)
    path.positions = orbit.map(metres)
    // The window can cut the path short at either end, which moves the satellite along it.
    const start = Math.max(utc - period / 2, elements.epoch - USABLE_MS)
    const end = Math.min(utc + period / 2, elements.epoch + USABLE_MS)
    path.material.uniforms.at = blurred ? 0 : (utc - start) / (end - start)

    // At a day per second the satellite would jump across the globe on every frame.
    track.show = wanted.track && !blurred
    position = blurred ? undefined : metres(state.position)
    below = state
    if (!track.show) {
      for (const mark of marks) mark.position = undefined
      return
    }
    const past = groundTrack(elements, utc - period / 2, utc, 90).flat()
    const future = groundTrack(elements, utc, utc + period, 180)
      .flat()
      .slice(1)
    const points = [...past, ...future]
    track.positions = points.map(([lon, lat]) => Cartesian3.fromDegrees(lon, lat, 2000))
    track.material.uniforms.at = (past.length - 1) / (points.length - 1)
    // Two dashes per minute of flight.
    track.material.uniforms.dashes = (period * 1.5) / minute

    let index = 0
    for (
      let at = Math.ceil((utc + firstMark) / markEvery) * markEvery;
      at < utc + period - firstMark;
      at += markEvery
    ) {
      const passed = stateAt(elements, at)
      if (!passed) break
      let mark = marks[index++]
      if (!mark) {
        mark = { element: document.createElement('span') }
        mark.element.className = 'track-time'
        mark.element.append(document.createElement('span'))
        overlay.append(mark.element)
        marks.push(mark)
      }
      mark.position = Cartesian3.fromDegrees(passed.longitude, passed.latitude, 2000)
      const text = new Date(at).toISOString().slice(11, 16)
      const label = mark.element.firstElementChild!
      if (label.textContent !== text) label.textContent = text
    }
    for (const mark of marks.slice(index)) mark.position = undefined
  }

  function update() {
    if (!elements) return
    const utc = now()
    // Redraw once the satellite has moved about a third of a pixel, at 7.7 km/s.
    if (Math.abs(utc - shown) < (0.3 / pixelsPerKilometre() / 7.7) * 1000) return
    shown = utc
    calculate(utc)
    scene.requestRender()
  }
  const stopUpdates = scene.preUpdate.addEventListener(update)

  const occluder = new EllipsoidalOccluder(scene.ellipsoid, new Cartesian3(1e9, 0, 0))
  function place(element: HTMLElement, at: Cartesian3 | undefined) {
    if (concealed) return
    const point =
      at && occluder.isPointVisible(at) ? scene.cartesianToCanvasCoordinates(at) : undefined
    element.classList.toggle('visible', Boolean(point))
    if (point)
      element.style.transform = `translate(${point.x.toFixed(1)}px,${point.y.toFixed(1)}px)`
    return point && { x: point.x, y: point.y }
  }
  const stopPlacing = scene.postRender.addEventListener(() => {
    if (!elements) return
    occluder.cameraPosition = scene.camera.positionWC
    markerPoint = place(marker, position)
    for (const mark of marks) place(mark.element, mark.position)
  })

  return {
    /** Shows a satellite, or nothing. `fast` keeps only the orbit, for very high clock speeds. */
    show(next: Elements | null, fast: boolean) {
      if (next === elements && fast === blurred) return
      elements = next
      blurred = fast
      shown = NaN
      overlay.hidden = !next || concealed
      markerPoint = undefined
      if (next) update()
      else hideAll()
      scene.requestRender()
    },
    /** Hides the marker and lines while the station itself is in view. */
    conceal(next: boolean) {
      concealed = next
      overlay.hidden = !elements || next
      markerPoint = undefined
      shown = NaN
      scene.requestRender()
    },
    /** Whether a point on the canvas is on the marker, with room for a fingertip. */
    isMarkerAt: (x: number, y: number) =>
      Boolean(markerPoint) && Math.hypot(markerPoint!.x - x, markerPoint!.y - 6 - y) < 26,
    highlight(on: boolean) {
      marker.classList.toggle('hovered', on)
    },
    /** The drawn position in WGS84 degrees, so a camera and the marker move together. */
    position: () => below,
    setLines(next: { orbit: boolean; track: boolean }) {
      wanted = next
      // Calculate again before the next frame.
      shown = NaN
      scene.requestRender()
    },
    destroy() {
      stopUpdates()
      stopPlacing()
      overlay.remove()
    },
  }
}
