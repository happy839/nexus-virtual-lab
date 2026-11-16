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

/*
 * 材质基准：按真实材料属性设定，而不是按「看起来黑」来设。
 * - 机箱钢板是喷涂哑光漆，漫反射为主，metalness 必须低（高 metalness 会整片反射环境变成灰白）
 * - 阳极氧化铝 / 镀镍 / 镀铬才是真金属，metalness 给 1，靠 roughness 区分表面处理
 * - PCB 是深绿阻焊层，metalness 接近 0
 */
const MAT = {
  steel: { color: '#2e373e', metalness: 0.24, roughness: 0.52 },
  steelDeep: { color: '#1a2026', metalness: 0.2, roughness: 0.6 },
  steelLight: { color: '#58636c', metalness: 0.64, roughness: 0.3 },
  plastic: { color: '#12171a', metalness: 0.05, roughness: 0.82 },
  plasticSoft: { color: '#1e252b', metalness: 0.09, roughness: 0.7 },
  pcb: { color: '#0e2419', metalness: 0.08, roughness: 0.76 },
  copper: { color: '#b87333', metalness: 1, roughness: 0.34 },
  gold: { color: '#d4af37', metalness: 1, roughness: 0.24 },
  alu: { color: '#a7b1b8', metalness: 1, roughness: 0.42 },
  aluDark: { color: '#7b858d', metalness: 1, roughness: 0.44 },
  nickel: { color: '#c3c8cc', metalness: 1, roughness: 0.19 },
  chrome: { color: '#e2e8ec', metalness: 1, roughness: 0.1 },
  rubber: { color: '#0b0c0d', metalness: 0.02, roughness: 0.96 },
  solder: { color: '#9aa3a9', metalness: 0.9, roughness: 0.44 },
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
 * 真实结构件：螺丝 / 翼型扇叶 / 梳齿散热 / 局部铭牌
 * 这些是「形状由几何承担」的基础零件，避免用贴图去假装结构
 * ------------------------------------------------------------------ */

/** 带十字槽的螺丝 */
export function Screw({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  radius = 0.028,
  height = 0.014,
  color = '#8e9aa4',
}) {
  return (
    <group position={position} rotation={rotation}>
      <mesh castShadow>
        <cylinderGeometry args={[radius, radius, height, 14]} />
        <meshStandardMaterial color={color} metalness={1} roughness={0.3} />
      </mesh>
      <mesh position={[0, height / 2 + 0.0006, 0]}>
        <boxGeometry args={[radius * 1.45, 0.0016, radius * 0.3]} />
        <meshStandardMaterial color="#3a444c" metalness={0.5} roughness={0.78} />
      </mesh>
      <mesh position={[0, height / 2 + 0.0006, 0]}>
        <boxGeometry args={[radius * 0.3, 0.0016, radius * 1.45]} />
        <meshStandardMaterial color="#3a444c" metalness={0.5} roughness={0.78} />
      </mesh>
    </group>
  )
}

/**
 * 轴流风扇叶片：用挤出几何做出「渐宽弧面 + 迎角」。
 * 真实扇叶不是长方体——它是一片绕轴弯曲的薄壳，靠近轮毂窄、靠外缘宽，
 * 并且整体绕径向倾斜一个迎角（pitch），这才是风扇看起来对的关键。
 */
export function BladeSet({
  radius = 0.5,
  blades = 9,
  hub = 0.3,
  thickness = 0.011,
  pitch = 0.46,
  chord = 1.05,
  color = '#1a2126',
  opacity = 1,
}) {
  const geometry = useMemo(() => {
    const inner = radius * hub
    const outer = radius * 0.995
    const shape = new THREE.Shape()
    // 外缘弧段；内缘弧段反向闭合，形成环状扇区
    shape.absarc(0, 0, outer, -chord / 2 + 0.06, chord / 2 + 0.1, false)
    shape.absarc(0, 0, inner, chord / 2 - 0.1, -chord / 2 - 0.02, true)
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: false,
      curveSegments: 10,
    })
    geo.translate(0, 0, -thickness / 2)
    return geo
  }, [radius, hub, chord, thickness])

  const angles = useMemo(
    () => Array.from({ length: blades }, (_, i) => (i / blades) * TAU),
    [blades],
  )

  const material = useMemo(
    () => ({
      color,
      metalness: 0.18,
      roughness: 0.58,
      transparent: opacity < 1,
      opacity,
      side: THREE.DoubleSide,
    }),
    [color, opacity],
  )

  return (
    <group>
      {angles.map((angle, index) => (
        <group key={index} rotation={[0, 0, angle]}>
          {/* 绕径向倾斜 = 迎角 */}
          <mesh geometry={geometry} rotation={[pitch, 0, 0]} castShadow>
            <meshStandardMaterial {...material} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** 梳齿状散热片（主板 VRM / 芯片组 / 内存马甲侧面都用这个） */
export function Ribs({
  count = 9,
  size = [0.028, 0.4, 0.024],
  gap = 0.05,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  color = '#2b353c',
}) {
  return (
    <group position={position} rotation={rotation}>
      {Array.from({ length: count }).map((_, index) => (
        <mesh
          key={index}
          position={[index * gap - ((count - 1) * gap) / 2, 0, 0]}
          castShadow
        >
          <boxGeometry args={size} />
          <meshStandardMaterial color={color} metalness={0.94} roughness={0.34} />
        </mesh>
      ))}
    </group>
  )
}

/**
 * 局部铭牌 / 贴纸。
 * 只贴在现实中确实有贴纸的窄面上（显卡侧标、电源铭牌、硬盘标签），
 * 且按真实长宽比等比缩放，不再拉满整个面。
 */
export function Sticker({
  product,
  width = 0.6,
  height = 0.2,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  opacity = 1,
}) {
  if (!product) return null
  const [w, h] = fitPlane(product, width, height)
  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={[w, h]} />
      <meshStandardMaterial
        map={product.texture}
        transparent
        alphaTest={0.04}
        metalness={0.06}
        roughness={0.66}
        opacity={opacity}
      />
    </mesh>
  )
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
  const ringColor = useRgbColor(offset, 0.72, 0.48)
  const haloColor = useRgbColor(offset, 0.95, 0.5)
  const half = size / 2
  const r = size * 0.455 // 风道半径
  const depth = size * 0.25 // 真实 120mm 风扇厚度就是 25mm

  useFrame((_, delta) => {
    if (rotor.current) rotor.current.rotation.z += delta * spin
  })

  /*
   * 外框用「带圆孔的方形挤出体」一次成型。
   * 之前的方盒子 + 圆片，从任何斜角看都是两个平面叠在一起，最假。
   * 现在框是有厚度的实体，中间真的透空，能看到对面的部件。
   */
  const frameGeo = useMemo(() => {
    const shape = new THREE.Shape()
    shape.moveTo(-half, -half)
    shape.lineTo(half, -half)
    shape.lineTo(half, half)
    shape.lineTo(-half, half)
    shape.closePath()
    const hole = new THREE.Path()
    hole.absarc(0, 0, r, 0, TAU, true)
    shape.holes.push(hole)
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: false,
      curveSegments: 44,
    })
    geo.translate(0, 0, -depth / 2)
    return geo
  }, [size])

  return (
    <group position={position} rotation={rotation}>
      {/* 外框实体（带真实透空风道） */}
      <mesh geometry={frameGeo} castShadow receiveShadow>
        <meshStandardMaterial {...MAT.plasticSoft} />
      </mesh>

      {/* 风道内壁 */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[r, r, depth, 48, 1, true]} />
        <meshStandardMaterial
          color="#0a0e11"
          metalness={0.12}
          roughness={0.84}
          side={THREE.BackSide}
        />
      </mesh>

      {/* 转子：翼型扇叶 + 轮毂 */}
      <group ref={rotor} position={[0, 0, depth * 0.08]}>
        <BladeSet
          radius={r * 0.97}
          blades={blades}
          hub={0.34}
          thickness={size * 0.013}
          pitch={0.52}
          chord={1.02}
          color="#2d373f"
        />
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[r * 0.3, r * 0.32, size * 0.14, 28]} />
          <meshStandardMaterial color="#0f1519" metalness={0.45} roughness={0.5} />
        </mesh>
        {/* 轮毂中心的电机盖 */}
        <mesh position={[0, 0, size * 0.072]} rotation={[0, 0, 0]}>
          <circleGeometry args={[r * 0.25, 28]} />
          <meshStandardMaterial color="#1a2228" metalness={0.72} roughness={0.34} />
        </mesh>
      </group>

      {/* 四角安装柱 + 橡胶减震垫 */}
      {[
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ].map(([sx, sy], index) => (
        <group
          key={`mount-${index}`}
          position={[sx * (half - 0.085), sy * (half - 0.085), 0]}
        >
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.04, 0.04, depth + 0.006, 14]} />
            <meshStandardMaterial {...MAT.rubber} />
          </mesh>
          <mesh position={[0, 0, depth / 2 + 0.005]}>
            <circleGeometry args={[0.026, 14]} />
            <meshStandardMaterial color="#05070a" metalness={0.25} roughness={0.9} />
          </mesh>
        </group>
      ))}

      {glowing && (
        <>
          {/* 导光环：嵌在框沿上，不是浮在表面 */}
          <mesh position={[0, 0, depth / 2 - 0.002]}>
            <ringGeometry args={[r * 0.93, r * 1.0, 64]} />
            <meshBasicMaterial
              color={ringColor}
              toneMapped={false}
              transparent
              opacity={0.82}
              side={THREE.DoubleSide}
            />
          </mesh>
          {/* 柔光晕 */}
          <mesh position={[0, 0, depth / 2 + 0.001]}>
            <ringGeometry args={[r * 0.62, r * 1.04, 64]} />
            <meshBasicMaterial
              color={haloColor}
              toneMapped={false}
              transparent
              opacity={0.09}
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

  return (
    <group position={position}>
      {/* PCB 实体板（阻焊层是深绿，不是金属） */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[3.02, 2.42, 0.055]} />
        <meshStandardMaterial
          map={pcbMap}
          color="#9fb4ac"
          metalness={0.08}
          roughness={0.76}
          emissive="#08150f"
          emissiveIntensity={0.4}
        />
      </mesh>

      {/*
       * 产品图降级为「丝印层」：只贴在板面上做图案与文字，
       * 下方的插槽/散热/电容等实体结构继续渲染在它之上，
       * 这样既有真实型号的原厂丝印，又不会变成一张平板。
       */}
      {product && (
        <mesh position={[0, 0, 0.0295]}>
          <planeGeometry args={fitPlane(product, 2.98, 2.38)} />
          <meshStandardMaterial
            map={product.texture}
            transparent
            alphaTest={0.02}
            metalness={0.04}
            roughness={0.78}
            opacity={0.3}
          />
        </mesh>
      )}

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

      {/* CPU 插座：塑料底座 + 触点阵列 + 金属压板 + 拉杆 */}
      <mesh position={[-0.54, 0.42, 0.05]} castShadow>
        <boxGeometry args={[0.54, 0.54, 0.045]} />
        <meshStandardMaterial color="#15191d" metalness={0.15} roughness={0.82} />
      </mesh>
      {/* 触点阵列底面 */}
      <mesh position={[-0.54, 0.42, 0.0745]}>
        <boxGeometry args={[0.4, 0.4, 0.006]} />
        <meshStandardMaterial color="#8c7a4a" metalness={0.95} roughness={0.42} />
      </mesh>
      {/* 针脚细密网格 */}
      <Ribs
        count={13}
        size={[0.006, 0.36, 0.004]}
        gap={0.028}
        position={[-0.54, 0.42, 0.079]}
        color="#b79a55"
      />
      {/* 金属压板：四边框（带开口，不是一块盖板） */}
      {[
        [[-0.54, 0.7, 0.08], [0.58, 0.03, 0.018]],
        [[-0.54, 0.14, 0.08], [0.58, 0.03, 0.018]],
        [[-0.82, 0.42, 0.08], [0.03, 0.58, 0.018]],
        [[-0.26, 0.42, 0.08], [0.03, 0.58, 0.018]],
      ].map(([pos, size], index) => (
        <mesh key={`ilf-${index}`} position={pos} castShadow>
          <boxGeometry args={size} />
          <meshStandardMaterial color="#5c666e" metalness={1} roughness={0.3} />
        </mesh>
      ))}
      {/* 拉杆：竖杆 + 末端弯钩 */}
      <mesh position={[-0.845, 0.42, 0.072]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.011, 0.011, 0.52, 8]} />
        <meshStandardMaterial {...MAT.chrome} />
      </mesh>
      <mesh position={[-0.845, 0.69, 0.088]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.011, 0.011, 0.08, 8]} />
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
          {/* 两端卡扣 */}
          {[0.69, -0.69].map((y, k) => (
            <mesh key={`clip-${k}`} position={[0, y, 0.045]} castShadow>
              <boxGeometry args={[0.072, 0.11, 0.052]} />
              <meshStandardMaterial
                color={k === 0 ? '#333f47' : '#29333a'}
                metalness={0.45}
                roughness={0.62}
              />
            </mesh>
          ))}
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

      {/* CMOS 纽扣电池（平躺在板上） */}
      <group position={[1.42, 0.66, 0]}>
        <mesh position={[0, 0, 0.03]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.175, 0.175, 0.024, 24]} />
          <meshStandardMaterial color="#14191d" metalness={0.2} roughness={0.8} />
        </mesh>
        <mesh position={[0, 0, 0.045]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.148, 0.148, 0.016, 24]} />
          <meshStandardMaterial color="#b9bfc4" metalness={1} roughness={0.26} />
        </mesh>
      </group>

      {/* Q-CODE 故障码显示 */}
      <group position={[1.36, -0.9, 0.03]}>
        <mesh>
          <boxGeometry args={[0.22, 0.13, 0.022]} />
          <meshStandardMaterial color="#0a0d10" metalness={0.3} roughness={0.72} />
        </mesh>
        <mesh position={[0, 0, 0.012]}>
          <planeGeometry args={[0.11, 0.042]} />
          <meshBasicMaterial color="#ff5a3c" toneMapped={false} />
        </mesh>
      </group>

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
  /*
   * 真实 CPU 是三层结构：
   * 绿色基板（比顶盖大一圈）→ 一圈密封胶 → 不锈钢 IHS 顶盖（镀镍，有台阶）
   * 顶盖中央是激光刻蚀区，基板边缘还有一圈贴片电容。
   * 这些层次在斜视角下决定「这是一颗芯片」还是「一块铁片」。
   */
  const ihsW = 0.368
  const ihsH = 0.3
  return (
    <group position={position}>
      {/* 基板 */}
      <mesh position={[0, 0, 0.006]} castShadow receiveShadow>
        <boxGeometry args={[0.452, 0.378, 0.012]} />
        <meshStandardMaterial color="#0e2a1d" metalness={0.1} roughness={0.74} />
      </mesh>

      {/* 基板边缘贴片电容 */}
      {Array.from({ length: 10 }).map((_, index) => (
        <mesh key={`smd-${index}`} position={[-0.19 + index * 0.042, -0.172, 0.0135]}>
          <boxGeometry args={[0.017, 0.013, 0.005]} />
          <meshStandardMaterial color="#6b5a3a" metalness={0.72} roughness={0.48} />
        </mesh>
      ))}

      {/* 密封胶（IHS 与基板之间的黑色缝隙） */}
      <mesh position={[0, 0, 0.0148]}>
        <boxGeometry args={[ihsW + 0.012, ihsH + 0.012, 0.006]} />
        <meshStandardMaterial color="#080a0b" metalness={0.05} roughness={0.92} />
      </mesh>

      {/* IHS 顶盖：镀镍不锈钢，边缘有轻微倒角的台阶 */}
      <mesh position={[0, 0, 0.0265]} castShadow>
        <boxGeometry args={[ihsW, ihsH, 0.018]} />
        <meshStandardMaterial {...MAT.nickel} />
      </mesh>
      <mesh position={[0, 0, 0.0358]}>
        <boxGeometry args={[ihsW - 0.028, ihsH - 0.026, 0.002]} />
        <meshStandardMaterial color="#d2d7db" metalness={1} roughness={0.14} />
      </mesh>

      {/* 顶盖中央激光刻蚀区 */}
      <mesh position={[0, 0.012, 0.0372]}>
        <planeGeometry args={[0.21, 0.075]} />
        <meshStandardMaterial color="#8d9499" metalness={0.92} roughness={0.44} />
      </mesh>
      <mesh position={[0, 0.012, 0.0375]}>
        <planeGeometry args={[0.15, 0.011]} />
        <meshBasicMaterial color="#5b6368" toneMapped={false} transparent opacity={0.78} />
      </mesh>
      <mesh position={[0, -0.008, 0.0375]}>
        <planeGeometry args={[0.11, 0.008]} />
        <meshBasicMaterial color="#666e73" toneMapped={false} transparent opacity={0.6} />
      </mesh>

      {/* 三角防呆标记（对应插座缺角） */}
      <mesh position={[-0.163, -0.132, 0.0132]} rotation={[0, 0, Math.PI / 4]}>
        <boxGeometry args={[0.028, 0.028, 0.0016]} />
        <meshStandardMaterial color="#b09a4a" metalness={0.9} roughness={0.38} />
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

      {/* 风扇：比塔体略小，紧贴在塔体前侧 */}
      <Fan position={[0, 0.02, 0.86]} size={1.1} offset={offset + 0.02} spin={3.4} />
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
/** 长圆孔路径（显卡背板开孔、机箱走线孔都用这个） */
function slotPath(cx, cy, w, h, r) {
  const p = new THREE.Path()
  const hw = w / 2
  const hh = h / 2
  p.moveTo(cx - hw + r, cy - hh)
  p.lineTo(cx + hw - r, cy - hh)
  p.absarc(cx + hw - r, cy, r, -Math.PI / 2, Math.PI / 2, false)
  p.lineTo(cx - hw + r, cy + hh)
  p.absarc(cx - hw + r, cy, r, Math.PI / 2, (Math.PI * 3) / 2, false)
  p.closePath()
  return p
}

export function Gpu({ length = 2.95, offset = 0, image = null }) {
  const sideColor = useRgbColor(offset + 0.15, 0.9, 0.55)
  const product = useProductTexture(image)
  const fanCount = length > 2.6 ? 3 : 2
  // 厚度按卡长分档：短卡双槽、长卡三槽，跟真实产品一致
  const thickness = length > 3.2 ? 0.66 : length > 2.6 ? 0.56 : 0.46
  const depth = 1.15
  const fanSize = length / fanCount - 0.015
  const pcbY = thickness * 0.3

  // 背板真实开孔：用挤出几何挖出 5 条长圆槽，能透见内部鳍片
  const backplateGeo = useMemo(() => {
    const W = length
    const D = depth
    const shape = new THREE.Shape()
    shape.moveTo(-W / 2, -D / 2)
    shape.lineTo(W / 2, -D / 2)
    shape.lineTo(W / 2, D / 2)
    shape.lineTo(-W / 2, D / 2)
    shape.closePath()
    for (let g = 0; g < 3; g += 1) {
      const cx0 = -W * 0.27 + g * (W * 0.27)
      for (let i = 0; i < 6; i += 1) {
        const hole = new THREE.Path()
        hole.absarc(cx0, -D * 0.28 + i * (D * 0.112), 0.038, 0, TAU, true)
        shape.holes.push(hole)
      }
    }
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.014,
      bevelEnabled: false,
      curveSegments: 8,
    })
    geo.translate(0, 0, -0.007)
    return geo
  }, [length, depth])

  /*
   * 真实显卡是「三明治」结构，不是一块黑砖：
   *   顶部：阳极氧化铝背板（带开槽）
   *   中间：绿色 PCB 夹层，侧缝里能看到板边
   *   底部：散热罩 + 三把风扇
   *   侧面：散热鳍片端面 + 灯条 + 供电口 + 型号铭牌
   * 之前把风扇正面图贴在背板位置上，所以怎么调都「贴图感」。
   */
  return (
    <group position={[-0.6, 2.16, -0.42]}>
      {/* PCB 夹层 */}
      <mesh position={[0, pcbY, 0]} castShadow>
        <boxGeometry args={[length * 0.96, 0.014, depth * 0.95]} />
        <meshStandardMaterial color="#10301f" metalness={0.1} roughness={0.72} />
      </mesh>

      {/* 背板下方的暗腔：让开孔看起来是真的穿透，而不是贴上去的条 */}
      <mesh position={[0, thickness / 2 - 0.055, 0]}>
        <boxGeometry args={[length * 0.94, 0.05, depth * 0.9]} />
        <meshStandardMaterial color="#0a0d10" metalness={0.15} roughness={0.9} />
      </mesh>

      {/* 背板：带真实镂空开孔的铝板 */}
      <mesh
        geometry={backplateGeo}
        position={[0, thickness / 2 - 0.008, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color="#444d54" metalness={0.68} roughness={0.5} />
      </mesh>

      {/* 背板四边折弯（钣金的立边） */}
      {[
        [[0, thickness / 2 - 0.012, depth / 2 - 0.008], [length, 0.022, 0.016]],
        [[0, thickness / 2 - 0.012, -depth / 2 + 0.008], [length, 0.022, 0.016]],
      ].map(([pos, size], index) => (
        <mesh key={`bp-edge-${index}`} position={pos}>
          <boxGeometry args={size} />
          <meshStandardMaterial color="#5b656c" metalness={0.8} roughness={0.4} />
        </mesh>
      ))}
      {/* 背板螺丝 */}
      {[
        [-length / 2 + 0.1, -depth / 2 + 0.1],
        [length / 2 - 0.1, -depth / 2 + 0.1],
        [-length / 2 + 0.1, depth / 2 - 0.1],
        [length / 2 - 0.1, depth / 2 - 0.1],
      ].map(([x, z], index) => (
        <Screw
          key={`bp-screw-${index}`}
          position={[x, thickness / 2 + 0.002, z]}
          radius={0.022}
          height={0.008}
          color="#79838b"
        />
      ))}

      {/* 散热罩：后侧板 + 两端封板 */}
      {[
        [[0, -0.03, -depth / 2 + 0.032], [length, thickness * 0.9, 0.064]],
        [[-length / 2 + 0.032, -0.03, 0], [0.064, thickness * 0.9, depth]],
        [[length / 2 - 0.032, -0.03, 0], [0.064, thickness * 0.9, depth]],
      ].map(([pos, size], index) => (
        <mesh key={`shroud-${index}`} position={pos} castShadow>
          <boxGeometry args={size} />
          <meshStandardMaterial color="#161c20" metalness={0.34} roughness={0.54} />
        </mesh>
      ))}

      {/*
       * 朝玻璃那侧的装饰面板：特意比罩体窄一圈，上下留缝。
       * 之前这里是一整块到边的板，把里面的鳍片、灯条、铭牌全埋住了，
       * 结果显卡侧面就是一块纯黑——看着就像一个盒子。
       */}
      <mesh position={[0, -0.03, depth / 2 - 0.052]} castShadow>
        <boxGeometry args={[length * 0.97, thickness * 0.62, 0.05]} />
        <meshStandardMaterial color="#1a2126" metalness={0.44} roughness={0.5} />
      </mesh>
      {/* 装饰面板上的横向凹槽 */}
      {[-0.11, 0.05].map((y, index) => (
        <mesh key={`groove-${index}`} position={[0, y, depth / 2 - 0.0255]}>
          <boxGeometry args={[length * 0.9, 0.011, 0.005]} />
          <meshStandardMaterial color="#0a0e11" metalness={0.25} roughness={0.74} />
        </mesh>
      ))}

      {/* 面板后的散热鳍片端面（从上下缝隙里能看见） */}
      {Array.from({ length: 26 }).map((_, index) => (
        <mesh
          key={`gpufin-${index}`}
          position={[
            -length / 2 + 0.16 + index * ((length - 0.32) / 25),
            -0.015,
            depth / 2 - 0.075,
          ]}
        >
          <boxGeometry args={[0.011, thickness * 0.8, 0.03]} />
          <meshStandardMaterial color="#4c545b" metalness={0.92} roughness={0.4} />
        </mesh>
      ))}

      {/* 三把风扇：嵌在散热罩开口里，朝下，始终渲染 */}
      {Array.from({ length: fanCount }).map((_, index) => (
        <Fan
          key={`gpufan-${index}`}
          position={[
            (index - (fanCount - 1) / 2) * (length / fanCount),
            -thickness / 2 + fanSize * 0.125,
            0.01,
          ]}
          rotation={[Math.PI / 2, 0, 0]}
          size={fanSize}
          offset={offset + 0.15 + index * 0.03}
          spin={4.2}
        />
      ))}

      {/* 侧面灯条（贴在装饰面板上部，不再被埋住） */}
      <mesh position={[0, thickness * 0.31 - 0.075, depth / 2 - 0.024]}>
        <planeGeometry args={[length * 0.84, 0.026]} />
        <meshBasicMaterial color={sideColor} toneMapped={false} />
      </mesh>
      <mesh position={[0, thickness * 0.31 - 0.075, depth / 2 - 0.023]}>
        <planeGeometry args={[length * 0.84, 0.07]} />
        <meshBasicMaterial
          color={sideColor}
          toneMapped={false}
          transparent
          opacity={0.15}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* 侧面型号铭牌：贴图只占这一小块，贴在装饰面板上 */}
      <group position={[length * 0.16, -0.035, depth / 2 - 0.0245]}>
        <mesh>
          <planeGeometry args={[length * 0.34, thickness * 0.42]} />
          <meshStandardMaterial color="#0c1114" metalness={0.36} roughness={0.56} />
        </mesh>
        <Sticker
          product={product}
          width={length * 0.32}
          height={thickness * 0.38}
          position={[0, 0, 0.001]}
        />
      </group>

      {/* 12VHPWR 供电接口 */}
      <group position={[length * 0.3, thickness / 2 + 0.028, -0.1]}>
        <mesh castShadow>
          <boxGeometry args={[0.32, 0.055, 0.12]} />
          <meshStandardMaterial color="#0a0d10" metalness={0.35} roughness={0.62} />
        </mesh>
        {Array.from({ length: 6 }).map((_, index) => (
          <mesh key={`pin-${index}`} position={[-0.12 + index * 0.048, 0.03, 0]}>
            <boxGeometry args={[0.012, 0.012, 0.09]} />
            <meshStandardMaterial {...MAT.gold} />
          </mesh>
        ))}
      </group>

      {/* 金手指（插入 PCIe 槽的一段） */}
      <mesh position={[-length / 2 + 0.44, pcbY - 0.008, -depth / 2 + 0.03]}>
        <boxGeometry args={[0.74, 0.016, 0.075]} />
        <meshStandardMaterial {...MAT.gold} />
      </mesh>

      {/* IO 挡板 + 输出接口 */}
      <mesh position={[-length / 2 - 0.006, 0.02, 0.05]}>
        <boxGeometry args={[0.014, 0.36, 0.68]} />
        <meshStandardMaterial {...MAT.steelLight} />
      </mesh>
      {[
        [0.14, 0.2],
        [0.14, -0.04],
        [-0.02, 0.2],
        [-0.02, -0.04],
      ].map(([y, z], index) => (
        <mesh key={`io-${index}`} position={[-length / 2 - 0.014, y, z]}>
          <boxGeometry args={[0.014, 0.1, 0.16]} />
          <meshStandardMaterial color="#080b0d" metalness={0.5} roughness={0.6} />
        </mesh>
      ))}
    </group>
  )
}

/* ------------------------------------------------------------------ *
 * 内存条
 * ------------------------------------------------------------------ */
export function Ram({ sticks = 4, offset = 0, image = null }) {
  const glowColor = useRgbColor(offset + 0.22, 0.92, 0.56)
  const product = useProductTexture(image)

  /*
   * 真实内存条是「三明治」：一片薄 PCB 夹在两片铝马甲之间，
   * 马甲上缘向内折边、折边中间嵌一条导光条，底部金手指有个防呆缺口。
   * 之前是一整块实心金属砖 + 一张产品图，所以怎么调都像贴图。
   */
  return (
    <group>
      {Array.from({ length: sticks }).map((_, index) => {
        const x = 0.06 + index * 0.135
        return (
          <group key={`ram-${index}`} position={[x, 3.12, -0.82]}>
            {/* PCB 本体（从马甲开窗和底部露出来） */}
            <mesh castShadow>
              <boxGeometry args={[0.014, 1.2, 0.318]} />
              <meshStandardMaterial color="#0d2a1c" metalness={0.1} roughness={0.72} />
            </mesh>

            {/* 双面铝马甲 */}
            {[1, -1].map((side) => (
              <group key={`hs-${side}`} position={[side * 0.023, 0, 0]}>
                <mesh castShadow receiveShadow>
                  <boxGeometry args={[0.01, 1.16, 0.332]} />
                  <meshStandardMaterial
                    color={index % 2 === 0 ? '#39434c' : '#434e58'}
                    metalness={0.9}
                    roughness={0.32}
                  />
                </mesh>
                {/* 开窗：露出 PCB 与颗粒，是马甲的真实特征 */}
                {[0.36, 0.08, -0.2].map((y) => (
                  <mesh key={`win-${y}`} position={[side * 0.006, y, 0]}>
                    <boxGeometry args={[0.004, 0.11, 0.22]} />
                    <meshStandardMaterial color="#080b0d" metalness={0.28} roughness={0.8} />
                  </mesh>
                ))}
              </group>
            ))}

            {/* 顶部折边 */}
            <mesh position={[0, 0.6, 0]} castShadow>
              <boxGeometry args={[0.056, 0.05, 0.332]} />
              <meshStandardMaterial color="#1f272e" metalness={0.84} roughness={0.4} />
            </mesh>

            {/* 导光条：嵌在折边里，只露出很窄一条 */}
            <mesh position={[0, 0.629, 0]}>
              <boxGeometry args={[0.04, 0.014, 0.3]} />
              <meshBasicMaterial color={glowColor} toneMapped={false} />
            </mesh>
            <mesh position={[0, 0.634, 0]}>
              <boxGeometry args={[0.078, 0.052, 0.328]} />
              <meshBasicMaterial
                color={glowColor}
                toneMapped={false}
                transparent
                opacity={0.18}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
              />
            </mesh>

            {/* 金手指：分成两段，中间留出防呆缺口 */}
            <mesh position={[0, -0.622, -0.026]}>
              <boxGeometry args={[0.016, 0.052, 0.188]} />
              <meshStandardMaterial {...MAT.gold} />
            </mesh>
            <mesh position={[0, -0.622, 0.104]}>
              <boxGeometry args={[0.016, 0.052, 0.072]} />
              <meshStandardMaterial {...MAT.gold} />
            </mesh>

            {/* 型号贴纸只贴第一条，且是很小一块 */}
            {product && index === 0 && (
              <Sticker
                product={product}
                width={0.56}
                height={0.28}
                position={[0, -0.24, 0.17]}
              />
            )}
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
      {/* 铝壳体 */}
      <mesh castShadow>
        <boxGeometry args={[1.42, 0.26, 1.0]} />
        <meshStandardMaterial color="#8b939a" metalness={0.85} roughness={0.42} />
      </mesh>
      {/* 顶盖（略凹，真实硬盘顶盖是冲压件） */}
      <mesh position={[0, 0.132, 0]}>
        <boxGeometry args={[1.38, 0.012, 0.96]} />
        <meshStandardMaterial color="#5f676e" metalness={0.88} roughness={0.38} />
      </mesh>
      {/* 中央标签：只占中间一块，不是铺满整个顶面 */}
      {product ? (
        <mesh position={[0, 0.1405, 0.02]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={fitPlane(product, 0.92, 0.56)} />
          <meshStandardMaterial
            map={product.texture}
            transparent
            alphaTest={0.05}
            metalness={0.06}
            roughness={0.78}
            opacity={0.95}
          />
        </mesh>
      ) : (
        <mesh position={[0, 0.1395, 0.02]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.9, 0.54]} />
          <meshStandardMaterial color="#c9cfd4" metalness={0.05} roughness={0.84} />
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
  const product = useProductTexture(image)

  // 模组接口布局：24pin 最大，PCIe/SATA 依次变小，跟真实电源一致
  const modulePorts = [
    { x: -0.52, y: 0.12, w: 0.3, h: 0.22 },
    { x: -0.62, y: -0.16, w: 0.14, h: 0.1 },
    { x: -0.4, y: -0.16, w: 0.14, h: 0.1 },
    { x: 0.02, y: 0.16, w: 0.17, h: 0.12 },
    { x: 0.02, y: 0.0, w: 0.17, h: 0.12 },
    { x: 0.24, y: 0.16, w: 0.17, h: 0.12 },
    { x: 0.24, y: 0.0, w: 0.17, h: 0.12 },
    { x: 0.5, y: 0.17, w: 0.12, h: 0.1 },
    { x: 0.5, y: 0.03, w: 0.12, h: 0.1 },
    { x: 0.5, y: -0.11, w: 0.12, h: 0.1 },
  ]

  return (
    <group position={[-1.28, 0.5, 0]}>
      {/* 钣金外壳 */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[1.72, 0.86, 1.66]} />
        <meshStandardMaterial color="#1b2228" metalness={0.44} roughness={0.46} />
      </mesh>

      {/* 顶面折边（钣金冲压件才有的高光边线） */}
      {[
        [[0, 0.433, 0.822], [1.72, 0.014, 0.022]],
        [[0, 0.433, -0.822], [1.72, 0.014, 0.022]],
        [[0.852, 0.433, 0], [0.022, 0.014, 1.66]],
        [[-0.852, 0.433, 0], [0.022, 0.014, 1.66]],
      ].map(([pos, size], index) => (
        <mesh key={`fold-${index}`} position={pos}>
          <boxGeometry args={size} />
          <meshStandardMaterial {...MAT.steelLight} />
        </mesh>
      ))}

      {/* 顶面散热格栅 */}
      {Array.from({ length: 5 }).map((_, index) => (
        <mesh
          key={`vent-${index}`}
          position={[-0.4 + index * 0.2, 0.4335, -0.28]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[0.13, 0.62]} />
          <meshStandardMaterial color="#06090b" metalness={0.2} roughness={0.86} />
        </mesh>
      ))}

      {/* 底部风扇（朝下进风） */}
      <Fan
        position={[0, -0.34, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        size={0.74}
        offset={offset + 0.42}
        spin={1.4}
        glowing={false}
      />

      {/* 风扇网罩：真实的同心环 + 放射栅条，不是一张 alpha 贴图 */}
      <group position={[0, -0.432, 0]} rotation={[Math.PI / 2, 0, 0]}>
        {[0.28, 0.42, 0.56].map((rr, index) => (
          <mesh key={`ring-${index}`}>
            <ringGeometry args={[rr, rr + 0.012, 56]} />
            <meshStandardMaterial
              color="#5d666d"
              metalness={1}
              roughness={0.34}
              side={THREE.DoubleSide}
            />
          </mesh>
        ))}
        {Array.from({ length: 10 }).map((_, index) => (
          <group key={`spoke-${index}`} rotation={[0, 0, (index / 10) * TAU]}>
            <mesh position={[0, 0.35, 0]}>
              <planeGeometry args={[0.011, 0.7]} />
              <meshStandardMaterial
                color="#5d666d"
                metalness={1}
                roughness={0.34}
                side={THREE.DoubleSide}
              />
            </mesh>
          </group>
        ))}
        {/* 外圈压环 */}
        <mesh>
          <ringGeometry args={[0.6, 0.63, 56]} />
          <meshStandardMaterial color="#7a848b" metalness={1} roughness={0.28} side={THREE.DoubleSide} />
        </mesh>
      </group>

      {/* 模组接口面板 */}
      <group position={[0, -0.02, 0.834]}>
        <mesh>
          <boxGeometry args={[1.54, 0.68, 0.02]} />
          <meshStandardMaterial color="#141a1f" metalness={0.5} roughness={0.56} />
        </mesh>
        {modulePorts.map((port, index) => (
          <group key={`port-${index}`} position={[port.x, port.y, 0.014]}>
            <mesh castShadow>
              <boxGeometry args={[port.w, port.h, 0.024]} />
              <meshStandardMaterial color="#0a0d10" metalness={0.16} roughness={0.74} />
            </mesh>
            {/* 内部针脚 */}
            <mesh position={[0, 0, 0.013]}>
              <boxGeometry args={[port.w * 0.84, port.h * 0.78, 0.004]} />
              <meshStandardMaterial {...MAT.solder} />
            </mesh>
          </group>
        ))}
      </group>

      {/* 规格铭牌（真实电源侧面的贴纸，只占一块） */}
      <Sticker
        product={product}
        width={0.86}
        height={0.46}
        position={[-0.36, 0.08, 0.836]}
      />
      {!product && (
        <mesh position={[-0.36, 0.08, 0.835]}>
          <planeGeometry args={[0.8, 0.42]} />
          <meshStandardMaterial color="#c3c8cc" metalness={0.05} roughness={0.82} />
        </mesh>
      )}

      {/* 电源插座与开关（背面） */}
      <group position={[0.3, 0, -0.835]} rotation={[0, Math.PI, 0]}>
        <mesh position={[-0.2, 0, 0]} castShadow>
          <boxGeometry args={[0.24, 0.2, 0.03]} />
          <meshStandardMaterial color="#0a0d10" metalness={0.3} roughness={0.66} />
        </mesh>
        <mesh position={[0.16, 0, 0]} castShadow>
          <boxGeometry args={[0.11, 0.13, 0.026]} />
          <meshStandardMaterial color="#151b20" metalness={0.4} roughness={0.6} />
        </mesh>
      </group>

      {/* 电源线束 */}
      <mesh position={[0.1, 0.5, 0.42]} rotation={[0, 0, 0.3]}>
        <torusGeometry args={[0.32, 0.045, 8, 20, Math.PI]} />
        <meshStandardMaterial color="#0d1114" metalness={0.08} roughness={0.88} />
      </mesh>

      {/* 电源指示灯 */}
      <mesh position={[0.7, 0.28, 0.845]}>
        <planeGeometry args={[0.035, 0.035]} />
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
