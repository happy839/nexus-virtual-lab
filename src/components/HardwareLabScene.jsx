import {ProjectMount} from './pc/ProjectMount'
import { Suspense, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei/core/OrbitControls.js'
import * as THREE from 'three'
import { Sparkles } from 'lucide-react'
import { PcBuild } from './pc/PCBuildScene'
import { rgbState } from './pc/parts'

const colors = {
  teal: '#55d6c2',
  amber: '#f2b45d',
  blue: '#6d9cff',
  coral: '#ff7a66',
  lime: '#b7db78',
  shell: '#182128',
  dark: '#070b0e',
  metal: '#33434c',
}

const typeColors = {
  CPU: '#f2b45d',
  Motherboard: '#55d6c2',
  Memory: '#7ba7ff',
  GPU: '#b7db78',
  SSD: '#61d0ff',
  HDD: '#8294a2',
  PSU: '#f08a5d',
  Cooler: '#8fe4da',
  'Server CPU': '#f2b45d',
  'Training GPU': '#b7db78',
  FPGA: '#55d6c2',
  NPU: '#ff9d72',
  InfiniBand: '#61d0ff',
  'HBM / Memory': '#7ba7ff',
  'Rack PSU': '#f08a5d',
}

function StudioLights({ rack = false }) {
  return (
    <>
      <ambientLight intensity={0.58} />
      <hemisphereLight
        color="#d8eff1"
        groundColor="#10120f"
        intensity={0.72}
      />
      <directionalLight
        castShadow
        position={[6, 11, 7]}
        intensity={2.1}
        color="#fff1da"
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <pointLight
        position={[-5, 4, 4]}
        intensity={14}
        distance={10}
        color="#4fd7d0"
      />
      <pointLight
        position={[5, rack ? 5 : 3, 3]}
        intensity={11}
        distance={9}
        color="#f2b45d"
      />
    </>
  )
}

function Floor({ rack = false }) {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[26, 20]} />
        <meshStandardMaterial
          color="#0a0f12"
          roughness={0.82}
          metalness={0.28}
        />
      </mesh>
      <gridHelper
        args={[26, 26, '#21383c', '#142026']}
        position={[0, 0.012, 0]}
      />
      <mesh
        position={[0, 0.018, rack ? -1.2 : -0.6]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <ringGeometry args={[rack ? 3.7 : 3.25, rack ? 3.74 : 3.29, 96]} />
        <meshBasicMaterial
          color={rack ? colors.teal : colors.amber}
          transparent
          opacity={0.3}
          toneMapped={false}
        />
      </mesh>
    </group>
  )
}

function FlowParticles({ mode, active, intensity = 1 }) {
  const pointsRef = useRef(null)
  const count = mode === 'pc' ? 32 : 48
  const positions = useMemo(() => new Float32Array(count * 3), [count])

  useFrame((state) => {
    if (!active || !pointsRef.current) return
    const elapsed = state.clock.elapsedTime

    for (let index = 0; index < count; index += 1) {
      const offset = index * 3
      const phase = (elapsed * (0.1 + intensity * 0.11) + index / count) % 1

      if (mode === 'pc') {
        const angle = index * 0.9 + elapsed * 0.35
        positions[offset] = Math.sin(angle) * (1.1 + (index % 3) * 0.16)
        positions[offset + 1] = 0.55 + phase * 3.15
        positions[offset + 2] = Math.cos(angle) * 0.72
      } else {
        positions[offset] = (index % 2 === 0 ? -1 : 1) * (0.42 + (index % 4) * 0.13)
        positions[offset + 1] = 0.48 + phase * 6.1
        positions[offset + 2] = 0.9 + Math.sin(index * 1.7) * 0.18
      }
    }

    pointsRef.current.geometry.attributes.position.needsUpdate = true
  })

  return (
    <points ref={pointsRef} visible={active}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[positions, 3]}
        />
      </bufferGeometry>
      <pointsMaterial
        size={mode === 'pc' ? 0.06 : 0.055}
        color={mode === 'pc' ? colors.amber : colors.teal}
        transparent
        opacity={0.85}
        depthWrite={false}
        sizeAttenuation
        toneMapped={false}
      />
    </points>
  )
}

function SlotOutline({ position, size, color, active, invalid, rotation = [0, 0, 0] }) {
  return (
    <group position={position} rotation={rotation}>
      <mesh>
        <boxGeometry args={size} />
        <meshBasicMaterial
          color={invalid ? colors.coral : color}
          wireframe
          transparent
          opacity={invalid ? 0.9 : active ? 0.66 : 0.16}
          depthWrite={false}
        />
      </mesh>
      {active && (
        <mesh scale={1.04}>
          <boxGeometry args={size} />
          <meshBasicMaterial
            color={invalid ? colors.coral : color}
            transparent
            opacity={invalid ? 0.14 : 0.035}
            depthWrite={false}
          />
        </mesh>
      )}
    </group>
  )
}

function RackModule({ position, color, width = 2.65, height = 0.34, active = true }) {
  return (
    <group position={position}>
      <mesh castShadow>
        <boxGeometry args={[width, height, 0.18]} />
        <meshStandardMaterial
          color="#101a1e"
          metalness={0.7}
          roughness={0.36}
        />
      </mesh>
      <mesh position={[-width / 2 + 0.12, 0, 0.096]}>
        <boxGeometry args={[0.055, height * 0.65, 0.018]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={active ? 0.92 : 0.28}
          toneMapped={false}
        />
      </mesh>
      {[0, 1, 2].map((index) => (
        <mesh
          key={index}
          position={[width / 2 - 0.12 - index * 0.16, 0, 0.096]}
        >
          <boxGeometry args={[0.06, 0.035, 0.018]} />
          <meshBasicMaterial
            color={index === 0 ? colors.teal : colors.amber}
            transparent
            opacity={0.78}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  )
}

function ClusterRack({ clusterSelection, dragType, invalidType, simulating, report }) {
  const entries = useMemo(() => {
    const result = []
    Object.entries(clusterSelection).forEach(([id, quantity]) => {
      result.push({ id, quantity: Math.max(1, Number(quantity) || 1) })
    })
    return result
  }, [clusterSelection])

  const acceleratorCount = Object.keys(clusterSelection).length
  const active = simulating || Boolean(report && !report.blocking)
  const selectionColors = Object.keys(clusterSelection)
    .map((id) => {
      const type = id.split('-')[0]
      if (type === 'gpu') return typeColors['Training GPU']
      if (type === 'fpga') return typeColors.FPGA
      if (type === 'npu') return typeColors.NPU
      return null
    })
    .filter(Boolean)
  const rackAccent = invalidType ? colors.coral : (selectionColors[0] ?? colors.teal)

  const modules = []
  Object.entries(clusterSelection).forEach(([id, quantity]) => {
    const itemType = id.startsWith('scpu')
      ? 'Server CPU'
      : id.startsWith('gpu')
        ? 'Training GPU'
        : id.startsWith('fpga')
          ? 'FPGA'
          : id.startsWith('npu')
            ? 'NPU'
            : id.startsWith('ib')
              ? 'InfiniBand'
              : id.startsWith('mem')
                ? 'HBM / Memory'
                : 'Rack PSU'
    for (let index = 0; index < Math.min(quantity, 6); index += 1) {
      modules.push({
        key: `${id}-${index}`,
        color: typeColors[itemType],
        type: itemType,
        height: itemType === 'Training GPU' ? 0.58 : itemType === 'Rack PSU' ? 0.44 : 0.28,
      })
    }
  })

  return (
    <group position={[0, 0, 0]}>
      <group position={[0, 3.55, 0]}>
        <mesh position={[0, 0, -1.55]} castShadow>
          <boxGeometry args={[3.35, 7.1, 0.15]} />
          <meshStandardMaterial color="#0c1317" metalness={0.6} roughness={0.45} />
        </mesh>
        {[-1.68, 1.68].map((x) => (
          <mesh key={x} position={[x, 0, 0]} castShadow>
            <boxGeometry args={[0.1, 7.1, 3.15]} />
            <meshStandardMaterial color="#27343b" metalness={0.78} />
          </mesh>
        ))}
        {[-1.55, 1.55].map((z) => (
          <mesh key={z} position={[0, 0, z]} castShadow>
            <boxGeometry args={[3.4, 0.1, 0.1]} />
            <meshStandardMaterial color="#34444d" metalness={0.76} />
          </mesh>
        ))}
        <mesh position={[0, 3.58, 1.6]}>
          <boxGeometry args={[3.45, 0.08, 3.18]} />
          <meshStandardMaterial color="#202b31" metalness={0.7} />
        </mesh>

        {Array.from({ length: 14 }, (_, index) => (
          <mesh key={index} position={[0, 3.25 - index * 0.47, 1.57]}>
            <boxGeometry args={[3.1, 0.018, 0.035]} />
            <meshBasicMaterial color="#45636a" transparent opacity={0.28} toneMapped={false} />
          </mesh>
        ))}

        <mesh position={[0, 2.9, 1.66]}>
          <boxGeometry args={[2.92, 0.32, 0.12]} />
          <meshStandardMaterial color="#10191d" metalness={0.7} roughness={0.35} />
        </mesh>
        <mesh position={[-0.9, 2.9, 1.735]}>
          <boxGeometry args={[0.58, 0.035, 0.018]} />
          <meshBasicMaterial color={rackAccent} toneMapped={false} />
        </mesh>

        {modules.slice(0, 16).map((module, index) => (
          <RackModule
            key={module.key}
            position={[0, 2.44 - index * 0.48, 1.66]}
            color={module.color}
            height={module.height}
            active={active}
          />
        ))}

        {modules.length === 0 && (
          <SlotOutline
            position={[0, 1.1, 1.67]}
            size={[2.9, 4.8, 0.16]}
            color={rackAccent}
            active={Boolean(dragType)}
            invalid={Boolean(invalidType)}
          />
        )}

        <group position={[0, -3.06, 1.62]}>
          {[-1.02, -0.34, 0.34, 1.02].map((x, index) => (
            <group key={x} position={[x, 0, 0]}>
              <mesh castShadow>
                <boxGeometry args={[0.58, 0.64, 0.24]} />
                <meshStandardMaterial color="#182329" metalness={0.72} roughness={0.32} />
              </mesh>
              <mesh position={[0, 0.19, 0.13]}>
                <boxGeometry args={[0.28, 0.025, 0.018]} />
                <meshBasicMaterial
                  color={index === 0 ? colors.coral : colors.teal}
                  transparent
                  opacity={0.8}
                  toneMapped={false}
                />
              </mesh>
            </group>
          ))}
        </group>

        <mesh position={[-1.76, 1.7, 1.63]}>
          <boxGeometry args={[0.035, 1.25, 0.035]} />
          <meshBasicMaterial color={colors.amber} transparent opacity={0.55} toneMapped={false} />
        </mesh>
      </group>

      <group position={[3.1, 0.35, 0.5]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1.15, 48]} />
          <meshStandardMaterial color="#10191d" metalness={0.4} roughness={0.68} />
        </mesh>
        <mesh position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.72, 0.75, 48]} />
          <meshBasicMaterial color={colors.teal} transparent opacity={0.52} toneMapped={false} />
        </mesh>
        {[0, 1, 2].map((index) => (
          <mesh key={index} position={[Math.sin(index * 2.1) * 0.73, 0.15, Math.cos(index * 2.1) * 0.73]}>
            <cylinderGeometry args={[0.1, 0.12, 0.22, 12]} />
            <meshStandardMaterial color="#213036" emissive={colors.teal} emissiveIntensity={0.12} />
          </mesh>
        ))}
      </group>

      <FlowParticles
        mode="cluster"
        active={active}
        intensity={
          report ? 1 - Math.min(report.factors?.interconnect ?? 1, report.factors?.pcie ?? 1) : 1
        }
      />
      <pointLight position={[0, 1.1, 1.9]} intensity={active ? 7 : 2.5} distance={5} color={rackAccent} />
    </group>
  )
}

function SceneContent({
  mode,
  pcSelection,
  clusterSelection,
  dragType,
  invalidType,
  simulating,
  report,
  explode,
  glass,
}) {
  return (
    <>
      <color attach="background" args={['#080c0f']} />
      <fog attach="fog" args={['#080c0f', 18, 35]} />
      {mode === 'cluster' && <StudioLights rack />}
      <Floor rack={mode === 'cluster'} />
      {mode === 'pc' ? (
        <PcBuild
          pcSelection={pcSelection}
          invalidType={invalidType}
          simulating={simulating}
          report={report}
          glass={glass}
          explode={explode}
          trailing={
            <FlowParticles
              mode="pc"
              active={simulating || Boolean(report && !report.blocking)}
              intensity={report ? (report.power?.penalty ?? 1) : 1}
            />
          }
        />
      ) : (
        <ClusterRack
          clusterSelection={clusterSelection}
          dragType={dragType}
          invalidType={invalidType}
          simulating={simulating}
          report={report}
        />
      )}
    </>
  )
}

export default function HardwareLabScene({
  targetItem,
  marker,
  mode,
  pcSelection,
  clusterSelection,
  dragType,
  invalidType,
  simulating,
  report,
}) {
  const isPc = mode === 'pc'
  const [explode, setExplode] = useState(0)
  const orbit = useRef()
  const [detail, setDetail] = useState(false)
  function inspect() {
    const o = orbit.current
    if (!o) return
    if (!detail) {
      setGlass(false)
      setExplode(0)
    }
    o.object.position.set(...(detail ? [-3.5, 4.85, 11.27] : [.23, 3.65, 4.48]))
    o.target.set(...(detail ? [0.15, 2.15, 0] : [-.83, 2.96, -.72]))
    o.update()
    setDetail(!detail)
  }
  // Preserve the orbit angle and fit the separated parts in the narrow middle pane.
  function separate(value) {
    if (detail) inspect()
    const controls = orbit.current
    if (controls && (value || explode)) {
      const camera = controls.object
      const fit = Math.max(1, 0.815 / camera.aspect)
      const distance = Math.min(26, (12 + 5.1 * value) * fit)
      camera.position.sub(controls.target).setLength(distance).add(controls.target)
      controls.update()
    }
    setExplode(value)
  }
  const [glass, setGlass] = useState(false)
  const [rgbOn, setRgbOn] = useState(rgbState.enabled)

  return (
    <div className="hw-canvas-wrap">
      <Canvas
        key={mode}
        shadows
        dpr={[1, 1.65]}
        camera={{
          position: isPc ? [-3.5, 4.85, 11.27] : [9.2, 6.8, 10.4],
          fov: isPc ? 34 : 40,
          near: 0.1,
          far: 80,
        }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMappingExposure: 0.92,
        }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping
          gl.outputColorSpace = THREE.SRGBColorSpace
        }}
      >
        <Suspense fallback={null}>
          {targetItem && <ProjectMount selection={pcSelection} item={targetItem} marker={marker} explode={explode} />}
          <SceneContent
            mode={mode}
            pcSelection={pcSelection}
            clusterSelection={clusterSelection}
            dragType={dragType}
            invalidType={invalidType}
            simulating={simulating}
            report={report}
            glass={glass}
            explode={explode}
          />
          <OrbitControls
            ref={orbit}
            makeDefault
            enableDamping
            dampingFactor={0.07}
            minDistance={isPc ? 3.2 : 5.5}
            maxDistance={isPc ? 26 : 20}
            minPolarAngle={0.42}
            maxPolarAngle={Math.PI / 2.05}
            target={isPc ? (detail ? [-.83, 2.96, -.72] : [0.15, 2.15, 0]) : [0, 3.25, 0]}
          />
        </Suspense>
      </Canvas>

      {isPc && (
        <div className="hw-real-controls">
          <button className="hw-real-rgb" type="button" onClick={inspect}>
            {detail ? '整机' : '近看'}
          </button>
          <button
            type="button"
            className="hw-real-rgb"
            aria-pressed={glass && !explode}
            onClick={() => {
              setGlass(explode > 0 || !glass)
              separate(0)
            }}
          >
            {glass && !explode ? '取下侧板' : '装上侧板'}
          </button>
          <div className="hw-real-row">
            <span className="hw-real-label">拆解</span>
            <input
              aria-label="拆解程度"
              className="hw-real-slider"
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={explode}
              onChange={(event) => separate(Number(event.target.value))}
            />
            <span className="hw-real-value">{Math.round(explode * 100)}%</span>
          </div>
          <button
            type="button"
            className={`hw-real-rgb ${rgbOn ? 'is-on' : ''}`}
            onClick={() => {
              const next = !rgbOn
              setRgbOn(next)
              rgbState.enabled = next
            }}
          >
            <Sparkles size={13} />
            灯效
          </button>
        </div>
      )}
    </div>
  )
}
