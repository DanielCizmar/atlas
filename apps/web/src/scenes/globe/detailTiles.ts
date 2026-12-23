import * as Cesium from 'cesium'
import { Cartesian2, PixelFormat, type Material, type Scene } from 'cesium'
import { sunDirection } from '../../domain/astronomy/sun'
import {
  cityLight,
  cloudCover,
  gridPosition,
  imageryDay,
  tileDirection,
  tilesAround,
  tileSpan,
} from '../../domain/tiles/grid'

const service = 'https://gibs.earthdata.nasa.gov/wmts/epsg4326/best'
const size = 512
/** Degrees around the station to load. The horizon is about 20 degrees away. */
const reach = 17
/** Window of tiles kept on the GPU, in degrees. */
const windowWidth = 72
const windowHeight = 36
const parallel = 8
const fadeTime = 500

// Cesium exports its texture class but leaves it out of the type definitions.
interface Texture {
  copyFrom(options: {
    xOffset?: number
    yOffset?: number
    source: { width: number; height: number; arrayBufferView: Uint8Array }
  }): void
}
const { Texture, Sampler, TextureWrap, ContextLimits } = Cesium as unknown as {
  Texture: new (options: object) => Texture
  Sampler: new (options: object) => object
  TextureWrap: { REPEAT: number }
  ContextLimits: { maximumTextureSize: number }
}

interface Layer {
  url: (x: number, y: number) => string
  convert: (red: number, green: number, blue: number) => number
  /** Skips tiles that would not be seen, from the sine of the Sun's elevation there. */
  needed: (sun: number) => boolean
  slots: ({ key: string; state: 'loading' | 'ready' | 'failed'; since: number } | undefined)[]
  texture?: Texture
}

/**
 * Keeps sharp clouds and city lights around the station. Each layer is one texture that wraps
 * around: a tile always lands on its column and row modulo the window, so moving the window
 * replaces only the tiles that fell out of it. A small mask fades tiles in and hides missing ones.
 */
export function createDetailTiles(
  scene: Scene,
  surface: Material,
  now: () => number,
  small: () => boolean,
) {
  let day = ''
  const layers: Layer[] = [
    {
      url: (x, y) =>
        `${service}/VIIRS_NOAA20_CorrectedReflectance_TrueColor/default/${day}/250m/${level}/${y}/${x}.jpeg`,
      convert: cloudCover,
      needed: () => true,
      slots: [],
    },
    {
      url: (x, y) => `${service}/VIIRS_CityLights_2012/default/500m/${level}/${y}/${x}.jpeg`,
      convert: cityLight,
      needed: (sun) => sun < 0.2,
      slots: [],
    },
  ]
  let level = 0
  let columns = 0
  let rows = 0
  let mask: Texture | undefined
  let maskData = new Uint8Array(0)
  let place: (() => { latitude: number; longitude: number } | undefined) | undefined
  let abort = new AbortController()
  let queue: { layer: Layer; x: number; y: number; slot: number }[] = []
  let running = 0
  const uploads: (() => void)[] = []
  let planned = ''
  let wanted: [Layer, number, string][] = []
  let fading = false

  const reader = new OffscreenCanvas(size, size).getContext('2d', { willReadFrequently: true })

  function texture(width: number, height: number, pixelFormat: PixelFormat) {
    return new Texture({
      context: (scene as unknown as { context: object }).context,
      width,
      height,
      pixelFormat,
      flipY: false,
      sampler: new Sampler({ wrapS: TextureWrap.REPEAT, wrapT: TextureWrap.REPEAT }),
    })
  }

  /** Allocates the textures on the first visit. They stay for the next one. */
  function allocate() {
    if (mask) return
    level = small() || ContextLimits.maximumTextureSize < 8192 ? 5 : 6
    columns = windowWidth / tileSpan(level)
    rows = windowHeight / tileSpan(level)
    maskData = new Uint8Array(columns * rows * 2)
    mask = texture(columns, rows, PixelFormat.RG)
    mask.copyFrom({ source: { width: columns, height: rows, arrayBufferView: maskData } })
    for (const layer of layers)
      layer.texture = texture(columns * size, rows * size, PixelFormat.RED)
    Object.assign(surface.uniforms, {
      cloudTiles: layers[0]!.texture,
      lightTiles: layers[1]!.texture,
      tileMask: mask,
      tileSpan: tileSpan(level),
      tileWindow: new Cartesian2(columns, rows),
      hasTiles: true,
    })
  }

  const slotOf = (x: number, y: number) => (y % rows) * columns + (x % columns)

  /** Chooses the tiles around the station and forgets those that left the window. */
  function plan(at: { latitude: number; longitude: number }) {
    const utc = now()
    const nextDay = imageryDay(utc, Date.now())
    if (nextDay !== day) {
      day = nextDay
      layers[0]!.slots = []
    }
    const sun = sunDirection(utc)
    const middle = gridPosition(at.latitude, at.longitude, level)
    const total = 360 / tileSpan(level)
    const tiles = tilesAround(at.latitude, at.longitude, level, reach).filter(({ x, y }) => {
      const across = ((x + 0.5 - middle.x + total * 1.5) % total) - total / 2
      return Math.abs(across) < columns / 2 - 0.5 && Math.abs(y + 0.5 - middle.y) < rows / 2 - 0.5
    })
    queue = []
    wanted = []
    for (const { x, y } of tiles) {
      const [a, b, c] = tileDirection({ x, y }, level)
      const elevation = a * sun[0] + b * sun[1] + c * sun[2]
      const slot = slotOf(x, y)
      for (const layer of layers) {
        if (!layer.needed(elevation)) continue
        const key = `${layer === layers[0] ? day : ''}/${x}/${y}`
        wanted.push([layer, slot, key])
        if (layer.slots[slot]?.key !== key) queue.push({ layer, x, y, slot })
      }
    }
    for (const layer of layers) {
      const keep = new Set(wanted.filter(([of]) => of === layer).map(([, , key]) => key))
      layer.slots.forEach((slot, i) => {
        if (slot && !keep.has(slot.key)) layer.slots[i] = undefined
      })
    }
    surface.uniforms.tileCentre = new Cartesian2(middle.x, middle.y)
    fading = true
  }

  function next() {
    while (running < parallel && queue.length) {
      const { layer, x, y, slot } = queue.shift()!
      const entry: NonNullable<Layer['slots'][number]> = {
        key: `${layer === layers[0] ? day : ''}/${x}/${y}`,
        state: 'loading',
        since: 0,
      }
      layer.slots[slot] = entry
      running++
      const { signal } = abort
      load(layer.url(x, y), signal)
        .then((image) => {
          uploads.push(() => {
            if (layer.slots[slot] === entry && reader) {
              reader.drawImage(image, 0, 0, size, size)
              const pixels = reader.getImageData(0, 0, size, size).data
              const values = new Uint8Array(size * size)
              for (let i = 0; i < values.length; i++)
                values[i] = layer.convert(pixels[i * 4]!, pixels[i * 4 + 1]!, pixels[i * 4 + 2]!)
              layer.texture!.copyFrom({
                xOffset: (x % columns) * size,
                yOffset: (y % rows) * size,
                source: { width: size, height: size, arrayBufferView: values },
              })
              entry.state = 'ready'
              entry.since = performance.now()
              fading = true
            }
            image.close()
          })
        })
        .catch(() => {
          // Aborted tiles load again on the next visit. Failed ones keep the global map.
          if (signal.aborted) {
            if (layer.slots[slot] === entry) layer.slots[slot] = undefined
          } else entry.state = 'failed'
        })
        .finally(() => {
          running--
          next()
          scene.requestRender()
        })
    }
  }

  /** Each mask value sits on a tile corner and is as strong as the weakest tile around it. */
  function drawMask() {
    const time = performance.now()
    fading = false
    layers.forEach((layer, channel) => {
      const strength = (x: number, y: number) => {
        const slot = layer.slots[((y + rows) % rows) * columns + ((x + columns) % columns)]
        if (slot?.state !== 'ready') return 0
        const t = Math.min(1, (time - slot.since) / fadeTime)
        if (t < 1) fading = true
        return t
      }
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < columns; x++)
          maskData[(y * columns + x) * 2 + channel] =
            255 *
            Math.min(strength(x, y), strength(x - 1, y), strength(x, y - 1), strength(x - 1, y - 1))
    })
    mask!.copyFrom({ source: { width: columns, height: rows, arrayBufferView: maskData } })
  }

  const stopUpdates = scene.preUpdate.addEventListener(() => {
    const at = place?.()
    if (!at) return
    const { x, y } = gridPosition(at.latitude, at.longitude, level)
    // Half a tile of movement or a few minutes of the clock change what is needed.
    const key = `${Math.round(x * 2)}/${Math.round(y * 2)}/${Math.floor(now() / 300_000)}`
    if (key !== planned) {
      planned = key
      plan(at)
      next()
    }
    uploads.shift()?.()
    if (uploads.length || fading) scene.requestRender()
    if (fading) drawMask()
  })

  return {
    /** Loads tiles around a moving place until passed nothing. */
    show(next?: typeof place) {
      if (next && reader) {
        allocate()
        abort = new AbortController()
      } else abort.abort()
      place = reader ? next : undefined
      planned = ''
      queue = []
      wanted = []
    },
    /** How many of the tiles in view have loaded or failed, from 0 to 1. */
    progress() {
      if (!reader) return 1
      if (!planned) return 0
      const settled = wanted.filter(([layer, slot, key]) => {
        const entry = layer.slots[slot]
        return entry?.key === key && entry.state !== 'loading'
      })
      return wanted.length ? settled.length / wanted.length : 1
    },
    destroy() {
      abort.abort()
      stopUpdates()
    },
  }
}

async function load(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return createImageBitmap(await response.blob())
}
