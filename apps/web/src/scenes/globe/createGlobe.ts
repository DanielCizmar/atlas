import {
  Cartesian3,
  CesiumWidget,
  Color,
  Credit,
  CreditDisplay,
  Ellipsoid,
  Material,
  Math as CesiumMath,
} from 'cesium'
import { blendDirections, sunDirection, type Direction } from '../../domain/astronomy/sun'
import { formatCoordinates } from '../../domain/coordinates/format'
import type { EarthView } from '../../domain/share/link'
import { createCountryHighlight } from './countryHighlight'
import source from './earth.glsl?raw'

async function loadMap(file: string) {
  const image = new Image()
  image.src = '/textures/' + file
  await image.decode()
  return image
}

// Fixed art direction for the menu cover, in Earth-fixed coordinates.
const menuSun: Direction = (() => {
  const [x, y, z] = [-0.35, 0.87, 0.22]
  const length = Math.hypot(x, y, z)
  return [x / length, y / length, z / length]
})()

/** Recompute the Sun after this much simulated time, about 0.04 degrees of rotation. */
const sunInterval = 10_000

/** `auto` adapts to the device. `low` drops supersampling and the explorer's water and air effects. */
export type Quality = 'auto' | 'low' | 'high'

export async function createGlobe(
  container: HTMLElement,
  signal: AbortSignal,
  now: () => number,
  onPosition: (position: string) => void,
  onError: () => void,
) {
  const mobile = window.matchMedia('(max-width: 760px)')
  // Avoid allocating two extra GPU textures on small or memory-limited devices.
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  const highDetail = !mobile.matches && (memory === undefined || memory > 4)
  const [dayMap, nightMap, cloudMap, waterMap, detail] = await Promise.all([
    loadMap('earth.jpg'),
    loadMap('earth-night.jpg'),
    loadMap('clouds.jpg'),
    // Optional: without it the shader estimates water from the day map.
    loadMap('earth-water.webp').catch(() => null),
    highDetail
      ? Promise.all([loadMap('cover-land.webp'), loadMap('cover-masks.webp')]).catch(() => null)
      : null,
  ])
  if (signal.aborted) return
  // Local imagery, no ion services.
  CreditDisplay.cesiumCredit = new Credit(
    '<a href="https://cesium.com/platform/cesiumjs/">CesiumJS</a>',
    true,
  )
  const widget = new CesiumWidget(container, {
    baseLayer: false,
    scene3DOnly: true,
    useDefaultRenderLoop: false,
    requestRenderMode: true,
    maximumRenderTimeChange: Infinity,
    showRenderLoopErrors: false,
    skyBox: false,
    skyAtmosphere: false,
    contextOptions: { webgl: { alpha: true } },
    creditContainer: document.getElementById('credits')!,
  })
  const { scene, camera } = widget
  scene.renderError.addEventListener((_scene, error) => {
    console.error(error)
    onError()
  })
  scene.backgroundColor = Color.TRANSPARENT
  scene.globe.showGroundAtmosphere = false
  const surface = new Material({
    fabric: {
      type: 'AtlasEarth',
      uniforms: {
        dayMap,
        nightMap,
        cloudMap,
        cover: 1,
        detailLand: detail?.[0] ?? Material.DefaultImageId,
        detailMasks: detail?.[1] ?? Material.DefaultImageId,
        hasDetail: Boolean(detail),
        sunDirection: new Cartesian3(...menuSun),
        waterMap: waterMap ?? Material.DefaultImageId,
        hasWater: Boolean(waterMap),
        effects: 1,
      },
      source,
    },
  })
  scene.globe.material = surface
  const controls = scene.screenSpaceCameraController
  controls.minimumZoomDistance = 800000
  controls.maximumZoomDistance = 60000000
  controls.enableTilt = false
  controls.enableLook = false
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let preview: boolean | undefined
  let cover = 0
  let stopAnimation: (() => void) | undefined
  let quality: Quality = 'auto'
  // A shared view replaces the explorer's default framing for the next entrance only.
  let target: EarthView | undefined

  // The explorer lights Earth for the clock's instant. The menu keeps its art direction, and
  // transitions turn the light between the two along a great circle.
  let sunTime = Number.NaN
  let realSun = menuSun
  let shownSun = ''
  function updateSun() {
    const utc = now()
    if (!(Math.abs(utc - sunTime) < sunInterval)) {
      sunTime = utc
      realSun = sunDirection(utc)
      const [x, y, z] = realSun
      container.dataset.subsolar = `${CesiumMath.toDegrees(Math.asin(z)).toFixed(1)},${CesiumMath.toDegrees(Math.atan2(y, x)).toFixed(1)}`
    }
    const [x, y, z] = blendDirections(realSun, menuSun, cover)
    const key = `${x.toFixed(5)},${y.toFixed(5)},${z.toFixed(5)}`
    if (key === shownSun) return
    shownSun = key
    surface.uniforms.sunDirection = new Cartesian3(x, y, z)
    scene.requestRender()
  }
  const stopSun = scene.preUpdate.addEventListener(updateSun)

  // Initial frames can be transparent while Cesium builds the visible tiles.
  // Reveal the surface and its CSS halo together, once the mesh has settled.
  const reveal = scene.postRender.addEventListener(() => {
    if (!scene.globe.tilesLoaded) return
    container.classList.add('rendered')
    reveal()
  })

  // Invert the sphere's apparent radius for a 60-degree perspective camera.
  const radius = Ellipsoid.WGS84.maximumRadius
  const distanceScale = () =>
    Math.max(container.clientWidth, container.clientHeight) / (2 * Math.tan(Math.PI / 6))
  const heightAt = (pixels: number) => radius * (Math.hypot(1, distanceScale() / pixels) - 1)
  const radiusAt = (height: number) => distanceScale() / Math.sqrt((1 + height / radius) ** 2 - 1)

  const countries = createCountryHighlight(
    container,
    scene,
    () => CesiumMath.toRadians(radius) * (distanceScale() / camera.positionCartographic.height),
  )

  function layout(pixels: number, previewRadius: number) {
    const { clientWidth: w, clientHeight: h } = container
    const x = mobile.matches ? 0 : w * 0.52 - previewRadius - w / 2
    const y = mobile.matches ? Math.min(h * 0.285, w * 0.68) - previewRadius - h / 2 : 0
    // Fractional CSS translations blur fine detail on the stationary globe.
    const align = (v: number) =>
      cover === 1 ? Math.round(v * window.devicePixelRatio) / window.devicePixelRatio : v * cover
    container.style.transform = `translate3d(${align(x)}px,${align(y)}px,0)`
    container.style.setProperty('--limb', pixels + 'px')
    container.style.setProperty('--cover', String(cover))
    container.classList.toggle('haloed', cover > 0)
    surface.uniforms.cover = cover
  }
  function report() {
    if (preview || stopAnimation) return
    const { latitude, longitude } = camera.positionCartographic
    onPosition(formatCoordinates(CesiumMath.toDegrees(latitude), CesiumMath.toDegrees(longitude)))
  }
  function compose(animate: boolean) {
    stopAnimation?.()
    stopAnimation = undefined
    controls.enableInputs = false
    countries.setActive(false)
    const { clientWidth: w, clientHeight: h } = container
    if (!w || !h) return
    const previewRadius = mobile.matches
      ? Math.min(w * 0.71, h * 0.46)
      : Math.min(w * 0.49, h * 0.73)
    const shared = preview ? undefined : target
    target = undefined
    const targetRadius = shared
      ? radiusAt(shared.altitude * 1000)
      : preview
        ? previewRadius
        : Math.min(w, h) * 0.37
    const endLon = shared?.longitude ?? (preview ? (mobile.matches ? 12 : -13) : 28)
    const endLat = shared?.latitude ?? (preview ? (mobile.matches ? 60 : 39) : 27)
    const start = camera.positionCartographic
    const deltaLon = CesiumMath.toDegrees(
      CesiumMath.negativePiToPi(start.longitude - CesiumMath.toRadians(endLon)),
    )
    const deltaLat = CesiumMath.toDegrees(start.latitude) - endLat
    const fromCover = cover
    const fromRadius = radiusAt(start.height)
    const startTime = performance.now()
    const duration = animate && !motion.matches ? 1450 : 0
    // Update the projection and atmospheric glow before the same Cesium render.
    function draw() {
      const now = performance.now()
      const t = duration ? CesiumMath.clamp((now - startTime) / duration, 0, 1) : 1
      const eased = t * t * t * (10 + t * (-15 + 6 * t))
      cover = CesiumMath.lerp(fromCover, preview ? 1 : 0, eased)
      const pixels = CesiumMath.lerp(fromRadius, targetRadius, eased)
      layout(pixels, previewRadius)
      updateSun()
      camera.setView({
        destination: Cartesian3.fromDegrees(
          endLon + deltaLon * (1 - eased),
          endLat + deltaLat * (1 - eased),
          heightAt(pixels),
        ),
      })
      scene.requestRender()
      if (t === 1) {
        stopAnimation?.()
        stopAnimation = undefined
        controls.enableInputs = !preview
        countries.setActive(!preview)
        report()
      }
    }
    if (duration) stopAnimation = scene.preUpdate.addEventListener(draw)
    draw()
  }
  camera.moveEnd.addEventListener(report)
  function resize() {
    const pixels = container.clientWidth * container.clientHeight
    const budget = (mobile.matches ? 2_000_000 : 4_200_000) * (quality === 'high' ? 1.6 : 1)
    const scale = Math.max(detail ? 4 / 3 : 1, window.devicePixelRatio)
    widget.resolutionScale =
      quality === 'low'
        ? 1
        : Math.max(1, Math.min(scale, 2, Math.sqrt(budget / Math.max(1, pixels))))
    widget.resize()
  }
  resize()
  const observer = new ResizeObserver(() => {
    resize()
    if (preview || stopAnimation) compose(false)
  })
  observer.observe(container)
  signal.addEventListener(
    'abort',
    () => {
      stopAnimation?.()
      stopSun()
      countries.destroy()
      observer.disconnect()
      container.classList.remove('rendered')
      widget.destroy()
      if (!surface.isDestroyed()) surface.destroy()
    },
    { once: true },
  )
  return {
    reset() {
      compose(false)
    },
    /** The explorer camera, or nothing while the menu or a transition is showing. */
    view(): EarthView | undefined {
      if (preview || stopAnimation) return
      const { latitude, longitude, height } = camera.positionCartographic
      return {
        latitude: CesiumMath.toDegrees(latitude),
        longitude: CesiumMath.toDegrees(longitude),
        altitude: height / 1000,
      }
    },
    /** Frames the next entrance to the explorer on a view, or moves there now. */
    goTo(view: EarthView) {
      target = view
      if (preview === false) compose(!motion.matches)
    },
    /** What to show for the country under the pointer. */
    showCountries(shown: { names: boolean; outlines: boolean }) {
      countries.show(shown)
    },
    setQuality(next: Quality) {
      if (next === quality) return
      quality = next
      surface.uniforms.effects = next === 'low' ? 0 : 1
      resize()
      scene.requestRender()
    },
    zoom(inward: boolean) {
      if (!controls.enableInputs) return
      const height = camera.positionCartographic.height
      const target = CesiumMath.clamp(
        height * (inward ? 0.7 : 1 / 0.7),
        controls.minimumZoomDistance,
        controls.maximumZoomDistance,
      )
      camera.zoomIn(height - target)
      scene.requestRender()
    },
    setPreview(next: boolean) {
      if (preview === next) return
      const animate = preview !== undefined
      preview = next
      compose(animate)
      if (!animate) widget.useDefaultRenderLoop = true
    },
  }
}
export type Globe = NonNullable<Awaited<ReturnType<typeof createGlobe>>>
