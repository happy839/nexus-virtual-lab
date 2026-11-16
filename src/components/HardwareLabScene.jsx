import { Suspense, useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei/core/OrbitControls.js'
import * as THREE from 'three'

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

function Fan({ position, radius = 0.34, color = colors.teal, speed = 0.8 }) {
  const rotorRef = useRef(null)

  useFrame((state) => {
    if (rotorRef.current) {
      rotorRef.current.rotation.z = state.clock.elapsedTime * speed
    }
  })

  return (
    <group position={position}>
      <mesh>
        <torusGeometry args={[radius, 0.035, 8, 40]} />
        <meshStandardMaterial color={color} metalness={0.66} roughness={0.32} />
      </mesh>
      <group ref={rotorRef}>
        {[0, Math.PI / 3, (Math.PI * 2) / 3].map((rotation) => (
          <mesh
            key={rotation}
            rotation={[0, 0, rotation]}
            position={[Math.sin(rotation) * radius * 0.32, Math.cos(rotation) * radius * 0.32, 0]}
          >
            <boxGeometry args={[radius * 0.58, 0.035, 0.018]} />
            <meshBasicMaterial color={color} transparent opacity={0.68} />
          </mesh>
        ))}
        <mesh>
          <circleGeometry args={[0.08, 20]} />
          <meshStandardMaterial color="#34434b" metalness={0.7} />
        </mesh>
      </group>
    </group>
  )
}

function GPUCard({ position, selected, highlighted, invalid }) {
  const color = invalid ? colors.coral : colors.lime
  return (
    <group position={position}>
      <SlotOutline
        position={[0, 0, 0]}
        size={[2.05, 0.56, 0.18]}
        color={color}
        active={selected}
        invalid={invalid}
        rotation={[0, 0, -0.02]}
      />
      {selected && (
        <group position={[0, 0, 0.12]}>
          <mesh castShadow>
            <boxGeometry args={[2.02, 0.54, 0.16]} />
            <meshStandardMaterial
              color="#172127"
              roughness={0.32}
              metalness={0.74}
            />
          </mesh>
          <Fan position={[-0.54, 0.04, 0.12]} radius={0.2} color={color} />
          <Fan position={[0.54, 0.04, 0.12]} radius={0.2} color={color} speed={-0.75} />
          <mesh position={[0, 0.24, 0.04]}>
            <boxGeometry args={[1.74, 0.035, 0.035]} />
            <meshBasicMaterial
              color={highlighted ? '#fff2cf' : color}
              transparent
              opacity={0.8}
              toneMapped={false}
            />
          </mesh>
        </group>
      )}
    </group>
  )
}

function PcCase({
  pcSelection,
  dragType,
  invalidType,
  simulating,
  report,
}) {
  const selectedByType = useMemo(() => {
    const map = new Map()
    Object.values(pcSelection).forEach((id) => {
      const prefix = id.split('-')[0]
      if (prefix) map.set(prefix, id)
    })
    return map
  }, [pcSelection])

  const has = (type) => Boolean(pcSelection[type])
  const highlight = (types) => types.includes(dragType)
  const invalid = (types) => types.includes(invalidType)
  const cpuSelected = has('CPU')
  const coolerSelected = has('Cooler')
  const gpuSelected = has('GPU')
  const memorySelected = has('Memory')
  const psuSelected = has('PSU')
  const ssdSelected = has('SSD')
  const hddSelected = has('HDD')
  const monitorSelected = has('Monitor')
  const keyboardSelected = has('Keyboard')
  const mouseSelected = has('Mouse')
  const speakerSelected = has('Speaker')
  const caseSelected = has('Case')
  const caseHighlighted = highlight(['Case'])

  return (
    <group position={[0, 0, 0]}>
      <mesh position={[2.9, 0.025, 0.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[10.5, 6.4]} />
        <meshStandardMaterial color="#10171a" roughness={0.8} metalness={0.2} />
      </mesh>

      <group position={[0, 0, 0]}>
        {[
          [-1.3, 2.2, -1.72],
          [1.3, 2.2, -1.72],
          [-1.3, 2.2, 1.72],
          [1.3, 2.2, 1.72],
        ].map((position) => (
          <mesh key={position.join('-')} position={position} castShadow>
            <boxGeometry args={[0.08, 4.4, 0.08]} />
            <meshStandardMaterial
              color={caseSelected ? '#3c6f79' : caseHighlighted ? '#33565f' : '#2c3a42'}
              emissive={caseSelected ? '#0d333a' : '#000000'}
              emissiveIntensity={caseSelected ? 0.85 : 0}
              roughness={0.34}
              metalness={0.78}
            />
          </mesh>
        ))}
        {[
          [[0, 4.38, -1.72], [2.68, 0.08, 0.08]],
          [[0, 4.38, 1.72], [2.68, 0.08, 0.08]],
          [[0, 0.045, -1.72], [2.68, 0.08, 0.08]],
          [[0, 0.045, 1.72], [2.68, 0.08, 0.08]],
          [[-1.34, 2.2, 0], [0.08, 4.44, 0.08]],
          [[1.34, 2.2, 0], [0.08, 4.44, 0.08]],
        ].map(([position, size], index) => (
          <mesh key={index} position={position} castShadow>
            <boxGeometry args={size} />
            <meshStandardMaterial
              color={
                index === 4
                  ? caseSelected ? '#2c4f57' : '#24323a'
                  : caseSelected ? '#457d88' : '#35454e'
              }
              emissive={caseSelected ? '#0a2b31' : '#000000'}
              emissiveIntensity={caseSelected ? 0.6 : 0}
              roughness={0.38}
              metalness={0.76}
            />
          </mesh>
        ))}

        <mesh position={[0, 2.45, -1.58]} castShadow>
          <boxGeometry args={[2.15, 2.7, 0.1]} />
          <meshStandardMaterial
            color="#12242a"
            roughness={0.46}
            metalness={0.58}
          />
        </mesh>
        {[0.52, 0.25].map((x) => (
          <mesh key={x} position={[x, 2.15, -1.5]}>
            <boxGeometry args={[0.07, 1.75, 0.035]} />
            <meshBasicMaterial
              color={colors.teal}
              transparent
              opacity={0.28}
              toneMapped={false}
            />
          </mesh>
        ))}

        <SlotOutline
          position={[-0.38, 2.85, -1.49]}
          size={[0.44, 0.44, 0.12]}
          color={colors.amber}
          active={cpuSelected}
          invalid={invalid(['CPU'])}
        />
        {cpuSelected && (
          <mesh position={[-0.38, 2.85, -1.41]} castShadow>
            <boxGeometry args={[0.38, 0.38, 0.12]} />
            <meshStandardMaterial
              color="#4a3a24"
              emissive={colors.amber}
              emissiveIntensity={0.34}
              metalness={0.72}
              roughness={0.26}
            />
          </mesh>
        )}

        {coolerSelected && (
          <group position={[-0.38, 3.12, -1.18]}>
            <mesh castShadow>
              <boxGeometry args={[0.78, 0.78, 0.56]} />
              <meshStandardMaterial
                color="#20363a"
                metalness={0.62}
                roughness={0.35}
              />
            </mesh>
            <Fan
              position={[0, 0, 0.31]}
              radius={0.29}
              color={highlight(['Cooler']) ? '#e8fff8' : colors.teal}
              speed={simulating ? 2.2 : 0.55}
            />
          </group>
        )}

        <GPUCard
          position={[0.02, 2.0, -0.92]}
          selected={gpuSelected}
          highlighted={highlight(['GPU'])}
          invalid={invalid(['GPU'])}
        />

        {[-0.9, 0.9].map((x, index) => (
          <SlotOutline
            key={x}
            position={[x, 2.77, -1.38]}
            size={[0.08, 0.86, 0.12]}
            color={colors.blue}
            active={memorySelected}
            invalid={invalid(['Memory'])}
          />
        ))}
        {memorySelected &&
          [-0.9, 0.9].map((x) => (
            <group key={x} position={[x, 2.77, -1.31]}>
              <mesh castShadow>
                <boxGeometry args={[0.075, 0.82, 0.11]} />
                <meshStandardMaterial
                  color="#1c2d46"
                  emissive="#315c9f"
                  emissiveIntensity={0.2}
                  metalness={0.58}
                />
              </mesh>
              <mesh position={[0, 0.3, 0.058]}>
                <boxGeometry args={[0.075, 0.035, 0.018]} />
                <meshBasicMaterial color={colors.blue} toneMapped={false} />
              </mesh>
            </group>
          ))}

        <SlotOutline
          position={[0.22, 0.58, -0.58]}
          size={[1.25, 0.72, 0.94]}
          color={colors.coral}
          active={psuSelected}
          invalid={invalid(['PSU'])}
        />
        {psuSelected && (
          <mesh position={[0.22, 0.58, -0.58]} castShadow>
            <boxGeometry args={[1.22, 0.68, 0.92]} />
            <meshStandardMaterial
              color="#1c2227"
              metalness={0.7}
              roughness={0.38}
            />
          </mesh>
        )}

        <SlotOutline
          position={[-0.92, 0.62, -0.58]}
          size={[0.56, 0.52, 0.64]}
          color="#8294a2"
          active={hddSelected}
          invalid={invalid(['HDD'])}
        />
        {hddSelected && (
          <mesh position={[-0.92, 0.62, -0.58]} castShadow>
            <boxGeometry args={[0.54, 0.5, 0.62]} />
            <meshStandardMaterial color="#28343b" metalness={0.62} />
          </mesh>
        )}

        <SlotOutline
          position={[0.94, 3.36, -1.45]}
          size={[0.48, 0.13, 0.16]}
          color={colors.blue}
          active={ssdSelected}
          invalid={invalid(['SSD'])}
        />
        {ssdSelected && (
          <mesh position={[0.94, 3.36, -1.36]} castShadow>
            <boxGeometry args={[0.46, 0.11, 0.14]} />
            <meshStandardMaterial color="#163146" metalness={0.68} />
          </mesh>
        )}

        {[
          [colors.teal, -1.2, 4.2],
          [colors.amber, 1.2, 4.2],
        ].map(([color, x, y], index) => (
          <mesh key={index} position={[x, y, 1.76]}>
            <boxGeometry args={[0.16, 0.035, 0.025]} />
            <meshStandardMaterial
              color={color}
              emissive={color}
              emissiveIntensity={simulating ? 2.3 : 1.2}
              toneMapped={false}
            />
          </mesh>
        ))}
      </group>

      {monitorSelected && (
        <group position={[3.55, 1.55, -0.25]} rotation={[0, -0.18, 0]}>
          <mesh castShadow>
            <boxGeometry args={[2.2, 1.28, 0.09]} />
            <meshStandardMaterial color="#0b1216" metalness={0.66} />
          </mesh>
          <mesh position={[0, 0, 0.052]}>
            <planeGeometry args={[2.05, 1.13]} />
            <meshBasicMaterial color="#0e2026" toneMapped={false} />
          </mesh>
          <mesh position={[0, -0.8, -0.1]}>
            <boxGeometry args={[0.1, 0.52, 0.1]} />
            <meshStandardMaterial color="#2c3940" metalness={0.68} />
          </mesh>
          <mesh position={[0, -1.06, -0.1]}>
            <boxGeometry args={[0.7, 0.06, 0.46]} />
            <meshStandardMaterial color="#26343b" metalness={0.62} />
          </mesh>
          <mesh position={[-0.78, 0.42, 0.06]}>
            <boxGeometry args={[0.32, 0.035, 0.02]} />
            <meshBasicMaterial color={colors.teal} toneMapped={false} />
          </mesh>
        </group>
      )}

      {keyboardSelected && (
        <mesh position={[2.45, 0.08, 1.55]} rotation={[0, -0.12, 0]} castShadow>
          <boxGeometry args={[1.55, 0.08, 0.48]} />
          <meshStandardMaterial color="#141d22" metalness={0.48} roughness={0.5} />
        </mesh>
      )}

      {mouseSelected && (
        <mesh position={[3.55, 0.12, 1.5]} rotation={[0, -0.2, 0]} castShadow>
          <capsuleGeometry args={[0.13, 0.18, 6, 12]} />
          <meshStandardMaterial color="#1b252b" metalness={0.5} />
        </mesh>
      )}

      {speakerSelected && (
        <group>
          {[-1, 1].map((side) => (
            <group key={side} position={[3.65 + side * 1.16, 0.68, 0.45]}>
              <mesh castShadow>
                <boxGeometry args={[0.45, 1.3, 0.48]} />
                <meshStandardMaterial color="#1a2328" roughness={0.68} />
              </mesh>
              <mesh position={[0, 0.28, 0.246]}>
                <circleGeometry args={[0.13, 28]} />
                <meshStandardMaterial color="#0a1114" metalness={0.36} />
              </mesh>
              <mesh position={[0, -0.25, 0.246]}>
                <circleGeometry args={[0.17, 28]} />
                <meshStandardMaterial color="#0a1114" metalness={0.36} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      <FlowParticles
        mode="pc"
        active={simulating || Boolean(report && !report.blocking)}
        intensity={report ? report.power?.penalty ?? 1 : 1}
      />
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

function ClusterRack({
  clusterSelection,
  dragType,
  invalidType,
  simulating,
  report,
}) {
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
  const rackAccent =
    invalidType ? colors.coral : selectionColors[0] ?? colors.teal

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
            <meshBasicMaterial
              color="#45636a"
              transparent
              opacity={0.28}
              toneMapped={false}
            />
          </mesh>
        ))}

        <mesh position={[0, 2.9, 1.66]}>
          <boxGeometry args={[2.92, 0.32, 0.12]} />
          <meshStandardMaterial
            color="#10191d"
            metalness={0.7}
            roughness={0.35}
          />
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
                <meshStandardMaterial
                  color="#182329"
                  metalness={0.72}
                  roughness={0.32}
                />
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
          <meshBasicMaterial
            color={colors.amber}
            transparent
            opacity={0.55}
            toneMapped={false}
          />
        </mesh>
      </group>

      <group position={[3.1, 0.35, 0.5]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1.15, 48]} />
          <meshStandardMaterial color="#10191d" metalness={0.4} roughness={0.68} />
        </mesh>
        <mesh position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.72, 0.75, 48]} />
          <meshBasicMaterial
            color={colors.teal}
            transparent
            opacity={0.52}
            toneMapped={false}
          />
        </mesh>
        {[0, 1, 2].map((index) => (
          <mesh
            key={index}
            position={[Math.sin(index * 2.1) * 0.73, 0.15, Math.cos(index * 2.1) * 0.73]}
          >
            <cylinderGeometry args={[0.1, 0.12, 0.22, 12]} />
            <meshStandardMaterial
              color="#213036"
              emissive={colors.teal}
              emissiveIntensity={0.12}
            />
          </mesh>
        ))}
      </group>

      <FlowParticles
        mode="cluster"
        active={active}
        intensity={
          report
            ? 1 - Math.min(report.factors?.interconnect ?? 1, report.factors?.pcie ?? 1)
            : 1
        }
      />
      <pointLight
        position={[0, 1.1, 1.9]}
        intensity={active ? 7 : 2.5}
        distance={5}
        color={rackAccent}
      />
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
}) {
  return (
    <>
      <color attach="background" args={['#080c0f']} />
      <fog attach="fog" args={['#080c0f', 18, 35]} />
      <StudioLights rack={mode === 'cluster'} />
      <Floor rack={mode === 'cluster'} />
      {mode === 'pc' ? (
        <PcCase
          pcSelection={pcSelection}
          dragType={dragType}
          invalidType={invalidType}
          simulating={simulating}
          report={report}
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
  mode,
  pcSelection,
  clusterSelection,
  dragType,
  invalidType,
  simulating,
  report,
}) {
  const isPc = mode === 'pc'

  return (
    <div className="hw-canvas-wrap">
      <Canvas
        key={mode}
        shadows
        dpr={[1, 1.65]}
        camera={{
          position: isPc ? [8.4, 6, 9.8] : [9.2, 6.8, 10.4],
          fov: isPc ? 38 : 40,
          near: 0.1,
          far: 80,
        }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMappingExposure: 1.05,
        }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping
          gl.outputColorSpace = THREE.SRGBColorSpace
        }}
      >
        <Suspense fallback={null}>
          <SceneContent
            mode={mode}
            pcSelection={pcSelection}
            clusterSelection={clusterSelection}
            dragType={dragType}
            invalidType={invalidType}
            simulating={simulating}
            report={report}
          />
          <OrbitControls
            makeDefault
            enableDamping
            dampingFactor={0.07}
            minDistance={5.5}
            maxDistance={20}
            minPolarAngle={0.42}
            maxPolarAngle={Math.PI / 2.05}
            target={isPc ? [0.4, 2.1, 0] : [0, 3.25, 0]}
          />
        </Suspense>
      </Canvas>
    </div>
  )
}
