import {
  Credit,
  GeographicTilingScheme,
  ImageryLayer,
  Rectangle,
  UrlTemplateImageryProvider,
  type Scene,
} from 'cesium'
import { tilesAround } from '../../domain/tiles/grid'

const url =
  'https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/BlueMarble_ShadedRelief_Bathymetry/default/500m/{z}/{y}/{x}.jpeg'

/** Allowed error in pixels. Lower values load sharper tiles. */
const sharpError = 1.5
const fastError = 5
/** Above this many simulated seconds per second, sharp tiles would pass before they can be seen. */
const fastClock = 10

/**
 * Streams NASA's 500 m Blue Marble for views close to Earth. The globe's material samples it and
 * falls back to the local map wherever a tile is missing.
 */
/** Tiles to fetch before the camera arrives: level and degrees around the station. */
const ahead = [
  [4, 24],
  [5, 14],
  [6, 6],
] as const

export function createSurfaceTiles(scene: Scene, now: () => number, small: () => boolean) {
  const { globe } = scene
  let layer: ImageryLayer | undefined
  const usualError = globe.maximumScreenSpaceError

  function create() {
    return new ImageryLayer(
      new UrlTemplateImageryProvider({
        url,
        // Tiles span 288 degrees divided by a power of two, so the grid runs past the map's edges.
        tilingScheme: new GeographicTilingScheme({
          rectangle: Rectangle.fromDegrees(-180, -198, 396, 90),
          numberOfLevelZeroTilesX: 2,
          numberOfLevelZeroTilesY: 1,
        }),
        rectangle: Rectangle.MAX_VALUE,
        tileWidth: 512,
        tileHeight: 512,
        maximumLevel: small() ? 6 : 7,
        credit: new Credit('<a href="https://earthdata.nasa.gov/gibs">NASA GIBS</a>', true),
      }),
    )
  }

  let expected = 0
  let settled = 0
  /** Fills the browser's cache with the tiles that Cesium will ask for on arrival. */
  function preload({ latitude, longitude }: { latitude: number; longitude: number }) {
    expected = settled = 0
    for (const [z, radius] of ahead)
      for (const { x, y } of tilesAround(latitude, longitude, z, radius)) {
        expected++
        fetch(url.replace('{z}', `${z}`).replace('{y}', `${y}`).replace('{x}', `${x}`))
          .then((response) => response.blob())
          .catch(() => {})
          .finally(() => settled++)
      }
  }

  let utc = NaN
  let time = NaN
  const stopUpdates = scene.preUpdate.addEventListener(() => {
    if (!layer) return
    const nextUtc = now()
    const nextTime = performance.now()
    const speed = Math.abs(nextUtc - utc) / (nextTime - time)
    utc = nextUtc
    time = nextTime
    globe.maximumScreenSpaceError =
      speed > fastClock ? fastError : small() ? usualError : sharpError
  })

  return {
    show(next: boolean, at?: { latitude: number; longitude: number }) {
      if (next === Boolean(layer)) return
      if (next) {
        if (at) preload(at)
        layer = create()
        globe.imageryLayers.add(layer)
      } else if (layer) {
        // Frees the tiles too. The browser keeps the downloads for three days.
        globe.imageryLayers.remove(layer, true)
        layer = undefined
        globe.maximumScreenSpaceError = usualError
      }
    },
    /** How many of the tiles for the arrival have loaded or failed, from 0 to 1. */
    progress: () => (expected ? Math.min(1, settled / expected) : 1),
    destroy: stopUpdates,
  }
}
