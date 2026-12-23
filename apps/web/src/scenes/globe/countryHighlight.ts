import { Cartesian2, Cartesian3, Matrix4, Math as CesiumMath, type Scene } from 'cesium'
import {
  countryAt,
  isSeam,
  nearbySmallCountry,
  parseCountries,
  type Country,
} from '../../domain/countries/countries'

/** How close the pointer has to come to a small country, in CSS pixels. */
const reach = { mouse: 16, touch: 26 }
/** Outlines smaller than this on screen are drawn as a ring of the given radius. */
const ring = { below: 8, radius: 8 }

/** The name sits above outlines up to this size, so that it does not cover them. */
const compact = 100

const svg = (name: string) => document.createElementNS('http://www.w3.org/2000/svg', name)

/**
 * Names and outlines the country under the pointer, or under a tap on a touch screen, in HTML and
 * SVG above the canvas. `pixelsPerDegree` is the scale of the surface below the camera.
 */
export function createCountryHighlight(
  container: HTMLElement,
  scene: Scene,
  pixelsPerDegree: () => number,
  /** Whether something else on the globe reacts at this point. */
  isTaken: (x: number, y: number) => boolean,
) {
  const outline = svg('svg')
  outline.setAttribute('class', 'country-outline')
  const paths = ['shade', 'line'].map((part) => {
    const path = svg('path')
    path.setAttribute('class', part)
    return path
  })
  outline.append(...paths)
  const label = document.createElement('span')
  label.className = 'country-name'
  container.append(outline, label)

  const { canvas } = scene
  const { radii, oneOverRadii } = scene.ellipsoid
  const abort = new AbortController()
  const { signal } = abort
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  const lastView = new Matrix4()
  const projection = new Matrix4()
  const eye = new Cartesian3()
  /** Outline points on a unit sphere, prepared the first time a country is drawn. */
  const surfaces = new Map<Country, Float64Array[]>()
  let countries: Country[] = []
  let requested = false
  let names = false
  let outlines = false
  let active = false
  /** Where to look for a country, in CSS pixels from the canvas corner. */
  let pointer: Cartesian2 | undefined
  let touch = false
  let moved = false
  let press: { x: number; y: number; time: number } | undefined
  let current: Country | undefined
  /** Centre of the ring around a country too small to outline. */
  let marker: { x: number; y: number } | undefined
  /** Top centre of an outline small enough to carry its name above it. */
  let crown: { x: number; y: number } | undefined

  function surfaceOf(country: Country) {
    let surface = surfaces.get(country)
    if (!surface) {
      surface = country.outlines.map(({ points }) => {
        const unit = new Float64Array((points.length / 2) * 3)
        for (let i = 0, j = 0; i < points.length; i += 2, j += 3) {
          const point = Cartesian3.fromDegrees(points[i]!, points[i + 1]!)
          unit[j] = point.x * oneOverRadii.x
          unit[j + 1] = point.y * oneOverRadii.y
          unit[j + 2] = point.z * oneOverRadii.z
        }
        return unit
      })
      surfaces.set(country, surface)
    }
    return surface
  }

  function draw(country: Country, at: Cartesian2) {
    const { camera } = scene
    const { clientWidth: width, clientHeight: height } = container
    Matrix4.multiply(camera.frustum.projectionMatrix, camera.viewMatrix, projection)
    Cartesian3.multiplyComponents(camera.positionWC, oneOverRadii, eye)
    const m = projection as unknown as ArrayLike<number>
    let data = ''
    let largest = 0
    let [west, east, north, south] = [Infinity, -Infinity, Infinity, -Infinity]
    let nearest = Infinity
    marker = undefined
    for (const [index, unit] of surfaceOf(country).entries()) {
      const { points } = country.outlines[index]!
      const count = unit.length / 3
      let [left, right, top, bottom] = [Infinity, -Infinity, Infinity, -Infinity]
      let drawing = false
      // One step past the end closes the outline.
      for (let step = 0; step <= count; step++) {
        const i = step % count
        const [ux, uy, uz] = [unit[i * 3]!, unit[i * 3 + 1]!, unit[i * 3 + 2]!]
        // Points beyond the horizon break the line.
        if (ux * eye.x + uy * eye.y + uz * eye.z < 1) {
          drawing = false
          continue
        }
        const [px, py, pz] = [ux * radii.x, uy * radii.y, uz * radii.z]
        const w = m[3]! * px + m[7]! * py + m[11]! * pz + m[15]!
        const x = (((m[0]! * px + m[4]! * py + m[8]! * pz + m[12]!) / w + 1) * width) / 2
        const y = ((1 - (m[1]! * px + m[5]! * py + m[9]! * pz + m[13]!) / w) * height) / 2
        if (step && isSeam(points, (i + count - 1) % count, i)) drawing = false
        data += `${drawing ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`
        drawing = true
        left = Math.min(left, x)
        right = Math.max(right, x)
        top = Math.min(top, y)
        bottom = Math.max(bottom, y)
      }
      if (left > right) continue
      largest = Math.max(largest, right - left, bottom - top)
      west = Math.min(west, left)
      east = Math.max(east, right)
      north = Math.min(north, top)
      south = Math.max(south, bottom)
      const centre = { x: (left + right) / 2, y: (top + bottom) / 2 }
      const distance = Math.hypot(centre.x - at.x, centre.y - at.y)
      if (distance < nearest) {
        nearest = distance
        marker = centre
      }
    }
    if (largest >= ring.below) marker = undefined
    crown = marker
      ? { x: marker.x, y: marker.y - ring.radius }
      : Math.max(east - west, south - north) < compact
        ? { x: (west + east) / 2, y: north }
        : undefined
    if (marker) {
      const { radius } = ring
      data = `M${(marker.x - radius).toFixed(1)} ${marker.y.toFixed(1)}a${radius} ${radius} 0 1 0 ${2 * radius} 0a${radius} ${radius} 0 1 0 ${-2 * radius} 0`
    }
    paths.forEach((path) => path.setAttribute('d', data))
  }

  function hide() {
    current = undefined
    label.classList.remove('visible')
    outline.classList.remove('visible')
  }

  function find(at: Cartesian2) {
    const surface = scene.camera.pickEllipsoid(at, scene.ellipsoid)
    const point = surface && scene.ellipsoid.cartesianToCartographic(surface)
    if (!point) return
    const longitude = CesiumMath.toDegrees(point.longitude)
    const latitude = CesiumMath.toDegrees(point.latitude)
    const under = countryAt(countries, longitude, latitude)
    const distance = (touch ? reach.touch : reach.mouse) / pixelsPerDegree()
    return nearbySmallCountry(countries, longitude, latitude, distance, under) ?? under
  }

  function update() {
    if (!active || !(names || outlines) || !pointer) return
    const { viewMatrix } = scene.camera
    const turned = !Matrix4.equals(viewMatrix, lastView)
    if (!moved && !turned) return
    moved = false
    Matrix4.clone(viewMatrix, lastView)
    const country = find(pointer)
    if (!country) return hide()
    const changed = country !== current
    current = country
    // The ring follows the island nearest to the pointer, so it is redrawn on every move.
    if (changed || turned || marker) draw(country, pointer)
    if (outlines) {
      outline.classList.add('visible')
      if (changed && !motion.matches)
        paths.forEach((path) => path.animate({ opacity: [0, 1] }, { duration: 220 }))
    }
    if (!names) return
    if (label.textContent !== country.name) label.textContent = country.name
    // Above a compact outline or the pointer, and never cut off at the sides.
    const anchor = outlines && crown ? crown : pointer
    const gap = anchor === crown ? 16 : 26
    const half = label.offsetWidth / 2 + 12
    const x = Math.max(half, Math.min(container.clientWidth - half, anchor.x))
    const y = anchor.y < 60 ? pointer.y + 34 : anchor.y - gap
    label.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`
    label.classList.add('visible')
  }
  // The globe can turn or zoom under a still pointer. Pointer moves update the highlight directly,
  // without drawing the globe again.
  const stopUpdates = scene.postRender.addEventListener(update)

  function lookAt(event: PointerEvent) {
    const { left, top } = canvas.getBoundingClientRect()
    pointer = new Cartesian2(event.clientX - left, event.clientY - top)
    if (isTaken(pointer.x, pointer.y)) return clear()
    touch = event.pointerType === 'touch'
    moved = true
    update()
  }
  function clear() {
    pointer = undefined
    hide()
  }

  canvas.addEventListener(
    'pointermove',
    (event) => {
      // Dragging turns the globe, so the highlight returns on release.
      if (event.pointerType !== 'touch' && !event.buttons) lookAt(event)
    },
    { signal },
  )
  canvas.addEventListener(
    'pointerdown',
    (event) => {
      // A second finger starts a pinch, which is not a tap.
      press = event.isPrimary
        ? { x: event.clientX, y: event.clientY, time: event.timeStamp }
        : undefined
      clear()
    },
    { signal },
  )
  canvas.addEventListener(
    'pointerup',
    (event) => {
      const tap =
        press &&
        Math.hypot(event.clientX - press.x, event.clientY - press.y) < 10 &&
        event.timeStamp - press.time < 500
      press = undefined
      if (event.pointerType !== 'touch' || tap) lookAt(event)
    },
    { signal },
  )
  canvas.addEventListener(
    'pointerleave',
    (event) => {
      // Lifting a finger also leaves the canvas. The tapped country stays until the next touch.
      if (event.pointerType !== 'touch') clear()
    },
    { signal },
  )

  // Outlines are optional and load after the globe, on the first visit that can show them.
  async function load() {
    if (requested) return
    requested = true
    try {
      const response = await fetch('/data/countries.json', { signal })
      if (!response.ok) throw new Error(`Country outlines returned ${response.status}`)
      countries = parseCountries(await response.json())
      moved = true
      update()
    } catch (reason) {
      if (!signal.aborted) console.warn(reason)
    }
  }

  function refresh() {
    clear()
    if (active && (names || outlines)) void load()
  }

  return {
    /** Countries react only in the explorer, once the camera has arrived. */
    setActive(next: boolean) {
      if (next === active) return
      active = next
      refresh()
    },
    show(next: { names: boolean; outlines: boolean }) {
      if (next.names === names && next.outlines === outlines) return
      names = next.names
      outlines = next.outlines
      refresh()
    },
    destroy() {
      abort.abort()
      stopUpdates()
      outline.remove()
      label.remove()
    },
  }
}
