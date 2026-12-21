import * as T from 'three'
import { useMemo, useEffect } from 'react'
import { useLoader } from '@react-three/fiber'
import { Batch } from '../components/pc/Detail'
import { grain } from './Material'

// The substrate and raised faces share the same UV coordinates. Sides have
// independent metal, moulded resin, and ceramic finishes.
function populate(l, drive) {
  const { point, sx, sy } = l
  const plastic = [],
    metal = [],
    cans = [],
    contacts = [],
    tops = [],
    ink = '#101014',
    nickel = '#abb0b8',
    tin = '#98999d',
    gold = '#e4b55d'
  function box(x, y, w, h, d, c = ink, z = 0, out = plastic) {
    const [u, v] = point([x, y])
    out.push([u, -v, 0.02 + (z + d / 2) / 100, w * sx, h * sy, d / 100, c])
  }
  function disc(x, y, r, d, c, z = 0) {
    const [u, v] = point([x, y])
    cans.push([u, -v, 0.02 + (z + d / 2) / 100, r * sx, r * sy, d / 100, c])
  }
  function face(x, y, w, h, d) {
    const [u, v] = point([x - w / 2, y - h / 2])
    tops.push([u, v, w * sx, h * sy, d])
  }
  function raised([x, y, x1, y1, d], color, alloy = false) {
    box((x + x1) / 2, (y + y1) / 2, x1 - x, y1 - y, d, color, 0, alloy ? metal : plastic)
    face((x + x1) / 2, (y + y1) / 2, x1 - x, y1 - y, d)
  }
  for (const r of l.io) raised(r, tin, true)
  for (const r of l.ports) raised(r, '#24252a')
  for (const r of l.sinks) {
    const [x, y, x1, y1, d] = r
    if (l.dark) {
      raised([x, y, x1, y1, d], '#333438', true)
      continue
    }
    const main = x1 - x > 110
    if (main) {
      for (let i = 0; i < 6; i++)
        box((x + x1) / 2, (y + y1) / 2, x1 - x, y1 - y, 2.4, tin, d - 20 + i * 3, metal)
      box((x + x1) / 2, (y + y1) / 2, x1 - x - 12, y1 - y - 12, d - 1, tin, 0, metal)
      box((x + x1) / 2, (y + y1) / 2, x1 - x, y1 - y, 3, nickel, d - 3, metal)
      face((x + x1) / 2, (y + y1) / 2, x1 - x, y1 - y, d)
    } else {
      box((x + x1) / 2, (y + y1) / 2, x1 - x, y1 - y, 2, tin, 0, metal)
      for (let i = 0; i < 12; i++) {
        const vertical = l.dimm.length === 4
        box(
          vertical ? x + 4 + i * 6.83 : (x + x1) / 2,
          vertical ? (y + y1) / 2 : y + 3 + i * 6.6,
          vertical ? 4.8 : x1 - x,
          vertical ? y1 - y : 4.7,
          d,
          nickel,
          0,
          metal,
        )
      }
    }
  }
  if (l.shield && !drive) raised(l.shield, nickel, true)
  if (drive) {
    box(l.m2[0] + 0.408 / sx, l.m2[1], 0.046 / sx, 0.213 / sy, 8, ink)
    disc(l.m2[0] - 0.361 / sx, l.m2[1], 0.046 / sx, 7, tin)
  }
  if (l.shield && drive) box(...l.m2, l.shield[2] - l.shield[0], l.shield[3] - l.shield[1], 1, ink)
  for (const [x, y] of l.chokes) {
    const s = l.dimm.length === 4 ? 14 : 24
    box(x, y, s, s, 7, '#45474b')
    face(x, y, s, s, 7)
  }
  for (const [x, y] of [...l.caps, ...l.audio]) {
    const audio = l.audio.some(([a, b]) => a === x && b === y),
      d = audio ? 10 : 7
    disc(x, y, 15, d, audio ? gold : '#49494d')
    disc(x, y, 14, 0.53, audio ? '#dbaf65' : nickel, d)
    box(x, y, 8, 1, 0.09, ink, d + 0.54)
    box(x - 3, y, 1, 7, 0.1, ink, d + 0.54)
  }
  for (const [x, y, s] of l.chips) {
    box(x, y, s, s, 1.46, '#23242a')
    face(x, y, s, s, 1.46)
    for (let i = 1; i < s / 2; i++)
      for (const a of [-1, 1]) {
        box(x - s / 2 + i * 2, y + a * (s / 2 + 0.9), 1, 2, 0.57, tin, 0, metal)
        box(x + a * (s / 2 + 0.9), y - s / 2 + i * 2, 2, 1, 0.57, tin, 0, metal)
      }
  }
  for (const [x, y, n, m] of l.banks)
    for (let j = 0; j < m; j++)
      for (let i = 0; i < n; i++) {
        const a = x + i * 6.1,
          b = y + j * 3.58
        box(a, b, 3.37, 1.77, 0.8, (i + j) % 3 ? '#292829' : '#987357')
        for (const sign of [-1, 1]) box(a + sign * 1.96, b, 1.09, 1.87, 0.82, tin, 0, metal)
      }
  for (const [x, y, n] of l.headers) {
    box(x + n * 2.5, y, n * 5, 12, 2, ink)
    for (let i = 0; i < n; i++)
      for (const a of [-3, 3]) box(x + 2.5 + i * 5, y + a, 1.33, 1.33, 5, gold, 2, contacts)
  }
  // Fit the package to its physical socket even when photos have different scales.
  const [px, py] = l.socket
  const starts = [plastic, metal, cans, contacts].map((list) => list.length)
  if (l.am5)
    for (const a of [-1, 1]) {
      box(px, py + a * 86, 126, 15, 7, ink)
      for (const t of [-1, 1]) disc(px + t * 51, py + a * 86, 12, 1, nickel, 7)
    }
  box(px, py, 114, 160, 3, '#141418')
  for (const a of [-1, 1]) {
    box(px + 50 * a, py, 10, 142, 5, nickel, 1, metal)
    box(px, py + 61 * a, 94, 16, 5, nickel, 1, metal)
    box(px, py + 74 * a, 59, 8, 4, tin, 1, metal)
    for (const b of [-1, 1]) {
      disc(px + a * 41, py + b * 64, 11, 1.1, tin, 6)
      box(px + a * 41, py + b * 64, 7, 1, 0.1, ink, 7.2)
    }
  }
  box(px + 61, py, 3.2, 147, 3, nickel, 4, metal)
  box(px + 53, py + 74, 19, 3, 3, nickel, 4, metal)
  for (let i = 0; i < 36; i++)
    for (let j = 0; j < 43; j++) {
      if (i > 10 && i < 25 && j > 11 && j < 31) continue
      box(px + (i - 17.5) * 2.23, py + (j - 21) * 2.27, 1.23, 1.34, 1.4, gold, 3, contacts)
    }
  for (let i = -2; i <= 2; i++)
    for (let j = -2; j <= 2; j++) box(px + i * 5, py + j * 7, 3, 5, 1.1, '#78726a', 3)
  const [cx, cy] = l.cpu
  const kx = 0.00425 / sx,
    ky = (l.am5 ? 0.00368 : 0.00421) / sy
  ;[plastic, metal, cans, contacts].forEach((list, i) => {
    for (const v of list.slice(starts[i])) {
      v[0] = cx + (v[0] - cx) * kx
      v[1] = -cy + (v[1] + cy) * ky
      v[3] *= kx
      v[4] *= ky
    }
  })
  const [a, b] = l.dimmEnds
  for (const x of l.dimm) {
    box(x, (a + b) / 2, 17, b - a, 6, ink)
    for (const sign of [-1, 1]) {
      box(x + sign * 6, (a + b) / 2, 5, b - a, 6, '#26262a', 6)
      for (let j = 0; j < 133; j++)
        box(x + sign * 3.4, a + 17 + (j * (b - a - 34)) / 132, 1.2, 0.85, 3, gold, 6, contacts)
    }
    for (const y of [a + 6, b - 6]) box(x, y, 16, 15, 9, '#36373a', 6)
    box(x, (a + b) / 2 - 9, 9, 4, 6, ink, 6)
  }
  const [ax, ay] = [l.crop[0] + l.power[0] / sx, l.crop[1] + l.power[1] / sy]
  const pitch = 0.042
  box(ax, ay, (2.18 * pitch) / sx, (12.2 * pitch) / sy, 2, ink)
  for (const col of [-1, 0, 1]) {
    box(ax + (col * pitch) / sx, ay, 0.007 / sx, (12.2 * pitch) / sy, 11, '#303137', 2)
  }
  for (let row = 0; row <= 12; row++) {
    box(ax, ay + ((row - 6) * pitch) / sy, (2 * pitch) / sx, 0.006 / sy, 11, '#303137', 2)
    if (row < 12)
      for (const col of [-0.5, 0.5]) {
        box(
          ax + (col * pitch) / sx,
          ay + ((row - 5.5) * pitch) / sy,
          0.011 / sx,
          0.011 / sy,
          7,
          nickel,
          2,
          metal,
        )
      }
  }
  box(ax - 0.049 / sx, ay, 0.009 / sx, 0.074 / sy, 4, '#35373b', 8)
  for (const [x, y, w] of l.slots) {
    box(x + w / 2, y, w, 19, 6, ink)
    for (const a of [-1, 1])
      box(x + w / 2, y + 6 * a, w, 5, 5, l.shield && y === 400 ? nickel : '#28292a', 6, metal)
    for (let i = 0; i < w - 8; i += 2.7) box(x + i + 4, y, 1.6, 4, 1.9, gold, 6, contacts)
    if (w > 100) box(x + w - 11, y, 21, 24, 6, '#28282d', 6)
  }
  if (l.battery) {
    disc(...l.battery, 50, 4, ink)
    disc(...l.battery, 45, 2, nickel, 4)
  }
  const positions = [],
    uv = []
  const outline = new T.Shape()
  outline.moveTo(0, 0)
  outline.lineTo(l.w, 0)
  outline.lineTo(l.w, -l.h)
  outline.lineTo(0, -l.h)
  outline.closePath()
  for (const [x, y] of l.mounts) {
    const hole = new T.Path()
    hole.absarc(x, -y, 0.017, 0, Math.PI * 2, false)
    outline.holes.push(hole)
  }
  const substrate = new T.ExtrudeGeometry(outline, {
    depth: 0.021,
    bevelEnabled: false,
    curveSegments: 16,
  })
  substrate.translate(0, 0, -0.001)
  const profiles = (l.profiles ?? []).map(([height, contour]) => {
    const shape = new T.Shape(contour.map((pixel) => {
      const [x, y] = point(pixel)
      return new T.Vector2(x, -y)
    }))
    const body = new T.ExtrudeGeometry(shape, {
      depth: height / 100, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 3,
    })
    const { position, uv } = body.attributes
    for (let i = 0; i < position.count; i++) {
      uv.setXY(i, (l.crop[0] + position.getX(i) / sx) / 800,
        1 - (l.crop[1] - position.getY(i) / sy) / 600)
    }
    return body
  })
  const surface = new T.ShapeGeometry(outline, 16)
  const vertices = surface.attributes.position
  for (const index of surface.index.array) {
    const x = vertices.getX(index),
      y = vertices.getY(index)
    positions.push(x, y, 0.02014)
    uv.push((l.crop[0] + x / sx) / 800, 1 - (l.crop[1] - y / sy) / 600)
  }
  surface.dispose()
  for (const [x, y, w, h, d] of tops) {
    const [x0, y0, x1, y1] = l.crop
    for (const [u, v] of [
      [0, 0],
      [0, 1],
      [1, 1],
      [0, 0],
      [1, 1],
      [1, 0],
    ]) {
      const i = x + u * w,
        j = y + v * h
      positions.push(i, -j, 0.02014 + d / 100)
      uv.push((x0 + i / l.sx) / 800, 1 - (y0 + j / l.sy) / 600)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.computeVertexNormals()
  return { plastic, metal, cans, contacts, geometry, substrate, profiles }
}
export default function MeasuredBoard({ layout, drive, id }) {
  const map = useLoader(T.TextureLoader, '/hardware/' + id + '.jpg')
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  const { plastic, metal, cans, contacts, geometry, substrate, profiles } = useMemo(
    () => populate(layout, drive),
    [layout, drive],
  )
  useEffect(
    () => () => {
      geometry.dispose()
      substrate.dispose()
      profiles.forEach((body) => body.dispose())
    },
    [geometry, substrate, profiles],
  )
  return (
    <group position={layout.origin}>
      {profiles.map((body) => (
        <mesh key={body.uuid} geometry={body} position={[0, 0, 0.02]} castShadow receiveShadow>
          <meshStandardMaterial attach="material-0" map={map} roughness={0.45} metalness={0.38} />
          <meshStandardMaterial attach="material-1" color="#333438" metalness={0.72} roughness={0.38} />
        </mesh>
      ))}
      {layout.mounts.map(([x, y], i) => (
        <mesh key={i} position={[x, -y, 0.0208]}>
          <ringGeometry args={[0.017, 0.037, 40]} />
          <meshStandardMaterial color="#bcb9b1" metalness={0.76} roughness={0.36} />
        </mesh>
      ))}
      <mesh geometry={substrate} castShadow receiveShadow>
        <meshStandardMaterial color="#15191c" />
      </mesh>
      <mesh geometry={geometry} receiveShadow>
        <meshStandardMaterial
          map={map}
          roughness={0.54}
          metalness={0.24}
          roughnessMap={grain()}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-2}
        />
      </mesh>
      <Batch items={plastic} />
      <Batch items={metal} metal={0.72} />
      <Batch items={cans} round metal={0.78} />
      <Batch items={contacts} metal={0.61} />
    </group>
  )
}
