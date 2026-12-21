import { useMemo } from 'react'
import * as T from 'three'
import { RoundedBox } from '@react-three/drei/core/RoundedBox.js'
import { Batch, Plate } from '../components/pc/Detail'
import { Engraving, grain } from './Material'
import { memoryMounts, memoryShape } from './mountClearance'

const gold = '#e3b768',
  ink = '#15151a',
  tin = '#a3aaad'
export function Package({ item, l }) {
  const socket = item.compatible.socket
  const amd = socket.startsWith('AM'),
    cut = socket === 'AM5',
    pins = socket === 'AM4'
  const h = amd ? 0.398 : 0.438,
    w = amd ? 0.398 : 0.374
  const lid = useMemo(() => {
    const s = new T.Shape()
    const r = cut ? 0.187 : 0.161,
      d = cut ? r : amd ? 0.165 : 0.189
    if (!cut) {
      s.moveTo(-r, -d)
      s.lineTo(r, -d)
      s.lineTo(r, d)
      s.lineTo(-r, d)
    } else {
      for (let j = 0; j < 4; j++) {
        const a = (j * Math.PI) / 2
        for (const [i, [x, y]] of [
          [-r, -r],
          [-0.133, -r],
          [-0.133, -0.131],
          [-0.065, -0.131],
          [-0.065, -r],
          [0.065, -r],
          [0.065, -0.131],
          [0.133, -0.131],
          [0.133, -r],
          [r, -r],
        ].entries()) {
          s[!i && !j ? 'moveTo' : 'lineTo'](
            x * Math.cos(a) - y * Math.sin(a),
            x * Math.sin(a) + y * Math.cos(a),
          )
        }
      }
    }
    s.closePath()
    return s
  }, [cut, amd])
  const pads = useMemo(() => {
    const out = [],
      rows = pins ? 36 : amd ? 42 : 46,
      cols = pins ? 36 : 40
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const x = ((i - (cols - 1) / 2) * (w - 0.022)) / cols,
          y = ((j - (rows - 1) / 2) * (h - 0.022)) / rows
        if (Math.abs(x) < 0.067 && Math.abs(y) < 0.08) continue
        out.push([x, y, pins ? -0.017 : -0.001, 0.006, 0.006, pins ? 0.034 : 0.002, gold])
      }
    return out
  }, [h, w, pins, amd])
  return (
    <group position={l.at(l.cpu, l.crop ? 0.083 : 0.072)}>
      <RoundedBox args={[w, h, 0.014]} radius={0.004} position={[0, 0, 0.007]} castShadow>
        <meshStandardMaterial color="#125541" roughness={0.55} />
      </RoundedBox>
      <mesh position={[0, 0, 0.015]} castShadow receiveShadow>
        <extrudeGeometry
          args={[lid, { depth: 0.029, bevelSegments: 3, bevelSize: 0.003, bevelThickness: 0.002 }]}
        />
        <meshStandardMaterial
          color="#c0c4c7"
          metalness={0.76}
          roughnessMap={grain()}
          roughness={0.69}
          bumpMap={grain()}
          bumpScale={0.00044}
        />
      </mesh>
      <group scale={cut ? [0.8, 0.749, 1] : [0.98, amd ? 0.89 : 1, 1]}>
        <Engraving item={item} />
      </group>
      <mesh position={[-w / 2 + 0.012, h / 2 - 0.012, 0.015]} rotation={[0, 0, 0.781]}>
        <circleGeometry args={[0.013, 3]} />
        <meshBasicMaterial color={gold} />
      </mesh>
      {cut && (
        <Batch
          items={[-1, 1].flatMap((a) =>
            [-1, 1].flatMap((b) =>
              [
                [-0.015, 0, 0.015].map((v) => [a * 0.1 + v, b * 0.16, 0.018, 0.009, 0.017, 0.006, tin]),
                [-0.015, 0, 0.015].map((v) => [b * 0.16, a * 0.1 + v, 0.018, 0.017, 0.009, 0.006, tin]),
              ].flat(),
            ),
          )}
        />
      )}
      <Batch items={pads} round={pins} metal={0.66} />
      <Batch
        items={Array.from({ length: 30 }, (_, i) => [
          -0.046 + (i % 5) * 0.023,
          -0.06 + Math.floor(i / 5) * 0.024,
          -0.003,
          0.014,
          0.009,
          0.006,
          tin,
        ])}
      />
    </group>
  )
}
export function Storage({ item, l, rig }) {
  const { capacity, read } = item.compatible
  const sata = !rig.SSD.isM2
  const label = item.name.replace(/^(西部数据|西数|三星|致态|铠侠|英睿达|金士顿) /, '')
  const fast = read >= 9500
  const accent = /sn5|sn3|nv2|p3/i.test(item.id)
    ? '#1c69a7'
    : /990|980|9100|t705/i.test(item.id)
      ? '#a03223'
      : '#303442'
  const count = capacity >= 4000 ? 4 : capacity >= 1000 ? 2 : 1
  if (sata)
    return (
      <group position={[1.295, 0.854, 0.072]}>
        <RoundedBox args={[1, 0.08, 0.71]} radius={0.022} castShadow>
          <meshStandardMaterial color={ink} roughnessMap={grain()} />
        </RoundedBox>
        <Plate
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.041, 0]}
          width={0.82}
          height={0.323}
          text={label}
        />
        <Plate position={[0, 0, 0.357]} width={0.55} height={0.068} text={capacity + ' GB   /   SATA'} />
        <Batch
          items={Array.from({ length: 22 }, (_, i) => [
            -0.299 + i * 0.023 + (i > 14 ? 0.044 : 0),
            0,
            -0.366,
            0.013,
            0.039,
            0.025,
            gold,
          ])}
        />
      </group>
    )
  return (
    <group
      position={l.at(l.drive, l.detailed ? (l.seatHeight ?? 6.1) / 100 + 0.0065 : l.crop ? 0.095 : 0.069)}
      rotation={[0,0,l.m2Side === -1 ? Math.PI : 0]}
    >
      <RoundedBox args={[0.796, 0.217, 0.013]} radius={0.005} castShadow>
        <meshStandardMaterial color="#12262b" />
      </RoundedBox>
      <Batch
        metal={0.73}
        items={Array.from({ length: 30 }, (_, i) => [
          0.395,
          (i - 14.5) * 0.0067,
          0.007,
          0.041,
          0.004,
          0.002,
          i === 5 ? ink : gold,
        ])}
      />
      <Batch
        items={Array.from({ length: count }, (_, i) => [
          -0.325 + (0.495 / count) * (i + 0.5),
          0.006,
          0.018,
          0.466 / count,
          0.157,
          0.024,
          ink,
        ])}
      />
      <Batch
        items={Array.from({ length: 21 }, (_, i) => [
          -0.328 + i * 0.028,
          -0.089,
          0.011,
          0.019,
          0.012,
          0.009,
          i % 3 ? tin : '#96744b',
        ])}
      />
      <Batch
        items={[
          [0.258, 0, 0.021, 0.132, 0.129, 0.029, '#333439'],
          [0.183, 0, 0.017, 0.008, 0.132, 0.012, tin],
        ]}
      />
      <mesh position={[-0.4, 0, 0.012]}>
        <torusGeometry args={[0.026, 0.006, 8, 32]} />
        <meshStandardMaterial color={gold} metalness={0.82} />
      </mesh>
      <Batch round metal={0.79} items={[[-0.4, 0, 0.014, 0.04, 0.04, 0.023, tin]]} />
      <RoundedBox position={[-0.063, 0, 0.039]} args={[0.521, 0.161, 0.009]} radius={0.003}>
        <meshStandardMaterial color={accent} roughness={0.49} />
      </RoundedBox>
      <Plate position={[-0.071, 0.013, 0.045]} width={0.456} height={0.102} text={label} />
      {fast && (
        <Batch
          metal={0.75}
          items={Array.from({ length: 11 }, (_, i) => [
            0.215 + i * 0.013,
            0,
            0.046,
            0.008,
            0.162,
            0.044,
            '#575c64',
          ])}
        />
      )}
    </group>
  )
}
export function Module({ item, l, rig, run, memoryIndex }) {
  const { memoryType, capacity, speed, modules } = item.compatible
  const { high, plain, body } = memoryShape(item)
  const keyed = l.detailed && !!l.crop
  const edge = memoryType === 'DDR4' ? (keyed ? -.05575 : -.108) : -.061
  const chipCount = capacity / modules >= 16 ? 8 : 4
  const laminate = useMemo(() => {
    if (!keyed) return null
    const profile = new T.Shape()
    const halfLength = .66675
    const points = [
      [-halfLength, .025], [-halfLength + .016, 0], [edge-.012, 0],
      [edge-.01, .029], [edge+.01, .029], [edge+.012, 0],
      [halfLength-.016, 0], [halfLength, .025], [halfLength, body],
      [-halfLength, body],
    ]
    points.forEach(([x,y],i) => i ? profile.lineTo(x,y) : profile.moveTo(x,y))
    profile.closePath()
    const mesh = new T.ExtrudeGeometry(profile,{depth:.013,bevelEnabled:false})
    mesh.translate(0,0,-.0065)
    mesh.applyMatrix4(new T.Matrix4().makeBasis(
      new T.Vector3(0,1,0), new T.Vector3(0,0,1), new T.Vector3(1,0,0),
    ))
    return mesh
  }, [keyed,edge,body])
  return memoryMounts(l, rig.Memory.slots).map((position, index) => (memoryIndex === undefined || memoryIndex === index) && (
    <group key={index} position={position}>
      {laminate ? (
        <mesh geometry={laminate} castShadow receiveShadow>
          <meshStandardMaterial color={plain ? '#16412e' : '#101b20'} />
        </mesh>
      ) : (
        <RoundedBox args={[0.013, 1.32, body]} radius={0.004} position={[0, 0, body / 2]}>
          <meshStandardMaterial color={plain ? '#16412e' : '#101b20'} />
        </RoundedBox>
      )}
      {[-1, 1].map((sign) => (
        <group key={sign} rotation={[0, (sign * Math.PI) / 2, 0]}>
          <Batch
            metal={0.76}
            items={Array.from({ length: 142 }, (_, i) => [
              -sign * 0.024,
              (i - 70.5) * 0.0089,
              0.007,
              0.041,
              0.005,
              0.002,
              Math.abs((i - 70.5) * 0.0089 - edge) < 0.013 ? ink : gold,
            ]).filter((row) => !keyed || Math.abs(row[1]-edge) >= .013)}
          />
          <Batch
            items={Array.from({ length: chipCount }, (_, j) => [
              -sign * 0.183,
              ((j - (chipCount - 1) / 2) * 1.19) / chipCount,
              0.014,
              0.141,
              1.01 / chipCount,
              0.018,
              '#202226',
            ])}
          />
          {!plain && (
            <>
              <RoundedBox
                position={[-sign * (body / 2 + 0.029), 0, 0.027]}
                args={[body - 0.059, 1.304, 0.015]}
                radius={0.006}
                castShadow
              >
                <meshStandardMaterial
                  color={high ? '#363944' : '#212228'}
                  metalness={0.73}
                  roughnessMap={grain()}
                />
              </RoundedBox>
              <Batch
                metal={0.71}
                items={Array.from({ length: 24 }, (_, j) => [
                  -sign * (body / 2 + 0.027),
                  (j < 12 ? -0.617 : 0.264) + (j % 12) * 0.032,
                  0.036,
                  body - 0.098 - 0.008 * (j % 5),
                  0.015,
                  0.008,
                  '#636773',
                ])}
              />
              <Plate
                position={[-sign * 0.224, 0, 0.037]}
                rotation={[0, 0, Math.PI / 2]}
                width={0.493}
                height={0.113}
                text={memoryType + ' / ' + speed}
              />
            </>
          )}
        </group>
      ))}
      {!plain && (
        <RoundedBox args={[0.058, 1.3, 0.023]} position={[0, 0, body]} radius={0.008}>
          <meshStandardMaterial
            color={tin}
            emissive="#ffae50"
            emissiveIntensity={high && run ? 1.48 : 0}
          />
        </RoundedBox>
      )}
    </group>
  ))
}
