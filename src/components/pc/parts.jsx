import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { fitPlane, useProductTexture } from './productTexture'

/* ------------------------------------------------------------------ *
 * 全局灯效状态：所有发光部件共享同一色相，形成整机同步 RGB 氛围
 * ------------------------------------------------------------------ */
export const rgbState = {
  hue: 0.5,
  speed: 0.06,
  brightness: 1,
  enabled: true,
}

const TAU = Math.PI * 2

export const CASE = {
  x0: -2.2,
  x1: 2.2,
  y0: 0,
  y1: 4.6,
  z0: -1.05,
  z1: 1.05,
  boardZ: -1.0,
}

const MAT = {
  steel: { color: '#12171b', metalness: 0.24, roughness: 0.46 },
  steelDeep: { color: '#090c0f', metalness: 0.18, roughness: 0.58 },
  steelLight: { color: '#39434b', metalness: 0.55, roughness: 0.24 },
  plastic: { color: '#070a0c', metalness: 0.06, roughness: 0.78 },
  plasticSoft: { color: '#10151a', metalness: 0.1, roughness: 0.66 },
  pcb: { color: '#0a1014', metalness: 0.22, roughness: 0.74 },
  copper: { color: '#b87942', metalness: 1, roughness: 0.3 },
  gold: { color: '#c9a227', metalness: 1, roughness: 0.26 },
  alu: { color: '#98a4ac', metalness: 1, roughness: 0.32 },
  chrome: { color: '#cfd8de', metalness: 1, roughness: 0.12 },
}

/* ------------------------------------------------------------------ *
 * 通用工具
 * ------------------------------------------------------------------ */
export function useRgbColor(offset = 0, saturation = 0.86, lightness = 0.55) {
  const color = useMemo(() => new THREE.Color(), [])
  useFrame(() => {
    if (!rgbState.enabled) {
      color.setHSL(0.55, 0.1, 0.42)
      return
    }
    const hue = ((rgbState.hue + offset) % 1 + 1) % 1
    color.setHSL(hue, saturation, lightness * rgbState.brightness)
  })
  return color
}

/** 沿拆解方向平滑位移的容器 */
export function Shifted({ base = [0, 0, 0], shift = [0, 0, 0], explode, children }) {
  const ref = useRef(null)
  const target = useRef(explode)
  target.current = explode
  const current = useRef(0)

  useFrame((_, delta) => {
    const want = target.current ?? 0
    current.current += (want - current.current) * Math.min(1, delta * 9)
    if (!ref.current) return
    ref.current.position.set(
      base[0] + shift[0] * current.current,
      base[1] + shift[1] * current.current,
      base[2] + shift[2] * current.current,
    )
  })

  return (
    <group ref={ref} position={base}>
      {children}
    </group>
  )
}

/** 空槽位提示线框 */
export function EmptySlot({ position, size, color = '#55d6c2' }) {
  return (
    <group position={position}>
      <mesh>
        <boxGeometry args={size} />
        <meshBasicMaterial
          color={color}
          wireframe
          transparent
          opacity={0.3}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh scale={0.98}>
        <boxGeometry args={size} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.05}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  )
}

/** 错误高亮框 */
export function InvalidHalo({ position, size }) {
  const ref = useRef(null)
  useFrame((state) => {
    if (ref.current) {
      ref.current.material.opacity =
        0.35 + Math.sin(state.clock.elapsedTime * 7) * 0.22
    }
  })
  return (
    <mesh position={position} scale={1.08}>
      <boxGeometry args={size} />
      <meshBasicMaterial
        ref={ref}
        color="#ff5b45"
        wireframe
        transparent
        opacity={0.5}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  )
}

/* ------------------------------------------------------------------ *
 * 硬件纹理：网孔面板 / PCB 走线 / 标签
 * ------------------------------------------------------------------ */
function makeMeshAlpha() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, 256, 256)
  ctx.fillStyle = '#000000'
  const step = 18
  for (let y = step / 2; y < 256; y += step) {
    for (let x = step / 2; x < 256; x += step) {
      const offset = (Math.floor(y / step) % 2) * (step / 2)
      ctx.beginPath()
      ctx.arc(x + offset, y, 5.2, 0, TAU)
      ctx.fill()
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.anisotropy = 4
  return texture
}

function makePcbTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#0a1116'
  ctx.fillRect(0, 0, 512, 512)

  // 走线
  for (let i = 0; i < 190; i += 1) {
    ctx.strokeStyle = `rgba(${40 + Math.random() * 40}, ${70 + Math.random() * 60}, ${60 + Math.random() * 30}, ${0.12 + Math.random() * 0.18})`
    ctx.lineWidth = Math.random() < 0.8 ? 1 : 2
    ctx.beginPath()
    let x = Math.random() * 512
    let y = Math.random() * 512
    ctx.moveTo(x, y)
    for (let s = 0; s < 4; s += 1) {
      if (Math.random() < 0.5) x += (Math.random() - 0.5) * 130
      else y += (Math.random() - 0.5) * 130
      ctx.lineTo(x, y)
    }
    ctx.stroke()
  }

  // 焊盘
  for (let i = 0; i < 420; i += 1) {
    ctx.fillStyle = `rgba(150, 160, 120, ${0.1 + Math.random() * 0.22})`
    ctx.beginPath()
    ctx.arc(Math.random() * 512, Math.random() * 512, Math.random() * 2.4 + 0.6, 0, TAU)
    ctx.fill()
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.anisotropy = 4
  return texture
}

export function useMeshTexture(repeat = 7) {
  return useMemo(() => {
    const texture = makeMeshAlpha()
    texture.repeat.set(repeat, repeat)
    return texture
  }, [repeat])
}

export function usePcbTexture() {
  return useMemo(() => makePcbTexture(), [])
}

/* ------------------------------------------------------------------ *
 * 风扇：导光环 + 扇叶 + 转子
 * ------------------------------------------------------------------ */
export function Fan({
  position,
  rotation = [0, 0, 0],
  size = 1,
  offset = 0,
  spin = 2.2,
  glowing = true,
  blades = 9,
}) {
  const rotor = useRef(null)
  const ringColor = useRgbColor(offset)
  const haloColor = useRgbColor(offset, 0.95, 0.5)
  const r = size / 2

  useFrame((_, delta) => {
    if (rotor.current) rotor.current.rotation.z += delta * spin
  })

  return (
    <group position={position} rotation={rotation}>
      {/* 外框 */}
      <mesh castShadow>
        <boxGeometry args={[size, size, 0.22]} />
        <meshStandardMaterial {...MAT.plasticSoft} />
      </mesh>

      {/* 风道底 */}
      <mesh position={[0, 0, 0.045]}>
        <circleGeometry args={[r * 0.9, 48]} />
        <meshStandardMaterial color="#04070a" roughness={0.92} metalness={0.15} />
      </mesh>

      {/* 扇叶 */}
      <group ref={rotor} position={[0, 0, 0.1]}>
        {Array.from({ length: blades }).map((_, index) => {
          const angle = (index / blades) * TAU
          return (
            <group key={index} rotation={[0, 0, angle]}>
              <mesh position={[r * 0.13, r * 0.5, 0]} rotation={[0.5, 0, 0.16]}>
                <boxGeometry args={[r * 0.3, r * 0.62, 0.016]} />
                <meshStandardMaterial
                  color="#20272c"
                  metalness={0.35}
                  roughness={0.52}
                  transparent
                  opacity={0.92}
                />
              </mesh>
            </group>
          )
        })}
        <mesh>
          <cylinderGeometry args={[r * 0.21, r * 0.23, 0.11, 24]} />
          <meshStandardMaterial color="#0d1216" metalness={0.7} roughness={0.38} />
        </mesh>
        <mesh position={[0, 0, 0.058]}>
          <cylinderGeometry args={[r * 0.1, r * 0.1, 0.02, 20]} />
          <meshStandardMaterial color="#1d252b" metalness={0.85} roughness={0.28} />
        </mesh>
      </group>

      {glowing && (
        <>
          {/* 导光环 */}
          <mesh position={[0, 0, 0.116]}>
            <ringGeometry args={[r * 0.84, r * 0.95, 64]} />
            <meshBasicMaterial
              color={ringColor}
              toneMapped={false}
              side={THREE.DoubleSide}
            />
          </mesh>
          {/* 柔光晕 */}
          <mesh position={[0, 0, 0.12]}>
            <ringGeometry args={[r * 0.58, r * 1.03, 64]} />
            <meshBasicMaterial
              color={haloColor}
              toneMapped={false}
              transparent
              opacity={0.17}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
          {/* 内圈氛围光 */}
          <mesh position={[0, 0, 0.118]}>
            <ringGeometry args={[r * 0.24, r * 0.55, 48]} />
            <meshBasicMaterial
              color={haloColor}
              toneMapped={false}
              transparent
              opacity={0.1}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        </>
      )}
    </group>
  )
}

/* ------------------------------------------------------------------ *
 * 主板
 * ------------------------------------------------------------------ */
export function Motherboard({ position = [0, 0, 0], glowing = true, offset = 0, image = null }) {
  const pcbMap = usePcbTexture()
  const product = useProductTexture(image)
  const accentColor = useRgbColor(offset + 0.1, 0.7, 0.5)
  const traceGlow = useRgbColor(offset + 0.1, 0.9, 0.48)

  const capacitors = useMemo(() => {
    const list = []
    for (let i = 0; i < 14; i += 1) {
      list.push([
        -1.28 + (i % 7) * 0.115,
        3.52 + Math.floor(i / 7) * 0.14,
        -0.93,
      ])
    }
    for (let i = 0; i < 6; i += 1) {
      list.push([0.42 + i * 0.1, 2.42, -0.93])
    }
    return list
  }, [])

  if (product) {
    const [plateWidth, plateHeight] = fitPlane(product, 2.98, 2.38)
    return (
      <group position={position}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[3.02, 2.42, 0.055]} />
          <meshStandardMaterial color="#0d141a" metalness={0.45} roughness={0.58} />
        </mesh>
        {/* 官方产品图 */}
        <mesh position={[0, 0, 0.031]}>
          <planeGeometry args={[plateWidth, plateHeight]} />
          <meshStandardMaterial
            map={product.texture}
            transparent
            alphaTest={0.05}
            metalness={0.32}
            roughness={0.62}
          />
        </mesh>
        {/* 保留内存插槽，让内存条有落点 */}
        {[0, 1, 2, 3].map((index) => (
          <group key={`dimm-${index}`} position={[0.5 + index * 0.135, 0.42, 0.055]}>
            <mesh>
              <boxGeometry args={[0.075, 1.36, 0.055]} />
              <meshStandardMaterial color="#1b2228" metalness={0.55} roughness={0.55} />
            </mesh>
          </group>
        ))}
        {glowing && (
          <mesh position={[-0.54, -0.02, 0.09]}>
            <planeGeometry args={[0.02, 1.2]} />
            <meshBasicMaterial color={traceGlow} toneMapped={false} transparent opacity={0.45} />
          </mesh>
        )}
      </group>
    )
  }

  return (
    <group position={position}>
      {/* PCB */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[3.02, 2.42, 0.055]} />
        <meshStandardMaterial
          map={pcbMap}
          color="#d6e6ee"
          metalness={0.42}
          roughness={0.58}
          emissive="#0a1a22"
          emissiveIntensity={0.55}
        />
      </mesh>

      {/* 板边丝印 */}
      <mesh position={[0, 1.16, 0.031]}>
        <planeGeometry args={[2.9, 0.012]} />
        <meshBasicMaterial color="#2b4a55" toneMapped={false} transparent opacity={0.7} />
      </mesh>

      {/* 供电散热片（上） */}
      <mesh position={[-0.42, 1.2, 0.09]} castShadow>
        <boxGeometry args={[1.16, 0.2, 0.19]} />
        <meshStandardMaterial {...MAT.steelDeep} />
      </mesh>
      {Array.from({ length: 13 }).map((_, index) => (
        <mesh key={`fint-${index}`} position={[-0.97 + index * 0.09, 1.2, 0.19]}>
          <boxGeometry args={[0.026, 0.19, 0.03]} />
          <meshStandardMaterial color="#2b353c" metalness={0.9} roughness={0.3} />
        </mesh>
      ))}

      {/* 供电散热片（左） */}
      <mesh position={[-1.24, 0.72, 0.09]} castShadow>
        <boxGeometry args={[0.19, 0.86, 0.19]} />
        <meshStandardMaterial {...MAT.steelDeep} />
      </mesh>

      {/* IO 装甲 */}
      <mesh position={[-1.06, 0.86, 0.11]} castShadow>
        <boxGeometry args={[0.58, 0.96, 0.24]} />
        <meshStandardMaterial color="#0f1519" metalness={0.72} roughness={0.42} />
      </mesh>
      <mesh position={[-1.06, 1.28, 0.235]}>
        <boxGeometry args={[0.3, 0.032, 0.012]} />
        <meshBasicMaterial color={accentColor} toneMapped={false} />
      </mesh>

      {/* 芯片组散热片 */}
      <mesh position={[0.5, -0.62, 0.075]} castShadow>
        <boxGeometry args={[0.72, 0.46, 0.15]} />
        <meshStandardMaterial color="#131a1f" metalness={0.8} roughness={0.38} />
      </mesh>
      {Array.from({ length: 5 }).map((_, index) => (
        <mesh key={`cf-${index}`} position={[0.22 + index * 0.14, -0.62, 0.16]} rotation={[0, 0, 0.3]}>
          <boxGeometry args={[0.028, 0.42, 0.024]} />
          <meshStandardMaterial color="#2a343b" metalness={0.92} roughness={0.26} />
        </mesh>
      ))}
      <mesh position={[0.5, -0.62, 0.152]}>
        <planeGeometry args={[0.34, 0.026]} />
        <meshBasicMaterial color={traceGlow} toneMapped={false} transparent opacity={0.85} />
      </mesh>

      {/* CPU 插座 */}
      <mesh position={[-0.54, 0.42, 0.05]} castShadow>
        <boxGeometry args={[0.5, 0.5, 0.05]} />
        <meshStandardMaterial color="#1a2026" metalness={0.6} roughness={0.5} />
      </mesh>
      <mesh position={[-0.54, 0.42, 0.085]}>
        <boxGeometry args={[0.34, 0.34, 0.012]} />
        <meshStandardMaterial color="#2b3640" metalness={0.85} roughness={0.32} />
      </mesh>
      {/* 插座拉杆 */}
      <mesh position={[-0.29, 0.42, 0.075]}>
        <cylinderGeometry args={[0.012, 0.012, 0.42, 8]} />
        <meshStandardMaterial {...MAT.chrome} />
      </mesh>

      {/* 内存插槽 ×4 */}
      {[0, 1, 2, 3].map((index) => (
        <group key={`dimm-${index}`} position={[0.5 + index * 0.135, 0.42, 0.055]}>
          <mesh>
            <boxGeometry args={[0.075, 1.36, 0.055]} />
            <meshStandardMaterial
              color={index % 2 === 0 ? '#1b2228' : '#151b20'}
              metalness={0.55}
              roughness={0.55}
            />
          </mesh>
          <mesh position={[0, 0.6, 0.03]}>
            <boxGeometry args={[0.06, 0.1, 0.012]} />
            <meshStandardMaterial color="#3a464e" metalness={0.8} roughness={0.4} />
          </mesh>
        </group>
      ))}

      {/* PCIe 插槽 */}
      {[-0.32, -0.68, -1.02].map((y, index) => (
        <group key={`pcie-${y}`} position={[-0.28, y, 0.055]}>
          <mesh>
            <boxGeometry args={[1.5, 0.1, 0.07]} />
            <meshStandardMaterial
              color={index === 0 ? '#2c3942' : '#161c21'}
              metalness={0.8}
              roughness={0.42}
            />
          </mesh>
          <mesh position={[-0.62, 0, 0.04]}>
            <boxGeometry args={[0.16, 0.1, 0.02]} />
            <meshStandardMaterial color="#3d4a54" metalness={0.85} roughness={0.35} />
          </mesh>
        </group>
      ))}

      {/* M.2 插槽 */}
      <mesh position={[0.28, -1.08, 0.055]}>
        <boxGeometry args={[1.1, 0.09, 0.05]} />
        <meshStandardMaterial color="#141a1f" metalness={0.7} roughness={0.45} />
      </mesh>

      {/* 24pin 供电 */}
      <mesh position={[1.3, 0.2, 0.11]}>
        <boxGeometry args={[0.16, 0.44, 0.16]} />
        <meshStandardMaterial color="#0e1317" metalness={0.2} roughness={0.68} />
      </mesh>

      {/* 电容阵列 */}
      {capacitors.map((pos, index) => (
        <mesh key={`cap-${index}`} position={pos} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.026, 0.026, 0.09, 10]} />
          <meshStandardMaterial color="#39434b" metalness={0.85} roughness={0.35} />
        </mesh>
      ))}

      {/* 主板螺丝 */}
      {[
        [-1.4, 1.1],
        [1.4, 1.1],
        [-1.4, -1.1],
        [1.4, -1.1],
        [0, -1.1],
      ].map(([x, y], index) => (
        <mesh key={`screw-${index}`} position={[x, y, 0.045]}>
          <cylinderGeometry args={[0.026, 0.026, 0.03, 10]} />
          <meshStandardMaterial {...MAT.chrome} />
        </mesh>
      ))}

      {glowing && (
        <mesh position={[-0.54, -0.02, 0.09]}>
          <planeGeometry args={[0.02, 1.2]} />
          <meshBasicMaterial color={traceGlow} toneMapped={false} transparent opacity={0.5} />
        </mesh>
      )}
    </group>
  )
}

/* ------------------------------------------------------------------ *
 * CPU
 * ------------------------------------------------------------------ */
export function Cpu({ position = [0, 0, 0] }) {
  return (
    <group position={position}>
      <mesh castShadow>
        <boxGeometry args={[0.4, 0.4, 0.032]} />
        <meshStandardMaterial color="#48525a" metalness={0.95} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0, 0.019]}>
        <planeGeometry args={[0.3, 0.26]} />
        <meshStandardMaterial color="#9aa8b2" metalness={1} roughness={0.16} />
      </mesh>
      <mesh position={[0, 0, 0.021]}>
        <planeGeometry args={[0.22, 0.035]} />
        <meshStandardMaterial color="#2a3339" metalness={0.7} roughness={0.5} />
      </mesh>
    </group>
  )
}

/* ------------------------------------------------------------------ *
 * 塔式风冷
 * ------------------------------------------------------------------ */
export function AirCooler({ position = [0, 0, 0], heatPipes = 6, offset = 0 }) {
  const topColor = useRgbColor(offset + 0.02, 0.75, 0.5)

  const fins = useMemo(() => {
    const list = []
    const count = 34
    for (let i = 0; i < count; i += 1) {
      list.push(-0.62 + (i / (count - 1)) * 1.24)
    }
    return list
  }, [])

  return (
    <group position={position}>
      {/* 底座 */}
      <mesh position={[0, -0.52, -0.2]} castShadow>
        <boxGeometry args={[0.52, 0.52, 0.12]} />
        <meshStandardMaterial {...MAT.copper} />
      </mesh>

      {/* 热管 */}
      {Array.from({ length: heatPipes }).map((_, index) => {
        const col = index % 3
        const row = Math.floor(index / 3)
        return (
          <mesh
            key={`pipe-${index}`}
            position={[-0.16 + col * 0.16, -0.42 + row * 0.14, 0.24]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <cylinderGeometry args={[0.032, 0.032, 1.24, 14]} />
            <meshStandardMaterial {...MAT.copper} />
          </mesh>
        )
      })}

      {/* 鳍片阵列 */}
      {fins.map((z) => (
        <mesh key={`fin-${z}`} position={[0, 0.02, z]} castShadow>
          <boxGeometry args={[1.28, 1.06, 0.012]} />
          <meshStandardMaterial {...MAT.alu} roughness={0.42} />
        </mesh>
      ))}

      {/* 顶盖 */}
      <mesh position={[0, 0.56, 0]} castShadow>
        <boxGeometry args={[1.3, 0.05, 1.28]} />
        <meshStandardMaterial color="#1c242a" metalness={0.9} roughness={0.32} />
      </mesh>
      <mesh position={[0, 0.588, 0]}>
        <planeGeometry args={[0.42, 0.02]} />
        <meshBasicMaterial color={topColor} toneMapped={false} />
      </mesh>

      {/* 风扇 */}
      <Fan position={[0, 0.02, 0.78]} size={1.16} offset={offset + 0.02} spin={3.4} />
    </group>
  )
}

/* ------------------------------------------------------------------ *
 * 一体式水冷：冷排 + 风扇 + 冷头 + 双管
 * ------------------------------------------------------------------ */
export function AioCooler({ radiatorWidth = 2.9, offset = 0 }) {
  const headColor = useRgbColor(offset + 0.05, 0.9, 0.55)
  const tubeColor = useMemo(() => new THREE.Color('#1b2228'), [])
  const fanCount = radiatorWidth > 2.6 ? 3 : 2

  const pipePath = useMemo(() => {
    const curves = []
    for (let i = 0; i < 2; i += 1) {
      const zOff = i === 0 ? -0.16 : 0.16
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.99 + zOff * 0.5, 3.16, -0.62),
        new THREE.Vector3(-1.05 + zOff, 3.5, -0.42),
        new THREE.Vector3(-1.22 + zOff, 3.86, -0.16),
        new THREE.Vector3(-1.38 + zOff * 0.7, 4.0, 0.04),
      ])
      curves.push(curve)
    }
    return curves
  }, [])

  return (
    <group>
      {/* 冷头 */}
      <group position={[-0.99, 3.16, -0.78]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.34, 0.34, 0.24, 40]} />
          <meshStandardMaterial color="#10161a" metalness={0.85} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0, 0.126]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.3, 0.3, 0.02, 40]} />
          <meshBasicMaterial color={headColor} toneMapped={false} transparent opacity={0.95} />
        </mesh>
        <mesh position={[0, 0, 0.14]} rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.24, 0.34, 40]} />
          <meshBasicMaterial
            color={headColor}
            toneMapped={false}
            transparent
            opacity={0.28}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>

      {/* 水冷管 */}
      {pipePath.map((curve, index) => (
        <mesh key={`pipe-${index}`} castShadow>
          <tubeGeometry args={[curve, 42, 0.052, 12, false]} />
          <meshStandardMaterial color={tubeColor} metalness={0.25} roughness={0.62} />
        </mesh>
      ))}

      {/* 冷排 */}
      <group position={[0.05, 4.08, 0.02]}>
        <mesh castShadow>
          <boxGeometry args={[radiatorWidth, 0.3, 1.34]} />
          <meshStandardMaterial color="#181f24" metalness={0.88} roughness={0.36} />
        </mesh>
        {Array.from({ length: 26 }).map((_, index) => (
          <mesh
            key={`radfin-${index}`}
            position={[-radiatorWidth / 2 + 0.1 + index * ((radiatorWidth - 0.2) / 25), 0, 0]}
          >
            <boxGeometry args={[0.012, 0.29, 1.3]} />
            <meshStandardMaterial color="#2f3a42" metalness={0.92} roughness={0.3} />
          </mesh>
        ))}
        {/* 冷排风扇 */}
        {Array.from({ length: fanCount }).map((_, index) => (
          <Fan
            key={`radfan-${index}`}
            position={[
              (index - (fanCount - 1) / 2) * (radiatorWidth / fanCount),
              -0.3,
              0,
            ]}
            rotation={[Math.PI / 2, 0, 0]}
            size={radiatorWidth / fanCount - 0.1}
            offset={offset + index * 0.04}
            spin={2.8}
          />
        ))}
      </group>
    </group>
  )
}

/* ------------------------------------------------------------------ *
 * 显卡
 * ------------------------------------------------------------------ */
export function Gpu({ length = 2.95, offset = 0, image = null }) {
  const sideColor = useRgbColor(offset + 0.15, 0.9, 0.55)
  const product = useProductTexture(image)
  const fanCount = length > 2.6 ? 3 : 2
  const thickness = 0.56
  const depth = 1.15

  return (
    <group position={[-0.6, 2.16, -0.42]}>
      {/* 散热罩 */}
      <mesh castShadow>
        <boxGeometry args={[length, thickness, depth]} />
        <meshStandardMaterial color="#0a0e11" metalness={0.26} roughness={0.5} />
      </mesh>

      {/* 背板 */}
      <mesh position={[0, thickness / 2 + 0.012, 0]}>
        <boxGeometry args={[length, 0.024, depth]} />
        <meshStandardMaterial color="#121820" metalness={0.42} roughness={0.34} />
      </mesh>
      <mesh position={[0, thickness / 2 + 0.026, 0]}>
        <planeGeometry args={[length * 0.72, 0.014]} />
        <meshBasicMaterial color={sideColor} toneMapped={false} transparent opacity={0.5} />
      </mesh>

      {/* 官方产品图：顶面 + 侧面，让玻璃侧也能认出型号 */}
      {product && (
        <>
          <mesh position={[0, thickness / 2 + 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={fitPlane(product, length * 0.97, depth * 0.94)} />
            <meshStandardMaterial
              map={product.texture}
              transparent
              alphaTest={0.05}
              metalness={0.4}
              roughness={0.5}
            />
          </mesh>
          <mesh position={[0, 0.02, depth / 2 + 0.012]}>
            <planeGeometry args={fitPlane(product, length * 0.94, thickness * 0.86)} />
            <meshStandardMaterial
              map={product.texture}
              transparent
              alphaTest={0.05}
              metalness={0.35}
              roughness={0.48}
            />
          </mesh>
        </>
      )}

      {/* 底部风扇 */}
      {!product && Array.from({ length: fanCount }).map((_, index) => (
        <Fan
          key={`gpufan-${index}`}
          position={[
            (index - (fanCount - 1) / 2) * (length / fanCount),
            -thickness / 2 - 0.005,
            0.02,
          ]}
          rotation={[Math.PI / 2, 0, 0]}
          size={length / fanCount - 0.14}
          offset={offset + 0.15 + index * 0.03}
          spin={4.2}
        />
      ))}

      {/* 侧面灯条 + 铭牌 */}
      <mesh position={[0, product ? -thickness / 2 + 0.03 : 0.06, depth / 2 + 0.016]}>
        <planeGeometry args={[length * 0.82, 0.032]} />
        <meshBasicMaterial color={sideColor} toneMapped={false} />
      </mesh>
      <mesh position={[0, -0.14, depth / 2 + 0.014]}>
        <planeGeometry args={[length * 0.5, 0.02]} />
        <meshBasicMaterial color={sideColor} toneMapped={false} transparent opacity={0.45} />
      </mesh>

      {/* 供电接口 */}
      <mesh position={[length * 0.26, thickness / 2 + 0.05, -0.1]}>
        <boxGeometry args={[0.36, 0.08, 0.14]} />
        <meshStandardMaterial color="#0b0f12" metalness={0.3} roughness={0.6} />
      </mesh>

      {/* 金手指 */}
      <mesh position={[-length / 2 + 0.34, -thickness / 2 + 0.04, -depth / 2 + 0.02]}>
        <boxGeometry args={[0.62, 0.02, 0.06]} />
        <meshStandardMaterial {...MAT.gold} />
      </mesh>

      {/* 输出接口 */}
      <mesh position={[-length / 2 - 0.005, 0.08, 0.1]}>
        <boxGeometry args={[0.02, 0.36, 0.62]} />
        <meshStandardMaterial color="#0d1114" metalness={0.4} roughness={0.55} />
      </mesh>
    </group>
  )
}

/* ------------------------------------------------------------------ *
 * 内存条
 * ------------------------------------------------------------------ */
export function Ram({ sticks = 4, offset = 0, image = null }) {
  const glowColor = useRgbColor(offset + 0.22, 0.92, 0.56)
  const product = useProductTexture(image)

  return (
    <group>
      {Array.from({ length: sticks }).map((_, index) => {
        const x = 0.06 + index * 0.135
        return (
          <group key={`ram-${index}`} position={[x, 3.12, -0.82]}>
            {/* 官方产品图面 */}
            {product && index === 0 && (
              <mesh position={[0.05, 0, 0]} rotation={[0, Math.PI / 2, Math.PI / 2]}>
                <planeGeometry args={fitPlane(product, 1.26, 0.3)} />
                <meshStandardMaterial
                  map={product.texture}
                  transparent
                  alphaTest={0.05}
                  metalness={0.4}
                  roughness={0.5}
                />
              </mesh>
            )}
            {/* 马甲 */}
            <mesh castShadow>
              <boxGeometry args={[0.085, 1.3, 0.34]} />
              <meshStandardMaterial
                color={index % 2 === 0 ? '#1b232a' : '#232c34'}
                metalness={0.82}
                roughness={0.34}
              />
            </mesh>
            {/* 顶部导光条 */}
            <mesh position={[0, 0.66, 0]}>
              <boxGeometry args={[0.088, 0.05, 0.32]} />
              <meshBasicMaterial color={glowColor} toneMapped={false} />
            </mesh>
            <mesh position={[0, 0.68, 0]}>
              <boxGeometry args={[0.11, 0.11, 0.36]} />
              <meshBasicMaterial
                color={glowColor}
                toneMapped={false}
                transparent
                opacity={0.18}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
              />
            </mesh>
            {/* 侧面齿状散热 */}
            {Array.from({ length: 7 }).map((__, t) => (
              <mesh key={t} position={[0.048, 0.3 + t * 0.1, 0]}>
                <boxGeometry args={[0.012, 0.06, 0.3]} />
                <meshStandardMaterial color="#39454e" metalness={0.9} roughness={0.3} />
              </mesh>
            ))}
            {/* 金手指 */}
            <mesh position={[0, -0.66, 0]}>
              <boxGeometry args={[0.082, 0.05, 0.32]} />
              <meshStandardMaterial {...MAT.gold} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

/* ------------------------------------------------------------------ *
 * M.2 固态硬盘
 * ------------------------------------------------------------------ */
export function M2Ssd({ offset = 0, image = null }) {
  const glowColor = useRgbColor(offset + 0.3, 0.8, 0.5)
  const product = useProductTexture(image)
  return (
    <group position={[-0.16, 1.65, -0.945]}>
      <mesh castShadow>
        <boxGeometry args={[1.1, 0.13, 0.04]} />
        <meshStandardMaterial color="#1a2228" metalness={0.88} roughness={0.3} />
      </mesh>
      {product ? (
        <mesh position={[0, 0.0, 0.026]}>
          <planeGeometry args={[1.08, 0.126]} />
          <meshStandardMaterial map={product.texture} transparent alphaTest={0.05} metalness={0.5} roughness={0.45} />
        </mesh>
      ) : (
        <mesh position={[0.28, 0, 0.024]}>
          <planeGeometry args={[0.4, 0.018]} />
          <meshBasicMaterial color={glowColor} toneMapped={false} transparent opacity={0.7} />
        </mesh>
      )}
      <mesh position={[-0.52, 0, 0.022]}>
        <boxGeometry args={[0.035, 0.06, 0.012]} />
        <meshStandardMaterial {...MAT.gold} />
      </mesh>
    </group>
  )
}

/* ------------------------------------------------------------------ *
 * 3.5 寸机械硬盘
 * ------------------------------------------------------------------ */
export function Hdd({ offset = 0, image = null }) {
  const ledColor = useRgbColor(offset + 0.34, 0.85, 0.55)
  const product = useProductTexture(image)
  return (
    <group position={[1.35, 0.44, 0]}>
      <mesh castShadow>
        <boxGeometry args={[1.42, 0.26, 1.0]} />
        <meshStandardMaterial color="#2a323a" metalness={0.88} roughness={0.36} />
      </mesh>
      <mesh position={[0, 0.135, 0]}>
        <boxGeometry args={[1.36, 0.01, 0.94]} />
        <meshStandardMaterial color="#1b2228" metalness={0.7} roughness={0.45} />
      </mesh>
      {/* 标签 / 官方产品图 */}
      {product ? (
        <mesh position={[0, 0.138, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={fitPlane(product, 1.34, 0.94)} />
          <meshStandardMaterial map={product.texture} transparent alphaTest={0.05} metalness={0.35} roughness={0.6} />
        </mesh>
      ) : (
        <mesh position={[0, 0.132, -0.12]}>
          <planeGeometry args={[0.95, 0.5]} />
          <meshStandardMaterial color="#c9cfd4" metalness={0.1} roughness={0.8} />
        </mesh>
      )}
      <mesh position={[0, 0.14, -0.12]}>
        <planeGeometry args={[0.7, 0.02]} />
        <meshBasicMaterial color="#2f3a42" toneMapped={false} />
      </mesh>
      {/* 螺丝 */}
      {[
        [-0.62, 0.13, 0.42],
        [0.62, 0.13, 0.42],
        [-0.62, 0.13, -0.42],
        [0.62, 0.13, -0.42],
      ].map((pos, index) => (
        <mesh key={index} position={pos}>
          <cylinderGeometry args={[0.028, 0.028, 0.02, 8]} />
          <meshStandardMaterial {...MAT.chrome} />
        </mesh>
      ))}
      <mesh position={[0.62, -0.02, 0.505]}>
        <planeGeometry args={[0.06, 0.02]} />
        <meshBasicMaterial color={ledColor} toneMapped={false} />
      </mesh>
    </group>
  )
}

/* ------------------------------------------------------------------ *
 * 电源
 * ------------------------------------------------------------------ */
export function Psu({ offset = 0, image = null }) {
  const ledColor = useRgbColor(offset + 0.4, 0.8, 0.5)
  const meshMap = useMeshTexture(4)
  const product = useProductTexture(image)

  return (
    <group position={[-1.28, 0.5, 0]}>
      <mesh castShadow>
        <boxGeometry args={[1.72, 0.86, 1.66]} />
        <meshStandardMaterial color="#12181d" metalness={0.86} roughness={0.38} />
      </mesh>

      {/* 风扇面（朝下） */}
      <mesh position={[0, -0.435, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.5, 1.46]} />
        <meshStandardMaterial
          alphaMap={meshMap}
          transparent
          alphaTest={0.4}
          color="#0a0e11"
          metalness={0.5}
          roughness={0.6}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* 官方产品图（侧面铭牌位） */}
      {product ? (
        <mesh position={[0, 0, 0.838]}>
          <planeGeometry args={fitPlane(product, 1.62, 0.8)} />
          <meshStandardMaterial
            map={product.texture}
            transparent
            alphaTest={0.05}
            metalness={0.4}
            roughness={0.55}
          />
        </mesh>
      ) : (
        <mesh position={[0, 0, 0.835]}>
          <planeGeometry args={[1.52, 0.68]} />
          <meshStandardMaterial color="#1b232a" metalness={0.4} roughness={0.62} />
        </mesh>
      )}
      <mesh position={[-0.32, 0.14, 0.842]}>
        <planeGeometry args={[0.62, 0.06]} />
        <meshBasicMaterial color="#8f9ba3" toneMapped={false} />
      </mesh>
      <mesh position={[0.42, 0.14, 0.842]}>
        <planeGeometry args={[0.3, 0.05]} />
        <meshBasicMaterial color="#3f4a52" toneMapped={false} />
      </mesh>

      {/* 模组接口 */}
      {[0, 1, 2].map((row) =>
        [0, 1, 2].map((col) => (
          <mesh
            key={`mod-${row}-${col}`}
            position={[-0.42 + col * 0.3, -0.18 + row * 0.16, 0.845]}
          >
            <boxGeometry args={[0.16, 0.1, 0.02]} />
            <meshStandardMaterial color="#0a0e11" metalness={0.2} roughness={0.7} />
          </mesh>
        )),
      )}

      {/* 电源线束 */}
      <mesh position={[0.1, 0.5, 0.5]} rotation={[0, 0, 0.3]}>
        <torusGeometry args={[0.34, 0.05, 8, 20, Math.PI]} />
        <meshStandardMaterial color="#0d1114" metalness={0.1} roughness={0.85} />
      </mesh>

      {/* 电源指示灯 */}
      <mesh position={[0.74, 0.3, 0.845]}>
        <planeGeometry args={[0.04, 0.04]} />
        <meshBasicMaterial color={ledColor} toneMapped={false} />
      </mesh>
    </group>
  )
}

/* ------------------------------------------------------------------ *
 * 玻璃侧板
 * ------------------------------------------------------------------ */
export function GlassPanel({ position = [0, 0, 0] }) {
  return (
    <group position={position}>
      <mesh renderOrder={20}>
        <boxGeometry args={[4.24, 4.36, 0.028]} />
        <meshPhysicalMaterial
          color="#4a6b76"
          transparent
          opacity={0.07}
          metalness={0.1}
          roughness={0.04}
          clearcoat={0.6}
          clearcoatRoughness={0.06}
          envMapIntensity={1.2}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* 玻璃斜向反光 */}
      <mesh position={[-0.7, 0.9, 0.02]} rotation={[0, 0, 0.34]} renderOrder={21}>
        <planeGeometry args={[0.9, 5.2]} />
        <meshBasicMaterial
          color="#cfe9f5"
          transparent
          opacity={0.03}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh position={[1.05, 0.2, 0.02]} rotation={[0, 0, 0.34]} renderOrder={21}>
        <planeGeometry args={[0.42, 4.6]} />
        <meshBasicMaterial
          color="#bfe0ee"
          transparent
          opacity={0.022}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* 玻璃边框 */}
      {[
        [[0, 2.18, 0], [4.28, 0.05, 0.05]],
        [[0, -2.18, 0], [4.28, 0.05, 0.05]],
        [[-2.12, 0, 0], [0.05, 4.36, 0.05]],
        [[2.12, 0, 0], [0.05, 4.36, 0.05]],
      ].map(([pos, size], index) => (
        <mesh key={index} position={pos}>
          <boxGeometry args={size} />
          <meshStandardMaterial color="#0d1216" metalness={0.8} roughness={0.4} />
        </mesh>
      ))}
      {/* 固定螺丝 */}
      {[
        [-2.0, 2.06],
        [2.0, 2.06],
        [-2.0, -2.06],
        [2.0, -2.06],
      ].map(([x, y], index) => (
        <mesh key={`gs-${index}`} position={[x, y, 0.03]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.045, 0.045, 0.02, 12]} />
          <meshStandardMaterial color="#2a323a" metalness={0.9} roughness={0.3} />
        </mesh>
      ))}
    </group>
  )
}

/* ------------------------------------------------------------------ *
 * 机箱外壳
 * ------------------------------------------------------------------ */
export function CaseShell({ exploding = 0, offset = 0 }) {
  const meshMap = useMeshTexture(6)
  const stripColor = useRgbColor(offset + 0.5, 0.9, 0.52)
  const floorColor = useRgbColor(offset + 0.5, 0.9, 0.46)

  const frontVents = useMemo(() => {
    const list = []
    for (let i = 0; i < 16; i += 1) {
      list.push(-0.92 + i * 0.12)
    }
    return list
  }, [])

  return (
    <group>
      {/* 底板 */}
      <mesh position={[0, 0.03, 0]} receiveShadow>
        <boxGeometry args={[4.4, 0.06, 2.1]} />
        <meshStandardMaterial {...MAT.steelDeep} />
      </mesh>

      {/* 顶部散热网 + 顶板：向上抽离 */}
      <Shifted base={[0, 0, 0]} shift={[0, 1.7, 0]} explode={exploding}>
        {/* 中央防尘网 */}
        <mesh position={[0, 4.545, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[3.36, 1.6]} />
          <meshStandardMaterial
            color="#151b20"
            metalness={0.3}
            roughness={0.5}
            alphaMap={meshMap}
            transparent
            alphaTest={0.28}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* 顶板实心边框（四周） */}
        {[
          [[0, 4.56, 0.93], [4.4, 0.06, 0.24]],
          [[0, 4.56, -0.93], [4.4, 0.06, 0.24]],
          [[-2.09, 4.56, 0], [0.22, 0.06, 2.1]],
          [[2.09, 4.56, 0], [0.22, 0.06, 2.1]],
        ].map(([pos, size], index) => (
          <mesh key={`topedge-${index}`} position={pos} castShadow>
            <boxGeometry args={size} />
            <meshStandardMaterial {...MAT.steel} />
          </mesh>
        ))}
        {/* 顶盖压边 */}
        <mesh position={[0, 4.6, 0]}>
          <boxGeometry args={[4.44, 0.02, 2.14]} />
          <meshStandardMaterial color="#1b232a" metalness={0.88} roughness={0.38} />
        </mesh>
      </Shifted>

      {/* 后侧板（主板托架） */}
      <mesh position={[0, 2.3, -1.02]} receiveShadow>
        <boxGeometry args={[4.4, 4.6, 0.05]} />
        <meshStandardMaterial color="#0d1317" metalness={0.2} roughness={0.56} />
      </mesh>
      {/* 走线孔 */}
      {[
        [[-1.7, 3.1], [0.34, 0.5]],
        [[-1.7, 2.2], [0.34, 0.34]],
        [[1.6, 2.6], [0.3, 0.42]],
      ].map(([pos, size], index) => (
        <mesh key={`hole-${index}`} position={[pos[0], pos[1], -0.99]}>
          <planeGeometry args={size} />
          <meshStandardMaterial color="#05080a" roughness={0.95} metalness={0.1} />
        </mesh>
      ))}

      {/* 前面板：向前抽出 */}
      <Shifted base={[0, 0, 0]} shift={[1.45, 0, 0.55]} explode={exploding}>
        <mesh position={[2.18, 2.3, 0]} castShadow>
          <boxGeometry args={[0.07, 4.6, 2.1]} />
          <meshStandardMaterial color="#06090b" metalness={0.2} roughness={0.54} />
        </mesh>
        {/* 前面板进风网孔 */}
        <mesh position={[2.145, 2.6, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[1.94, 2.9]} />
          <meshStandardMaterial
            color="#161d23"
            metalness={0.85}
            roughness={0.4}
            alphaMap={meshMap}
            transparent
            alphaTest={0.35}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* 前面板竖条装饰 */}
        {frontVents.map((z) => (
          <mesh key={`fv-${z}`} position={[2.148, 2.6, z]}>
            <boxGeometry args={[0.02, 2.9, 0.012]} />
            <meshStandardMaterial color="#252d34" metalness={0.9} roughness={0.32} />
          </mesh>
        ))}
        {/* 顶部 IO */}
        <mesh position={[2.0, 4.5, 0.6]}>
          <cylinderGeometry args={[0.06, 0.06, 0.03, 16]} />
          <meshStandardMaterial color="#39444c" metalness={0.9} roughness={0.3} />
        </mesh>
        {/* 电源键 */}
        <mesh position={[2.13, 4.32, -0.62]}>
          <cylinderGeometry args={[0.12, 0.12, 0.05, 20]} />
          <meshStandardMaterial color="#1b232a" metalness={0.7} roughness={0.4} />
        </mesh>
        <mesh position={[2.105, 4.32, -0.62]} rotation={[0, -Math.PI / 2, 0]}>
          <ringGeometry args={[0.07, 0.1, 24]} />
          <meshBasicMaterial color={stripColor} toneMapped={false} />
        </mesh>
        {/* 前面板灯带 */}
        {[-0.94, 0.94].map((z) => (
          <mesh key={`fs-${z}`} position={[2.142, 2.3, z]}>
            <planeGeometry args={[0.026, 3.6]} />
            <meshBasicMaterial color={stripColor} toneMapped={false} />
          </mesh>
        ))}
      </Shifted>

      {/* 后面板：向后抽出 */}
      <Shifted base={[0, 0, 0]} shift={[-1.6, 0, 0]} explode={exploding}>
        <mesh position={[-2.18, 2.3, 0]} castShadow>
          <boxGeometry args={[0.06, 4.6, 2.1]} />
          <meshStandardMaterial {...MAT.steel} />
        </mesh>
        {/* 主板 IO 开口 */}
        <mesh position={[-2.14, 3.36, -0.35]}>
          <planeGeometry args={[0.5, 0.5]} />
          <meshStandardMaterial color="#05080a" roughness={0.95} metalness={0.1} />
        </mesh>
        {/* 后置风扇开孔 */}
        <mesh position={[-2.14, 3.06, -0.55]} rotation={[0, Math.PI / 2, 0]}>
          <circleGeometry args={[0.58, 32]} />
          <meshStandardMaterial color="#06090b" roughness={0.9} metalness={0.1} side={THREE.DoubleSide} />
        </mesh>
        {/* 电源开孔 */}
        <mesh position={[-2.14, 0.5, 0]}>
          <planeGeometry args={[1.7, 0.84]} />
          <meshStandardMaterial color="#05080a" roughness={0.95} metalness={0.1} />
        </mesh>
        {/* 扩展槽挡板 */}
        {[0, 1, 2].map((index) => (
          <mesh key={`slot-${index}`} position={[-2.14, 2.28 - index * 0.2, -0.42]}>
            <boxGeometry args={[0.02, 0.16, 0.7]} />
            <meshStandardMaterial color="#2b343b" metalness={0.9} roughness={0.35} />
          </mesh>
        ))}
      </Shifted>

      {/* 电源仓隔板 */}
      <group>
        <mesh position={[0.28, 1.14, 0]} receiveShadow>
          <boxGeometry args={[3.7, 0.04, 2.02]} />
          <meshStandardMaterial color="#0a0e12" metalness={0.22} roughness={0.52} />
        </mesh>
        {/* 隔板铭牌 */}
        <mesh position={[0.28, 1.13, 0.98]}>
          <planeGeometry args={[1.1, 0.014]} />
          <meshBasicMaterial color={floorColor} toneMapped={false} transparent opacity={0.85} />
        </mesh>
        {/* 显卡支架 */}
        <mesh position={[0.5, 1.6, -0.4]}>
          <boxGeometry args={[0.06, 0.9, 0.06]} />
          <meshStandardMaterial color="#232b32" metalness={0.85} roughness={0.4} />
        </mesh>
      </group>

      {/* 底部脚垫 */}
      {[
        [-1.9, -0.85],
        [1.9, -0.85],
        [-1.9, 0.85],
        [1.9, 0.85],
      ].map(([x, z], index) => (
        <mesh key={`foot-${index}`} position={[x, -0.045, z]}>
          <cylinderGeometry args={[0.13, 0.15, 0.09, 16]} />
          <meshStandardMaterial color="#080b0d" metalness={0.1} roughness={0.9} />
        </mesh>
      ))}

      {/* 底部灯带（照亮桌面） */}
      <mesh position={[0.4, 0.02, 0.7]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.2, 0.06]} />
        <meshBasicMaterial
          color={floorColor}
          toneMapped={false}
          transparent
          opacity={0.7}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  )
}

/* ------------------------------------------------------------------ *
 * 前置进风风扇组
 * ------------------------------------------------------------------ */
export function FrontFans({ offset = 0, count = 3 }) {
  return (
    <group position={[1.82, 0, 0]}>
      {Array.from({ length: count }).map((_, index) => (
        <Fan
          key={`ff-${index}`}
          position={[0, 1.72 + index * 1.12, 0]}
          rotation={[0, Math.PI / 2, 0]}
          size={1.02}
          offset={offset + index * 0.06}
          spin={2.6}
        />
      ))}
    </group>
  )
}

/* ------------------------------------------------------------------ *
 * 后置排风风扇
 * ------------------------------------------------------------------ */
export function RearFan({ offset = 0 }) {
  return (
    <Fan
      position={[-2.06, 3.06, -0.55]}
      rotation={[0, -Math.PI / 2, 0]}
      size={1.12}
      offset={offset + 0.5}
      spin={2.2}
    />
  )
}
