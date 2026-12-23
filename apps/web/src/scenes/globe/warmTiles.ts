import { ImageryLayer, SingleTileImageryProvider, type Scene } from 'cesium'

const pixel =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='
/** A piece of the globe can show this many streamed images at once. */
const counts = 4
const pause = 250

/**
 * Cesium compiles another globe shader for each number of images on one piece of the globe, which
 * would hold up the first flight to a place. Empty images make it compile them while the camera
 * rests. The material ignores images at this height. Returns a function that stops early.
 */
export function warmTiles(scene: Scene) {
  const layers: ImageryLayer[] = []
  let timer = setTimeout(step, pause)
  function step() {
    if (layers.length === counts) return stop()
    const layer = new ImageryLayer(
      new SingleTileImageryProvider({ url: pixel, tileWidth: 1, tileHeight: 1 }),
    )
    layers.push(layer)
    scene.imageryLayers.add(layer)
    scene.requestRender()
    timer = setTimeout(step, pause)
  }
  function stop() {
    clearTimeout(timer)
    for (const layer of layers.splice(0)) scene.imageryLayers.remove(layer, true)
    scene.requestRender()
  }
  return stop
}
