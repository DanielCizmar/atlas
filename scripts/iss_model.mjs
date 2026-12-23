// Reduces NASA's IGOAL model of the ISS (96 MB, 2.7 million triangles) for the web.
//
// Source: "3D Models/International Space Station (ISS) (D) (IGOAL)/International Space Station
// (ISS).glb" in https://github.com/nasa/NASA-3D-Resources
//
// Run in a folder outside the repository after
//   pnpm add @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions \
//     meshoptimizer draco3dgltf sharp
//
//   node iss_model.mjs SOURCE iss.glb 0.04 0.7 1024
//   node iss_model.mjs SOURCE iss-small.glb 0.08 1.1 512
//
// The numbers are the largest error and the smallest separate piece to keep, both in metres, and
// the size of the largest textures in pixels.
import process from 'node:process'
import { Logger, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import {
  clearNodeTransform,
  dedup,
  flatten,
  join,
  meshopt,
  prune,
  weld,
} from '@gltf-transform/functions'
import draco from 'draco3dgltf'
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import sharp from 'sharp'

const [source, target, ...numbers] = process.argv.slice(2)
const [maxError, smallest, textureSize] = numbers.map(Number)
/** Cosine of the sharpest angle that still looks smooth, about 35 degrees. */
const smoothEdge = 0.82

await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready])
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco.createDecoderModule(),
  'meshopt.encoder': MeshoptEncoder,
})
io.setLogger(new Logger(Logger.Verbosity.ERROR))
const doc = await io.read(source)
const root = doc.getRoot()
const buffer = root.listBuffers()[0]
const primitives = () => root.listMeshes().flatMap((mesh) => mesh.listPrimitives())
const accessor = (type, array) =>
  doc.createAccessor().setType(type).setArray(array).setBuffer(buffer)

// The file is in inches and mirrored by a negative root scale, which puts Columbus to port.
// Afterwards it is in metres with +X forward, +Y to the zenith and +Z to starboard.
root
  .listNodes()
  .find((node) => node.getName() === 'SSREF_IGOAL')
  .setScale([0.0254, 0.0254, 0.0254])
  .setRotation([1, 0, 0, 0])

for (const material of root.listMaterials()) {
  // The scene has no surroundings to reflect, so bare metal would turn black.
  material
    .setMetallicRoughnessTexture(null)
    .setMetallicFactor(0)
    .setRoughnessFactor(0.65)
    .setNormalTexture(null)
    .setOcclusionTexture(null)
  // Both faces of the thin roll-out arrays would flicker through each other.
  if (material.getName() === 'IROSA') material.setDoubleSided(false)
  if (material.getAlphaMode() === 'BLEND') material.setAlphaMode('MASK').setAlphaCutoff(0.5)
}

// One mesh per material, in world coordinates.
await doc.transform(prune(), dedup(), flatten(), join({ keepNamed: false }))
for (const node of root.listNodes()) if (node.getMesh()) clearNodeTransform(node)
for (const primitive of primitives())
  for (const name of primitive.listSemantics())
    if (name !== 'POSITION' && name !== 'TEXCOORD_0') primitive.setAttribute(name, null)
await doc.transform(weld())

/** For each vertex, the first one at the same place to the millimetre. */
function mergePositions(positions) {
  const first = new Map()
  return Uint32Array.from({ length: positions.length / 3 }, (_, i) => {
    const key = [0, 1, 2].map((axis) => Math.round(positions[i * 3 + axis] * 1000)).join()
    if (!first.has(key)) first.set(key, i)
    return first.get(key)
  })
}

/** Leaves out bolts, handrails and other pieces that nothing connects to a larger one. */
function dropSmallPieces(indices, positions, merged) {
  const parent = Uint32Array.from(merged, (_, i) => i)
  const find = (i) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]]
    return i
  }
  for (let i = 0; i < indices.length; i += 3) {
    const piece = find(merged[indices[i]])
    parent[find(merged[indices[i + 1]])] = piece
    parent[find(merged[indices[i + 2]])] = piece
  }
  const boxes = new Map()
  merged.forEach((vertex, i) => {
    const piece = find(vertex)
    if (!boxes.has(piece)) boxes.set(piece, { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] })
    const { min, max } = boxes.get(piece)
    for (let axis = 0; axis < 3; axis++) {
      min[axis] = Math.min(min[axis], positions[i * 3 + axis])
      max[axis] = Math.max(max[axis], positions[i * 3 + axis])
    }
  })
  return indices.filter((_, i) => {
    const { min, max } = boxes.get(find(merged[indices[i - (i % 3)]]))
    return Math.hypot(...max.map((value, axis) => value - min[axis])) >= smallest
  })
}

/** Averages the normals of neighbouring triangles, except across sharp edges. */
function smoothNormals(indices, positions, merged) {
  const count = indices.length / 3
  const faces = new Float32Array(indices.length)
  const lengths = new Float32Array(count)
  const around = new Map()
  for (let face = 0; face < count; face++) {
    const corners = [0, 1, 2].map((k) => indices[face * 3 + k])
    const [a, b, c] = corners.map((i) => positions.subarray(i * 3, i * 3 + 3))
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    faces.set(normal, face * 3)
    lengths[face] = Math.hypot(...normal) || 1e-12
    for (const corner of corners) {
      const vertex = merged[corner]
      if (!around.has(vertex)) around.set(vertex, [])
      around.get(vertex).push(face)
    }
  }
  const normals = new Float32Array(indices.length * 3)
  indices.forEach((index, corner) => {
    const face = Math.floor(corner / 3)
    const sum = [0, 0, 0]
    for (const other of around.get(merged[index])) {
      let cosine = 0
      for (let k = 0; k < 3; k++) cosine += faces[face * 3 + k] * faces[other * 3 + k]
      cosine /= lengths[face] * lengths[other]
      if (other !== face && cosine <= smoothEdge) continue
      for (let k = 0; k < 3; k++) sum[k] += faces[other * 3 + k]
    }
    const length = Math.hypot(...sum) || 1
    normals.set(
      sum.map((value) => value / length),
      corner * 3,
    )
  })
  return normals
}

for (const primitive of primitives()) {
  const positions = Float32Array.from(primitive.getAttribute('POSITION').getArray())
  const merged = mergePositions(positions)
  let indices = Uint32Array.from(primitive.getIndices().getArray())
  indices = dropSmallPieces(indices, positions, merged)
  const thin = primitive.getMaterial()?.getName() === 'IROSA'
  if (indices.length)
    [indices] = MeshoptSimplifier.simplify(
      indices,
      positions,
      3,
      3,
      thin ? Math.min(maxError, 0.02) : maxError,
      ['ErrorAbsolute', 'Prune'],
    )
  if (!indices.length) {
    primitive.dispose()
    continue
  }
  // One vertex per corner for now. Welding joins the equal ones again.
  const spread = (array, size, map = (value) => value) => {
    const result = new Float32Array(indices.length * size)
    indices.forEach((index, corner) => {
      for (let k = 0; k < size; k++) result[corner * size + k] = map(array[index * size + k])
    })
    return result
  }
  const uv = primitive.getAttribute('TEXCOORD_0')?.getArray()
  primitive
    .setIndices(null)
    .setAttribute('POSITION', accessor('VEC3', spread(positions, 3)))
    .setAttribute('NORMAL', accessor('VEC3', smoothNormals(indices, positions, merged)))
  if (uv) {
    // Coarser steps compress better and stay below a texel.
    const rounded = spread(uv, 2, (value) => Math.round(value * 4096) / 4096)
    primitive.setAttribute('TEXCOORD_0', accessor('VEC2', rounded))
  }
}
await doc.transform(prune(), weld(), dedup())

for (const texture of root.listTextures()) {
  const width = texture.getSize()[0]
  const size = Math.min(width, width >= 2048 ? textureSize : textureSize / 2)
  const image = sharp(texture.getImage()).resize(size, size, { fit: 'inside' })
  texture.setImage(await image.webp({ quality: 78 }).toBuffer()).setMimeType('image/webp')
}
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'high' }))
for (const extension of root.listExtensionsUsed())
  if (extension.extensionName === 'KHR_draco_mesh_compression') extension.dispose()
await io.write(target, doc)
