import { Cartesian3, EllipsoidalOccluder, type Scene } from 'cesium'

/** Marks the place of observation in HTML above the canvas, hidden on the far side of Earth. */
export function createObserverLayer(container: HTMLElement, scene: Scene) {
  const overlay = document.createElement('div')
  overlay.className = 'observer-overlay'
  overlay.hidden = true
  overlay.innerHTML = '<span class="observer-mark"><span></span></span>'
  const mark = overlay.firstElementChild as HTMLElement
  container.append(overlay)

  let position: Cartesian3 | undefined
  const occluder = new EllipsoidalOccluder(scene.ellipsoid, new Cartesian3(1e9, 0, 0))
  const stop = scene.postRender.addEventListener(() => {
    if (!position) return
    occluder.cameraPosition = scene.camera.positionWC
    const point = occluder.isPointVisible(position)
      ? scene.cartesianToCanvasCoordinates(position)
      : undefined
    mark.classList.toggle('visible', Boolean(point))
    if (point) mark.style.transform = `translate(${point.x.toFixed(1)}px,${point.y.toFixed(1)}px)`
  })

  return {
    show(at: { latitude: number; longitude: number } | null, name: string) {
      mark.firstElementChild!.textContent = name
      // Slightly above the ellipsoid, so that rounding cannot hide it below the horizon.
      position = at ? Cartesian3.fromDegrees(at.longitude, at.latitude, 2000) : undefined
      overlay.hidden = !at
      scene.requestRender()
    },
    destroy() {
      stop()
      overlay.remove()
    },
  }
}
