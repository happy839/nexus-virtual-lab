import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Line } from '@react-three/drei/core/Line.js'
import * as THREE from 'three'

function WallPanel({ position, rotation = [0, 0, 0], size = [2, 1, 0.08], color = '#32414a' }) {
  return (
    <mesh position={position} rotation={rotation} castShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={color}
        roughness={0.72}
        metalness={0.28}
      />
    </mesh>
  )
}

function CeilingLight({ position }) {
  return (
    <group position={position}>
      <mesh>
        <boxGeometry args={[2.6, 0.08, 0.34]} />
        <meshStandardMaterial
          color="#dceef0"
          emissive="#bfe7e4"
          emissiveIntensity={2.2}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, -0.06, 0]}>
        <boxGeometry args={[3.2, 0.04, 0.74]} />
        <meshBasicMaterial
          color="#8fe2dc"
          transparent
          opacity={0.08}
          depthWrite={false}
        />
      </mesh>
    </group>
  )
}

function HologramTable() {
  const coreRef = useRef(null)
  const ringRef = useRef(null)

  useFrame((state) => {
    if (coreRef.current) {
      coreRef.current.rotation.y = state.clock.elapsedTime * 0.22
      coreRef.current.rotation.x =
        Math.sin(state.clock.elapsedTime * 0.5) * 0.12
      coreRef.current.position.y =
        1.35 + Math.sin(state.clock.elapsedTime * 0.9) * 0.05
    }
    if (ringRef.current) {
      ringRef.current.rotation.z = state.clock.elapsedTime * -0.1
    }
  })

  return (
    <group position={[0, 0, -0.2]}>
      <mesh position={[0, 0.73, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[2.15, 2.28, 0.16, 64]} />
        <meshStandardMaterial
          color="#101820"
          roughness={0.46}
          metalness={0.72}
        />
      </mesh>
      <mesh position={[0, 0.37, 0]} castShadow>
        <cylinderGeometry args={[0.48, 0.72, 0.72, 32]} />
        <meshStandardMaterial
          color="#172029"
          roughness={0.4}
          metalness={0.8}
        />
      </mesh>
      <mesh position={[0, 0.825, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.35, 1.42, 64]} />
        <meshBasicMaterial
          color="#5bd8cf"
          transparent
          opacity={0.65}
          toneMapped={false}
        />
      </mesh>

      <group position={[0, 1.22, 0]}>
        <mesh ref={coreRef} castShadow>
          <icosahedronGeometry args={[0.72, 1]} />
          <meshStandardMaterial
            color="#74e0d7"
            emissive="#35afa7"
            emissiveIntensity={1.2}
            wireframe
            transparent
            opacity={0.82}
          />
        </mesh>
        <mesh ref={ringRef} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.08, 0.012, 8, 96]} />
          <meshBasicMaterial
            color="#81e6dc"
            transparent
            opacity={0.58}
            toneMapped={false}
          />
        </mesh>
        <mesh rotation={[0.55, 0.3, 0.2]}>
          <torusGeometry args={[0.93, 0.008, 8, 96]} />
          <meshBasicMaterial
            color="#f2b45d"
            transparent
            opacity={0.44}
            toneMapped={false}
          />
        </mesh>
      </group>
    </group>
  )
}

function WallScreen({ position, rotation = [0, 0, 0], width = 3.5 }) {
  const bars = useMemo(() => [0.55, 0.9, 0.42, 1.25, 0.74, 1.54, 0.66, 1.08], [])

  return (
    <group position={position} rotation={rotation}>
      <mesh>
        <boxGeometry args={[width, 1.75, 0.08]} />
        <meshStandardMaterial color="#0b1217" roughness={0.35} metalness={0.72} />
      </mesh>
      <mesh position={[0, 0, 0.046]}>
        <planeGeometry args={[width - 0.16, 1.59]} />
        <meshBasicMaterial color="#0b1d22" toneMapped={false} />
      </mesh>
      {bars.map((height, index) => (
        <mesh
          key={`${height}-${index}`}
          position={[
            -width / 2 + 0.47 + index * ((width - 0.94) / bars.length),
            -0.62 + height / 2,
            0.056,
          ]}
        >
          <boxGeometry args={[0.12, height, 0.012]} />
          <meshBasicMaterial
            color={index % 3 === 0 ? '#f2b45d' : '#56d7cb'}
            transparent
            opacity={0.82}
            toneMapped={false}
          />
        </mesh>
      ))}
      <Line
        points={[
          [-width / 2 + 0.24, 0.27, 0.06],
          [-width / 2 + 0.6, 0.15, 0.06],
          [-width / 2 + 0.98, 0.32, 0.06],
          [-width / 2 + 1.35, 0.04, 0.06],
          [-width / 2 + 1.78, 0.22, 0.06],
          [-width / 2 + 2.25, -0.15, 0.06],
        ]}
        color="#79aaee"
        lineWidth={1.5}
        transparent
        opacity={0.75}
      />
    </group>
  )
}

export function LightBeacon({ color }) {
  const meshRef = useRef(null)

  useFrame((state) => {
    if (meshRef.current) {
      meshRef.current.material.opacity =
        0.14 + Math.sin(state.clock.elapsedTime * 1.5) * 0.045
    }
  })

  return (
    <group position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <mesh ref={meshRef}>
        <ringGeometry args={[1.6, 1.62, 64]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.15}
          depthWrite={false}
        />
      </mesh>
    </group>
  )
}

export default function LabRoom() {
  const beams = useMemo(
    () => [
      [-7.7, 5.35, 4.8],
      [0, 5.35, 4.8],
      [7.7, 5.35, 4.8],
      [-7.7, 5.35, -3.8],
      [0, 5.35, -3.8],
      [7.7, 5.35, -3.8],
    ],
    [],
  )

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[24, 18]} />
        <meshStandardMaterial
          color="#0b1014"
          roughness={0.82}
          metalness={0.28}
        />
      </mesh>

      <gridHelper
        args={[24, 24, '#20363a', '#141f24']}
        position={[0, 0.014, 0]}
      />

      <mesh position={[0, 0.005, 3.85]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[19, 0.09]} />
        <meshBasicMaterial
          color="#f2b45d"
          transparent
          opacity={0.45}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, 0.005, -1.25]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[19, 0.06]} />
        <meshBasicMaterial
          color="#55d6c2"
          transparent
          opacity={0.31}
          toneMapped={false}
        />
      </mesh>

      <mesh position={[0, 2.65, -9]} receiveShadow>
        <boxGeometry args={[24, 5.3, 0.18]} />
        <meshStandardMaterial
          color="#10171c"
          roughness={0.76}
          metalness={0.22}
        />
      </mesh>
      <mesh position={[-12, 2.65, 0]} receiveShadow>
        <boxGeometry args={[0.18, 5.3, 18]} />
        <meshStandardMaterial
          color="#0d1419"
          roughness={0.8}
          metalness={0.2}
        />
      </mesh>

      {[
        [-9.5, 2.9, -8.88],
        [-5.7, 2.9, -8.88],
        [-1.9, 2.9, -8.88],
        [1.9, 2.9, -8.88],
        [5.7, 2.9, -8.88],
        [9.5, 2.9, -8.88],
      ].map((position, index) => (
        <WallPanel
          key={position[0]}
          position={position}
          size={[2.2, 2.25, 0.1]}
          color={index % 2 === 0 ? '#131e24' : '#172128'}
        />
      ))}

      <WallScreen
        position={[-2.65, 3.15, -8.83]}
        width={4.4}
      />
      <WallScreen
        position={[3.3, 2.9, -8.83]}
        width={3.3}
      />

      {[-8.7, -4.35, 0, 4.35, 8.7].map((x) => (
        <mesh key={x} position={[x, 1.16, -8.82]}>
          <boxGeometry args={[0.035, 1.55, 0.035]} />
          <meshBasicMaterial
            color={x === 0 ? '#f2b45d' : '#55d6c2'}
            transparent
            opacity={0.48}
            toneMapped={false}
          />
        </mesh>
      ))}

      <mesh position={[-11.88, 3.25, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[5.4, 1.25]} />
        <meshBasicMaterial color="#0d1d23" toneMapped={false} />
      </mesh>
      {[0, 1, 2, 3].map((index) => (
        <mesh
          key={index}
          position={[-11.83, 3.62 - index * 0.24, 1.55]}
          rotation={[0, Math.PI / 2, 0]}
        >
          <planeGeometry args={[2.85 - index * 0.26, 0.045]} />
          <meshBasicMaterial
            color={index === 0 ? '#f2b45d' : '#5dd8cc'}
            transparent
            opacity={0.48 - index * 0.08}
            toneMapped={false}
          />
        </mesh>
      ))}

      {beams.map((position) => (
        <CeilingLight key={position.join('-')} position={position} />
      ))}

      {[-9.5, -3.2, 3.2, 9.5].map((x) => (
        <group key={x}>
          <mesh position={[x, 5.12, 0]}>
            <boxGeometry args={[0.08, 0.08, 16]} />
            <meshStandardMaterial
              color="#28353d"
              roughness={0.54}
              metalness={0.68}
            />
          </mesh>
          {[-7.3, -2.45, 2.45, 7.3].map((z) => (
            <mesh key={z} position={[x, 4.98, z]}>
              <boxGeometry args={[0.18, 0.3, 0.18]} />
              <meshStandardMaterial color="#202b31" metalness={0.75} />
            </mesh>
          ))}
        </group>
      ))}

      <HologramTable />
    </group>
  )
}
