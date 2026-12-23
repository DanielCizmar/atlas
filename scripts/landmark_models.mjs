// Prepares the 3D models of famous places in apps/web/public/models/places.
//
// Run in a folder outside the repository after
//   npm install @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer
//
//   node landmark_models.mjs SOURCES TARGET
//
// SOURCES holds the downloads listed in `credits` in features/earth/models.ts, named
// eiffel-tower.glb, statue-of-liberty.glb, colosseum.glb, golden-gate-bridge.glb and
// easter-island.stl. The pyramids, the Taj Mahal and Stonehenge are built here from their
// approximate sizes. Results have +Y up, north towards -Z, their base at zero and a size of about one.
import console from 'node:console'
import { readFileSync } from 'node:fs'
import process from 'node:process'
import { ColorUtils, Document, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dequantize, meshopt } from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'

const [sources, target] = process.argv.slice(2)
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready])
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })

/** Triangles by colour: `{ '#rrggbb': [x, y, z, ...] }`. */
const shape = () => {
  const groups = {}
  return {
    groups,
    add(color, ...points) {
      const list = (groups[color] ??= [])
      for (const point of points) list.push(...point)
    },
    quad(color, a, b, c, d) {
      this.add(color, a, b, c, a, c, d)
    },
    /** A box turned around the vertical axis. `x` and `z` are its middle, `y` its base. */
    box(color, [x, y, z], [w, h, d], turn = 0, taper = 1) {
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
      const at = (i, j, k) => {
        const s = j ? taper : 1
        const [px, pz] = [(i - 0.5) * w * s, (k - 0.5) * d * s]
        return [x + px * cos + pz * sin, y + j * h, z - px * sin + pz * cos]
      }
      const face = (...corners) => this.quad(color, ...corners.map((c) => at(...c)))
      face([0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1])
      face([1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0])
      face([1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1])
      face([0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0])
      face([0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0])
    },
    /** A profile of [radius, height] pairs, from the bottom up, turned around the vertical axis. */
    lathe(color, [x, y, z], profile, sides = 24, turn = 0) {
      const at = ([r, h], i) => {
        const angle = turn + (i / sides) * 2 * Math.PI
        return [x + r * Math.cos(angle), y + h, z + r * Math.sin(angle)]
      }
      for (let p = 1; p < profile.length; p++)
        for (let i = 0; i < sides; i++)
          this.quad(
            color,
            at(profile[p - 1], i),
            at(profile[p], i),
            at(profile[p], i + 1),
            at(profile[p - 1], i + 1),
          )
    },
  }
}

/** Repeatable small irregularities. */
function randomFrom(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
}

function pyramids() {
  const s = shape()
  const stone = '#c9a873'
  const steps = (x, z, side, height, count, top = 1) => {
    for (let i = 0; i < count * top; i++) {
      const width = side * (1 - i / count)
      s.box(
        stone,
        [x, (i / count) * height, z],
        [width, height / count, width],
        0,
        1 - 0.35 / (count - i + 1),
      )
    }
  }
  // East and north of the Great Pyramid's centre, sides and heights in metres.
  steps(0, 0, 230, 138.5, 34)
  steps(-334, 354, 215, 136, 34, 0.78)
  // Khafre's pyramid still has its smooth casing at the top.
  const cap = 215 * 0.24
  s.lathe(
    '#e6d6b4',
    [-334, 136 * 0.765, 354],
    [
      [cap * Math.SQRT1_2 * 1.03, 0],
      [0, 136 * 0.245],
    ],
    4,
    Math.PI / 4,
  )
  steps(-574, 739, 105, 62, 20)
  for (const z of [-56, 0, 56]) steps(172, z + 20, 46, 28, 9)
  for (const x of [-52, 0, 52]) steps(x - 590, 842, 36, 22, 7)
  return s
}

function tajMahal() {
  const s = shape()
  const marble = '#f1ece2'
  const shade = '#b7b3b4'
  const pale = '#dcd6cb'
  const sandstone = '#a5705a'
  s.box(sandstone, [0, 0, 0], [130, 1.5, 122])
  s.box(marble, [0, 1.5, 0], [95, 5.5, 95])
  const floor = 7
  // The tomb: a square with cut corners.
  const half = 28.5
  const cut = 8.5
  const outline = [
    [-half + cut, half],
    [half - cut, half],
    [half, half - cut],
    [half, -half + cut],
    [half - cut, -half],
    [-half + cut, -half],
    [-half, -half + cut],
    [-half, half - cut],
  ]
  const wall = 23
  outline.forEach(([x, z], i) => {
    const [u, v] = outline[(i + 1) % 8]
    s.quad(marble, [x, floor, z], [u, floor, v], [u, floor + wall, v], [x, floor + wall, z])
    s.add(marble, [0, floor + wall, 0], [x, floor + wall, z], [u, floor + wall, v])
  })
  /** A pointed niche on a wall. `turn` faces it outwards and `out` is its distance from the middle. */
  const niche = (turn, out, aside, y, width, height, color = shade) => {
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
    const at = (a, h) => [(aside + a) * cos + out * sin, y + h, -(aside + a) * sin + out * cos]
    const edge = [
      [-width / 2, 0],
      [width / 2, 0],
    ]
    for (let i = 0; i <= 6; i++) {
      const t = i / 6
      edge.push([
        (width / 2) * Math.cos((t * Math.PI) / 2) ** 0.8,
        height * (0.62 + 0.38 * Math.sin((t * Math.PI) / 2)),
      ])
    }
    for (let i = 5; i >= 0; i--) edge.push([-edge[2 + i][0], edge[2 + i][1]])
    for (let i = 1; i < edge.length - 1; i++)
      s.add(color, at(...edge[0]), at(...edge[i]), at(...edge[i + 1]))
  }
  for (let side = 0; side < 4; side++) {
    const turn = (side * Math.PI) / 2
    const [sin, cos] = [Math.sin(turn), Math.cos(turn)]
    // The tall frame around the main arch.
    s.box(marble, [half * sin, floor, half * cos], side % 2 ? [2.4, 30, 21] : [21, 30, 2.4])
    niche(turn, half + 1.28, 0, floor, 15.5, 26, pale)
    niche(turn, half + 1.34, 0, floor, 12.5, 22.5)
    for (const aside of [-15.2, 15.2])
      for (const y of [1, 12]) niche(turn, half + 0.08, aside, floor + y, 6, 9.2)
    // Slim posts beside the frame.
    for (const aside of [-10.8, 10.8]) {
      const [x, z] = [aside * cos + (half + 1) * sin, -aside * sin + (half + 1) * cos]
      s.lathe(
        marble,
        [x, floor, z],
        [
          [0.7, 0],
          [0.7, 32.5],
          [1.1, 33],
          [0, 35],
        ],
        8,
      )
    }
    // Cut corners.
    const corner = turn + Math.PI / 4
    const out = (half - cut / 2) * Math.SQRT2 + 0.08
    for (const y of [1, 12]) niche(corner, out, 0, floor + y, 6, 9.2)
  }
  const roof = floor + wall
  const onion = (r) => [
    [r * 0.93, 0],
    [r, r * 0.25],
    [r * 1.02, r * 0.5],
    [r * 0.96, r * 0.82],
    [r * 0.8, r * 1.12],
    [r * 0.55, r * 1.38],
    [r * 0.28, r * 1.58],
    [r * 0.1, r * 1.74],
    [r * 0.05, r * 1.9],
  ]
  s.lathe(
    marble,
    [0, roof, 0],
    [
      [9.6, 0],
      [9.6, 9],
    ],
    40,
  )
  s.lathe(
    pale,
    [0, roof + 9, 0],
    [
      [9.9, 0],
      [9.9, 1.2],
      [9, 1.2],
    ],
    40,
  )
  s.lathe(marble, [0, roof + 10, 0], onion(10.2), 40)
  s.lathe(
    '#c79a3c',
    [0, roof + 28.5, 0],
    [
      [0.6, 0],
      [0.9, 1.5],
      [0.3, 3],
      [0.8, 4.5],
      [0, 8],
    ],
    8,
  )
  /** A small domed pavilion on eight posts. */
  const pavilion = (x, y, z, r) => {
    for (let i = 0; i < 8; i++) {
      const angle = ((i + 0.5) * Math.PI) / 4
      s.box(
        marble,
        [x + r * 0.85 * Math.cos(angle), y, z + r * 0.85 * Math.sin(angle)],
        [r * 0.2, r * 1.5, r * 0.2],
      )
    }
    s.lathe(
      shade,
      [x, y, z],
      [
        [r * 0.5, 0],
        [r * 0.5, r * 1.5],
      ],
      8,
    )
    s.lathe(
      marble,
      [x, y + r * 1.45, z],
      [
        [r * 0.8, 0],
        [r * 1.25, 0.05],
        [r * 1.2, r * 0.2],
        [r * 0.85, r * 0.25],
      ],
      16,
    )
    s.lathe(marble, [x, y + r * 1.6, z], onion(r * 0.9), 16)
  }
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      pavilion(x * 16.5, roof, z * 16.5, 4)
      const [mx, mz] = [x * 44, z * 44]
      s.lathe(
        marble,
        [mx, floor - 1, mz],
        [
          [3.1, 0],
          [2.7, 12],
          [3.5, 12.3],
          [3.5, 13],
          [2.6, 13.2],
          [2.35, 23],
          [3.1, 23.3],
          [3.1, 24],
          [2.3, 24.2],
          [2.05, 33],
          [2.9, 33.3],
          [2.9, 34],
          [0, 34],
        ],
        16,
      )
      pavilion(mx, floor + 33, mz, 1.9)
    }
  return s
}

function stonehenge() {
  const s = shape()
  const random = randomFrom(7)
  const grass = '#66734c'
  const colors = ['#a39d90', '#968f82', '#aca698', '#8c877c']
  s.lathe(
    grass,
    [0, 0, 0],
    [
      [24.5, 0],
      [24, 0.35],
      [0, 0.35],
    ],
    48,
  )
  // The monument opens towards the midsummer sunrise, about 50 degrees east of north.
  const axis = (50 * Math.PI) / 180
  const spot = (azimuth, r) => [Math.sin(azimuth) * r, -Math.cos(azimuth) * r]
  const stone = (azimuth, r, aside, [w, h, d], base = 0.2) => {
    const [x, z] = spot(azimuth, r)
    const jitter = (amount) => 1 + (random() - 0.5) * amount
    s.box(
      colors[Math.floor(random() * colors.length)],
      [x + Math.cos(azimuth) * aside, base, z + Math.sin(azimuth) * aside],
      [w * jitter(0.25), h, d * jitter(0.25)],
      -azimuth + (random() - 0.5) * 0.12,
      base > 1 ? 1 : 0.8 + random() * 0.12,
    )
  }
  const step = (2 * Math.PI) / 30
  const place = (n) => axis + (n - 0.5) * step
  // Stones of the outer circle that still stand, by their usual numbers.
  for (const n of [1, 2, 3, 4, 5, 6, 7, 10, 16, 21, 22, 23, 27, 28, 29, 30])
    stone(place(n), 15, 0, [2.1, 4.3, 1.15])
  stone(place(11), 15, 0, [1.2, 2.6, 0.8])
  for (const n of [1, 2, 4, 5, 6, 21, 30])
    stone(axis + (n % 30) * step, 14.9, 0, [3.25, 0.8, 1.1], 4.45)
  // Five great pairs in a horseshoe. Two have lost a stone and their lintel.
  for (const [turn, height, whole] of [
    [70, 6, true],
    [122, 6.4, true],
    [180, 7.2, false],
    [238, 6.4, true],
    [290, 6, false],
  ]) {
    const azimuth = axis + (turn * Math.PI) / 180
    for (const side of whole ? [-1, 1] : [1]) stone(azimuth, 7, side * 1.35, [2.2, height, 1.2])
    if (whole) stone(azimuth, 7, 0, [4.8, 1.05, 1.2], height + 0.15)
    else stone(azimuth, 4.6, -1.8, [4.6, 1, 1.9])
  }
  // Bluestones, much smaller.
  for (let i = 0; i < 26; i++)
    if (random() > 0.35) stone((i / 26) * 2 * Math.PI, 11.6, 0, [0.7, 0.9 + random() * 1.2, 0.5])
  return s
}

/** Reads the triangles of a glTF file with node positions and plain colours applied. */
async function read(file, { color = (c) => c, keep = () => true } = {}) {
  const doc = await io.read(`${sources}/${file}`)
  await doc.transform(dequantize())
  const s = shape()
  for (const scene of doc.getRoot().listScenes())
    scene.traverse((node) => {
      const m = node.getWorldMatrix()
      for (const primitive of node.getMesh()?.listPrimitives() ?? []) {
        if (primitive.getMode() !== 4) continue
        const [r, g, b] = primitive.getMaterial()
          ? hex(ColorUtils.factorToHex(primitive.getMaterial().getBaseColorFactor()))
          : [200, 200, 200]
        const name = primitive.getMaterial()?.getName() ?? ''
        const paint = color(
          `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`,
          name,
        )
        const position = primitive.getAttribute('POSITION')
        const index = primitive.getIndices()
        const count = index?.getCount() ?? position.getCount()
        const at = (i) => {
          const [x, y, z] = position.getElement(index ? index.getScalar(i) : i, [])
          return [0, 1, 2].map((k) => m[k] * x + m[4 + k] * y + m[8 + k] * z + m[12 + k])
        }
        for (let i = 0; i + 2 < count; i += 3) {
          const triangle = [at(i), at(i + 1), at(i + 2)]
          if (paint && keep(triangle, name)) s.add(paint, ...triangle)
        }
      }
    })
  return s
}
const hex = (value) => [(value >> 16) & 255, (value >> 8) & 255, value & 255]

/** Reads a binary STL file that has +Z up. */
function readStl(file, color) {
  const bytes = readFileSync(`${sources}/${file}`)
  const s = shape()
  for (let i = 0; i < bytes.readUInt32LE(80); i++) {
    const corner = (k) => {
      const at = 84 + i * 50 + 12 + k * 12
      return [bytes.readFloatLE(at), bytes.readFloatLE(at + 8), -bytes.readFloatLE(at + 4)]
    }
    s.add(color, corner(0), corner(1), corner(2))
  }
  return s
}

const bounds = ({ groups }) => {
  const low = [Infinity, Infinity, Infinity]
  const high = [-Infinity, -Infinity, -Infinity]
  for (const list of Object.values(groups))
    list.forEach((value, i) => {
      low[i % 3] = Math.min(low[i % 3], value)
      high[i % 3] = Math.max(high[i % 3], value)
    })
  return { low, high }
}

/** Turns, centres and scales a shape so that its height, or its width times `wide`, is one. */
function fit(s, { turn = 0, wide = 0.7, size = 1 }) {
  const [cos, sin] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)]
  for (const list of Object.values(s.groups))
    for (let i = 0; i < list.length; i += 3) {
      const [x, z] = [list[i], list[i + 2]]
      list[i] = x * cos + z * sin
      list[i + 2] = -x * sin + z * cos
    }
  const { low, high } = bounds(s)
  const [w, h, d] = high.map((v, k) => v - low[k])
  const scale = size / Math.max(h, wide * Math.max(w, d))
  const middle = [(low[0] + high[0]) / 2, low[1], (low[2] + high[2]) / 2]
  for (const list of Object.values(s.groups))
    for (let i = 0; i < list.length; i++) list[i] = (list[i] - middle[i % 3]) * scale
  return s
}

/** Reduces the triangles to a share of their number. */
function simplify(s, share, error = 0.01) {
  for (const [color, list] of Object.entries(s.groups)) {
    const ids = new Map()
    const points = []
    const index = new Uint32Array(list.length / 3)
    for (let i = 0; i < list.length; i += 3) {
      const point = list.slice(i, i + 3)
      const key = point.map((v) => v.toPrecision(6)).join()
      if (!ids.has(key)) ids.set(key, points.push(...point) / 3 - 1)
      index[i / 3] = ids.get(key)
    }
    const goal = Math.floor((index.length * share) / 3) * 3
    const [next] = MeshoptSimplifier.simplify(index, new Float32Array(points), 3, goal, error)
    s.groups[color] = [...next].flatMap((i) => points.slice(i * 3, i * 3 + 3))
  }
  return s
}

/** Writes a shape. Faces keep their edges, except in groups with a `smooth` angle in degrees. */
async function write(name, s, { smooth = 0, bothSides = false } = {}) {
  const doc = new Document()
  const buffer = doc.createBuffer()
  const mesh = doc.createMesh()
  const limit = Math.cos((smooth * Math.PI) / 180)
  let triangles = 0
  for (const [color, list] of Object.entries(s.groups)) {
    const position = new Float32Array(list)
    const faces = []
    const around = new Map()
    for (let i = 0; i < list.length; i += 9) {
      const [a, b, c] = [0, 3, 6].map((k) => list.slice(i + k, i + k + 3))
      const u = b.map((v, k) => v - a[k])
      const v = c.map((w, k) => w - a[k])
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
      const length = Math.hypot(...n) || 1
      faces.push({ n, unit: n.map((value) => value / length) })
      for (const p of [a, b, c]) {
        const key = p.map((value) => value.toFixed(5)).join()
        around.set(key, [...(around.get(key) ?? []), faces.length - 1])
      }
    }
    const normal = new Float32Array(list.length)
    for (let i = 0; i < list.length; i += 3) {
      const { unit } = faces[Math.floor(i / 9)]
      let sum = unit
      if (smooth) {
        sum = [0, 0, 0]
        const key = list
          .slice(i, i + 3)
          .map((value) => value.toFixed(5))
          .join()
        for (const f of around.get(key)) {
          const other = faces[f]
          if (other.unit[0] * unit[0] + other.unit[1] * unit[1] + other.unit[2] * unit[2] < limit)
            continue
          for (let k = 0; k < 3; k++) sum[k] += other.n[k]
        }
      }
      const length = Math.hypot(...sum) || 1
      for (let k = 0; k < 3; k++) normal[i + k] = sum[k] / length
    }
    triangles += list.length / 9
    const accessor = (array) =>
      doc.createAccessor().setType('VEC3').setArray(array).setBuffer(buffer)
    const material = doc
      .createMaterial(color)
      .setBaseColorFactor(
        [...ColorUtils.hexToFactor(parseInt(color.slice(1), 16), []), 1].slice(0, 4),
      )
      .setMetallicFactor(0)
      .setRoughnessFactor(0.85)
      .setDoubleSided(bothSides)
    mesh.addPrimitive(
      doc
        .createPrimitive()
        .setMaterial(material)
        .setAttribute('POSITION', accessor(position))
        .setAttribute('NORMAL', accessor(normal)),
    )
  }
  doc.createScene().addChild(doc.createNode(name).setMesh(mesh))
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }))
  await io.write(`${target}/${name}.glb`, doc)
  const { low, high } = bounds(s)
  console.log(
    name,
    Math.round(triangles),
    'triangles',
    high.map((v, k) => (v - low[k]).toFixed(2)).join(' × '),
  )
}

await write('pyramids-of-giza', fit(pyramids(), { wide: 1, size: 1.6 }))
await write('taj-mahal', fit(tajMahal(), { wide: 0.8 }), { smooth: 40, bothSides: true })
await write('stonehenge', fit(stonehenge(), { wide: 0.9, size: 1.2 }))
const eiffel = await read('eiffel-tower.glb', { color: () => '#7f5b42' })
await write('eiffel-tower', fit(simplify(eiffel, 0.5, 0.002), { size: 1.15 }), { bothSides: true })
// The torch is the only yellow part and the pedestal the only brown one.
const liberty = await read('statue-of-liberty.glb', {
  color: (color) => {
    const [r, g, b] = hex(parseInt(color.slice(1), 16))
    return g > r ? '#6fa996' : b > 60 ? '#b5a58c' : '#f0c04c'
  },
})
await write('statue-of-liberty', fit(liberty, { size: 1.1 }))
await write('colosseum', fit(await read('colosseum.glb'), { size: 0.85 }))
// Without the blocks of water and land around the bridge.
const bridge = await read('golden-gate-bridge.glb', {
  color: (color) =>
    ['#00bed4', '#8dc34a'].includes(color) ? null : color.replace('#fe5419', '#c8452c'),
})
await write('golden-gate-bridge', fit(bridge, { wide: 0.55 }), { bothSides: true })
await write(
  'easter-island',
  fit(simplify(readStl('easter-island.stl', '#8f8577'), 0.45), { size: 0.9 }),
  { smooth: 50 },
)
