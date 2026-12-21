import { useEffect, useMemo } from 'react'
import * as T from 'three'
import { RoundedBox } from '@react-three/drei/core/RoundedBox.js'
import { Batch, Plate } from '../components/pc/Detail'
import { grain } from './Material'
import { drives } from './drives'

function sticker(item) {
  const [style, family, color] = drives[item.id]
  const c = document.createElement('canvas')
  c.width = 600
  c.height = 810
  const g = c.getContext('2d')
  g.fillStyle = '#eaeae7'
  g.beginPath()
  g.roundRect(0, 0, 600, 810, style === 'waist' ? 77 : 17)
  g.fill()
  g.clip()
  g.fillStyle = color
  g.fillRect(0, 0, 600, 130)
  g.fillRect(0, 701, 600, 109)
  g.fillStyle = 'white'
  g.font = 'bold 61px Arial'
  g.fillText(family, 44, 86, 523)
  g.font = '32px monospace'
  g.fillText('SATA   /   ' + item.compatible.rpm + ' RPM', 44, 766)
  g.fillStyle = '#222'
  g.font = 'bold 92px Arial'
  g.fillText(item.compatible.capacity / 1000 + ' TB', 39, 237)
  g.font = '28px monospace'
  g.fillText('3.5 INCH HDD', 337, 231)
  g.fillRect(40, 269, 520, 3)
  g.font = 'bold 26px monospace'
  g.fillText(item.id.toUpperCase(), 40, 333)
  for (let i = 0; i < 120; i++) g.fillRect(40 + i * 4.28, 371, 1.84 + Math.sin(i * 118), 69)
  g.font = '23px monospace'
  g.fillText('MODEL   ' + item.name, 40, 498, 509)
  g.fillText('LAB 101    EDUCATIONAL SAMPLE', 40, 562)
  g.font = 'bold 38px Arial'
  g.fillText('SATA     /     ' + family, 40, 662, 518)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return map
}
export default function Disk({ item }) {
  const [shape, , color, t, b, y, pattern] = drives[item.id]
  const label = useMemo(() => sticker(item), [item])
  useEffect(() => () => label.dispose(), [label])
  const ridge = useMemo(() => {
    const w = 0.5 - b,
      h = 0.715 - b
    const p = new T.Shape()
    p.moveTo(-w + 0.083, h)
    p.lineTo(w - 0.083, h)
    p.lineTo(w, h - 0.094)
    if (shape === 'waist') {
      p.lineTo(w, 0.062)
      p.quadraticCurveTo(w - 0.101, -0.052, w, -0.168)
    } else if (shape === 'scallop') {
      p.lineTo(w, 0.16)
      p.lineTo(w - 0.066, -0.094)
      p.lineTo(w - 0.066, -0.35)
    }
    p.lineTo(w, -h + 0.104)
    p.lineTo(w - 0.098, -h)
    p.lineTo(-w + 0.098, -h)
    p.lineTo(-w, -h + 0.104)
    if (shape === 'waist') {
      p.lineTo(-w, -0.168)
      p.quadraticCurveTo(-w + 0.101, -0.052, -w, 0.062)
    }
    if (shape === 'scallop') {
      p.lineTo(-w, -0.24)
      p.lineTo(-w + 0.078, -0.12)
      p.lineTo(-w + 0.078, 0.142)
    }
    p.lineTo(-w, h - 0.094)
    p.closePath()
    return p
  }, [b, shape])
  const screws = [
    [-0.45, 0.668],
    [0.45, 0.668],
    [-0.45, -0.665],
    [0.45, -0.665],
    [-0.452, 0.176 - pattern * 0.074],
    [0.451, 0.176 - pattern * 0.074],
  ]
  if (pattern > 2) screws.push([-0.272, 0.669], [0.272, -0.666])
  return (
    <group position={[1.295, 0.268 + t / 2, 0.008]} rotation={[-Math.PI / 2, 0, 0]}>
      <group rotation={[0, Math.PI, 0]} position={[0, 0, -t / 2 + 0.013]}>
        <mesh position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.211, 0.225, 0.033, 56]} />
          <meshStandardMaterial metalness={0.8} color="#939597" roughness={0.36} />
        </mesh>
        <mesh position={[0, y, 0.019]}>
          <torusGeometry args={[0.159, 0.009, 8, 48]} />
          <meshStandardMaterial color="#33353a" />
        </mesh>
        <Batch
          round
          metal={0.7}
          items={Array.from({ length: 6 }, (_, i) => [
            0.125 * Math.cos((i * Math.PI) / 3),
            y + 0.125 * Math.sin((i * Math.PI) / 3),
            0.02,
            0.024,
            0.024,
            0.009,
            '#41434b',
          ])}
        />
        <RoundedBox position={[0, -0.394, 0.009]} args={[0.86, 0.508, 0.019]} radius={0.008}>
          <meshStandardMaterial color={shape === 'sealed' ? '#153b54' : '#164935'} roughness={0.48} />
        </RoundedBox>
        <Batch
          items={[
            [0.14, -0.395, 0.03, 0.17, 0.17, 0.026, '#13151a'],
            [-0.186, -0.391, 0.03, 0.119, 0.193, 0.027, '#16181a'],
            [-0.314, -0.503, 0.032, 0.079, 0.069, 0.026, '#393832'],
            ...Array.from({ length: 42 }, (_, i) => [
              -0.364 + (i % 14) * 0.053,
              -0.232 + Math.floor(i / 14) * 0.029,
              0.026,
              0.031,
              0.013,
              0.012,
              i % 3 ? '#ae8b59' : '#b4b5ac',
            ]),
          ]}
        />
        <Batch
          round
          metal={0.76}
          items={[-1, 1].flatMap((a) =>
            [-0.177, -0.593].map((v) => [a * 0.391, v, 0.024, 0.032, 0.032, 0.012, '#a9abad']),
          )}
        />
      </group>
      <group position={[0, 0.739, -0.023]} rotation={[-Math.PI / 2, 0, 0]}>
        <Batch
          items={[
            [0, 0, 0, 0.795, 0.131, 0.021, '#151419'],
            [-0.167, 0, 0.021, 0.401, 0.067, 0.026, '#070709'],
            [0.226, 0, 0.021, 0.232, 0.067, 0.026, '#070709'],
          ]}
        />
        <Batch
          metal={0.68}
          items={Array.from({ length: 22 }, (_, i) => [
            i < 15 ? -0.343 + i * 0.025 : 0.149 + (i - 15) * 0.025,
            0,
            0.039,
            0.014,
            0.057,
            0.011,
            '#e5c16f',
          ])}
        />
      </group>
      <RoundedBox args={[1.016, 1.468, t - 0.029]} radius={0.025} castShadow receiveShadow>
        <meshStandardMaterial color="#25252b" roughness={0.42} metalness={0.68} />
      </RoundedBox>
      <RoundedBox args={[1.009, 1.451, 0.035]} position={[0, 0, t / 2]} radius={0.013} castShadow>
        <meshStandardMaterial
          color="#939799"
          metalness={0.76}
          roughness={0.41}
          bumpMap={grain()}
          bumpScale={0.002}
        />
      </RoundedBox>
      <mesh position={[0, 0, t / 2 + 0.018]}>
        <extrudeGeometry
          args={[ridge, { depth: 0.008, bevelSegments: 3, bevelThickness: 0.006, bevelSize: 0.009 }]}
        />
        <meshStandardMaterial color="#b2b2af" metalness={0.77} roughness={0.42} roughnessMap={grain()} />
      </mesh>
      {shape !== 'sealed' && (
        <mesh position={[0, y, t / 2 + 0.032]}>
          <torusGeometry args={[0.465 - b * 0.56, 0.007, 8, 80]} />
          <meshStandardMaterial color="#c8c9ca" metalness={0.84} roughness={0.34} />
        </mesh>
      )}
      <mesh position={[0, 0.031, t / 2 + 0.041]}>
        <planeGeometry args={shape === 'boss' ? [0.756, 1.056] : [0.642, 0.958]} />
        <meshStandardMaterial map={label} metalness={0.02} alphaTest={0.5} roughness={0.87} />
      </mesh>
      <Batch
        round
        metal={0.86}
        items={screws.map(([x, y]) => [x, y, t / 2 + 0.022, 0.045, 0.045, 0.015, '#888b91'])}
      />
      <Batch
        items={screws.flatMap(([x, y]) => [
          [x, y, t / 2 + 0.03, 0.006, 0.028, 0.002, '#111'],
          [x, y, t / 2 + 0.03, 0.028, 0.006, 0.002, '#111'],
        ])}
      />
      <Plate
        text={item.name}
        position={[0, -0.735, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        width={0.764}
        height={0.113}
      />
      <Batch
        items={[-1, 1].flatMap((a) =>
          [0, 1, 2].map((j) => [a * 0.494, -0.631 + j * 0.1, 0, 0.039, 0.061, t * 0.72, color]),
        )}
      />
    </group>
  )
}
