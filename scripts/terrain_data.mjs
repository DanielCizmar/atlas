// Builds height grids and colour images for five famous landscapes from open data.
//
//   node terrain_data.mjs <target folder> [--only id,id] [--cache folder] [--modules folder]
//
// Needs the npm packages geotiff, proj4 and sharp. They are looked up next to this script, or
// in the folders given with --modules (the option may be repeated).
// Downloads are kept in the cache folder (default: <target>/cache), so a run can be resumed.
//
// Every place becomes a square with equal metres east and north, north up: an azimuthal
// equidistant projection around its centre. Height and colour use exactly the same square.
//   <id>-height.f32   Float32 little-endian, row 0 north, column 0 west, metres. The outer
//                     samples lie on the edges of the square (spacing = side / (grid - 1)).
//   <id>-color.png    2048 x 2048 RGB; the outer pixel borders are the edges of the square.
//   <id>-preview.jpg  colour next to a shaded relief, to check that the two agree
//   meta.json         areas, sources, licences and the attribution each source asks for

/* global AbortSignal, fetch */
import { Buffer } from 'node:buffer'
import { URL, URLSearchParams } from 'node:url'
import console from 'node:console'
import process from 'node:process'
import { setTimeout } from 'node:timers'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const COLOR_SIZE = 2048
const USER_AGENT = 'terrain-data-lookup/1.0'
const S2_BUCKET = 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs'
const DEM_BUCKET = 'https://copernicus-dem-30m.s3.amazonaws.com'
const USGS_DEM = 'https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer'

// tone.gain brightens reflectance, tone.white is the brightened reflectance shown as white,
// tone.saturation scales the distance from grey, tone.sharpen is the radius of a light sharpening.
// tone.contrast above 1 darkens dark and brightens light ground around a reflectance of 0.15;
// tone.lift is a reflectance added first, where the correction for haze left the ground too black.
// tone.blue limits blue to a share of the stronger of red and green [least, most]. It repairs two
// faults of the atmospheric correction: blue shadows on steep slopes and brown rims around snow.
const PLACES = [
  {
    id: 'machu-picchu',
    lat: -13.1631,
    lon: -72.545,
    side: 4000,
    grid: 512,
    height: 'copernicus',
    // The median of scenes with a high sun evens out shadows and passing haze.
    scenes: [
      'S2B_18LYL_20201024_0_L2A',
      'S2A_18LYL_20211024_0_L2A',
      'S2A_18LYL_20201009_0_L2A',
      'S2B_18LYL_20200924_0_L2A',
      'S2B_18LYL_20181214_0_L2A',
    ],
    tone: { gain: 3.2, contrast: 1.2, white: 1.6, saturation: 1.1, sharpen: 2, blue: [0, 0.75] },
  },
  {
    id: 'mount-fuji',
    lat: 35.3606,
    lon: 138.7274,
    side: 26000,
    grid: 1024,
    height: 'copernicus',
    scenes: ['S2A_54STE_20200502_1_L2A'],
    tone: {
      lift: 0.012,
      gain: 2.6,
      contrast: 1.15,
      white: 4.5,
      saturation: 1.15,
      sharpen: 0.8,
      blue: [0.4, 9],
    },
  },
  {
    id: 'kilimanjaro',
    lat: -3.0758,
    lon: 37.41,
    side: 44000,
    grid: 1024,
    height: 'copernicus',
    scenes: ['S2A_37MCS_20230128_0_L2A'],
    // Clouds of the main scene are replaced from another day. The ice inside the `keep` box
    // (metres east and north of the centre) is as bright as cloud and is left alone.
    fill: ['S2A_37MCS_20210826_0_L2A'],
    keep: { west: -9300, east: -3300, south: -600, north: 3700 },
    tone: { gain: 3, contrast: 1.2, white: 4.5, saturation: 1.2, sharpen: 0.8 },
  },
  {
    id: 'uluru',
    lat: -25.3444,
    lon: 131.0369,
    side: 5500,
    grid: 512,
    height: 'copernicus',
    scenes: ['S2A_52JFS_20191029_1_L2A'],
    tone: { gain: 2.4, contrast: 1.2, white: 1.5, saturation: 1.2, sharpen: 2 },
  },
  {
    id: 'grand-canyon',
    lat: 36.1069,
    lon: -112.1129,
    side: 18000,
    grid: 1024,
    height: 'usgs',
    // Midsummer noon light: the NAIP aerial photographs are finer but half in black shadow.
    // The square crosses two tiles of the same overflight.
    scenes: ['S2A_12SUE_20180612_1_L2A + S2A_12SUF_20180612_1_L2A'],
    tone: { gain: 2.1, contrast: 1.45, white: 1.3, saturation: 1.3, sharpen: 1 },
  },
]

const SOURCES = {
  copernicus: {
    name: 'Copernicus DEM GLO-30 (Copernicus WorldDEM-30)',
    url: 'https://registry.opendata.aws/copernicus-dem/',
    resolution: '1 arc second, about 30 m; surface model, heights above the EGM2008 geoid',
    licence: 'Licence for the use of the Copernicus WorldDEM-30 (full, free and open)',
    licenceUrl:
      'https://docs.sentinel-hub.com/api/latest/static/files/data/dem/resources/license/License-COPDEM-30.pdf',
    attribution:
      'produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved',
    requiredNotice:
      'The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30',
  },
  sentinel: {
    name: 'Copernicus Sentinel-2 L2A, cloud optimised GeoTIFFs',
    url: 'https://registry.opendata.aws/sentinel-2-l2a-cogs/',
    resolution: '10 m, bands B04, B03 and B02',
    licence: 'Legal notice on the use of Copernicus Sentinel Data and Service Information',
    licenceUrl:
      'https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice',
  },
  usgs: {
    name: 'USGS 3D Elevation Program (3DEP) bare earth DEM',
    url: USGS_DEM,
    resolution: '1/3 arc second, about 10 m; terrain model, heights in NAVD88',
    licence: 'US public domain',
    licenceUrl:
      'https://www.usgs.gov/faqs/what-are-terms-uselicensing-map-services-and-data-national-map',
    attribution:
      'Map services and data available from U.S. Geological Survey, National Geospatial Program.',
  },
}

// ---- Command line and packages

const args = process.argv.slice(2)
const options = { '--only': [], '--cache': [], '--modules': [] }
const plain = []
for (let i = 0; i < args.length; i++) {
  if (args[i] in options) options[args[i]].push(args[++i])
  else plain.push(args[i])
}
if (plain.length !== 1) {
  console.error(
    'Usage: node terrain_data.mjs <target folder> [--only id,id] [--cache folder] [--modules folder]',
  )
  process.exit(1)
}
const target = resolve(plain[0])
const cache = resolve(options['--cache'][0] ?? join(target, 'cache'))
const only = options['--only'].flatMap((list) => list.split(','))
mkdirSync(cache, { recursive: true })

function load(name) {
  const folders = [
    fileURLToPath(new URL('.', import.meta.url)),
    ...options['--modules'].map((f) => resolve(f)),
  ]
  for (const folder of folders) {
    try {
      return createRequire(join(folder, 'package.json'))(name)
    } catch (error) {
      if (error.code !== 'MODULE_NOT_FOUND') throw error
    }
  }
  throw new Error(`Package ${name} not found; install it or pass --modules`)
}
const { fromUrl, fromArrayBuffer } = load('geotiff')
const proj4 = load('proj4')
const sharp = load('sharp')

// ---- Downloads

const wait = (ms) => new Promise((done) => setTimeout(done, ms))

function save(file, data) {
  writeFileSync(`${file}.part`, data)
  renameSync(`${file}.part`, file)
}

/** Downloads a file once; later calls read it from the cache. */
async function download(url, extension) {
  const file = join(cache, createHash('sha1').update(url).digest('hex') + extension)
  if (existsSync(file)) return readFileSync(file)
  for (let attempt = 1; ; attempt++) {
    let pause = attempt * 2
    try {
      const response = await fetch(url, {
        headers: { 'user-agent': USER_AGENT },
        signal: AbortSignal.timeout(60_000),
      })
      if (response.ok) {
        const data = Buffer.from(await response.arrayBuffer())
        save(file, data)
        return data
      }
      pause = Number(response.headers.get('retry-after')) || pause
      if (response.status < 500 && response.status !== 429) attempt = 99
      throw new Error(`HTTP ${response.status} for ${url}`)
    } catch (error) {
      if (attempt >= 4) throw error
      await wait(pause * 1000)
    }
  }
}

/** Runs the jobs with at most four at a time. */
async function inParallel(jobs) {
  const results = []
  let next = 0
  const worker = async () => {
    while (next < jobs.length) {
      const i = next++
      results[i] = await jobs[i]()
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()])
  return results
}

/**
 * Reads the part of a remote single-band GeoTIFF that covers `box` (west, south, east, north in
 * the file's own coordinates) plus a small margin. Only the needed blocks are transferred.
 * `pixel` is the wanted pixel size: the coarsest overview that is still finer is used.
 */
async function fetchWindow(url, box, pixel = 0) {
  const key = createHash('sha1')
    .update(JSON.stringify([url, box, pixel]))
    .digest('hex')
  const file = join(cache, `${key}.bin`)
  if (existsSync(file) && existsSync(`${file}.json`)) {
    const info = JSON.parse(readFileSync(`${file}.json`, 'utf8'))
    const bytes = readFileSync(file)
    return { ...info, data: new Float32Array(bytes.buffer, bytes.byteOffset, info.w * info.h) }
  }
  const signal = AbortSignal.timeout(100_000)
  const tiff = await fromUrl(url, { headers: { 'user-agent': USER_AGENT } }, signal)
  const full = await tiff.getImage(0)
  const [west, south, east, north] = full.getBoundingBox()
  let image = full
  for (let i = 1; i < (await tiff.getImageCount()); i++) {
    const overview = await tiff.getImage(i)
    if ((east - west) / overview.getWidth() <= pixel) image = overview
  }
  const dx = (east - west) / image.getWidth()
  const dy = (north - south) / image.getHeight()
  const x0 = Math.max(0, Math.floor((box[0] - west) / dx) - 4)
  const x1 = Math.min(image.getWidth(), Math.ceil((box[2] - west) / dx) + 4)
  const y0 = Math.max(0, Math.floor((north - box[3]) / dy) - 4)
  const y1 = Math.min(image.getHeight(), Math.ceil((north - box[1]) / dy) + 4)
  const [band] = await image.readRasters({ window: [x0, y0, x1, y1], signal })
  const data = Float32Array.from(band)
  const info = { w: x1 - x0, h: y1 - y0, west: west + x0 * dx, north: north - y0 * dy, dx, dy }
  save(file, Buffer.from(data.buffer))
  save(`${file}.json`, JSON.stringify(info))
  return { ...info, data }
}

/** The same, trying again after a dropped connection. */
async function readWindow(...request) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fetchWindow(...request)
    } catch (error) {
      if (attempt >= 4) throw error
      await wait(attempt * 3000)
    }
  }
}

// ---- Geometry

/** Longitude and latitude of a point given in metres east and north of the place's centre. */
function localToLonLat(place) {
  const local = `+proj=aeqd +lat_0=${place.lat} +lon_0=${place.lon} +datum=WGS84 +units=m`
  const converter = proj4(local, 'WGS84')
  return (x, y) => converter.forward([x, y])
}

/** Bounding box of the square after `project`, looking at points along its edges. */
function boundsOf(place, project) {
  const half = place.side / 2
  const box = [Infinity, Infinity, -Infinity, -Infinity]
  for (let i = -8; i <= 8; i++) {
    const t = (i / 8) * half
    for (const [x, y] of [
      [t, half],
      [t, -half],
      [half, t],
      [-half, t],
    ]) {
      const [u, v] = project(x, y)
      box[0] = Math.min(box[0], u)
      box[1] = Math.min(box[1], v)
      box[2] = Math.max(box[2], u)
      box[3] = Math.max(box[3], v)
    }
  }
  return box
}

/**
 * Calls visit(index, u, v) for every sample of a size x size grid over the square. The projection
 * is computed exactly on a 65 x 65 lattice and linearly in between, which is accurate to
 * centimetres at these sizes. With `edges` the outer samples lie on the edges of the square.
 */
function forEachSample(place, size, edges, project, visit) {
  const N = 64
  const lattice = []
  for (let j = 0; j <= N; j++)
    for (let i = 0; i <= N; i++)
      lattice.push(project((i / N - 0.5) * place.side, (0.5 - j / N) * place.side))
  const at = (k) => (edges ? k / (size - 1) : (k + 0.5) / size) * N
  for (let row = 0; row < size; row++) {
    const j = Math.min(N - 1, Math.floor(at(row)))
    const fy = at(row) - j
    for (let column = 0; column < size; column++) {
      const i = Math.min(N - 1, Math.floor(at(column)))
      const fx = at(column) - i
      const a = lattice[j * (N + 1) + i]
      const b = lattice[j * (N + 1) + i + 1]
      const c = lattice[(j + 1) * (N + 1) + i]
      const d = lattice[(j + 1) * (N + 1) + i + 1]
      const mix = (k) =>
        (a[k] * (1 - fx) + b[k] * fx) * (1 - fy) + (c[k] * (1 - fx) + d[k] * fx) * fy
      visit(row * size + column, mix(0), mix(1))
    }
  }
}

/** Bicubic (Catmull-Rom) value of a raster at a map position, NaN outside the raster. */
function sampleCubic(raster, u, v) {
  const x = (u - raster.west) / raster.dx - 0.5
  const y = (raster.north - v) / raster.dy - 0.5
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  if (ix < 1 || iy < 1 || ix + 2 >= raster.w || iy + 2 >= raster.h) return NaN
  const weights = (t) => [
    ((2 - t) * t - 1) * t * 0.5,
    ((3 * t - 5) * t * t + 2) * 0.5,
    ((4 - 3 * t) * t + 1) * t * 0.5,
    (t - 1) * t * t * 0.5,
  ]
  const wx = weights(x - ix)
  const wy = weights(y - iy)
  let sum = 0
  for (let j = 0; j < 4; j++) {
    const start = (iy + j - 1) * raster.w + ix - 1
    for (let i = 0; i < 4; i++) sum += wy[j] * wx[i] * raster.data[start + i]
  }
  return sum
}

// ---- Heights

/** Copernicus GLO-30: one file per degree. Neighbouring files are joined into one raster. */
async function copernicusRaster(place) {
  const margin = 0.003
  const [w, s, e, n] = boundsOf(place, localToLonLat(place))
  const box = [w - margin, s - margin, e + margin, n + margin]
  const name = (value, digits, plus, minus) =>
    `${value < 0 ? minus : plus}${String(Math.abs(value)).padStart(digits, '0')}_00`
  const parts = []
  for (let lat = Math.floor(box[1]); lat <= Math.floor(box[3]); lat++)
    for (let lon = Math.floor(box[0]); lon <= Math.floor(box[2]); lon++) {
      const tile = `Copernicus_DSM_COG_10_${name(lat, 2, 'N', 'S')}_${name(lon, 3, 'E', 'W')}_DEM`
      parts.push(await readWindow(`${DEM_BUCKET}/${tile}/${tile}.tif`, box))
    }
  const { dx, dy } = parts[0]
  const west = Math.min(...parts.map((p) => p.west))
  const north = Math.max(...parts.map((p) => p.north))
  const width = Math.round((Math.max(...parts.map((p) => p.west + p.w * dx)) - west) / dx)
  const height = Math.round((north - Math.min(...parts.map((p) => p.north - p.h * dy))) / dy)
  const data = new Float32Array(width * height).fill(NaN)
  for (const part of parts) {
    const left = Math.round((part.west - west) / dx)
    const top = Math.round((north - part.north) / dy)
    for (let row = 0; row < part.h; row++)
      data.set(part.data.subarray(row * part.w, (row + 1) * part.w), (top + row) * width + left)
  }
  return { data, w: width, h: height, west, north, dx, dy }
}

/** USGS 3DEP: the image service returns a Float32 GeoTIFF for any box. */
async function usgsRaster(place) {
  const margin = 0.003
  const step = 1 / 10800
  const [w, s, e, n] = boundsOf(place, localToLonLat(place))
  const west = Math.floor((w - margin) / step) * step
  const north = Math.ceil((n + margin) / step) * step
  const width = Math.ceil((e + margin - west) / step)
  const height = Math.ceil((north - s + margin) / step)
  const query = new URLSearchParams({
    bbox: [west, north - height * step, west + width * step, north].join(','),
    bboxSR: '4326',
    imageSR: '4326',
    size: `${width},${height}`,
    format: 'tiff',
    pixelType: 'F32',
    interpolation: 'RSP_BilinearInterpolation',
    f: 'image',
  })
  const file = await download(`${USGS_DEM}/exportImage?${query}`, '.tif')
  const buffer = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength)
  const image = await (await fromArrayBuffer(buffer)).getImage()
  const [band] = await image.readRasters()
  const box = image.getBoundingBox()
  return {
    data: Float32Array.from(band),
    w: image.getWidth(),
    h: image.getHeight(),
    west: box[0],
    north: box[3],
    dx: (box[2] - box[0]) / image.getWidth(),
    dy: (box[3] - box[1]) / image.getHeight(),
  }
}

async function buildHeights(place) {
  const raster = await (place.height === 'usgs' ? usgsRaster(place) : copernicusRaster(place))
  const heights = new Float32Array(place.grid ** 2)
  forEachSample(place, place.grid, true, localToLonLat(place), (index, lon, lat) => {
    heights[index] = sampleCubic(raster, lon, lat)
  })
  if (!heights.every((h) => h > -500 && h < 9000)) throw new Error(`Holes in ${place.id}`)
  return heights
}

// ---- Colours

/** Red, green and blue reflectance (0 to 1) of one Sentinel-2 scene over the square. */
async function readScene(place, id) {
  const [, tile, date] = id.split('_')
  const folder = [
    S2_BUCKET,
    Number(tile.slice(0, 2)),
    tile[2],
    tile.slice(3),
    date.slice(0, 4),
    Number(date.slice(4, 6)),
    id,
  ].join('/')
  const item = JSON.parse(await download(`${folder}/${id}.json`, '.json'))
  // Since processing baseline 4 the stored numbers are 1000 too high, unless already corrected.
  const p = item.properties
  const baseline = Number(p['s2:processing_baseline'] ?? p['sentinel2:processing_baseline'] ?? 0)
  const corrected =
    p['earthsearch:boa_offset_applied'] ?? p['sentinel2:boa_offset_applied'] ?? false
  const offset = baseline >= 4 && !corrected ? 1000 : 0

  const utm = proj4(
    `+proj=utm +zone=${Number(tile.slice(0, 2))} ${tile[2] < 'N' ? '+south' : ''} +datum=WGS84`,
  )
  const toLonLat = localToLonLat(place)
  const project = (x, y) => utm.forward(toLonLat(x, y))
  const box = boundsOf(place, project)
  const bands = await inParallel(
    ['B04', 'B03', 'B02'].map(
      (band) => () => readWindow(`${folder}/${band}.tif`, box, place.side / COLOR_SIZE),
    ),
  )
  return bands.map((raster) => {
    const plane = new Float32Array(COLOR_SIZE ** 2)
    forEachSample(place, COLOR_SIZE, false, project, (index, x, y) => {
      plane[index] = Math.max(0, (sampleCubic(raster, x, y) - offset) / 10000)
    })
    return plane
  })
}

function median(planes) {
  if (planes.length === 1) return planes[0]
  const middle = (planes.length - 1) / 2
  const values = new Float32Array(planes.length)
  return planes[0].map((_, index) => {
    for (let k = 0; k < planes.length; k++) values[k] = planes[k][index]
    values.sort()
    return (values[Math.floor(middle)] + values[Math.ceil(middle)]) / 2
  })
}

/** Blurs a mask with a box of the given radius in pixels, twice, for a soft edge. */
function blur(mask, radius) {
  const n = COLOR_SIZE
  let current = mask
  for (let pass = 0; pass < 4; pass++) {
    // Each pass blurs along rows and turns the image, so four passes blur both ways twice.
    const next = new Float32Array(n * n)
    for (let row = 0; row < n; row++) {
      let sum = 0
      for (let k = -radius; k <= radius; k++)
        sum += current[row * n + Math.min(n - 1, Math.max(0, k))]
      for (let column = 0; column < n; column++) {
        next[column * n + row] = sum / (2 * radius + 1)
        sum += current[row * n + Math.min(n - 1, column + radius + 1)]
        sum -= current[row * n + Math.max(0, column - radius)]
      }
    }
    current = next
  }
  return current
}

/** 1 where the scene is as bright as cloud, 0 elsewhere and inside the place's `keep` box. */
function cloudMask(place, scene) {
  const scale = place.side / COLOR_SIZE
  return scene[2].map((blue, index) => {
    const x = ((index % COLOR_SIZE) + 0.5) * scale - place.side / 2
    const y = place.side / 2 - (Math.floor(index / COLOR_SIZE) + 0.5) * scale
    const { keep } = place
    const inside = x > keep.west && x < keep.east && y > keep.south && y < keep.north
    return blue > 0.12 && !inside ? 1 : 0
  })
}

/** Replaces the clouds of `scene` with pixels of another day, matched in brightness. */
function fillClouds(place, scene, other) {
  const clouds = cloudMask(place, scene)
  const otherClouds = cloudMask(place, other)
  // Widen the mask to cover thin cloud edges and shadows, then soften it.
  const wide = blur(clouds, 12).map((value) => (value > 0.02 ? 1 : 0))
  const weight = blur(wide, 6)
  const clear = blur(clouds, 40).map((v, i) => v < 0.001 && otherClouds[i] === 0)
  return scene.map((plane, band) => {
    // The haze differs from day to day, which adds about the same amount everywhere.
    let difference = 0
    let count = 0
    for (let i = 0; i < plane.length; i++)
      if (clear[i]) {
        difference += plane[i] - other[band][i]
        count++
      }
    const shift = difference / count
    return plane.map(
      (v, i) => v * (1 - weight[i]) + Math.max(0, other[band][i] + shift) * weight[i],
    )
  })
}

/** Reflectance to display colours: brightness, soft highlights, sRGB curve, saturation. */
function toneMap(planes, tone) {
  const curve = (value) => {
    const x = 0.15 * ((value + (tone.lift ?? 0)) / 0.15) ** (tone.contrast ?? 1) * tone.gain
    const y = Math.min(1, (x * (1 + x / tone.white ** 2)) / (1 + x))
    return y <= 0.0031308 ? 12.92 * y : 1.055 * y ** (1 / 2.4) - 0.055
  }
  const [least, most] = tone.blue ?? [0, Infinity]
  const out = Buffer.alloc(planes[0].length * 3)
  for (let i = 0; i < planes[0].length; i++) {
    const strong = Math.max(planes[0][i], planes[1][i])
    const blue = Math.min(planes[2][i], strong * most)
    const rgb = [planes[0][i], planes[1][i], Math.max(blue, strong * least)].map(curve)
    const grey = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]
    for (let k = 0; k < 3; k++)
      out[i * 3 + k] = Math.round(
        255 * Math.min(1, Math.max(0, grey + (rgb[k] - grey) * tone.saturation)),
      )
  }
  return out
}

async function buildColour(place) {
  const scenes = []
  for (const entry of place.scenes) {
    const tiles = []
    for (const id of entry.split(' + ')) tiles.push(await readScene(place, id))
    // Neighbouring tiles overlap by 10 km; the first one that has a value wins.
    scenes.push(
      tiles.reduce((a, b) =>
        a.map((plane, band) => plane.map((v, i) => (Number.isNaN(v) ? b[band][i] : v))),
      ),
    )
  }
  let planes = [0, 1, 2].map((band) => median(scenes.map((scene) => scene[band])))
  for (const id of place.fill ?? []) planes = fillClouds(place, planes, await readScene(place, id))
  if (planes.some((plane) => plane.some(Number.isNaN))) throw new Error(`Gaps in ${place.id}`)
  const pixels = toneMap(planes, place.tone)
  let image = sharp(pixels, { raw: { width: COLOR_SIZE, height: COLOR_SIZE, channels: 3 } })
  if (place.tone.sharpen) image = image.sharpen({ sigma: place.tone.sharpen, m1: 0.5, m2: 1.5 })
  return image.png({ compressionLevel: 9 }).toBuffer()
}

// ---- Output

async function writePreview(place, heights, colour) {
  const n = place.grid
  const spacing = place.side / (n - 1)
  const shade = Buffer.alloc(n * n)
  for (let row = 0; row < n; row++)
    for (let column = 0; column < n; column++) {
      const h = (r, c) =>
        heights[Math.min(n - 1, Math.max(0, r)) * n + Math.min(n - 1, Math.max(0, c))]
      const east = (h(row, column + 1) - h(row, column - 1)) / (2 * spacing)
      const north = (h(row - 1, column) - h(row + 1, column)) / (2 * spacing)
      // Light from the north-west, 45 degrees high.
      const light = (east * 0.5 - north * 0.5 + Math.SQRT1_2) / Math.hypot(east, north, 1)
      shade[row * n + column] = 255 * Math.min(1, Math.max(0, light))
    }
  const left = await sharp(colour).resize(700, 700).toBuffer()
  const right = await sharp(shade, { raw: { width: n, height: n, channels: 1 } })
    .resize(700, 700)
    .toColourspace('srgb')
    .png()
    .toBuffer()
  await sharp({ create: { width: 1400, height: 700, channels: 3, background: '#000' } })
    .composite([
      { input: left, left: 0, top: 0 },
      { input: right, left: 700, top: 0 },
    ])
    .jpeg({ quality: 88 })
    .toFile(join(target, `${place.id}-preview.jpg`))
}

function describe(place, heights) {
  let min = Infinity
  let max = -Infinity
  for (const h of heights) {
    min = Math.min(min, h)
    max = Math.max(max, h)
  }
  const meta = {
    centre: { lat: place.lat, lon: place.lon },
    sideMetres: place.side,
    height: {
      file: `${place.id}-height.f32`,
      grid: place.grid,
      spacingMetres: +(place.side / (place.grid - 1)).toFixed(3),
      minMetres: +min.toFixed(1),
      maxMetres: +max.toFixed(1),
      source: SOURCES[place.height],
    },
  }
  const color = { file: `${place.id}-color.png`, size: COLOR_SIZE }
  color.metresPerPixel = +(place.side / COLOR_SIZE).toFixed(3)
  const scenes = [...place.scenes, ...(place.fill ?? [])].flatMap((entry) => entry.split(' + '))
  const years = [...new Set(scenes.map((id) => id.split('_')[2].slice(0, 4)))].sort()
  color.source = {
    ...SOURCES.sentinel,
    scenes,
    attribution: `Contains modified Copernicus Sentinel data ${years.join(', ')}`,
  }
  color.tone = place.tone
  return { ...meta, color }
}

const metaFile = join(target, 'meta.json')
const known = existsSync(metaFile) ? JSON.parse(readFileSync(metaFile, 'utf8')).places : {}
const places = {}
for (const place of PLACES) {
  if (only.length && !only.includes(place.id)) {
    if (known[place.id]) places[place.id] = known[place.id]
    continue
  }
  const started = Date.now()
  const heights = await buildHeights(place)
  save(join(target, `${place.id}-height.f32`), Buffer.from(heights.buffer))
  const colour = await buildColour(place)
  save(join(target, `${place.id}-color.png`), colour)
  await writePreview(place, heights, colour)
  places[place.id] = describe(place, heights)
  const { minMetres, maxMetres } = places[place.id].height
  console.log(`${place.id}: ${minMetres} to ${maxMetres} m, ${(Date.now() - started) / 1000} s`)
}
const layout =
  'Azimuthal equidistant square around the centre, equal metres in x and y, north up. ' +
  'Height: Float32 little-endian, row 0 north, column 0 west, outer samples on the edges. ' +
  'Colour: outer pixel borders on the edges.'
save(metaFile, `${JSON.stringify({ layout, places }, null, 2)}\n`)
