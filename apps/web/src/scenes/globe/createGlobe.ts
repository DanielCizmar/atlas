import {
  Cartesian2,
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
import type { CameraAction, Outcome } from '../../domain/director/sequence'
import type { Elements } from '../../domain/orbit/elements'
import type { EarthView } from '../../domain/share/link'
import { createCountryHighlight } from './countryHighlight'
import { createDetailTiles } from './detailTiles'
import { createObserverLayer } from './observerLayer'
import { createOrbitLayer } from './orbitLayer'
import { createPlaceLayer, type PlaceMark } from './placeLayer'
import { createPlaceModel, modelSize } from './placeModel'
import { createPlaceView } from './placeView'
import { createStationView, type StationEvents } from './stationView'
import type { PartId } from './stationParts'
import { createSurfaceTiles } from './surfaceTiles'
import { warmLighting } from './warmLighting'
import { warmTiles } from './warmTiles'
import source from './earth.glsl?raw'

// WebGL decodes an <img> again on the main thread while uploading it, which blocks a phone for
// about a second. A bitmap is decoded once, off the main thread. WebGL cannot flip it, so flip here.
async function loadMap(file: string) {
  const response = await fetch('/textures/' + file)
  if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`)
  return createImageBitmap(await response.blob(), {
    imageOrientation: 'flipY',
    premultiplyAlpha: 'none',
  })
}

// Fixed art direction for the menu cover, in Earth-fixed coordinates.
const menuSun: Direction = (() => {
  const [x, y, z] = [-0.35, 0.87, 0.22]
  const length = Math.hypot(x, y, z)
  return [x / length, y / length, z / length]
})()

const flightTime = 1450
const ease = (t: number) => t * t * t * (10 + t * (-15 + 6 * t))
const wrapDegrees = (degrees: number) => ((((degrees + 180) % 360) + 360) % 360) - 180

/** A satellite that moves further than this between frames has jumped in time. In degrees. */
const jump = 2

/** Recompute the Sun after this much simulated time, about 0.04 degrees of rotation. */
const sunInterval = 10_000

/** `auto` adapts to the device. `low` drops supersampling and the explorer's water and air effects. */
export type Quality = 'auto' | 'low' | 'high'

/** Where to put the camera. Without an altitude the whole globe is in view. */
type Aim = Omit<EarthView, 'altitude'> & { altitude?: number }

export async function createGlobe(
  container: HTMLElement,
  signal: AbortSignal,
  startInMenu: boolean,
  now: () => number,
  onPosition: (position: string) => void,
  onError: () => void,
) {
  const mobile = window.matchMedia('(max-width: 760px)')
  /** The menu stands below the globe instead of beside it. */
  const stacked = window.matchMedia('(max-width: 760px) and (min-height: 521px)')
  // Avoid allocating two extra GPU textures on small or memory-limited devices.
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  const highDetail = !mobile.matches && (memory === undefined || memory > 4)
  const loadDetail = () => Promise.all([loadMap('cover-land.webp'), loadMap('cover-masks.webp')])
  // Download while Cesium starts. The menu needs the regional detail for its first frame and
  // the explorer needs the water mask, so the other one waits until Earth is visible.
  const globalMaps = Promise.all([
    loadMap('earth.webp'),
    loadMap('earth-night.webp'),
    loadMap('clouds.webp'),
  ])
  const firstDetail = startInMenu && highDetail ? loadDetail().catch(() => null) : null
  const firstWater = startInMenu ? null : loadMap('earth-water.webp').catch(() => null)
  // Handled below. Avoids an unhandled rejection if creating the widget throws first.
  globalMaps.catch(() => {})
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
  // Cesium scales the canvas without smoothing, which undoes the supersampling below and leaves
  // steps along the globe's edge and thin lines.
  widget.canvas.style.imageRendering = 'auto'
  scene.renderError.addEventListener((_scene, error) => {
    console.error(error)
    onError()
  })
  scene.backgroundColor = Color.TRANSPARENT
  scene.globe.showGroundAtmosphere = false
  // The material draws its own haze. Fog would only add shader variants that compile mid-flight.
  scene.fog.enabled = false
  const surface = new Material({
    fabric: {
      type: 'AtlasEarth',
      uniforms: {
        dayMap: Material.DefaultImageId,
        nightMap: Material.DefaultImageId,
        cloudMap: Material.DefaultImageId,
        cover: 1,
        detailLand: Material.DefaultImageId,
        detailMasks: Material.DefaultImageId,
        hasDetail: false,
        sunDirection: new Cartesian3(...menuSun),
        // Optional: without it the shader estimates water from the day map.
        waterMap: Material.DefaultImageId,
        hasWater: false,
        effects: 1,
        // Sharp clouds and city lights around the station.
        cloudTiles: Material.DefaultImageId,
        lightTiles: Material.DefaultImageId,
        tileMask: Material.DefaultImageId,
        hasTiles: false,
        // Thins the clouds near Earth, so that a place stays visible.
        clearing: 0,
        tileSpan: 1,
        tileWindow: new Cartesian2(1, 1),
        tileCentre: new Cartesian2(),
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
  // Set once the maps are in place and the app has chosen the first view.
  let framed = false
  let detailed = false
  let stopAnimation: (() => void) | undefined
  let quality: Quality = 'auto'
  // A shared view replaces the explorer's default framing for the next entrance only.
  let target: Aim | undefined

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

  // Cesium queues new images in one frame and uploads them in the next, so the textures are
  // on screen after the second.
  function upload(images: Record<string, ImageBitmap>) {
    Object.assign(surface.uniforms, images)
    return new Promise<void>((resolve) => {
      let frames = 0
      const stop = scene.postRender.addEventListener(() => {
        if (++frames === 2) {
          stop()
          // The GPU has its own copy now. Bitmaps hold about 30 MB each until closed.
          for (const image of Object.values(images)) image.close()
          resolve()
        } else scene.requestRender()
      })
      scene.requestRender()
    })
  }
  async function showDetail(maps: [ImageBitmap, ImageBitmap] | null) {
    if (!maps || signal.aborted) return
    await upload({ detailLand: maps[0], detailMasks: maps[1] })
    if (signal.aborted) return
    surface.uniforms.hasDetail = true
    detailed = true
    resize()
    scene.requestRender()
  }
  async function showWater(map: ImageBitmap | null) {
    if (!map || signal.aborted) return
    await upload({ waterMap: map })
    if (signal.aborted) return
    surface.uniforms.hasWater = true
    scene.requestRender()
  }

  // Cesium builds the visible tiles behind a hidden surface while the maps download. Reveal the
  // surface and its CSS halo together, once the app has framed the view and the mesh has settled.
  let revealed = false
  const reveal = scene.postRender.addEventListener(() => {
    if (!framed || !scene.globe.tilesLoaded) return
    revealed = true
    container.classList.add('rendered')
    reveal()
    visitPlace()
    if (!preview && onPlace && !place) stopWarming ??= warmTiles(scene)
    // Optional extras for the other view, once they no longer compete with the first frame.
    if (startInMenu)
      loadMap('earth-water.webp')
        .then(showWater)
        .catch(() => {})
    else if (highDetail)
      loadDetail()
        .then(showDetail)
        .catch(() => {})
  })

  // Invert the sphere's apparent radius for a 60-degree perspective camera.
  const radius = Ellipsoid.WGS84.maximumRadius
  const distanceScale = () =>
    Math.max(container.clientWidth, container.clientHeight) / (2 * Math.tan(Math.PI / 6))
  const heightAt = (pixels: number) => radius * (Math.hypot(1, distanceScale() / pixels) - 1)
  const radiusAt = (height: number) => distanceScale() / Math.sqrt((1 + height / radius) ** 2 - 1)

  const places = createPlaceLayer(container, scene)
  const countries = createCountryHighlight(
    container,
    scene,
    () => CesiumMath.toRadians(radius) * (distanceScale() / camera.positionCartographic.height),
    (x, y) => Boolean(places.at(x, y)),
  )

  const orbit = createOrbitLayer(
    container,
    scene,
    now,
    // Satellites are closer to the camera than the surface. 500 km covers low orbits.
    () => distanceScale() / Math.max(camera.positionCartographic.height / 1000 - 500, 100),
  )

  const observerMark = createObserverLayer(container, scene)

  let satellite: Elements | null = null
  let warmed = false
  /** Models need this from their first frame. */
  function prepareLighting() {
    if (warmed) return
    warmed = true
    warmLighting(scene)
  }
  /** Set while the app wants the station itself in view. */
  let closeUp: StationEvents | undefined
  let onSatellite: (() => void) | undefined
  // Leaving Orbital from up close strands the camera, so the next view must frame Earth again.
  let stranded = false
  const wholeGlobe = () => Math.min(container.clientWidth, container.clientHeight) * 0.37
  const small = () => !highDetail || quality === 'low'
  const tiles = createSurfaceTiles(scene, now, small)
  const detail = createDetailTiles(scene, surface, now, small)
  const station = createStationView(container, scene, now, {
    small,
    reducedMotion: () => motion.matches,
    focalLength: distanceScale,
    onActive: (active) => {
      tiles.show(active, orbit.position())
      detail.show(active ? orbit.position : undefined)
    },
    progress: () => (tiles.progress() + detail.progress()) / 2,
    onClose: orbit.conceal,
    onLeft: () => {
      // Nothing else brings the camera back above the satellite when it is not followed.
      if (!onRelease) target = orbit.position()
      compose(false)
    },
    onLost: () => {
      act?.('lost')
      compose(false)
    },
  })

  const placeModel = createPlaceModel(
    scene,
    now,
    () => motion.matches,
    // The model takes over from the icon.
    (visible) => {
      if (place && placeView.active()) places.show(visible ? 'none' : { only: place.id })
    },
  )
  const placeView = createPlaceView(scene, () => motion.matches, placeModel.rise)
  /** The place that the app wants in view. */
  let place: PlaceMark | undefined
  let onPlace: ((id: string) => void) | undefined
  let placeDetail = false
  let stopWarming: (() => void) | undefined
  function showPlaceDetail(at?: PlaceMark) {
    if (at) stopWarming?.()
    if (Boolean(at) === placeDetail) return
    placeDetail = Boolean(at)
    surface.uniforms.clearing = at ? 1 : 0
    tiles.show(placeDetail, at)
    detail.show(at && (() => place ?? at))
  }
  /** Sets off once Earth is visible and any other flight is over. */
  function visitPlace() {
    if (!place || preview !== false || stopAnimation || !revealed) return
    countries.setActive(false)
    places.show({ only: place.id })
    showPlaceDetail(place)
    const { id, modelView } = place
    if (modelView) void placeModel.load(`/models/places/${id}.glb`, place)
    else placeModel.clear()
    const [width, height] = modelView?.size ?? [1.5, 0.45]
    placeView.enter(
      place,
      modelView && { ...modelView, width: width * modelSize, height: height * modelSize },
    )
  }

  function layout(pixels: number, previewRadius: number) {
    const { clientWidth: w, clientHeight: h } = container
    const x = stacked.matches ? 0 : w * 0.52 - previewRadius - w / 2
    const y = stacked.matches ? Math.min(h * 0.285, w * 0.68) - previewRadius - h / 2 : 0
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
    if (preview || stopAnimation || placeView.active()) return
    const { latitude, longitude } = camera.positionCartographic
    onPosition(formatCoordinates(CesiumMath.toDegrees(latitude), CesiumMath.toDegrees(longitude)))
  }
  function compose(animate: boolean) {
    act?.('interrupted')
    station.release()
    placeView.release()
    placeModel.clear()
    places.show('none')
    stranded = false
    stopAnimation?.()
    stopAnimation = undefined
    controls.enableInputs = false
    countries.setActive(false)
    const { clientWidth: w, clientHeight: h } = container
    if (!w || !h) return
    const previewRadius = stacked.matches
      ? Math.min(w * 0.71, h * 0.46)
      : Math.min(w * 0.49, h * 0.73)
    const shared = preview ? undefined : target
    target = undefined
    const targetRadius = shared?.altitude
      ? radiusAt(shared.altitude * 1000)
      : preview
        ? previewRadius
        : wholeGlobe()
    // A followed satellite keeps moving during the flight, so its end is looked up every frame.
    const moving = !preview && !shared && Boolean(onRelease || closeUp)
    let end = (moving && orbit.position()) || {
      longitude: shared?.longitude ?? (preview ? (stacked.matches ? 12 : -13) : 28),
      latitude: shared?.latitude ?? (preview ? (stacked.matches ? 60 : 39) : 27),
    }
    const chase = moving && Boolean(orbit.position())
    const start = camera.positionCartographic
    const deltaLon = CesiumMath.toDegrees(
      CesiumMath.negativePiToPi(start.longitude - CesiumMath.toRadians(end.longitude)),
    )
    const deltaLat = CesiumMath.toDegrees(start.latitude) - end.latitude
    const fromHeading = CesiumMath.negativePiToPi(camera.heading)
    const fromPitch = camera.pitch
    const fromCover = cover
    const fromRadius = radiusAt(start.height)
    const startTime = performance.now()
    const duration = animate && !motion.matches ? flightTime : 0
    // Update the projection and atmospheric glow before the same Cesium render.
    function draw() {
      const now = performance.now()
      const t = duration ? CesiumMath.clamp((now - startTime) / duration, 0, 1) : 1
      const eased = ease(t)
      if (chase) end = orbit.position() ?? end
      cover = CesiumMath.lerp(fromCover, preview ? 1 : 0, eased)
      const pixels = CesiumMath.lerp(fromRadius, targetRadius, eased)
      layout(pixels, previewRadius)
      updateSun()
      camera.setView({
        destination: Cartesian3.fromDegrees(
          end.longitude + deltaLon * (1 - eased),
          end.latitude + deltaLat * (1 - eased),
          heightAt(pixels),
        ),
        orientation: {
          heading: fromHeading * (1 - eased),
          pitch: CesiumMath.lerp(fromPitch, -CesiumMath.PI_OVER_TWO, eased),
          roll: 0,
        },
      })
      scene.requestRender()
      if (t === 1) {
        stopAnimation?.()
        stopAnimation = undefined
        controls.enableInputs = !preview
        countries.setActive(!preview)
        showPlaceDetail()
        if (!preview) places.show('all')
        report()
        visitPlace()
        if (!preview && onPlace && revealed && !place) stopWarming ??= warmTiles(scene)
      }
    }
    if (duration) stopAnimation = scene.preUpdate.addEventListener(draw)
    draw()
  }
  // One action of a sequence at a time. Calling `act` ends it. Everything runs on frames, so a
  // hidden tab waits and no timer outlives the action.
  let act: ((outcome: Outcome) => void) | undefined
  /** The user, or anything else that needs the camera, ends a sequence. */
  function interrupt() {
    if (!act) return
    act('interrupted')
    station.interrupt()
  }
  function perform(action: CameraAction) {
    act?.('interrupted')
    // A new sequence starts from the whole globe with a cut.
    if (action.kind === 'travel' && station.active()) {
      target = orbit.position()
      compose(false)
    }
    return new Promise<Outcome>((resolve) => {
      const end = (outcome: Outcome) => {
        if (act !== end) return
        act = closeUp = undefined
        stop()
        countries.setActive(preview === false && !station.active())
        resolve(outcome)
      }
      act = end
      countries.setActive(false)
      const started = performance.now()
      const frame =
        action.kind === 'travel'
          ? travel(action, end)
          : () => {
              if (action.kind === 'approach') {
                if (!station.active() && !orbit.position()) end('lost')
              } else if (!station.active()) end('lost')
              // The station is already turned. Only the time passes.
              else if (motion.matches && performance.now() - started > action.move) end('done')
            }
      const stop = scene.preUpdate.addEventListener(() => {
        scene.requestRender()
        frame()
      })
      if (action.kind === 'approach')
        closeUp = {
          onModel: (status) => {
            if (status !== 'failed' || !act) return
            act('lost')
            // There is nothing to see down there, so go back above it.
            target = orbit.position()
            compose(false)
          },
          onWait: () => {},
          // Also after the circle that follows, which uses the same listeners.
          onArrive: () => act?.('done'),
        }
      else if (action.kind === 'circle' && !motion.matches) station.circle(action.move)
      scene.requestRender()
    })
  }
  /** Moves above a point on Earth, or above the satellite, which it then follows. */
  function travel(
    { to, altitude, move, hold }: Extract<CameraAction, { kind: 'travel' }>,
    end: (outcome: Outcome) => void,
  ) {
    let start: { time: number; latitude: number; longitude: number; pixels: number } | undefined
    if (satellite) station.prepare()
    return () => {
      // The entrance from the menu comes first.
      if (stopAnimation || !revealed) return
      const at = to === 'satellite' ? orbit.position() : to
      if (!at) return end('lost')
      if (!start) {
        const { latitude, longitude, height } = camera.positionCartographic
        start = {
          time: performance.now(),
          latitude: CesiumMath.toDegrees(latitude),
          longitude: CesiumMath.toDegrees(longitude),
          pixels: radiusAt(height),
        }
      }
      const elapsed = performance.now() - start.time
      const left = 1 - ease(motion.matches ? 1 : Math.min(1, elapsed / move))
      const pixels = altitude ? radiusAt(altitude * 1000) : wholeGlobe()
      camera.setView({
        destination: Cartesian3.fromDegrees(
          at.longitude + wrapDegrees(start.longitude - at.longitude) * left,
          at.latitude + (start.latitude - at.latitude) * left,
          heightAt(CesiumMath.lerp(pixels, start.pixels, left)),
        ),
      })
      if (elapsed > move + hold) end('done')
    }
  }

  // Cesium's moveEnd can stay silent when nothing else redraws the scene, such as while time is
  // paused. Report once the camera has rested for a few frames instead.
  const lastSeen = Cartesian3.clone(camera.positionWC)
  let restingFrames = Infinity
  const stopReporting = scene.preUpdate.addEventListener(() => {
    if (!Cartesian3.equals(camera.positionWC, lastSeen)) {
      Cartesian3.clone(camera.positionWC, lastSeen)
      restingFrames = 0
    } else if (++restingFrames === 5) report()
  })

  // Following keeps the camera above the satellite at the height the user chose. Set while on.
  let onRelease: (() => void) | undefined
  let followedAt: { latitude: number; longitude: number } | undefined
  /** What is left of the distance to the satellite when following started or time jumped. */
  let offset: { latitude: number; longitude: number; start: number } | undefined
  function follow() {
    if (station.active()) return
    const at = (onRelease || closeUp) && !preview && !stopAnimation ? orbit.position() : undefined
    if (!at) {
      followedAt = undefined
      return
    }
    const { latitude, longitude, height } = camera.positionCartographic
    const from = {
      latitude: CesiumMath.toDegrees(latitude),
      longitude: CesiumMath.toDegrees(longitude),
    }
    const jumped =
      !followedAt ||
      Math.abs(at.latitude - followedAt.latitude) > jump ||
      Math.abs(wrapDegrees(at.longitude - followedAt.longitude)) > jump
    const apart = Math.hypot(
      from.latitude - at.latitude,
      wrapDegrees(from.longitude - at.longitude),
    )
    if (jumped)
      offset =
        motion.matches || apart < 0.05
          ? undefined
          : {
              latitude: from.latitude - at.latitude,
              longitude: wrapDegrees(from.longitude - at.longitude),
              start: performance.now(),
            }
    followedAt = at
    let left = 0
    if (offset) {
      left = 1 - ease(Math.min(1, (performance.now() - offset.start) / flightTime))
      if (left === 0) offset = undefined
    }
    if (closeUp && satellite && revealed && !offset) {
      countries.setActive(false)
      station.enter(satellite, closeUp)
      return
    }
    const to = {
      latitude: at.latitude + (offset?.latitude ?? 0) * left,
      longitude: at.longitude + (offset?.longitude ?? 0) * left,
    }
    if (
      Math.abs(to.latitude - from.latitude) < 1e-6 &&
      Math.abs(wrapDegrees(to.longitude - from.longitude)) < 1e-6
    )
      return
    camera.setView({ destination: Cartesian3.fromDegrees(to.longitude, to.latitude, height) })
    scene.requestRender()
  }
  // After the orbit layer's own update, so both use the same position.
  const stopFollowing = scene.preUpdate.addEventListener(follow)
  /** Lands on the satellite when following starts during a flight or before the first frame. */
  function redirect() {
    if (
      preview === false &&
      (onRelease || closeUp) &&
      orbit.position() &&
      (stopAnimation || !revealed)
    )
      compose(revealed)
  }

  // Dragging takes the camera back. Scrolling, pinching and taps do not. A tap on the satellite
  // opens it. Its marker lets the pointer through, so dragging can start on top of it.
  const input = new AbortController()
  function isSatelliteAt(event: PointerEvent) {
    const { left, top } = widget.canvas.getBoundingClientRect()
    return !preview && !stopAnimation && orbit.isMarkerAt(event.clientX - left, event.clientY - top)
  }
  function placeAt(event: PointerEvent) {
    if (preview || stopAnimation) return
    const { left, top } = widget.canvas.getBoundingClientRect()
    return places.at(event.clientX - left, event.clientY - top)
  }
  let onPick: ((at: { latitude: number; longitude: number }) => void) | undefined
  function pick(event: PointerEvent) {
    if (!onPick || preview || stopAnimation) return
    const { left, top } = widget.canvas.getBoundingClientRect()
    const at = camera.pickEllipsoid(new Cartesian2(event.clientX - left, event.clientY - top))
    if (!at) return
    const { latitude, longitude } = scene.ellipsoid.cartesianToCartographic(at)
    onPick({
      latitude: CesiumMath.toDegrees(latitude),
      longitude: CesiumMath.toDegrees(longitude),
    })
  }
  let press: { x: number; y: number } | undefined
  // The same press or turn of the wheel then moves the camera.
  for (const type of ['pointerdown', 'wheel'] as const)
    widget.canvas.addEventListener(type, interrupt, { signal: input.signal, passive: true })
  widget.canvas.addEventListener(
    'pointerdown',
    (event) => {
      press = event.isPrimary ? { x: event.clientX, y: event.clientY } : undefined
    },
    { signal: input.signal },
  )
  widget.canvas.addEventListener(
    'pointermove',
    (event) => {
      const open = !event.buttons && Boolean(onSatellite) && isSatelliteAt(event)
      orbit.highlight(open)
      const under = event.buttons || event.pointerType === 'touch' ? undefined : placeAt(event)
      places.hint(under ?? null)
      widget.canvas.style.cursor = open || under ? 'pointer' : onPick ? 'crosshair' : ''
      if (!press || !event.buttons || !controls.enableInputs) return
      if (Math.hypot(event.clientX - press.x, event.clientY - press.y) < 5) return
      press = undefined
      if (closeUp) return
      const released = onRelease
      onRelease = offset = undefined
      released?.()
    },
    { signal: input.signal },
  )
  widget.canvas.addEventListener(
    'pointerup',
    (event) => {
      if (press && isSatelliteAt(event)) onSatellite?.()
      const under = press && placeAt(event)
      if (under) onPlace?.(under)
      if (press) pick(event)
      press = undefined
    },
    { signal: input.signal },
  )
  function resize() {
    const pixels = container.clientWidth * container.clientHeight
    const budget = (mobile.matches ? 2_000_000 : 4_200_000) * (quality === 'high' ? 1.6 : 1)
    const scale = Math.max(detailed ? 4 / 3 : 1, window.devicePixelRatio)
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
  function destroy() {
    signal.removeEventListener('abort', destroy)
    act?.('interrupted')
    stopAnimation?.()
    stopSun()
    stopFollowing()
    stopReporting()
    stopWarming?.()
    input.abort()
    countries.destroy()
    places.destroy()
    placeView.destroy()
    placeModel.destroy()
    orbit.destroy()
    observerMark.destroy()
    station.destroy()
    tiles.destroy()
    detail.destroy()
    observer.disconnect()
    container.classList.remove('rendered')
    widget.destroy()
    if (!surface.isDestroyed()) surface.destroy()
  }
  signal.addEventListener('abort', destroy)

  function setPreview(next: boolean) {
    if (preview === next) {
      if (stranded) compose(false)
      return
    }
    preview = next
    compose(revealed)
  }
  setPreview(startInMenu)
  widget.useDefaultRenderLoop = true
  try {
    const [[dayMap, nightMap, cloudMap], detail, water] = await Promise.all([
      globalMaps,
      firstDetail,
      firstWater,
    ])
    if (signal.aborted) return
    await Promise.all([
      upload({ dayMap, nightMap, cloudMap }),
      showDetail(detail),
      showWater(water),
    ])
  } catch (error) {
    if (!signal.aborted) destroy()
    throw error
  }
  if (signal.aborted) return
  return {
    /** Performs one camera action. Anything that takes the camera interrupts it. */
    perform,
    /** Ends the current action where it is and hands the camera to the user. */
    interrupt,
    /** Whether the camera is at the station. */
    isCloseUp: () => station.active(),
    reset() {
      interrupt()
      if (station.active()) station.reset()
      else if (placeView.active()) placeView.reset()
      else compose(false)
    },
    /** The explorer camera, or nothing while the menu or a transition is showing. */
    view(): EarthView | undefined {
      if (preview || stopAnimation || placeView.active()) return
      const { latitude, longitude, height } = camera.positionCartographic
      return {
        latitude: CesiumMath.toDegrees(latitude),
        longitude: CesiumMath.toDegrees(longitude),
        altitude: height / 1000,
      }
    },
    /** Frames the next entrance to the explorer on a view, or moves there now. */
    goTo(view: Aim) {
      target = view
      if (preview === false) compose(revealed)
    },
    /** Marks the place of observation, or nothing. */
    showObserver(at: { latitude: number; longitude: number } | null) {
      observerMark.show(at)
    },
    /** Shows a satellite with its orbit and ground track. `fast` keeps only the orbit. */
    showSatellite(elements: Elements | null, fast: boolean) {
      if (elements) prepareLighting()
      satellite = elements
      if (!elements && station.active()) {
        station.release()
        stranded = true
      }
      orbit.show(elements, fast)
      redirect()
    },
    /**
     * Keeps the camera above the satellite until the user drags the globe, which calls `released`.
     * Pass nothing to stop.
     */
    follow(released?: () => void) {
      onRelease = released
      if (!released) offset = undefined
      redirect()
    },
    /**
     * Flies down to the station's 3D model once the satellite is known, or back up when passed
     * nothing.
     */
    showCloseUp(events: StationEvents | null) {
      closeUp = events ?? undefined
      if (events) redirect()
      else if (station.active()) station.leave(heightAt(wholeGlobe()))
      scene.requestRender()
    },
    /** Marks a part of the station and turns to it. */
    selectPart(part: PartId | null) {
      station.selectPart(part)
    },
    /** Points out a part without moving the camera. */
    hintPart(part: PartId | null) {
      station.hintPart(part)
    },
    /** Calls back when the satellite's marker is clicked or tapped. */
    onSatellite(listener?: () => void) {
      onSatellite = listener
      if (listener) return
      orbit.highlight(false)
      widget.canvas.style.cursor = ''
    },
    /** Calls back with the spot on Earth that is clicked or tapped. */
    onPick(listener?: (at: { latitude: number; longitude: number }) => void) {
      onPick = listener
      if (!listener) widget.canvas.style.cursor = ''
    },
    /** Which of the satellite's lines to draw. The ground track includes its clock times. */
    showLines(shown: { orbit: boolean; track: boolean }) {
      orbit.setLines(shown)
    },
    /** Marks places on the globe. `opened` is called when one is clicked or tapped. */
    markPlaces(marks: readonly PlaceMark[], opened?: (id: string) => void) {
      places.set(marks)
      onPlace = opened
      if (marks.some(({ modelView }) => modelView)) prepareLighting()
      if (!marks.length) widget.canvas.style.cursor = ''
    },
    /** Points out a place without moving the camera. */
    hintPlace(id: string | null) {
      places.hint(id)
    },
    /** Flies to a place, or back up above it when passed nothing. */
    showPlace(next: PlaceMark | null) {
      const last = place
      place = next ?? undefined
      if (next) return visitPlace()
      if (!last || !placeView.active()) return
      target = { ...last, altitude: heightAt(wholeGlobe()) / 1000 }
      compose(true)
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
      interrupt()
      if (station.active()) {
        station.zoom(inward ? 0.7 : 1 / 0.7)
        return
      }
      if (placeView.active()) {
        placeView.zoom(inward ? 0.7 : 1 / 0.7)
        return
      }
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
    /** Shows the menu or the explorer. The first call also lets Earth appear. */
    setPreview(next: boolean) {
      setPreview(next)
      framed = true
      scene.requestRender()
    },
  }
}
export type Globe = NonNullable<Awaited<ReturnType<typeof createGlobe>>>
