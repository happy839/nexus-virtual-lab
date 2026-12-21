import { useMemo, useEffect } from 'react'
import * as T from 'three'
import { Batch, Plate } from './Detail'

// Coordinates measured from the rear, top corner of the PCB, in 100 mm units.
function fabricate(l, model, design, driveMounted) {
  const { tone, vrm, slots, covers, chipset, chokes } = design
  const {
    w,
    h,
    n,
    mini,
    cpu: [cx, cy],
    ram: [rx, ry],
    slot,
    drive: [dx, dy],
    power: [px, py],
  } = l
  const parts = [],
    metal = [],
    round = [],
    gold = []
  const ink = '#101215',
    plastic = '#26292d',
    nickel = '#c3c7cc',
    alu = '#747980',
    bronze = '#e4b967'
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w * 640)
  canvas.height = Math.round(h * 640)
  const c = canvas.getContext('2d')
  c.scale(canvas.width / w, canvas.height / h)
  c.fillStyle = '#202428'
  c.fillRect(0, 0, w, h)
  let seed = 177 + chokes * 2039 + slots.length * 823
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 55; i++) {
    const x = rand() * w,
      y = rand() * h,
      s = rand() > 0.5 ? 1 : -1
    for (let k = 0; k < 10; k++) {
      c.beginPath()
      c.moveTo(x + k * 0.006, y)
      c.lineTo(x + k * 0.006, y + 0.12)
      c.lineTo(x + k * 0.006 + s * 0.135, y + 0.255)
      c.lineTo(x + k * 0.006 + s * 0.135, y + 0.72)
      c.lineWidth = 0.002
      c.strokeStyle = i % 3 ? '#363c3d' : '#444440'
      c.stroke()
    }
  }
  for (let i = 0; i < 1350; i++) {
    c.fillStyle = i % 6 ? '#53524a' : '#a49062'
    c.fillRect(rand() * w, rand() * h, 0.006, 0.006)
  }
  function print(str, x, y, size = 0.032) {
    c.fillStyle = '#e3e3dd'
    c.font = 'bold ' + size * 640 + 'px Arial'
    c.save()
    c.scale(1 / 640, 1 / 640)
    c.fillText(str, x * 640, y * 640)
    c.restore()
  }
  function block(x, y, a, b, d, color = plastic, z = 0.02, list = parts) {
    list.push([x, -y, z + d / 2, a, b, d, color])
    if (z === 0.02 && a + b > 0.15) {
      c.shadowColor = '#000'
      c.shadowBlur = 13
      c.shadowOffsetY = 7
      c.fillStyle = '#090b10'
      c.fillRect(x - a / 2, y - b / 2, a, b)
      c.shadowBlur = 0
      c.shadowOffsetY = 0
    }
  }
  const steel = (x, y, a, b, d, color = alu, z) => block(x, y, a, b, d, color, z, metal)
  const disc = (x, y, r, d, color, z = 0.02) => round.push([x, -y, z + d / 2, r, r, d, color])
  function bolt(x, y, z = 0.02) {
    disc(x, y, 0.09, 0.005, bronze, z)
    disc(x, y, 0.071, 0.017, nickel, z + 0.005)
    block(x, y, 0.044, 0.009, 0.002, ink, z + 0.022)
    block(x, y, 0.009, 0.044, 0.002, ink, z + 0.022)
  }
  // Power stages, capacitors, and rear connector cages.
  for (let i = 0; i < 6; i++) {
    const y = 0.25 + i * 0.18
    steel(0.117, y, 0.28, 0.166, i % 2 ? 0.276 : 0.224, i % 2 ? alu : nickel)
    steel(0.12, y, 0.19, 0.115, 0.006, '#565c63', i % 2 ? 0.296 : 0.244)
    for (const x of [0.06, 0.18]) steel(x, y, 0.018, 0.064, 0.008, nickel, i % 2 ? 0.302 : 0.25)
  }
  if (!mini) {
    if (vrm !== 'bare') {
      const wide = vrm === 'tower'
      steel(0.414, 0.78, 0.295, 1.16, 0.175, '#282c32')
      for (let i = 0; i < 11; i++) steel(0.284 + i * 0.026, 0.78, 0.016, 1.15, 0.054, tone, 0.195)
      if (wide) {
        steel(0.299, 0.735, 0.523, 1.207, 0.048, tone, 0.311)
        steel(0.401, 0.733, 0.143, 1.179, 0.012, ink, 0.359)
        for (let i = 0; i < 8; i++) steel(0.175, 0.299 + i * 0.096, 0.15, 0.031, 0.008, '#1f242c', 0.359)
      }
    }
    for (let i = 0; i < chokes; i++) {
      const y = 0.328 + (i * 0.944) / chokes
      block(0.64, y, 0.096, 0.8 / chokes, 0.072, '#42454a')
      disc(0.737, y, 0.065, 0.077, nickel)
      disc(0.737, y, 0.054, 0.002, alu, 0.097)
      if (vrm === 'bare') {
        block(0.499, y, 0.063, 0.065, 0.019, ink)
        block(0.416, y, 0.063, 0.065, 0.019, ink)
        for (let j = 0; j < 4; j++) steel(0.368 + j * 0.052, y + 0.043, 0.026, 0.013, 0.009)
      }
    }
    for (let i = 0; i < 7; i++) {
      const x = 0.72 + i * 0.113
      block(x, 0.27, 0.097, 0.091, 0.067, '#515459')
      disc(x, 0.364, 0.069, 0.082, nickel)
      if (['split', 'tower'].includes(vrm)) {
        steel(x, 0.14, 0.108, 0.124, 0.129, '#40454c')
        for (let j = -1; j <= 1; j++) steel(x + 0.032 * j, 0.14, 0.021, 0.12, 0.022, tone, 0.149)
      } else block(x, 0.14, 0.074, 0.091, 0.025, ink)
    }
    block(0.364, 0.091, 0.288, 0.122, 0.116)
    for (let j = 0; j < 8; j++)
      block(
        0.26 + (j % 4) * 0.068,
        0.06 + Math.floor(j / 4) * 0.062,
        0.046,
        0.044,
        0.005,
        '#08090b',
        0.136,
      )
  }
  if (mini) {
    for (let i = 0; i < chokes; i++) {
      block(0.341, 0.344 + i * 0.126, 0.085, 0.096, 0.069)
      disc(0.43, 0.344 + i * 0.126, 0.048, 0.063, nickel)
    }
    steel(0.796, 0.139, 0.719, 0.149, 0.132, tone)
  }
  if (covers.includes(1) && !driveMounted) {
    steel(dx, dy, 1.032, 0.168, 0.066, tone)
    for (let i = 0; i < 4; i++) steel(dx + 0.21 + i * 0.058, dy, 0.018, 0.16, 0.004, ink, 0.086)
  }
  // Retention frame, latch and a recessed land grid.
  block(cx, cy, 0.51, 0.55, 0.03, ink)
  for (const s of [-1, 1]) {
    steel(cx + s * 0.225, cy, 0.044, 0.511, 0.037, nickel, 0.05)
    steel(cx, cy + s * 0.24, 0.412, 0.046, 0.037, nickel, 0.05)
    for (const t of [-1, 1]) disc(cx + s * 0.318, cy + t * 0.323, 0.059, 0.005, alu)
  }
  steel(cx + 0.27, cy, 0.014, 0.53, 0.018, nickel, 0.084)
  steel(cx + 0.25, cy + 0.26, 0.065, 0.017, 0.018, nickel, 0.084)
  for (let j = 0; j < 28; j++)
    for (let i = 0; i < 24; i++) {
      if (i >= 7 && i < 17 && j >= 9 && j < 19) continue
      gold.push([cx + (i - 11.5) * 0.015, -cy + (j - 13.5) * 0.014, 0.056, 0.01, 0.009, 0.011, bronze])
    }
  for (let i = 0; i < 12; i++)
    steel(
      cx + ((i % 4) - 1.5) * 0.03,
      cy + (Math.floor(i / 4) - 1) * 0.032,
      0.02,
      0.012,
      0.012,
      alu,
      0.05,
    )
  // DIMM key, spring contacts, end latches.
  for (let i = 0; i < n; i++) {
    const x = rx + 0.135 * i
    block(x, ry, 0.093, 1.38, 0.101, i % 2 ? '#484d54' : plastic)
    block(x, ry, 0.042, 1.327, 0.002, ink, 0.121)
    for (let j = 0; j < 75; j++)
      for (const s of [-1, 1])
        block(x + s * 0.021, ry - 0.637 + j * 0.017, 0.009, 0.008, 0.003, bronze, 0.123, gold)
    for (const s of [-1, 1]) block(x, ry + s * 0.693, 0.088, 0.09, 0.053, '#72777e', 0.122)
    block(x, ry - 0.061, 0.06, 0.021, 0.011, plastic, 0.125)
    print((i < 2 ? 'A' : 'B') + (1 + (i % 2)), x - 0.023, 0.081)
  }
  block(px, py, 0.14, 0.6, 0.121)
  for (let j = 0; j < 12; j++)
    for (const s of [-1, 1])
      block(px + s * 0.032, py + (j - 5.5) * 0.049, 0.042, 0.036, 0.003, '#050607', 0.141)
  print('ATX_PWR', px - 0.085, py - 0.321, 0.027)
  block(dx + 0.412, dy, 0.053, 0.214, 0.063)
  disc(dx - 0.361, dy, 0.054, 0.034, bronze)
  print('M2_1   PCIe  4.0', dx - 0.36, dy + 0.061, 0.028)
  const pci = (y, len) => {
    steel(0.18 + len / 2, y, len, 0.112, 0.095, y === slot ? nickel : plastic)
    block(0.18 + len / 2, y, len - 0.012, 0.084, 0.014, plastic, 0.115)
    block(0.18 + len / 2, y, len - 0.048, 0.032, 0.004, ink, 0.129)
    for (let i = 0; i < len * 80 - 6; i++)
      block(0.214 + i * 0.0125, y, 0.006, 0.014, 0.002, bronze, 0.133, gold)
    block(0.18 + len, y, 0.09, 0.072, 0.035, plastic, 0.128)
  }
  pci(slot, 1.088)
  if (!mini) {
    print((model || 'ATX').toUpperCase(), 0.208, slot - 0.095, 0.046)
    print('PCI_E1', 0.182, slot + 0.107, 0.025)
    const rows = h > 2.5 ? [2.066, 2.302, 2.538, 2.775] : [2.059, 2.261]
    for (let j = 1; j < slots.length; j++) {
      const row = rows[Math.round(((j - 1) * (rows.length - 1)) / Math.max(1, slots.length - 2))]
      pci(row, slots[j] === 'L' ? 1.088 : 0.294)
    }
    if (!slots.slice(1).includes('L') || h > 2.5) {
      disc(1.421, 2.103, 0.19, 0.041, ink)
      disc(1.421, 2.103, 0.173, 0.046, nickel)
      steel(1.421, 2.103, 0.054, 0.005, 0.003, alu, 0.066)
      steel(1.421, 2.103, 0.005, 0.054, 0.003, alu, 0.066)
    }
    const bridge = chipset === 'bridge'
    steel(1.919, bridge ? 2.028 : 1.981, 0.495, bridge ? 0.532 : 0.422, 0.069, '#2e3238')
    if (chipset === 'rotor') {
      disc(1.919, 1.981, 0.396, 0.042, ink, 0.089)
      disc(1.919, 1.981, 0.303, 0.053, tone, 0.089)
    } else
      for (let j = 0; j < 16; j++)
        steel(
          1.698 + j * 0.0295,
          1.98,
          0.02,
          bridge ? 0.49 : chipset === 'crest' ? 0.246 + j * 0.011 : 0.411,
          0.037,
          tone,
          0.089,
        )
    for (const index of covers.filter((i) => i > 1)) {
      const y = h > 2.5 ? [0, 0, 2.185, 2.42, 2.656][index] : 2.162
      steel(0.901, y, 0.884, 0.095, 0.07, tone)
      disc(0.521, y, 0.046, 0.01, nickel, 0.09)
    }
    for (const row of rows) {
      for (let j = 0; j < 10; j++) {
        const x = 0.25 + j * 0.123
        if (covers.some((i) => i > 1) && j >= 2) continue
        block(x, row - 0.095, 0.048, 0.043, 0.013, ink)
        for (let k = 0; k < 3; k++) steel(x + (k - 1) * 0.018, row - 0.064, 0.008, 0.015, 0.01)
      }
    }
    for (let j = 0; j < 3; j++) block(w - 0.11, 1.756 + j * 0.149, 0.185, 0.132, 0.139)
    for (let i = 0; i < 5; i++) {
      const x = 0.28 + i * 0.26
      block(x, h - 0.087, 0.214, 0.101, 0.038)
      for (let j = 0; j < 10; j++)
        block(
          x + ((j % 5) - 2) * 0.04,
          h - 0.107 + Math.floor(j / 5) * 0.04,
          0.011,
          0.011,
          0.055,
          bronze,
          0.058,
          gold,
        )
    }
    for (let j = 0; j < 5; j++) disc(0.076, 1.78 + j * 0.113, 0.08, 0.099, j % 2 ? bronze : nickel)
    for (const [x, y] of [
      [2.29, 1.353],
      [0.227, 1.509],
      [1.92, 2.301],
    ]) {
      block(x, y, 0.126, 0.126, 0.021, ink)
      for (let i = 0; i < 10; i++)
        for (const t of [-1, 1]) {
          steel(x + t * 0.072, y + (i - 4.5) * 0.012, 0.019, 0.006, 0.012)
          steel(x + (i - 4.5) * 0.012, y + t * 0.072, 0.006, 0.019, 0.012)
        }
    }
  }
  for (const [x, y] of l.mounts) bolt(x, y)
  // Pack soldered footprints into unoccupied substrate. Reject an entire
  // footprint when its pads would overlap a slot, mounting boss or IC.
  const blocked = [...parts, ...round, ...metal].map(([x, y, , a, b]) => [x, -y, a * 0.5, b * 0.5])
  function space(x, y, a, b) {
    if (x - a < 0.022 || x + a > w - 0.022 || y - b < 0.022 || y + b > h - 0.022) return false
    if (Math.abs(y - dy) < 0.122 && Math.abs(x - dx) < 0.57) return false
    if (!mini && y < slot - 0.06 && y > slot - 0.14 && x < 1.43) return false
    if (x > rx - 0.07 && x < rx + 0.135 * (n - 1) + 0.07 && y < 1.6) return false
    if (
      blocked.some(([u, v, r, t]) => Math.abs(x - u) < a + r + 0.008 && Math.abs(y - v) < b + t + 0.008)
    )
      return false
    blocked.push([x, y, a, b])
    return true
  }
  const count = mini ? 9 : Math.round(w * h * 3.5)
  for (let i = 0; i < count; i++) {
    const r = i % 4 === 0 ? 0.067 : 0.043
    for (let j = 0; j < 32; j++) {
      const x = rand() * w,
        y = rand() * h
      if (!space(x, y, r + 0.017, r + 0.017)) continue
      block(x, y, 2 * r, 2 * r, 0.018, '#28272a')
      for (let p = -r + 0.008; p < r; p += 0.013)
        for (const sign of [-1, 1]) {
          steel(x + p, y + sign * (r + 0.007), 0.006, 0.016, 0.009, nickel)
          steel(x + sign * (r + 0.007), y + p, 0.016, 0.006, 0.009, nickel)
        }
      disc(x - r * 0.62, y - r * 0.62, 0.011, 0.002, alu, 0.039)
      print('U' + (i + 1), x - r, y - r - 0.014, 0.019)
      break
    }
  }
  for (let i = 0; i < 850; i++) {
    const x = rand() * w,
      y = rand() * h,
      cols = 1 + Math.floor(rand() * 4)
    if (!space(x, y, 0.016 * cols, 0.036)) continue
    for (let a = 0; a < cols; a++)
      for (let b = -1; b <= 1; b++) {
        const u = x + (a - (cols - 1) * 0.5) * 0.032,
          v = y + b * 0.022
        block(u, v, 0.016, 0.012, 0.008, rand() > 0.62 ? '#ad875a' : '#343339')
        for (const sign of [-1, 1]) steel(u + sign * 0.011, v, 0.006, 0.012, 0.007, nickel)
      }
  }
  if (!mini) {
    for (let i = 0; i < 4; i++)
      print(['JAUD1', 'USB_1', 'USB_2', 'JFP1'][i], 0.22 + i * 0.26, h - 0.158, 0.021)
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return { parts, round, metal, gold, map }
}
export default function InstalledBoard({ layout: l, model, driveMounted = false }) {
  const design = l.design || {
    vrm: 'split',
    tone: '#565a62',
    slots: 'LS',
    covers: [],
    chipset: 'steps',
    chokes: 8,
  }
  const { parts, round, metal, gold, map } = useMemo(
    () => fabricate(l, model, design, driveMounted),
    [l, model, l.design, driveMounted],
  )
  useEffect(() => () => map.dispose(), [map])
  return (
    <group position={l.origin}>
      <mesh castShadow receiveShadow position={[l.w / 2, -l.h / 2, 0]}>
        <boxGeometry args={[l.w, l.h, 0.04]} />
        <meshStandardMaterial map={map} metalness={0.2} roughness={0.54} />
      </mesh>
      <Batch items={parts} />
      <Batch items={metal} metal={0.73} />
      <Batch round items={round} metal={0.76} />
      <Batch items={gold} metal={0.64} />
      {!l.mini && (
        <>
          {design.vrm !== 'bare' && (
            <Plate
              position={[0.413, -0.784, design.vrm === 'tower' ? 0.373 : 0.252]}
              rotation={[0, 0, Math.PI / 2]}
              width={0.795}
              height={0.175}
              text={model?.split(' ')[0] || 'PRO'}
            />
          )}
          <Plate
            position={[1.914, -1.987, 0.128]}
            width={0.461}
            height={0.103}
            text={model?.match(/[ABXZH]\d{3}M?/i)?.[0] || 'PRO'}
          />
        </>
      )}
    </group>
  )
}
