import {
  Axis,
  Cartesian3,
  DirectionalLight,
  Math as CesiumMath,
  Matrix4,
  Model,
  Transforms,
  type Scene,
} from 'cesium'
import { sunDirection } from '../../domain/astronomy/sun'

/**
 * Models are one unit in size with their base at zero. Landmarks would be invisible from this far,
 * so they stand this many metres large.
 */
const size = 130_000
/** Where the camera aims to have the whole model in the picture, in metres. */
export const modelMiddle = size * 0.4
const riseTime = 900
const sinkTime = 350
const ease = (t: number) => 1 - (1 - t) ** 3

/** Stands a greatly enlarged 3D model of a landmark on the globe. */
export function createPlaceModel(
  scene: Scene,
  now: () => number,
  reducedMotion: () => boolean,
  /** The model of a place can be seen, or no longer. */
  onVisible: (visible: boolean) => void,
) {
  const ambient = Array.from({ length: 9 }, () => new Cartesian3())
  const base = new Matrix4()
  const up = new Cartesian3()
  const nightLight = new Cartesian3()
  let model: Model | undefined
  /** The file that should be on show. Older downloads that finish later are dropped. */
  let wanted: string | undefined
  let allowed = false
  let drawnFrames = 0
  let grown = 0
  let last = 0

  function light() {
    const sun = new Cartesian3(...sunDirection(now()))
    const height = Cartesian3.dot(sun, up)
    const day = CesiumMath.clamp(height * 4 + 0.3, 0, 1)
    const daylight = height * 8 + 0.2
    // After dark a faint light from above and the south-west keeps the shape readable.
    scene.light = new DirectionalLight({
      direction: daylight > 0 ? Cartesian3.negate(sun, sun) : nightLight,
      intensity: daylight > 0 ? 1.9 * Math.min(1, daylight) : 0.7 * Math.min(1, -daylight),
    })
    // Skylight by day, and enough at night to make out the shape.
    Cartesian3.fromElements(0.2 + 0.4 * day, 0.25 + 0.39 * day, 0.35 + 0.35 * day, ambient[0])
    model!.imageBasedLighting.sphericalHarmonicCoefficients = ambient
  }

  function remove() {
    if (!model) return
    scene.primitives.remove(model)
    model = undefined
    grown = 0
    onVisible(false)
  }

  const stopUpdates = scene.preUpdate.addEventListener(() => {
    const time = performance.now()
    const step = time - last
    last = time
    if (!model) return
    // Loading needs frames even while nothing moves.
    if (!model.ready) return scene.requestRender()
    const rising = Boolean(wanted) && allowed
    model.show = rising || grown > 0
    if (!model.show) return
    light()
    // Its shaders compile in the first frames, so it grows only after those.
    if (rising && drawnFrames++ < 3) {
      Matrix4.multiplyByUniformScale(base, 1, model.modelMatrix)
      return scene.requestRender()
    }
    const before = grown
    const change = reducedMotion() ? 1 : step / (rising ? riseTime : sinkTime)
    grown = CesiumMath.clamp(grown + (rising ? change : -change), 0, 1)
    if (grown === before) return
    if (!before) onVisible(true)
    if (!grown) return remove()
    Matrix4.multiplyByUniformScale(base, Math.max(1, size * ease(grown)), model.modelMatrix)
    scene.requestRender()
  })

  return {
    /** Loads a model to stand at a place. It appears once `rise` allows it. */
    async load(url: string, { latitude, longitude }: { latitude: number; longitude: number }) {
      if (wanted === url) return
      remove()
      wanted = url
      allowed = false
      drawnFrames = 0
      const at = Cartesian3.fromDegrees(longitude, latitude)
      try {
        const loaded = await Model.fromGltfAsync({
          url,
          show: false,
          upAxis: Axis.Y,
          forwardAxis: Axis.X,
          environmentMapOptions: { enabled: false },
        })
        if (wanted !== url || scene.isDestroyed()) return loaded.destroy()
        Transforms.eastNorthUpToFixedFrame(at, undefined, base)
        scene.ellipsoid.geodeticSurfaceNormal(at, up)
        // East, north and down.
        Matrix4.multiplyByPointAsVector(base, new Cartesian3(0.55, 0.45, -0.7), nightLight)
        Cartesian3.normalize(nightLight, nightLight)
        model = scene.primitives.add(loaded) as Model
        model.errorEvent.addEventListener((error: unknown) => {
          console.warn(error)
          remove()
        })
        scene.requestRender()
      } catch (error) {
        // The photo and the text remain.
        console.warn(error)
        if (wanted === url) wanted = undefined
      }
    },
    /** Lets the model grow out of the ground, after the camera has arrived. */
    rise() {
      allowed = true
      scene.requestRender()
    },
    /** Sinks the model back into the ground. */
    clear() {
      wanted = undefined
      allowed = false
      if (!grown) remove()
      scene.requestRender()
    },
    destroy: stopUpdates,
  }
}
