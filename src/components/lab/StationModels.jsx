import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Line } from '@react-three/drei/core/Line.js'
import * as THREE from 'three'

const palette = {
  shell: '#151d23',
  shellLight: '#202b33',
  dark: '#090d10',
  amber: '#f2b45d',
  teal: '#55d6c2',
  blue: '#6d9cff',
  coral: '#ff7a66',
  paper: '#c8d1d4',
}

function Screen({ position, size = [1.25, 0.72, 0.06], color = palette.teal, rotation = [0, 0, 0] }) {
  return (
    <group position={position} rotation={rotation}>
      <mesh castShadow>
        <boxGeometry args={size} />
        <meshStandardMaterial color="#070b0e" roughness={0.28} metalness={0.62} />
      </mesh>
      <mesh position={[0, 0, size[2] / 2 + 0.003]}>
        <planeGeometry args={[size[0] - 0.09, size[1] - 0.09]} />
        <meshBasicMaterial color="#0b1c21" toneMapped={false} />
      </mesh>
      <mesh position={[0, -0.1, size[2] / 2 + 0.008]}>
        <boxGeometry args={[size[0] * 0.52, 0.018, 0.004]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.82}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[-0.2, 0.07, size[2] / 2 + 0.008]}>
        <boxGeometry args={[size[0] * 0.27, 0.012, 0.004]} />
        <meshBasicMaterial
          color="#8ca3ab"
          transparent
          opacity={0.42}
          toneMapped={false}
        />
      </mesh>
    </group>
  )
}

function Desk({ width = 4.4, depth = 2.05, color = palette.shell }) {
  return (
    <group>
      <mesh position={[0, 0.8, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, 0.14, depth]} />
        <meshStandardMaterial
          color={color}
          roughness={0.45}
          metalness={0.58}
        />
      </mesh>
      {[
        [-width / 2 + 0.22, 0.38, -depth / 2 + 0.18],
        [width / 2 - 0.22, 0.38, -depth / 2 + 0.18],
        [-width / 2 + 0.22, 0.38, depth / 2 - 0.18],
        [width / 2 - 0.22, 0.38, depth / 2 - 0.18],
      ].map((position) => (
        <mesh key={position.join('-')} position={position} castShadow>
          <boxGeometry args={[0.1, 0.68, 0.1]} />
          <meshStandardMaterial color="#29363e" metalness={0.64} roughness={0.4} />
        </mesh>
      ))}
    </group>
  )
}

function Chair({ position, rotation = [0, 0, 0] }) {
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 0.55, 0]} castShadow>
        <boxGeometry args={[0.68, 0.11, 0.64]} />
        <meshStandardMaterial color="#1a242b" roughness={0.72} />
      </mesh>
      <mesh position={[0, 0.92, 0.27]} rotation={[-0.12, 0, 0]} castShadow>
        <boxGeometry args={[0.68, 0.78, 0.1]} />
        <meshStandardMaterial color="#1d2931" roughness={0.72} />
      </mesh>
      <mesh position={[0, 0.29, 0]}>
        <cylinderGeometry args={[0.045, 0.045, 0.42, 12]} />
        <meshStandardMaterial color="#56636a" metalness={0.75} />
      </mesh>
    </group>
  )
}

function StatusLight({ position, color, speed = 1 }) {
  const ref = useRef(null)

  useFrame((state) => {
    if (ref.current) {
      ref.current.material.emissiveIntensity =
        0.9 + Math.sin(state.clock.elapsedTime * speed + position[1]) * 0.45
    }
  })

  return (
    <mesh position={position} ref={ref}>
      <boxGeometry args={[0.11, 0.035, 0.025]} />
      <meshStandardMaterial
        color={color}
        emissive={color}
        emissiveIntensity={1}
        toneMapped={false}
      />
    </mesh>
  )
}

export function ServerRackStation({ active }) {
  const rackLights = useMemo(
    () =>
      Array.from({ length: 18 }, (_, index) => ({
        x: -0.43 + (index % 6) * 0.18,
        y: 0.52 + Math.floor(index / 6) * 0.34,
        color: index % 5 === 0 ? palette.amber : palette.teal,
      })),
    [],
  )

  return (
    <group>
      <Desk width={4.4} depth={1.9} />
      {[-1.65, 0, 1.65].map((x, index) => (
        <group key={x} position={[x, 0, -0.3]}>
          <mesh position={[0, 1.47, 0]} castShadow>
            <boxGeometry args={[1.25, 2.25, 1.2]} />
            <meshStandardMaterial
              color={index === 1 ? '#18222a' : palette.shell}
              roughness={0.38}
              metalness={0.68}
            />
          </mesh>
          <mesh position={[0, 1.47, 0.606]}>
            <planeGeometry args={[1.06, 2.05]} />
            <meshStandardMaterial
              color="#0a1014"
              roughness={0.3}
              metalness={0.64}
            />
          </mesh>
          {rackLights.map((light, lightIndex) => (
            <StatusLight
              key={lightIndex}
              position={[light.x, light.y + 0.23, 0.622]}
              color={light.color}
              speed={0.7 + (lightIndex % 3) * 0.3}
            />
          ))}
          <mesh position={[0, 2.72, 0]}>
            <boxGeometry args={[1.32, 0.08, 1.24]} />
            <meshStandardMaterial
              color={active ? '#7b6b4c' : '#28343b'}
              emissive={active ? palette.amber : '#000000'}
              emissiveIntensity={active ? 0.18 : 0}
              metalness={0.6}
            />
          </mesh>
        </group>
      ))}
      <Screen position={[-1.05, 1.35, 0.43]} size={[1.35, 0.76, 0.06]} color={palette.amber} />
      <Screen position={[1.05, 1.35, 0.43]} size={[1.35, 0.76, 0.06]} color={palette.teal} />
      <Chair position={[0, 0, 1.58]} rotation={[0, Math.PI, 0]} />
      <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[2.55, 48]} />
        <meshBasicMaterial color={palette.amber} transparent opacity={0.025} />
      </mesh>
    </group>
  )
}

function NetworkNode({ position, color = palette.teal, scale = 1 }) {
  return (
    <group position={position} scale={scale}>
      <mesh castShadow>
        <cylinderGeometry args={[0.28, 0.33, 0.26, 6]} />
        <meshStandardMaterial
          color="#18262a"
          emissive="#10272a"
          metalness={0.58}
          roughness={0.38}
        />
      </mesh>
      <mesh position={[0, 0.18, 0]}>
        <cylinderGeometry args={[0.08, 0.08, 0.14, 12]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
    </group>
  )
}

export function NetworkCore({ active }) {
  const nodeRefs = useRef([])
  const coreRef = useRef(null)
  const nodes = useMemo(
    () => [
      [0, 0.62, 0],
      [1.9, 0.35, 0.35],
      [-1.82, 0.35, 0.28],
      [0.55, 0.35, -1.58],
      [-0.6, 0.35, 1.48],
      [1.38, 0.3, -1.16],
      [-1.32, 0.3, -1.08],
    ],
    [],
  )
  const links = useMemo(
    () =>
      nodes.slice(1).map((node) => [
        new THREE.Vector3(0, 0.92, 0),
        new THREE.Vector3(node[0], node[1] + 0.2, node[2]),
      ]),
    [nodes],
  )

  useFrame((state) => {
    if (coreRef.current) {
      coreRef.current.rotation.y = state.clock.elapsedTime * 0.3
      coreRef.current.position.y =
        1.05 + Math.sin(state.clock.elapsedTime * 1.4) * 0.05
    }
    nodeRefs.current.forEach((node, index) => {
      if (node) {
        node.position.y =
          nodes[index + 1][1] +
          Math.sin(state.clock.elapsedTime * 1.2 + index) * 0.035
      }
    })
  })

  return (
    <group>
      <mesh position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[2.72, 64]} />
        <meshStandardMaterial
          color="#0d171a"
          roughness={0.72}
          metalness={0.35}
        />
      </mesh>
      <mesh position={[0, 0.14, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.15, 2.18, 64]} />
        <meshBasicMaterial
          color={palette.teal}
          transparent
          opacity={0.44}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, 0.65, 0]} castShadow>
        <cylinderGeometry args={[0.7, 0.98, 0.55, 6]} />
        <meshStandardMaterial
          color="#142226"
          roughness={0.4}
          metalness={0.7}
        />
      </mesh>

      <mesh ref={coreRef} position={[0, 1.05, 0]} castShadow>
        <octahedronGeometry args={[0.42, 1]} />
        <meshStandardMaterial
          color={active ? '#9cf4e8' : palette.teal}
          emissive={palette.teal}
          emissiveIntensity={active ? 2.1 : 1}
          transparent
          opacity={0.7}
          wireframe
          toneMapped={false}
        />
      </mesh>

      {links.map((points, index) => (
        <Line
          key={index}
          points={points}
          color={index % 2 === 0 ? palette.teal : palette.blue}
          lineWidth={1.1}
          transparent
          opacity={active ? 0.85 : 0.52}
        />
      ))}

      {nodes.slice(1).map((position, index) => (
        <group
          key={index}
          ref={(element) => {
            nodeRefs.current[index] = element
          }}
        >
          <NetworkNode
            position={position}
            color={index === 2 ? palette.amber : palette.teal}
            scale={index === 2 ? 0.72 : 0.8}
          />
        </group>
      ))}

      <NetworkNode position={nodes[0]} color={palette.teal} scale={1.25} />
    </group>
  )
}

function DataColumn({ position, height, color }) {
  return (
    <group position={position}>
      <mesh castShadow>
        <boxGeometry args={[0.22, height, 0.22]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.35}
          roughness={0.38}
          metalness={0.35}
        />
      </mesh>
      <mesh position={[0, height / 2 + 0.03, 0]}>
        <boxGeometry args={[0.26, 0.035, 0.26]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
    </group>
  )
}

export function DataWorkbench({ active }) {
  const columnsRef = useRef(null)
  const columns = useMemo(
    () => [
      { height: 0.6, color: '#35596b' },
      { height: 1.12, color: '#4b7891' },
      { height: 0.82, color: '#35596b' },
      { height: 1.54, color: palette.blue },
      { height: 1.18, color: '#4b7891' },
      { height: 1.9, color: palette.blue },
      { height: 1.37, color: '#4b7891' },
      { height: 2.12, color: palette.blue },
      { height: 1.66, color: '#35596b' },
    ],
    [],
  )

  useFrame((state) => {
    if (columnsRef.current) {
      columnsRef.current.position.y =
        0.94 + Math.sin(state.clock.elapsedTime * 0.8) * 0.02
    }
  })

  return (
    <group>
      <Desk width={4.65} depth={2.05} />
      <Screen
        position={[-1.2, 1.38, -0.45]}
        size={[1.48, 0.85, 0.06]}
        color={palette.blue}
      />
      <Screen
        position={[0.35, 1.38, -0.45]}
        size={[1.48, 0.85, 0.06]}
        color={palette.teal}
      />
      <mesh position={[1.62, 1.18, -0.45]} castShadow>
        <boxGeometry args={[0.58, 1.15, 0.44]} />
        <meshStandardMaterial color="#18242b" metalness={0.62} />
      </mesh>
      <StatusLight position={[1.62, 1.6, -0.215]} color={palette.blue} />

      <group position={[0, 0, -1.3]}>
        <mesh position={[0, 1.82, 0]} castShadow>
          <boxGeometry args={[3.8, 1.85, 0.12]} />
          <meshStandardMaterial
            color="#0b1216"
            roughness={0.36}
            metalness={0.7}
          />
        </mesh>
        <mesh position={[0, 1.82, 0.065]}>
          <planeGeometry args={[3.62, 1.68]} />
          <meshBasicMaterial color="#0b1b26" toneMapped={false} />
        </mesh>
        <group ref={columnsRef} position={[0, 0.94, 0.1]}>
          {columns.map((column, index) => (
            <DataColumn
              key={index}
              position={[-1.4 + index * 0.35, column.height / 2, 0]}
              height={column.height}
              color={column.color}
            />
          ))}
        </group>
        <Line
          points={[
            [-1.6, 1.15, 0.12],
            [-1.05, 1.22, 0.12],
            [-0.48, 1.1, 0.12],
            [0.08, 1.24, 0.12],
            [0.62, 1.08, 0.12],
            [1.18, 1.3, 0.12],
            [1.62, 1.18, 0.12],
          ]}
          color={active ? '#f2b45d' : '#b4c7f7'}
          lineWidth={1.35}
          transparent
          opacity={0.9}
        />
      </group>
      <Chair position={[0, 0, 1.45]} rotation={[0, Math.PI, 0]} />
    </group>
  )
}

export function SecurityBay({ active }) {
  const shieldRef = useRef(null)
  const ringRef = useRef(null)

  useFrame((state) => {
    if (shieldRef.current) {
      shieldRef.current.rotation.y = state.clock.elapsedTime * 0.22
      shieldRef.current.position.y =
        1.28 + Math.sin(state.clock.elapsedTime * 1.2) * 0.045
    }
    if (ringRef.current) {
      ringRef.current.rotation.z = state.clock.elapsedTime * -0.18
    }
  })

  return (
    <group>
      <Desk width={4.35} depth={1.95} />
      <Screen
        position={[-1.12, 1.38, -0.4]}
        size={[1.35, 0.77, 0.06]}
        color={palette.coral}
      />
      <Screen
        position={[1.12, 1.38, -0.4]}
        size={[1.35, 0.77, 0.06]}
        color={palette.coral}
      />

      <mesh position={[0, 0.81, 0.22]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.93, 48]} />
        <meshStandardMaterial
          color="#170f10"
          emissive="#3d1514"
          emissiveIntensity={0.4}
          roughness={0.38}
        />
      </mesh>
      <mesh position={[0, 0.825, 0.22]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.78, 0.81, 48]} />
        <meshBasicMaterial
          color={palette.coral}
          transparent
          opacity={active ? 0.95 : 0.55}
          toneMapped={false}
        />
      </mesh>

      <group position={[0, 1.28, 0.22]}>
        <mesh ref={shieldRef}>
          <icosahedronGeometry args={[0.52, 1]} />
          <meshStandardMaterial
            color={palette.coral}
            emissive={palette.coral}
            emissiveIntensity={active ? 1.4 : 0.7}
            wireframe
            transparent
            opacity={0.8}
            toneMapped={false}
          />
        </mesh>
        <mesh ref={ringRef} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.7, 0.01, 8, 80]} />
          <meshBasicMaterial
            color="#ffad8f"
            transparent
            opacity={0.62}
            toneMapped={false}
          />
        </mesh>
      </group>

      <Chair position={[0, 0, 1.48]} rotation={[0, Math.PI, 0]} />
    </group>
  )
}
