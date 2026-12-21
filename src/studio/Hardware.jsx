import { useMemo, useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import { RoundedBox } from '@react-three/drei/core/RoundedBox.js'
import { grain } from './Material'
const graphite = '#22252a',
  silver = '#abb1b9'
export function Solid({ p, d, c = graphite, r = 0.018, m, finish = 'coated' }) {
  const metalness = m ?? { coated: 0.39, brushed: 0.72, polymer: 0.06 }[finish]
  const roughness = { coated: 0.69, brushed: 0.49, polymer: 0.79, walnut: 0.82 }[finish]
  return (
    <RoundedBox
      position={p}
      args={d}
      radius={Math.min(r, ...d.map((v) => v * 0.42))}
      smoothness={2}
      castShadow
      receiveShadow
    >
      <meshStandardMaterial
        color={c}
        roughness={roughness}
        roughnessMap={grain(finish)}
        bumpMap={grain(finish)}
        bumpScale={finish === 'brushed' ? 0.0007 : 0.0009}
        metalness={metalness}
      />
    </RoundedBox>
  )
}
export function Ring({ r, t = 0.011, z = 0, lit = false }) {
  return (
    <mesh position={[0, 0, z]}>
      <torusGeometry args={[r, t, 10, 80]} />
      <meshStandardMaterial
        color={lit ? '#ffca79' : silver}
        emissive={lit ? '#ff8b32' : '#000'}
        emissiveIntensity={lit ? 5 : 0}
        roughness={0.28}
        metalness={0.72}
      />
    </mesh>
  )
}
export function Blower({ p, size = 1, run = true, lit = true, embedded = false, bladeCount = 9 }) {
  const rotor = useRef()
  useFrame((_, dt) => {
    if (run && rotor.current) rotor.current.rotation.z -= dt * 3
  })
  const { frame, blades } = useMemo(() => {
    const s = new T.Shape()
    s.moveTo(-0.44, -0.49)
    s.lineTo(0.44, -0.49)
    s.lineTo(0.49, -0.44)
    s.lineTo(0.49, 0.44)
    s.lineTo(0.44, 0.49)
    s.lineTo(-0.44, 0.49)
    s.lineTo(-0.49, 0.44)
    s.lineTo(-0.49, -0.44)
    s.closePath()
    const h = new T.Path()
    h.absarc(0, 0, 0.44, 0, Math.PI * 2, true)
    s.holes.push(h)
    const frame = new T.ExtrudeGeometry(s, {
      depth: 0.147,
      bevelSize: 0.006,
      bevelThickness: 0.006,
      bevelSegments: 2,
    })
    const blade = new T.Shape()
    blade.moveTo(0.102, -0.023)
    blade.bezierCurveTo(0.24, -0.074, 0.337, -0.033, 0.424, 0.012)
    blade.quadraticCurveTo(0.42, 0.106, 0.371, 0.189)
    blade.bezierCurveTo(0.268, 0.056, 0.172, 0.046, 0.102, 0.052)
    blade.closePath()
    const blades = new T.ExtrudeGeometry(blade, {
      depth: 0.006,
      bevelThickness: 0.002,
      bevelSize: 0.002,
      bevelSegments: 2,
    })
    const pos = blades.attributes.position
    for (let i = 0; i < pos.count; i++)
      pos.setZ(
        i,
        pos.getZ(i) + pos.getY(i) * (0.68 - pos.getX(i)) + 0.039 * Math.sin(pos.getX(i) * 11) - 0.012,
      )
    blades.computeVertexNormals()
    return { frame, blades }
  }, [])
  useEffect(
    () => () => {
      frame.dispose()
      blades.dispose()
    },
    [frame, blades],
  )
  return (
    <group position={p} scale={size}>
      {!embedded && (
        <mesh geometry={frame} castShadow receiveShadow>
          <meshStandardMaterial color={graphite} metalness={0.54} roughness={0.42} />
        </mesh>
      )}
      {!embedded && (
        <group>
          {[0,1,2,3].map(i=><group key={i} rotation={[0,0,0.42+i*Math.PI/2]}>
            <mesh position={[0.225,0,0.01]} castShadow>
              <boxGeometry args={[0.44,0.034,0.021]}/>
              <meshStandardMaterial color="#16171a" roughness={0.54}/>
            </mesh>
          </group>)}
          <mesh rotation={[Math.PI/2,0,0]} position={[0,0,0.019]}>
            <cylinderGeometry args={[0.135,0.135,0.038,48]}/>
            <meshStandardMaterial color="#16171a"/>
          </mesh>
        </group>
      )}
      {!embedded && <Ring r={0.45} t={0.012} z={0.155} lit={lit} />}
      {!embedded && <Ring r={0.422} t={0.005} z={0.149} />}
      <group ref={rotor} position={[0, 0, 0.096]}>
        {Array.from({ length: bladeCount }, (_, i) => (
          <mesh key={i} rotation={[0, 0, (i * 2 * Math.PI) / bladeCount]} geometry={blades}>
            <meshStandardMaterial color="#34373d" roughness={0.63} roughnessMap={grain("polymer")} metalness={0.14} side={T.DoubleSide} />
          </mesh>
        ))}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.134, 0.142, 0.128, 52]} />
          <meshStandardMaterial color="#30323a" metalness={0.76} roughness={0.28} />
        </mesh>
        <mesh position={[0, 0, 0.066]}>
          <circleGeometry args={[0.102, 48]} />
          <meshStandardMaterial color="#15161a" metalness={0.47} roughness={0.46} />
        </mesh>
        <Ring r={0.111} t={0.004} z={0.065} />
      </group>
      {!embedded &&
        [-1, 1].flatMap((a) =>
          [-1, 1].map((b) => (
            <mesh
              key={a + ':' + b}
              position={[a * 0.422, b * 0.422, 0.155]}
              rotation={[Math.PI / 2, 0, 0]}
            >
              <cylinderGeometry args={[0.021, 0.027, 0.013, 8]} />
              <meshStandardMaterial color={silver} metalness={0.78} />
            </mesh>
          )),
        )}
    </group>
  )
}
export function Loom({ points, r = 0.017, c = '#23242a', metal = false }) {
  const curve = useMemo(() => new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))), [points])
  return (
    <mesh castShadow>
      <tubeGeometry args={[curve, 36, r, 10, false]} />
      <meshStandardMaterial color={c} roughness={metal ? 0.32 : 0.62} metalness={metal ? 0.82 : 0.04} />
    </mesh>
  )
}
