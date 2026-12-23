// Prepares the 3D models of famous places in apps/web/public/models/places.
//
// Run in a folder outside the repository after
//   npm install @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp three three-mesh-bvh
//
//   node landmark_models.mjs SOURCES TARGET [NAME ...]
//
// SOURCES holds the results of terrain_data.mjs and the downloads listed as `modelCredits` in
// features/earth/models.ts, named after the places. The pyramids and the pedestal of the Statue of
// Liberty are built here. Results have +Y up, north towards -Z, their base at zero and a size of
// about one.
import console from 'node:console'
import { readFileSync } from 'node:fs'
import process from 'node:process'
import { Document, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import {
  clearNodeTransform,
  dequantize,
  flatten,
  meshopt,
  prune,
  simplify,
  textureCompress,
  transformMesh,
  unpartition,
  weld,
} from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import sharp from 'sharp'
import { BufferAttribute, BufferGeometry, DoubleSide, Ray, Vector3 } from 'three'
import { MeshBVH } from 'three-mesh-bvh'

const [sources, target, ...only] = process.argv.slice(2)
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready])
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })

/** Repeatable random numbers from 0 to 1. */
function randomFrom(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

/** Smooth noise from 0 to 1. */
function noise(x, y, z) {
  const hash = (i, j, k) => {
    const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453
    return s - Math.floor(s)
  }
  const [i, j, k] = [x, y, z].map(Math.floor)
  const [u, v, w] = [x - i, y - j, z - k].map((t) => t * t * (3 - 2 * t))
  let sum = 0
  for (const a of [0, 1])
    for (const b of [0, 1])
      for (const c of [0, 1])
        sum += hash(i + a, j + b, k + c) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w)
  return sum
}
const layers = (x, y, z) =>
  0.55 * noise(x, y, z) + 0.3 * noise(x * 2.7, y * 2.7, z * 2.7) + 0.15 * noise(x * 7, y * 7, z * 7)

/** An sRGB colour as linear values. */
const linear = (color) =>
  [16, 8, 0].map((shift) => {
    const v = ((parseInt(color.slice(1), 16) >> shift) & 255) / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })

/** Loose triangles with a linear colour for each. */
class Shape {
  points = []
  colors = []
  add(color, ...corners) {
    const value = typeof color === 'string' ? linear(color) : color
    for (let i = 1; i + 1 < corners.length; i++) {
      this.points.push(...corners[0], ...corners[i], ...corners[i + 1])
      this.colors.push(value)
    }
  }
  /** `x` and `z` are the middle of the box and `y` its base. The top is `taper` times as wide. */
  box(color, [x, y, z], [w, h, d], taper = 1) {
    const at = (i, j, k) => {
      const s = j ? taper : 1
      return [x + (i - 0.5) * w * s, y + j * h, z + (k - 0.5) * d * s]
    }
    const face = (...corners) => this.add(color, ...corners.map((c) => at(...c)))
    face([0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1])
    face([1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0])
    face([1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1])
    face([0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0])
    face([0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0])
  }
  /** Splits long edges, always in their middle, so neighbours still meet. */
  split(limit) {
    const { points, colors } = this
    this.points = []
    this.colors = []
    const visit = (a, b, c, color) => {
      const length = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])
      const [ab, bc, ca] = [length(a, b), length(b, c), length(c, a)]
      const longest = Math.max(ab, bc, ca)
      if (longest <= limit) return this.add(color, a, b, c)
      const middle = (p, q) => p.map((v, i) => (v + q[i]) / 2)
      if (longest === ab) {
        const m = middle(a, b)
        visit(a, m, c, color)
        visit(m, b, c, color)
      } else if (longest === bc) {
        const m = middle(b, c)
        visit(a, b, m, color)
        visit(a, m, c, color)
      } else {
        const m = middle(c, a)
        visit(a, b, m, color)
        visit(m, b, c, color)
      }
    }
    for (let i = 0; i < points.length; i += 9)
      visit(...[0, 3, 6].map((k) => points.slice(i + k, i + k + 3)), colors[i / 9])
    return this
  }
}

/** Reads a model with all node positions applied, as one mesh per node. */
async function read(name) {
  const doc = await io.read(`${sources}/${name}.glb`)
  await doc.transform(dequantize(), flatten())
  for (const node of doc.getRoot().listNodes()) if (node.getMesh()) clearNodeTransform(node)
  return doc
}
const primitives = (doc) =>
  doc
    .getRoot()
    .listMeshes()
    .flatMap((mesh) => mesh.listPrimitives())

/** The triangles of a document in one colour, or a colour for each middle. */
function shapeOf(doc, color, keep = () => true) {
  const shape = new Shape()
  for (const primitive of primitives(doc)) {
    if (primitive.getMode() !== 4) continue
    const position = primitive.getAttribute('POSITION')
    const index = primitive.getIndices()
    const count = index?.getCount() ?? position.getCount()
    for (let i = 0; i + 2 < count; i += 3) {
      const corners = [0, 1, 2].map((k) =>
        position.getElement(index ? index.getScalar(i + k) : i + k, []),
      )
      const middle = [0, 1, 2].map((k) => (corners[0][k] + corners[1][k] + corners[2][k]) / 3)
      if (keep(middle)) shape.add(typeof color === 'string' ? color : color(middle), ...corners)
    }
  }
  return shape
}

/** Removes triangles whose corners are not all kept. */
function crop(doc, keep) {
  for (const primitive of primitives(doc)) {
    const position = primitive.getAttribute('POSITION')
    const index = primitive.getIndices()
    const count = index?.getCount() ?? position.getCount()
    const next = []
    for (let i = 0; i + 2 < count; i += 3) {
      const ids = [0, 1, 2].map((k) => (index ? index.getScalar(i + k) : i + k))
      if (ids.every((id) => keep(position.getElement(id, [])))) next.push(...ids)
    }
    if (!next.length) primitive.dispose()
    else
      primitive.setIndices(
        doc
          .createAccessor()
          .setType('SCALAR')
          .setArray(new Uint32Array(next))
          .setBuffer(doc.getRoot().listBuffers()[0]),
      )
  }
}

/** Walls of earth from the open edges of a scan down to its base. */
function skirt(doc, color, base) {
  const shape = new Shape()
  const edges = new Map()
  const key = (p) => p.map((v) => v.toFixed(3)).join()
  for (const primitive of primitives(doc)) {
    const position = primitive.getAttribute('POSITION')
    const index = primitive.getIndices()
    for (let i = 0; i + 2 < index.getCount(); i += 3) {
      const corners = [0, 1, 2].map((k) => position.getElement(index.getScalar(i + k), []))
      corners.forEach((a, k) => {
        const b = corners[(k + 1) % 3]
        const back = `${key(b)} ${key(a)}`
        if (edges.has(back)) edges.delete(back)
        else edges.set(`${key(a)} ${key(b)}`, [a, b])
      })
    }
  }
  // Edges that touch belong to one outline. Only the largest is the rim, the rest are holes.
  const parent = new Map()
  const root = (k) => {
    while (parent.has(k)) k = parent.get(k)
    return k
  }
  for (const [a, b] of edges.values()) {
    const [from, to] = [root(key(a)), root(key(b))]
    if (from !== to) parent.set(from, to)
  }
  const outlines = new Map()
  for (const edge of edges.values()) {
    const id = root(key(edge[0]))
    if (!outlines.has(id)) outlines.set(id, [])
    outlines.get(id).push(edge)
  }
  const width = (outline) => {
    const xs = outline.map(([a]) => a[0])
    return (
      xs.reduce((m, v) => Math.max(m, v), -Infinity) - xs.reduce((m, v) => Math.min(m, v), Infinity)
    )
  }
  const rim = [...outlines.values()].reduce((a, b) => (width(b) > width(a) ? b : a))
  for (const [a, b] of rim) shape.add(color, a, [a[0], base, a[2]], [b[0], base, b[2]], b)
  return shape
}

/** Turns triangles whose back sees more of the sky than their front. */
function faceOutwards(position, tree, size) {
  const [a, b, c, n, t, s] = Array.from({ length: 6 }, () => new Vector3())
  const ray = new Ray()
  for (let i = 0; i < position.length; i += 9) {
    ;[a, b, c].forEach((v, k) => v.fromArray(position, i + k * 3))
    n.copy(b).sub(a).cross(t.copy(c).sub(a)).normalize()
    t.set(Math.abs(n.y) < 0.9 ? 0 : 1, Math.abs(n.y) < 0.9 ? 1 : 0, 0)
      .cross(n)
      .normalize()
    s.crossVectors(n, t)
    const middle = a.clone().add(b).add(c).divideScalar(3)
    const open = [1, -1].map((side) => {
      let sum = 0
      for (let k = 0; k < 9; k++) {
        const [spread, angle] = [k ? 0.7 : 0, k * 0.7854]
        ray.origin.copy(middle).addScaledVector(n, side * size * 0.0008)
        ray.direction
          .copy(n)
          .multiplyScalar(side)
          .addScaledVector(t, spread * Math.cos(angle))
          .addScaledVector(s, spread * Math.sin(angle))
          .normalize()
        sum += Math.min(1, (tree.raycastFirst(ray, DoubleSide)?.distance ?? size) / (size * 0.2))
      }
      return sum
    })
    if (open[1] > open[0] + 1) {
      b.toArray(position, i + 6)
      c.toArray(position, i + 3)
    }
  }
}

/** Adds a shape to a document, with smoothed normals and soft shading in its corners. */
function addShape(
  doc,
  shape,
  { smooth = 35, shade = 1, roughness = 0.8, reach = 0.35, least = () => 0 } = {},
) {
  const count = shape.points.length / 3
  const position = new Float32Array(shape.points)
  const low = [Infinity, Infinity, Infinity]
  const high = [-Infinity, -Infinity, -Infinity]
  position.forEach((v, i) => {
    low[i % 3] = Math.min(low[i % 3], v)
    high[i % 3] = Math.max(high[i % 3], v)
  })
  const size = Math.max(...high.map((v, i) => v - low[i]))
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(position.slice(), 3))
  const tree = new MeshBVH(geometry)
  if (shade) faceOutwards(position, tree, size)
  // Corners at the same spot share an id.
  const spots = new Map()
  const spot = new Uint32Array(count)
  for (let i = 0; i < count; i++) {
    const key = [0, 1, 2].map((k) => Math.round((position[i * 3 + k] / size) * 2e5)).join()
    if (!spots.has(key)) spots.set(key, spots.size)
    spot[i] = spots.get(key)
  }
  const around = Array.from({ length: spots.size }, () => [])
  const cross = []
  for (let f = 0; f < count / 3; f++) {
    const [a, b, c] = [0, 1, 2].map((k) => position.subarray(f * 9 + k * 3, f * 9 + k * 3 + 3))
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    const length = Math.hypot(...n) || 1
    cross.push([...n, n[0] / length, n[1] / length, n[2] / length])
    for (const k of [0, 1, 2]) around[spot[f * 3 + k]].push(f)
  }
  const limit = Math.cos((smooth * Math.PI) / 180)
  const normal = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    const own = cross[Math.floor(i / 3)]
    const sum = [0, 0, 0]
    for (const f of around[spot[i]]) {
      const other = cross[f]
      if (other[3] * own[3] + other[4] * own[4] + other[5] * own[5] < limit) continue
      for (let k = 0; k < 3; k++) sum[k] += other[k]
    }
    const length = Math.hypot(...sum) || 1
    for (let k = 0; k < 3; k++) normal[i * 3 + k] = sum[k] / length
  }
  // Rays from each corner find how much of the sky is blocked nearby.
  const rays = 40
  const random = randomFrom(11)
  const directions = Array.from({ length: rays }, (_, i) => {
    const z = Math.sqrt((i + 0.5) / rays)
    const angle = i * 2.39996
    const r = Math.sqrt(1 - z * z)
    return [r * Math.cos(angle), r * Math.sin(angle), z]
  })
  const known = new Map()
  const color = new Uint8Array(count * 4)
  const [n, t, s, d] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()]
  const ray = new Ray()
  for (let i = 0; i < count; i++) {
    n.fromArray(normal, i * 3)
    const key = `${spot[i]} ${n.toArray().map((v) => Math.round(v * 8))}`
    let open = known.get(key)
    if (open === undefined) {
      t.set(Math.abs(n.y) < 0.9 ? 0 : 1, Math.abs(n.y) < 0.9 ? 1 : 0, 0)
        .cross(n)
        .normalize()
      s.crossVectors(n, t)
      const spin = random() * 6.283
      const [cos, sin] = [Math.cos(spin), Math.sin(spin)]
      let sum = 0
      for (const [a, b, c] of directions) {
        d.set(0, 0, 0)
          .addScaledVector(t, a * cos - b * sin)
          .addScaledVector(s, a * sin + b * cos)
          .addScaledVector(n, c)
        ray.origin.fromArray(position, i * 3).addScaledVector(n, size * 0.0012)
        ray.direction.copy(d)
        const hit = tree.raycastFirst(ray, DoubleSide)
        const free = hit ? Math.min(1, hit.distance / (size * reach)) : 1
        sum += free ** 0.6
      }
      open = Math.max(sum / rays, least(position.subarray(i * 3, i * 3 + 3)))
      known.set(key, open)
    }
    const light = 1 - shade * (1 - open)
    const base = shape.colors[Math.floor(i / 3)]
    for (let k = 0; k < 3; k++) color[i * 4 + k] = Math.min(255, base[k] * light * 255)
    color[i * 4 + 3] = 255
  }
  const buffer = doc.getRoot().listBuffers()[0] ?? doc.createBuffer()
  const accessor = (type, array) =>
    doc.createAccessor().setType(type).setArray(array).setBuffer(buffer)
  const primitive = doc
    .createPrimitive()
    .setAttribute('POSITION', accessor('VEC3', position))
    .setAttribute('NORMAL', accessor('VEC3', normal))
    .setAttribute('COLOR_0', accessor('VEC4', color).setNormalized(true))
    .setMaterial(
      doc.createMaterial().setMetallicFactor(0).setRoughnessFactor(roughness).setDoubleSided(true),
    )
  const scene = doc.getRoot().listScenes()[0] ?? doc.createScene()
  scene.addChild(doc.createNode().setMesh(doc.createMesh().addPrimitive(primitive)))
}

/** Reduces textured triangles to about `count`. */
async function reduce(doc, count, error = 0.002) {
  // Normals are calculated later for models without a picture. They would keep points apart here.
  for (const primitive of primitives(doc))
    if (!primitive.getMaterial()?.getBaseColorTexture())
      for (const name of primitive.listSemantics())
        if (name !== 'POSITION') primitive.setAttribute(name, null)
  await doc.transform(prune(), weld())
  const now = primitives(doc).reduce((sum, p) => sum + p.getIndices().getCount() / 3, 0)
  if (now > count)
    await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: count / now, error }))
}

/** Turns, centres and scales everything, then writes the file. */
async function write(name, doc, { turn = 0, wide = 0.7, size = 1, texture = 1024, dull = true }) {
  const bounds = () => {
    const low = [Infinity, Infinity, Infinity]
    const high = [-Infinity, -Infinity, -Infinity]
    for (const primitive of primitives(doc)) {
      const position = primitive.getAttribute('POSITION')
      for (let i = 0; i < position.getCount(); i++)
        position.getElement(i, []).forEach((v, k) => {
          low[k] = Math.min(low[k], v)
          high[k] = Math.max(high[k], v)
        })
    }
    return [low, high]
  }
  await doc.transform(prune())
  const [cos, sin] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)]
  const apply = (matrix) => {
    for (const mesh of doc.getRoot().listMeshes()) transformMesh(mesh, matrix)
  }
  apply([cos, 0, -sin, 0, 0, 1, 0, 0, sin, 0, cos, 0, 0, 0, 0, 1])
  let [low, high] = bounds()
  const [w, h, d] = high.map((v, k) => v - low[k])
  const scale = size / Math.max(h, wide * Math.max(w, d))
  const move = [(low[0] + high[0]) / 2, low[1], (low[2] + high[2]) / 2].map((v) => -v * scale)
  apply([scale, 0, 0, 0, 0, scale, 0, 0, 0, 0, scale, 0, ...move, 1])
  for (const material of doc.getRoot().listMaterials()) {
    // Scans already hold their shading in the picture, and shiny stone would look wet.
    if (!dull || !material.getBaseColorTexture()) continue
    material.setMetallicFactor(0).setRoughnessFactor(0.95).setMetallicRoughnessTexture(null)
    material.setOcclusionTexture(null)
  }
  await doc.transform(
    prune(),
    textureCompress({
      encoder: sharp,
      targetFormat: 'webp',
      resize: [texture, texture],
      quality: 86,
    }),
    weld(),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
    unpartition(),
  )
  const bytes = await io.writeBinary(doc)
  await io.write(`${target}/${name}.glb`, doc)
  ;[low, high] = [low, high].map((p) => p.map((v) => v * scale))
  const triangles = primitives(doc).reduce((sum, p) => sum + p.getIndices().getCount() / 3, 0)
  console.log(
    name,
    Math.round(triangles),
    'triangles',
    high.map((v, k) => (v - low[k]).toFixed(2)).join(' × '),
    `${(bytes.length / 1e6).toFixed(2)} MB`,
  )
}

const tint = (color, amount) => linear(color).map((v) => v * amount)

/** The plateau in metres: weathered courses of blocks on sand. */
function giza() {
  const shape = new Shape()
  const random = randomFrom(5)
  const pyramid = (x, z, side, height, course, { cased = 1, jagged = 1 } = {}) => {
    const count = Math.round(height / course)
    for (let i = 0; i < count; i++) {
      const y = i * course
      if (y > height * cased) break
      const half = (side / 2) * (1 - i / count)
      const inner = (side / 2) * (1 - (i + 1) / count)
      // The core behind the blocks.
      shape.box(tint('#c7a878', 0.85), [x, y, z], [inner * 2, course, inner * 2])
      const blocks = Math.max(1, Math.round((half * 2) / (course * 1.7)))
      for (let edge = 0; edge < 4; edge++)
        for (let b = 0; b < blocks; b++) {
          const width = (half * 2) / blocks
          const along = -half + (b + 0.5) * width
          const wear = layers(x + along * 0.03, y * 0.03 + edge * 9, z)
          if (random() < 0.02 * jagged + (wear > 0.7 ? 0.2 : 0)) continue
          const depth = half - inner + course * 0.6 + (random() - 0.55) * course * 0.45 * jagged
          const out = inner - course * 0.6 + depth / 2
          const [px, pz] = edge % 2 ? [out * (edge - 2), along] : [along, out * (1 - edge)]
          const color = tint('#dcbf92', 0.8 + wear * 0.4 + (random() - 0.5) * 0.16)
          const tall = course * (0.94 - random() * 0.12 * jagged)
          const size = [width * 0.99, tall, depth]
          shape.box(color, [x + px, y, z + pz], edge % 2 ? [size[2], tall, size[0]] : size, 0.985)
        }
    }
    if (cased === 1) return
    // Smooth casing left near the top, with a ragged lower edge.
    const from = height * cased
    const steps = 14
    for (let edge = 0; edge < 4; edge++)
      for (let row = 0; row < steps; row++)
        for (let k = 0; k < steps; k++) {
          const at = (u, v) => {
            const h = from + (height - from) * v
            const half = (side / 2) * (1 - h / height) + course * 0.35
            const a = -half + 2 * half * u
            const sag = v === 0 ? (layers(u * 5, edge * 7, 1) - 0.8) * course * 5 : 0
            const o = half + (v === 0 ? -sag * 0.75 : 0)
            const [px, pz] = [
              [a, o],
              [o, -a],
              [-a, -o],
              [-o, a],
            ][edge]
            return [x + px, h + sag, z + pz]
          }
          const color = tint('#e2d2ae', 0.75 + 0.4 * layers(k * 0.5, row * 0.5, edge * 5))
          const [u, v] = [k / steps, row / steps]
          const e = 1 / steps
          shape.add(color, at(u, v), at(u + e, v), at(u + e, v + e), at(u, v + e))
        }
  }
  // East and north of the Great Pyramid's centre, sides and heights in metres.
  pyramid(0, 0, 230, 139, 3.5)
  pyramid(-334, 354, 215, 136, 3.5, { cased: 0.76 })
  pyramid(-574, 739, 103, 61, 3)
  for (const z of [-48, 2, 52]) pyramid(178, z + 22, 45, 26, 2.6, { jagged: 1.8 })
  for (const x of [-54, 0, 54]) pyramid(x - 575, 850, 36, 21, 2.6, { jagged: 1.8 })
  // Rows of low tombs beside the Great Pyramid.
  for (let i = 0; i < 3; i++)
    for (let k = 0; k < 9; k++) {
      if (random() < 0.15) continue
      const color = tint('#bb9c6c', 0.75 + random() * 0.3)
      const size = [24 + random() * 8, 4 + random() * 4, 11 + random() * 3]
      shape.box(color, [-190 - i * 38, 0, -95 + k * 24], size, 0.93)
      if (i < 1) shape.box(color, [232, 0, -80 + k * 24], size, 0.93)
    }
  // Sand, with a worn edge.
  const [cx, cz] = [-262, 372]
  const [rings, sides] = [44, 150]
  const sand = (ring, side) => {
    const angle = (side / sides) * 2 * Math.PI
    const edge = 0.97 + 0.06 * layers(Math.cos(angle) * 3, Math.sin(angle) * 3, 4)
    // An oval along the row of pyramids, which runs from north-east to south-west.
    const [a, b] = [700, 330].map(
      (r, i) => (ring / rings) * edge * r * (i ? Math.sin(angle) : Math.cos(angle)),
    )
    const [x, z] = [cx + (a * -0.62 + b * 0.78), cz + (a * 0.78 + b * 0.62)]
    return [x, (layers(x * 0.012, 3, z * 0.012) - 0.62) * 9, z]
  }
  for (let ring = 0; ring < rings; ring++)
    for (let side = 0; side < sides; side++) {
      const corners = [
        sand(ring, side),
        sand(ring, side + 1),
        sand(ring + 1, side + 1),
        sand(ring + 1, side),
      ]
      const [x, , z] = corners[0]
      const tone = 0.62 + 0.55 * layers(x * 0.006, 8, z * 0.006) + (random() - 0.5) * 0.05
      shape.add(tint('#dabb8a', tone), ...corners.reverse())
    }
  for (let side = 0; side < sides; side++) {
    const [a, b] = [sand(rings, side), sand(rings, side + 1)]
    shape.add(tint('#8d7048', 0.8), a, b, [b[0], -14, b[2]], [a[0], -14, a[2]])
  }
  return shape
}

/** A pedestal for a statue in metres that stands on `top`. */
function pedestal([x, top, z]) {
  const shape = new Shape()
  const granite = (amount = 1) => tint('#b7a68d', amount)
  const base = top - 47
  const block = (y, w, h, taper = 1, amount = 1) =>
    shape.box(granite(amount), [x, base + y, z], [w, h, w], taper)
  // The old star-shaped fort.
  const points = 11
  const star = (i, y, s) => {
    const r = (i % 2 ? 25 : 32) * s
    const angle = (i / (points * 2)) * 2 * Math.PI
    return [x + r * Math.cos(angle), base + y, z + r * Math.sin(angle)]
  }
  for (let i = 0; i < points * 2; i++) {
    shape.add(
      granite(0.72),
      star(i, 0, 1),
      star(i, 7, 0.97),
      star(i + 1, 7, 0.97),
      star(i + 1, 0, 1),
    )
    shape.add(tint('#7d8a5c', 0.8), [x, base + 7, z], star(i, 7, 0.97), star(i + 1, 7, 0.97))
  }
  block(6, 32, 5, 0.97, 0.85)
  block(11, 28, 9, 0.88, 0.9)
  block(20, 23.5, 1.2, 1, 1.1)
  for (let i = 0; i < 6; i++)
    block(21.2 + i * 1.5, 19.6 - i * 0.12, 1.4, 0.995, 0.9 + (i % 2) * 0.1)
  block(30.2, 20.2, 0.9, 1, 1.1)
  // An open gallery with four columns on each side.
  block(31, 14.5, 8.6, 1, 0.45)
  for (const [i, k] of [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
  ])
    for (const a of [-7.9, -2.6, 2.6, 7.9]) {
      const at = [x + i * 8.3 + k * a, base + 31, z + k * 8.3 + i * a]
      const corner = Math.abs(a) > 5
      shape.box(granite(1), at, [corner ? 3 : 1.3, 8.6, corner ? 3 : 1.3], 0.97)
    }
  block(39.4, 20.4, 1.1, 1.03, 1.1)
  block(40.5, 18, 3.6, 0.97, 0.95)
  block(44.1, 19.6, 0.9, 1, 1.15)
  block(45, 17, 2, 0.96, 1)
  return shape
}

/**
 * A round piece of real terrain from a square grid of heights and a picture of the same square,
 * north up. `side` is the width of the square in metres, `part` how much of it to keep and `raise`
 * exaggerates the relief.
 */
async function terrain(name, { side, part = 0.99, raise, earth, count = 150_000, ...options }) {
  const file = readFileSync(`${sources}/${name}-height.f32`)
  const heights = new Float32Array(new Uint8Array(file).buffer)
  const last = Math.sqrt(heights.length) - 1
  const height = (u, v) => {
    const [x, y] = [u * last, v * last]
    const [i, k] = [Math.min(last - 1, Math.floor(x)), Math.min(last - 1, Math.floor(y))]
    const at = (a, b) => heights[(k + b) * (last + 1) + i + a]
    const [s, t] = [x - i, y - k]
    return (at(0, 0) * (1 - s) + at(1, 0) * s) * (1 - t) + (at(0, 1) * (1 - s) + at(1, 1) * s) * t
  }
  const cells = Math.min(last, 440)
  const [position, normal, uv, index] = [[], [], [], []]
  const e = 1 / last
  for (let k = 0; k <= cells; k++)
    for (let i = 0; i <= cells; i++) {
      // Bends the square grid into a disc, so that the edge is smooth.
      const [a, b] = [(i / cells) * 2 - 1, (k / cells) * 2 - 1]
      const [x, z] = [a * Math.sqrt(1 - (b * b) / 2), b * Math.sqrt(1 - (a * a) / 2)]
      const [u, v] = [0.5 + (x * part) / 2, 0.5 + (z * part) / 2]
      position.push((u - 0.5) * side, height(u, v) * raise, (v - 0.5) * side)
      const slope = raise / (2 * e * side)
      const east = (height(u - e, v) - height(u + e, v)) * slope
      const south = (height(u, v - e) - height(u, v + e)) * slope
      const length = Math.hypot(east, 1, south)
      normal.push(east / length, 1 / length, south / length)
      uv.push(u, v)
      if (i === cells || k === cells) continue
      const n = k * (cells + 1) + i
      index.push(n, n + cells + 1, n + 1, n + 1, n + cells + 1, n + cells + 2)
    }
  const doc = new Document()
  const buffer = doc.createBuffer()
  const accessor = (type, array) =>
    doc.createAccessor().setType(type).setArray(array).setBuffer(buffer)
  const picture = doc
    .createTexture()
    .setMimeType('image/png')
    .setImage(readFileSync(`${sources}/${name}-color.png`))
  const primitive = doc
    .createPrimitive()
    .setAttribute('POSITION', accessor('VEC3', new Float32Array(position)))
    .setAttribute('NORMAL', accessor('VEC3', new Float32Array(normal)))
    .setAttribute('TEXCOORD_0', accessor('VEC2', new Float32Array(uv)))
    .setIndices(accessor('SCALAR', new Uint32Array(index)))
    .setMaterial(doc.createMaterial().setBaseColorTexture(picture))
  doc.createScene().addChild(doc.createNode().setMesh(doc.createMesh().addPrimitive(primitive)))
  await reduce(doc, count, 0.0008)
  await finishScan(name, doc, earth, { wide: 0.7, texture: 2048, ...options })
}

const recipes = {
  async 'pyramids-of-giza'(name) {
    const doc = new Document()
    addShape(doc, giza(), { smooth: 20, shade: 0.7, reach: 0.02, roughness: 0.95 })
    await write(name, doc, { wide: 1, size: 2.4 })
  },
  async 'eiffel-tower'(name) {
    const doc = await read(name)
    await reduce(doc, 110_000, 0.0008)
    const out = new Document()
    addShape(out, shapeOf(doc, '#8a6549'), { smooth: 25, shade: 0.8, reach: 0.12, roughness: 0.6 })
    await write(name, out, { size: 1.2 })
  },
  async 'statue-of-liberty'(name) {
    const doc = await read(name)
    // The sculpture is in metres. Its base is the lowest point.
    let low = Infinity
    for (const p of primitives(doc)) low = Math.min(low, p.getAttribute('POSITION').getMin([])[1])
    const feet = [[], []]
    for (const p of primitives(doc)) {
      const position = p.getAttribute('POSITION')
      for (let i = 0; i < position.getCount(); i++) {
        const at = position.getElement(i, [])
        if (at[1] < low + 1) [0, 1].forEach((k) => feet[k].push(at[k * 2]))
      }
    }
    const middle = feet.map((list) => (Math.min(...list) + Math.max(...list)) / 2)
    const base = pedestal([middle[0], low, middle[1]]).split(3)
    addShape(doc, base, { shade: 0.9, reach: 0.12 })
    await write(name, doc, { turn: 90, size: 1.35 })
  },
  async colosseum(name) {
    const doc = await read(name)
    const from = ([x, , z]) => ((x + 2.3) / 16.2) ** 2 + ((z + 3.8) / 12.6) ** 2
    crop(doc, (p) => from(p) < 1)
    await finishScan(name, doc, '#5d5548', { wide: 0.75, size: 1.05 })
  },
  async 'golden-gate-bridge'(name) {
    const doc = await read(name)
    await reduce(doc, 60_000, 0.0003)
    const out = new Document()
    addShape(out, shapeOf(doc, '#b8452f').split(0.12), { shade: 0.75, reach: 0.05, roughness: 0.6 })
    await write(name, out, { turn: 90, wide: 0.5, size: 1 })
  },
  async 'easter-island'(name) {
    await finishScan(name, await read(name), null, { size: 0.95 })
  },
  async stonehenge(name) {
    const doc = await read(name)
    const from = ([x, , z]) => Math.hypot(x + 1.3, z - 0.75)
    crop(doc, (p) => from(p) < 13)
    await reduce(doc, 90_000, 0.0006)
    await finishScan(name, doc, '#5a4c36', { wide: 0.9, size: 1.35 })
  },
  async 'taj-mahal'(name) {
    const doc = await read(name)
    await reduce(doc, 130_000, 0.001)
    const color = ([x, y, z]) =>
      y > 128 && Math.hypot(x, z - 2) < 12
        ? '#c39a4a'
        : tint('#f0e9dc', 0.94 + 0.1 * layers(x * 0.1, y * 0.1, z * 0.1))
    const out = new Document()
    // Without the website's logo on the terrace in front of the tomb.
    const logo = ([x, y, z]) => Math.abs(x) < 46 && y > 11 && y < 14.5 && z > 69 && z < 88
    const shape = shapeOf(doc, color, (middle) => !logo(middle))
    // An even floor takes soft shadows better than the few long triangles of the original.
    const [cells, half, floor] = [70, 98, 12.6]
    for (let i = 0; i < cells; i++)
      for (let k = 0; k < cells; k++) {
        const at = (a, b) => [(a / cells - 0.5) * 2 * half, floor, (b / cells - 0.5) * 2 * half]
        const tone = 0.86 + 0.06 * ((i + k) % 2) + 0.06 * layers(i * 0.3, 2, k * 0.3)
        shape.add(tint('#e6dccb', tone), at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k))
      }
    // The minarets have two walls so close together that they would shade each other fully.
    const least = ([x, y, z]) => (y > 13 && Math.abs(x) > 80 && Math.abs(z) > 80 ? 0.85 : 0.3)
    addShape(out, shape, { shade: 0.95, reach: 0.14, roughness: 0.5, least })
    await write(name, out, { wide: 0.8, size: 1.1 })
  },
  async 'great-wall'(name) {
    const doc = await read(name)
    const [position] = primitives(doc).map((p) => p.getAttribute('POSITION'))
    const top = position.getMax([])[1]
    let [x, z, n] = [0, 0, 0]
    for (let i = 0; i < position.getCount(); i++) {
      const at = position.getElement(i, [])
      if (at[1] < top - 5) continue
      ;[x, z, n] = [x + at[0], z + at[2], n + 1]
    }
    const from = (p) => Math.hypot(p[0] - x / n, p[2] - z / n)
    crop(doc, (p) => from(p) < 14.5)
    await reduce(doc, 130_000, 0.0015)
    await finishScan(name, doc, '#4d4433', { wide: 0.8, size: 1.1 })
  },
  async 'angkor-wat'(name) {
    const doc = await read(name)
    const from = ([x, , z]) => Math.max(Math.abs(x) / 35, Math.abs(z - 7) / 40)
    crop(doc, (p) => from(p) < 1)
    await reduce(doc, 150_000, 0.0006)
    await finishScan(name, doc, '#4f4536', { wide: 0.85, size: 1.15 })
  },
  async 'sydney-opera-house'(name) {
    const doc = await read(name)
    crop(doc, ([x, y, z]) => x > -16 && x < 27 && z > -16 && z < 10 && y < 30)
    await write(name, doc, { wide: 0.75, size: 1.1, dull: false })
  },
  'machu-picchu': (name) => terrain(name, { side: 4000, part: 0.85, raise: 1.2, earth: '#4a4233' }),
  'mount-fuji': (name) => terrain(name, { side: 26_000, part: 0.8, raise: 1.7, earth: '#453d36' }),
  kilimanjaro: (name) => terrain(name, { side: 44_000, raise: 2, earth: '#4b4036' }),
  uluru: (name) => terrain(name, { side: 5500, part: 0.85, raise: 1.8, earth: '#7a4327' }),
  'grand-canyon': (name) =>
    terrain(name, { side: 18_000, part: 0.85, raise: 1.5, earth: '#7d5038' }),
  async 'christ-the-redeemer'(name) {
    const doc = await read(name)
    await reduce(doc, 60_000, 0.0004)
    const color = ([x, y, z]) => tint('#c9c4b6', 0.85 + 0.25 * layers(x * 2, y * 0.8, z * 2))
    const out = new Document()
    addShape(out, shapeOf(doc, color).split(0.35), { shade: 0.95, reach: 0.12, roughness: 0.8 })
    await write(name, out, { size: 1.1 })
  },
}

/** Finishes a scan and closes its sides with earth. */
async function finishScan(name, doc, earth, options) {
  await doc.transform(prune(), weld())
  if (earth) {
    let low = Infinity
    let high = -Infinity
    for (const p of primitives(doc)) {
      const position = p.getAttribute('POSITION')
      for (let i = 0; i < p.getIndices().getCount(); i++) {
        const y = position.getElement(p.getIndices().getScalar(i), [])[1]
        low = Math.min(low, y)
        high = Math.max(high, y)
      }
    }
    addShape(doc, skirt(doc, earth, low - (high - low) * 0.04), {
      smooth: 85,
      shade: 0,
      roughness: 1,
    })
  }
  await write(name, doc, options)
}

for (const name of only.length ? only : Object.keys(recipes)) await recipes[name](name)
