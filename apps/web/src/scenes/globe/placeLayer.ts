import { Cartesian3, EllipsoidalOccluder, type Scene } from 'cesium'

/** How to look at a 3D model, in degrees. */
export interface ModelView {
  /** Direction from north. */
  heading: number
  /** How far the camera may turn to each side, for models that are incomplete behind. */
  reach?: number
  /** Width and height in units of the file, for models that are not about 1.5 by 0.45. */
  size?: readonly [width: number, height: number]
}

/** A spot to mark on the globe, in WGS84 degrees. */
export interface PlaceMark {
  id: string
  name: string
  latitude: number
  longitude: number
  /** Contents of a 24 by 24 SVG. */
  icon: string
  /** Set for places with a 3D model. */
  modelView?: ModelView | undefined
}

/** Icons closer together than this, in pixels, would cover each other. */
const spacing = 34
/** How close a pointer or fingertip has to come, in pixels. */
const reach = 20
/** Below this camera height, in metres, there is room for every name. */
const namedBelow = 6_000_000

/**
 * Icons of places in HTML above the canvas. They let the pointer through, so dragging the globe can
 * start on top of one. The globe asks which place is under the pointer instead.
 */
export function createPlaceLayer(container: HTMLElement, scene: Scene) {
  const overlay = document.createElement('div')
  overlay.className = 'place-overlay'
  container.append(overlay)
  const occluder = new EllipsoidalOccluder(scene.ellipsoid, new Cartesian3(1e9, 0, 0))

  let marks: { mark: PlaceMark; at: Cartesian3; element: HTMLElement }[] = []
  let drawn: { id: string; x: number; y: number }[] = []
  let hinted: string | null = null
  /** Every place, none, or a single one. */
  let shown: 'all' | 'none' | { only: string } = 'none'

  const stopPlacing = scene.postRender.addEventListener(() => {
    if (!marks.length) return
    occluder.cameraPosition = scene.camera.positionWC
    overlay.classList.toggle(
      'named',
      shown === 'all' && scene.camera.positionCartographic.height < namedBelow,
    )
    const taken: typeof drawn = []
    // The place that the pointer is on keeps its icon. Otherwise earlier places win.
    const order = [...marks].sort(
      (a, b) => Number(b.mark.id === hinted) - Number(a.mark.id === hinted),
    )
    for (const { mark, at, element } of order) {
      const wanted = shown === 'all' || (shown !== 'none' && shown.only === mark.id)
      const point =
        wanted && occluder.isPointVisible(at) ? scene.cartesianToCanvasCoordinates(at) : undefined
      const free =
        point && !taken.some(({ x, y }) => Math.hypot(x - point.x, y - point.y) < spacing)
      element.classList.toggle('visible', Boolean(free))
      if (!point || !free) continue
      taken.push({ id: mark.id, x: point.x, y: point.y })
      element.style.transform = `translate(${point.x.toFixed(1)}px,${point.y.toFixed(1)}px)`
    }
    drawn = taken
  })

  function hint(id: string | null) {
    if (id === hinted) return
    hinted = id
    for (const { mark, element } of marks) element.classList.toggle('hinted', mark.id === id)
    scene.requestRender()
  }

  return {
    set(next: readonly PlaceMark[]) {
      overlay.replaceChildren()
      drawn = []
      marks = next.map((mark) => {
        const element = document.createElement('span')
        element.className = 'place'
        element.dataset.place = mark.id
        element.innerHTML = `<svg viewBox="0 0 24 24">${mark.icon}</svg>`
        const name = document.createElement('span')
        name.textContent = mark.name
        element.append(name)
        overlay.append(element)
        return { mark, at: Cartesian3.fromDegrees(mark.longitude, mark.latitude), element }
      })
      scene.requestRender()
    },
    show(next: typeof shown) {
      shown = next
      if (next !== 'all') drawn = []
      scene.requestRender()
    },
    /** The place at a point on the canvas. */
    at(x: number, y: number) {
      if (shown !== 'all') return
      let nearest: string | undefined
      let distance = reach
      for (const place of drawn) {
        const apart = Math.hypot(place.x - x, place.y - y)
        if (apart < distance) [nearest, distance] = [place.id, apart]
      }
      return nearest
    },
    /** Points out a place. */
    hint,
    destroy() {
      stopPlacing()
      overlay.remove()
    },
  }
}
