import {
  Cartesian3,
  HeadingPitchRange,
  Math as CesiumMath,
  Matrix4,
  Transforms,
  type Scene,
} from 'cesium'
import { frameCloseUp, type Extent } from '../../domain/framing/closeUp'

export interface Spot {
  latitude: number
  longitude: number
}

/** Where the camera looks, in radians, and from how far away, in metres. */
interface Pose extends Spot {
  heading: number
  pitch: number
  range: number
  /** Height above the ground at which the camera aims, in metres. */
  aim: number
  /** How far right of and above the middle of the screen that point is, in fractions of `range`. */
  right: number
  up: number
}

const flightTime = 2600
const turnTime = 900
/** Low enough to see the horizon, high enough for 500 m imagery to stay sharp. */
const resting = {
  heading: 0,
  pitch: CesiumMath.toRadians(-40),
  range: 700_000,
  aim: 0,
  right: 0,
  up: 0,
}
/** Lower, to see the front of a model instead of its roof. */
const besideModel = { pitch: CesiumMath.toRadians(-22), range: 480_000 }
const farthest = 2_000_000
const nearest = 350_000
/** Models reach up to 160 km from their middle, and the camera has to stay outside. */
const nearestToModel = 240_000
const pitches = [CesiumMath.toRadians(-89.9), CesiumMath.toRadians(-14)] as const
const ease = (t: number) => t * t * t * (10 + t * (-15 + 6 * t))
const clamp = CesiumMath.clamp

/** Flies the camera down to a place on Earth and turns it around that place. */
export function createPlaceView(scene: Scene, reducedMotion: () => boolean, onArrive: () => void) {
  const { camera, canvas } = scene
  const controls = scene.screenSpaceCameraController
  let current: Pose | undefined
  /** The view to return to. */
  let home: Pose | undefined
  let model: (Extent & { heading: number; reach?: number }) | undefined
  let flight: { from: Pose; to: Pose; start: number; duration: number } | undefined

  function look(pose: Pose) {
    current = pose
    camera.lookAtTransform(
      Transforms.eastNorthUpToFixedFrame(
        Cartesian3.fromDegrees(pose.longitude, pose.latitude, pose.aim),
      ),
      new HeadingPitchRange(pose.heading, pose.pitch, pose.range),
    )
    camera.moveLeft(pose.right * pose.range)
    camera.moveDown(pose.up * pose.range)
    // The rest of the globe reads the camera in Earth's own frame.
    camera.lookAtTransform(Matrix4.IDENTITY)
    scene.requestRender()
  }

  /** The view to rest in at a place. It depends on the screen's current size. */
  function restAt({ latitude, longitude }: Spot): Pose {
    const place = { ...resting, latitude, longitude }
    if (!model) return place
    const { clientWidth: width, clientHeight: height } = canvas
    const focal = Math.max(width, height) / (2 * Math.tan(Math.PI / 6))
    const { pitch, range } = besideModel
    return {
      ...place,
      ...frameCloseUp(model, { width, height, focal }, pitch, range),
      heading: CesiumMath.toRadians(model.heading),
      pitch,
      aim: model.height / 2,
    }
  }

  function fly(from: Pose, to: Pose, duration: number) {
    flight = { from, to, start: performance.now(), duration: reducedMotion() ? 0 : duration }
    scene.requestRender()
  }

  const stopUpdates = scene.preUpdate.addEventListener(() => {
    if (!flight) return
    const { from, to, start, duration } = flight
    const t = duration ? clamp((performance.now() - start) / duration, 0, 1) : 1
    const eased = ease(t)
    // Travel first and tilt last. Near the ground, sideways movement would rush past.
    const travel = ease(clamp(t / 0.8, 0, 1))
    const tilt = duration === flightTime ? ease(clamp((t - 0.35) / 0.65, 0, 1)) : eased
    const east = CesiumMath.toDegrees(
      CesiumMath.negativePiToPi(CesiumMath.toRadians(to.longitude - from.longitude)),
    )
    // Between two distant places the camera rises to keep both in sight.
    const apart = CesiumMath.toRadians(Math.hypot(east, to.latitude - from.latitude)) * 6_371_000
    const climb = clamp(apart - from.range, 0, 9_000_000)
    look({
      latitude: CesiumMath.lerp(from.latitude, to.latitude, travel),
      longitude: from.longitude + east * travel,
      heading: from.heading + CesiumMath.negativePiToPi(to.heading - from.heading) * tilt,
      pitch: CesiumMath.lerp(from.pitch, to.pitch, tilt),
      range: from.range * (to.range / from.range) ** eased + climb * 4 * eased * (1 - eased),
      aim: CesiumMath.lerp(from.aim, to.aim, tilt),
      right: CesiumMath.lerp(from.right, to.right, tilt),
      up: CesiumMath.lerp(from.up, to.up, tilt),
    })
    if (t < 1) return
    flight = undefined
    onArrive()
  })

  function turn(change: { heading?: number; pitch?: number; factor?: number }) {
    if (!current || !home || flight) return
    const reach = CesiumMath.toRadians(model?.reach ?? Infinity)
    look({
      ...current,
      heading: clamp(
        current.heading + (change.heading ?? 0),
        home.heading - reach,
        home.heading + reach,
      ),
      pitch: clamp(current.pitch + (change.pitch ?? 0), ...pitches),
      range: clamp(
        current.range * (change.factor ?? 1),
        model ? nearestToModel : nearest,
        farthest,
      ),
    })
  }

  function reset() {
    if (!current || !home || flight) return
    home = restAt(home)
    fly(current, home, turnTime)
  }

  // Cesium's own controls would slide the globe away from the place.
  const input = new AbortController()
  const { signal } = input
  const pointers = new Map<number, { x: number; y: number }>()
  const spread = () => {
    const [a, b] = [...pointers.values()]
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
  }
  canvas.addEventListener(
    'pointerdown',
    (event) => {
      if (!current) return
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
      canvas.setPointerCapture(event.pointerId)
    },
    { signal },
  )
  canvas.addEventListener(
    'pointermove',
    (event) => {
      const last = pointers.get(event.pointerId)
      if (!last || !current) return
      const before = spread()
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
      const after = spread()
      if (before && after) turn({ factor: before / after })
      else
        turn({
          heading: (event.clientX - last.x) * 0.005,
          pitch: -(event.clientY - last.y) * 0.004,
        })
    },
    { signal },
  )
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    canvas.addEventListener(type, (event) => pointers.delete(event.pointerId), { signal })
  canvas.addEventListener(
    'wheel',
    (event) => {
      if (!current) return
      event.preventDefault()
      const lines = event.deltaMode === WheelEvent.DOM_DELTA_LINE
      turn({ factor: Math.exp(clamp(event.deltaY * (lines ? 33 : 1), -300, 300) * 0.001) })
    },
    { signal, passive: false },
  )
  // The text moves to another side of the model when a phone is turned.
  window.matchMedia('(orientation: portrait)').addEventListener(
    'change',
    () => {
      if (model) reset()
    },
    { signal },
  )

  return {
    active: () => Boolean(current),
    /**
     * Flies to a place from wherever the camera is. `beside` tells how large the model there is,
     * from which side to look at it and how far to turn from there, in degrees.
     */
    enter(place: Spot, beside?: typeof model) {
      controls.enableInputs = false
      const { latitude, longitude, height } = camera.positionCartographic
      const from = current ?? {
        latitude: CesiumMath.toDegrees(latitude),
        longitude: CesiumMath.toDegrees(longitude),
        heading: CesiumMath.negativePiToPi(camera.heading),
        pitch: pitches[0],
        range: height,
        aim: 0,
        right: 0,
        up: 0,
      }
      model = beside
      home = restAt(place)
      fly(from, home, flightTime)
    },
    /** Returns to the view that the flight ended with. */
    reset,
    zoom: (factor: number) => turn({ factor }),
    /** Hands the camera back where it is. */
    release() {
      current = flight = undefined
      pointers.clear()
    },
    destroy() {
      input.abort()
      stopUpdates()
    },
  }
}
