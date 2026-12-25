import {
  Cartesian2,
  Cartesian3,
  Cartesian4,
  Axis,
  DirectionalLight,
  HeadingPitchRange,
  Math as CesiumMath,
  Matrix4,
  Model,
  type Scene,
} from 'cesium'
import { sunDirection } from '../../domain/astronomy/sun'
import { freeMiddle } from '../../domain/framing/closeUp'
import type { Elements } from '../../domain/orbit/elements'
import { stateAt } from '../../domain/orbit/orbit'
import { stationParts, type PartId } from './stationParts'

export type ModelStatus = 'loading' | 'ready' | 'failed'

export interface StationEvents {
  onModel: (status: ModelStatus) => void
  /** Without it the parts have no dots. */
  onPart?: (part: PartId) => void
  /** How much is ready, from 0 to 1, while the camera waits to fly. Null once it leaves. */
  onWait: (progress: number | null) => void
  /** The camera has arrived at the station or finished a turn. */
  onArrive?: () => void
}

const flightTime = 2800
const turnTime = 1400
/** The flight down waits for most of the view to load, but no longer than this. */
const longestWait = 5000
const enoughLoaded = 0.75
/** Dots closer together than this, in pixels, would be hard to tell apart or tap. */
const dotSpacing = 22
const ease = (t: number) => t * t * t * (10 + t * (-15 + 6 * t))
const clamp = (v: number) => Math.min(1, Math.max(0, v))

/** Seen from behind and above, with Earth's horizon in the upper half of the picture. */
const restingHeading = CesiumMath.toRadians(128)
const restingPitch = CesiumMath.toRadians(-24)
/** Straight down has no heading, so stop just short of it. */
const straightDown = CesiumMath.toRadians(-89.9)
/** Closer than this, in metres, the model takes over from the marker and the orbit lines. */
const closeRange = 30_000
const earthRadius = 6_371_000

interface Pose {
  heading: number
  pitch: number
  range: number
}

/** Shows the station's 3D model and turns the camera around it. The globe owns the way there. */
export function createStationView(
  container: HTMLElement,
  scene: Scene,
  now: () => number,
  options: {
    small: () => boolean
    reducedMotion: () => boolean
    /** Pixels per radian at the middle of the picture. */
    focalLength: () => number
    /** The camera is on its way to the station, or no longer near it. */
    onActive: (active: boolean) => void
    /** How much of the surface around the station has loaded, from 0 to 1. */
    progress: () => number
    /** Hides the marker and lines once the model is large enough to see. */
    onClose: (close: boolean) => void
    /** The camera is back above the station, at the height that `leave` asked for. */
    onLeft: () => void
    /** The position is no longer known. */
    onLost: () => void
  },
) {
  const { camera } = scene
  const controls = scene.screenSpaceCameraController
  const overlay = document.createElement('div')
  overlay.className = 'station-overlay'
  overlay.hidden = true
  container.append(overlay)

  let elements: Elements | undefined
  let events: StationEvents | undefined
  let model: Model | undefined
  let loading = false
  let destroyed = false
  let flight:
    { from: Pose; to: Pose; start: number; duration: number; leaving: boolean } | undefined
  let waitingSince: number | undefined
  let drawnFrames = 0
  let close = false
  let drawn = NaN
  /** How much the camera aims past the station, from 0 to 1. Kept when a flight is interrupted. */
  let shift = 1
  const placed = new Cartesian3()
  let selected: PartId | null = null
  let limits: [number, number] | undefined
  const ambient = Array.from({ length: 9 }, () => new Cartesian3())
  const frame = new Matrix4()
  let north = 0

  const dots = (Object.keys(stationParts) as PartId[]).map((id) => {
    const element = document.createElement('button')
    element.type = 'button'
    // The panel offers the same parts to keyboards and screen readers.
    element.tabIndex = -1
    element.className = 'part'
    element.dataset.part = id
    element.addEventListener('click', () => events?.onPart?.(id))
    overlay.append(element)
    return { id, element, at: new Cartesian3(...stationParts[id].at) }
  })

  /** Forward, port and zenith axes at the station, as the station itself is oriented. */
  function locate(utc: number) {
    const state = elements && stateAt(elements, utc)
    if (!state) return false
    const position = Cartesian3.multiplyByScalar(
      new Cartesian3(...state.position),
      1000,
      new Cartesian3(),
    )
    const up = Cartesian3.normalize(position, new Cartesian3())
    const port = Cartesian3.cross(up, new Cartesian3(...state.velocity), new Cartesian3())
    Cartesian3.normalize(port, port)
    const forward = Cartesian3.cross(port, up, new Cartesian3())
    const column = (v: Cartesian3) => Cartesian4.fromElements(v.x, v.y, v.z, 0)
    Matrix4.setColumn(frame, 0, column(forward), frame)
    Matrix4.setColumn(frame, 1, column(port), frame)
    Matrix4.setColumn(frame, 2, column(up), frame)
    Matrix4.setColumn(frame, 3, new Cartesian4(position.x, position.y, position.z, 1), frame)
    // Heading 0 looks to port. This one has north at the top, as in the view of the whole globe.
    north = Math.atan2(forward.z, port.z)

    const sun = new Cartesian3(...sunDirection(utc))
    const along = Cartesian3.dot(position, sun)
    const aside = Math.sqrt(Math.max(0, Cartesian3.magnitudeSquared(position) - along * along))
    // Earth's shadow is close to a cylinder at this height. The edge takes a few seconds to cross.
    const lit = along > 0 ? 1 : clamp((aside - earthRadius) / 40_000)
    scene.light = new DirectionalLight({
      direction: Cartesian3.negate(sun, sun),
      intensity: 2.6 * lit,
    })
    // Light from the day side of Earth, and enough at night to make out the shape.
    const day = clamp(along / Cartesian3.magnitude(position) + 0.2)
    Cartesian3.fromElements(0.2 + 0.3 * day, 0.25 + 0.35 * day, 0.34 + 0.42 * day, ambient[0])
    if (model) {
      model.modelMatrix = frame
      model.imageBasedLighting.sphericalHarmonicCoefficients = ambient
    }
    return true
  }

  const pose = (): Pose => {
    const { x, y, z } = camera.position
    const range = Math.hypot(x, y, z)
    return { heading: Math.atan2(-x, -y), pitch: -Math.asin(z / range), range }
  }
  /** Aims a little past the station, which moves it clear of the panels. */
  function look({ heading, pitch, range }: Pose, aside = 1) {
    shift = aside
    camera.lookAtTransform(frame, new HeadingPitchRange(heading, pitch, range))
    Cartesian3.clone(camera.position, placed)
    const { clientWidth: w, clientHeight: h } = container
    const phone = w <= 760 || h <= 520
    const { right, up } = phone ? freeMiddle(w, h) : { right: w * 0.07, up: h * 0.09 }
    camera.lookDown((aside * up) / options.focalLength())
    camera.lookLeft((aside * right) / options.focalLength())
  }

  /** Fits the 109 m span, which the angled view shortens a little. */
  function resting(): Pose {
    const { clientWidth: w, clientHeight: h } = container
    // Phones on their side show it between the text and the buttons.
    const share = h <= 520 ? 0.6 : 0.7
    const range = (100 * options.focalLength()) / (share * Math.min(w, h * 1.3))
    return { heading: restingHeading, pitch: restingPitch, range }
  }

  async function load() {
    if (model || loading) return
    loading = true
    events?.onModel('loading')
    try {
      const loaded = await Model.fromGltfAsync({
        url: `/models/${options.small() ? 'iss-small' : 'iss'}.glb`,
        modelMatrix: frame,
        upAxis: Axis.Y,
        forwardAxis: Axis.X,
        environmentMapOptions: { enabled: false },
      })
      if (destroyed) return loaded.destroy()
      model = scene.primitives.add(loaded) as Model
      // Drawn while the camera still waits, although too small to see. Its shaders compile then
      // instead of in the middle of the flight.
      model.show = Boolean(elements)
      drawnFrames = 0
      model.imageBasedLighting.sphericalHarmonicCoefficients = ambient
      model.readyEvent.addEventListener(() => events?.onModel('ready'))
      model.errorEvent.addEventListener((error: unknown) => {
        console.warn(error)
        scene.primitives.remove(loaded)
        model = undefined
        events?.onModel('failed')
      })
      scene.requestRender()
    } catch (error) {
      console.warn(error)
      if (!destroyed) events?.onModel('failed')
    } finally {
      loading = false
    }
  }

  function setClose(next: boolean) {
    if (close === next) return
    close = next
    overlay.hidden = !next
    options.onClose(next)
  }

  /** Hands the camera back where it is. */
  function release() {
    if (!elements) return
    elements = flight = undefined
    drawn = NaN
    if (model) model.show = false
    options.onActive(false)
    stopWaiting()
    setClose(false)
    camera.lookAtTransform(Matrix4.IDENTITY)
    camera.constrainedAxis = undefined as unknown as Cartesian3
    if (limits) [controls.minimumZoomDistance, controls.maximumZoomDistance] = limits
    controls.enableInputs = true
  }

  function stopWaiting() {
    if (waitingSince === undefined) return
    waitingSince = undefined
    events?.onWait(null)
  }
  /** Holds the camera above the station while the view below it loads. */
  function wait() {
    if (waitingSince === undefined) return
    // The first frame with the model compiles its shaders, so wait until it is over.
    if (model?.ready) drawnFrames++
    const model3d = loading || (model && drawnFrames < 3) ? 0 : 1
    const progress = 0.25 * model3d + 0.75 * options.progress()
    if (progress >= enoughLoaded && model3d) stopWaiting()
    else if (performance.now() - waitingSince > longestWait) stopWaiting()
    else events?.onWait(Math.min(1, progress))
    if (flight) flight.start = performance.now()
  }

  function fly(from: Pose, to: Pose, duration: number, leaving = false) {
    controls.enableInputs = false
    flight = { from, to, start: performance.now(), duration, leaving }
    scene.requestRender()
  }

  function update() {
    if (!elements) return
    const utc = now()
    // Loading needs frames even while nothing moves.
    if (model && !model.ready) scene.requestRender()
    if (!flight && utc === drawn && Cartesian3.equals(camera.position, placed)) return
    if (!locate(utc)) {
      release()
      options.onLost()
      return
    }
    drawn = utc
    wait()
    if (flight) {
      const { from, to, start, duration, leaving } = flight
      const t =
        waitingSince !== undefined
          ? 0
          : options.reducedMotion()
            ? 1
            : clamp((performance.now() - start) / duration)
      const eased = ease(t)
      // Tilt only near the station, where the turn is easy to follow.
      const near = leaving
        ? ease(clamp(t / 0.6))
        : from.range > closeRange
          ? ease(clamp((t - 0.4) / 0.6))
          : eased
      const pose = {
        heading: from.heading + CesiumMath.negativePiToPi(to.heading - from.heading) * near,
        pitch: CesiumMath.lerp(from.pitch, to.pitch, near),
        // Equal steps look equal at every scale.
        range: from.range * (to.range / from.range) ** eased,
      }
      look(pose, leaving ? 1 - near : from.range > closeRange ? near : 1)
      if (t === 1) {
        flight = undefined
        if (leaving) {
          release()
          options.onLeft()
          return
        }
        controls.enableInputs = true
        // Picked while the camera was still on its way down.
        if (duration === flightTime && selected) turnTo(selected)
        events?.onArrive?.()
      }
    } else {
      look(pose(), shift)
    }
    setClose(Cartesian3.magnitude(camera.position) < closeRange)
    scene.requestRender()
  }
  const stopUpdates = scene.preUpdate.addEventListener(update)

  const world = new Cartesian3()
  const point = new Cartesian2()
  const stopPlacing = scene.postRender.addEventListener(() => {
    if (!close) return
    // Dots would crowd a distant station and point at nothing before the model is there.
    const show = events?.onPart && !flight && model?.ready && pose().range < 700
    const taken: Cartesian2[] = []
    // The selected part keeps its dot when others are too close.
    const order = [...dots].sort((a, b) => Number(b.id === selected) - Number(a.id === selected))
    for (const { element, at } of order) {
      let place = show
        ? scene.cartesianToCanvasCoordinates(Matrix4.multiplyByPoint(frame, at, world), point)
        : undefined
      if (place && taken.some((other) => Cartesian2.distance(other, place!) < dotSpacing))
        place = undefined
      if (place) taken.push(Cartesian2.clone(place))
      element.classList.toggle('visible', Boolean(place))
      if (place)
        element.style.transform = `translate(${place.x.toFixed(1)}px,${place.y.toFixed(1)}px)`
    }
  })

  /** Turns to a part, or back to the whole station. */
  function turnTo(part: PartId | null) {
    // Turns can be redirected. The flights to and from the station cannot.
    if (!elements || (flight && flight.duration === flightTime)) return
    if (!part) return fly(pose(), resting(), turnTime)
    const { view, distance } = stationParts[part]
    const [heading, pitch] = view.map(CesiumMath.toRadians) as [number, number]
    fly(pose(), { heading, pitch, range: resting().range * distance }, turnTime)
  }

  return {
    active: () => Boolean(elements),
    /** Flies down from straight above the station. */
    enter(next: Elements, listeners: StationEvents) {
      const height = camera.positionCartographic.height
      elements = next
      events = listeners
      if (!locate(now())) {
        elements = undefined
        return false
      }
      const altitude = scene.ellipsoid.cartesianToCartographic(
        Matrix4.getTranslation(frame, new Cartesian3()),
      ).height
      // Keeps the station upright when the user turns it past the top.
      camera.constrainedAxis = Cartesian3.UNIT_Z
      limits ??= [controls.minimumZoomDistance, controls.maximumZoomDistance]
      controls.minimumZoomDistance = 45
      controls.maximumZoomDistance = 2000
      if (model) model.show = true
      void load()
      if (model?.ready) listeners.onModel('ready')
      const from = { heading: north, pitch: straightDown, range: Math.max(1000, height - altitude) }
      options.onActive(true)
      waitingSince = performance.now()
      fly(from, resting(), flightTime)
      return true
    },
    /** Flies back up to a height above Earth in metres. */
    leave(height: number) {
      if (!elements) return
      stopWaiting()
      const from = pose()
      locate(now())
      const altitude = scene.ellipsoid.cartesianToCartographic(
        Matrix4.getTranslation(frame, new Cartesian3()),
      ).height
      fly(from, { heading: north, pitch: straightDown, range: height - altitude }, flightTime, true)
    },
    /** Loads the model ahead of a visit. */
    prepare: () => void load(),
    /** Moves slowly around the station. */
    circle(duration: number) {
      const { heading, range } = resting()
      fly(pose(), { heading: heading + 1.3, pitch: -0.14, range }, duration)
    },
    /**
     * Ends a flight where it is and hands over the camera. High above Earth that is the view of the
     * globe again, and closer the user turns around the station.
     */
    interrupt() {
      if (!elements || !flight) return
      stopWaiting()
      if (Cartesian3.magnitude(camera.position) > (limits?.[0] ?? 0)) return release()
      flight = undefined
      controls.enableInputs = true
    },
    release,
    reset() {
      turnTo(null)
    },
    zoom(factor: number) {
      if (!elements || flight) return
      const { minimumZoomDistance: min, maximumZoomDistance: max } = controls
      const { range, ...rest } = pose()
      look({ ...rest, range: Math.min(max, Math.max(min, range * factor)) }, shift)
      scene.requestRender()
    },
    /** Marks a part and turns the camera to where it can be seen, or to the whole station. */
    selectPart(part: PartId | null) {
      if (part === selected) return
      selected = part
      for (const { id, element } of dots) element.classList.toggle('selected', id === part)
      turnTo(part)
      scene.requestRender()
    },
    /** Points out a part without moving the camera. */
    hintPart(part: PartId | null) {
      for (const { id, element } of dots) element.classList.toggle('hinted', id === part)
    },
    destroy() {
      destroyed = true
      stopUpdates()
      stopPlacing()
      overlay.remove()
    },
  }
}
