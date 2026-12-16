import {
  Cartesian3,
  CesiumWidget,
  DirectionalLight,
  Ellipsoid,
  ImageryLayer,
  Math as CesiumMath,
  SingleTileImageryProvider,
} from 'cesium'
import { formatCoordinates } from '../../domain/coordinates/format'

export async function createGlobe(
  container: HTMLElement,
  signal: AbortSignal,
  onPosition: (position: string) => void,
) {
  const imagery = await SingleTileImageryProvider.fromUrl('/textures/earth.jpg')
  if (signal.aborted) return
  const widget = new CesiumWidget(container, {
    baseLayer: new ImageryLayer(imagery),
    scene3DOnly: true,
    requestRenderMode: true,
    maximumRenderTimeChange: Infinity,
    showRenderLoopErrors: false,
    skyBox: false,
  })
  const { scene, camera } = widget
  const controls = scene.screenSpaceCameraController
  controls.minimumZoomDistance = 800000
  controls.maximumZoomDistance = 60000000
  controls.enableTilt = false
  controls.enableLook = false
  // Fixed studio lighting for the menu only. Solar time belongs to F02.
  scene.light = new DirectionalLight({ direction: Cartesian3.fromDegrees(107, -38) })
  scene.globe.lightingFadeOutDistance = 0
  scene.globe.lightingFadeInDistance = 1000000
  // Cesium's 60° field of view spans the longer side of the canvas.
  function fitHeight(fraction: number) {
    const { clientWidth: w, clientHeight: h } = container
    const ratio = Math.max(w, h) / Math.max(1, Math.min(w, h))
    return (
      Ellipsoid.WGS84.maximumRadius *
      (Math.hypot(1, ratio / (fraction * Math.tan(Math.PI / 6))) - 1)
    )
  }
  const reset = () =>
    camera.setView({ destination: Cartesian3.fromDegrees(28, 27, fitHeight(0.74)) })
  const framePreview = () =>
    camera.setView({ destination: Cartesian3.fromDegrees(24, 28, fitHeight(0.86)) })
  const observer = new ResizeObserver(() => {
    widget.resize()
    if (!controls.enableInputs) framePreview()
  })
  observer.observe(container)
  const report = () => {
    const { latitude, longitude } = camera.positionCartographic
    onPosition(formatCoordinates(CesiumMath.toDegrees(latitude), CesiumMath.toDegrees(longitude)))
  }
  camera.moveEnd.addEventListener(report)
  signal.addEventListener(
    'abort',
    () => {
      observer.disconnect()
      widget.destroy()
    },
    { once: true },
  )
  return {
    reset() {
      reset()
      report()
    },
    zoom(inward: boolean) {
      const height = camera.positionCartographic.height
      const target = CesiumMath.clamp(
        height * (inward ? 0.7 : 1 / 0.7),
        controls.minimumZoomDistance,
        controls.maximumZoomDistance,
      )
      camera.zoomIn(height - target)
      scene.requestRender()
    },
    setPreview(preview: boolean) {
      widget.resize()
      controls.enableInputs = !preview
      scene.globe.enableLighting = preview
      if (preview) framePreview()
      else reset()
      report()
      scene.requestRender()
    },
  }
}
export type Globe = NonNullable<Awaited<ReturnType<typeof createGlobe>>>
