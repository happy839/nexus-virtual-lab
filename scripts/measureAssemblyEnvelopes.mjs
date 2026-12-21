import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { Box3, Group, Texture, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const assetDir = new URL('../public/models/x870/', import.meta.url)
const source = await readFile(new URL('../src/studio/BlenderParts.jsx', import.meta.url), 'utf8')
const cases = Array.from(source.match(/export const caseAssets = \{([^}]+)\}/)[1]
  .matchAll(/'([^']+)': '([^']+)'/g), ([, id, asset]) => [id, asset])
const loader = new GLTFLoader()
loader.register(() => ({ name: 'geometry-only', loadTexture: () => Promise.resolve(new Texture()) }))

async function model(asset) {
  const data = await readFile(new URL(`${asset}.glb`, assetDir))
  const { scene } = await loader.parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), '')
  const root = new Group()
  root.rotation.x = Math.PI / 2
  root.scale.setScalar(10)
  root.add(scene)
  root.updateMatrixWorld(true)
  return root
}

const round = (value) => Math.round(value * 10000) / 10000
const front = {}
for (const [id, asset] of cases) {
  const root = await model(asset)
  let limit = Infinity
  let reached = false
  const position = new Vector3()
  root.traverse((mesh) => {
    if (!mesh.isMesh || !/fan/i.test(mesh.name)) return
    const points = mesh.geometry.attributes.position
    for (let index = 0; index < points.count; index++) {
      position.fromBufferAttribute(points, index).applyMatrix4(mesh.matrixWorld)
      if (position.x < .65) continue
      limit = Math.min(limit, position.x)
      reached = true
    }
  })
  assert.ok(reached, `${id}: front intake not found`)
  front[id] = round(limit)
}

const bounds = {}
const graphicsTop = {}
const step = [.08, .04]

function clip(points, axis, edge, direction) {
  const result = []
  for (let index = 0; index < points.length; index++) {
    const current = points[index]
    const next = points[(index + 1) % points.length]
    const inside = (current[axis] - edge) * direction >= 0
    const nextInside = (next[axis] - edge) * direction >= 0
    if (inside) result.push(current)
    if (inside !== nextInside) {
      const fraction = (edge - current[axis]) / (next[axis] - current[axis])
      result.push(current.map((value, coordinate) => value + (next[coordinate] - value) * fraction))
    }
  }
  return result
}

function topGrid(triangles, box) {
  const origin = [Math.floor(box.min.x / step[0]) * step[0], Math.floor(box.min.z / step[1]) * step[1]]
  const columns = Math.ceil((box.max.x - origin[0]) / step[0])
  const rows = Math.ceil((box.max.z - origin[1]) / step[1])
  const top = Array(columns * rows).fill(null)
  for (const triangle of triangles) {
    const [left, right, back, front] = [[0, Math.min], [0, Math.max], [2, Math.min], [2, Math.max]]
      .map(([axis, range]) => range(...triangle.map((point) => point[axis])))
    for (let col = Math.max(0, Math.floor((left - origin[0]) / step[0]));
      col <= Math.min(columns - 1, Math.floor((right - origin[0]) / step[0])); col++) {
      const horizontal = origin[0] + col * step[0]
      const strip = clip(clip(triangle, 0, horizontal, 1), 0, horizontal + step[0], -1)
      for (let row = Math.max(0, Math.floor((back - origin[1]) / step[1]));
        row <= Math.min(rows - 1, Math.floor((front - origin[1]) / step[1])); row++) {
        const sideways = origin[1] + row * step[1]
        const section = clip(clip(strip, 2, sideways, 1), 2, sideways + step[1], -1)
        if (!section.length) continue
        const key = row * columns + col
        top[key] = Math.max(top[key] ?? -Infinity, ...section.map((point) => point[1]))
      }
    }
  }
  return { origin: origin.map(round), step, columns, rows, top: top.map((value) => value === null ? null : round(value)) }
}

for (const [id, asset] of [
  ['gpu-rtx4090-24g', 'gpu4090'], ['gpu-rtx4080s-16g', 'suprim'],
  ['cool-ak400', 'ak400'], ['cool-nhu12s', 'noctua'], ['ram-32-ddr5-6000', 'ram'],
]) {
  const root = await model(asset)
  const box = new Box3()
  const triangles = []
  root.traverse((mesh) => {
    if (!mesh.isMesh || /display.outputs/i.test(mesh.name)) return
    const points = mesh.geometry.attributes.position
    const point = new Vector3()
    for (let index = 0; index < points.count; index++) {
      point.fromBufferAttribute(points, index).applyMatrix4(mesh.matrixWorld)
      box.expandByPoint(point)
    }
    if (id.startsWith('gpu-')) {
      const faces = mesh.geometry.index
      const count = faces?.count ?? points.count
      for (let index = 0; index < count; index += 3) {
        const face = [0, 1, 2].map((offset) => point.fromBufferAttribute(points,
          faces ? faces.getX(index + offset) : index + offset).applyMatrix4(mesh.matrixWorld).toArray())
        if (face.some((vertex) => vertex[1] > .06)) triangles.push(face)
      }
    }
  })
  bounds[id] = [box.min.toArray().map(round), box.max.toArray().map(round)]
  if (triangles.length) graphicsTop[id] = topGrid(triangles, box)
}

const output = JSON.stringify({ front, bounds, graphicsTop }, null, 2)
  .replace(/"top": \[([\s\S]*?)\n\s*\]/g, (_, values) => `"top": [${values.trim().replace(/\s+/g, '')}]`) + '\n'
const target = new URL('../src/studio/assembly-envelopes.json', import.meta.url)
if (process.argv.includes('--check')) {
  assert.equal(output, await readFile(target, 'utf8'), 'Runtime envelopes no longer match the exported GLBs.')
} else {
  await writeFile(target, output)
}
console.log(`Measured ${cases.length} fan intakes and ${Object.keys(bounds).length} Blender part envelopes.`)
