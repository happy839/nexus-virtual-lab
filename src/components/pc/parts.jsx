import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { fitPlane, useProductTexture } from './productTexture'
import { clamp } from './silhouette'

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
export function Motherboard({ position = [0, 0, 0], glowing = true, offset = 0, image = null, profile }) {
  const pcbMap = usePcbTexture()
  const product = useProductTexture(image)
  const accentColor = useRgbColor(offset + 0.1, 0.7, 0.5)
  const traceGlow = useRgbColor(offset + 0.1, 0.9, 0.48)

  const {
    boardW = 3.02,
    boardH = 2.42,
    pcieSlots = 1,
    vrmStyle = 'split',
    hasIoShield = true,
    hasChipsetFan = false,
    accent = '#5ec8d8',
  } = profile ?? {}

  const ATX_HALF = 1.51
  const halfW = boardW / 2
  const halfH = boardH / 2
  /*
   * 板型变窄时（mATX / ITX），右侧元件按比例向内侧收，
   * 保证它们始终落在 PCB 上，而不是飘在板外的空气里。
   */
  const bx = (x) => {
    if (x <= 0.42) return x
    const t = (x - 0.42) / (ATX_HALF - 0.42)
    return 0.42 + t * (halfW - 0.07 - 0.42)
  }

  /* 电容阵列改成板内局部坐标：原来写的是世界坐标，结果一直悬在机箱外面 */
  const capacitors = useMemo(() => {
    const list = []
    for (let i = 0; i < 12; i += 1) {
      list.push([-1.22 + (i % 6) * 0.14, 0.98 + Math.floor(i / 6) * 0.1, 0.06])
    }
    for (let i = 0; i < 5; i += 1) {
      list.push([0.44 + i * 0.11, 0.94, 0.06])
    }
    return list
  }, [])

  return (
    <group position={position}>
      {/* PCB 实体板：尺寸由板型决定（ATX 305 / mATX 244 / ITX 170） */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[boardW, boardH, 0.055]} />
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
          <planeGeometry args={fitPlane(product, boardW - 0.04, boardH - 0.04)} />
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
      <mesh position={[0, halfH - 0.05, 0.031]}>
        <planeGeometry args={[boardW - 0.12, 0.012]} />
        <meshBasicMaterial color="#2b4a55" toneMapped={false} transparent opacity={0.7} />
      </mesh>

      {/* 供电散热：一体式装甲 / 分段散热片 / 素片，三种真实做法 */}
      {vrmStyle === 'monoblock' ? (
        <group>
          <mesh position={[-0.42, halfH - 0.22, 0.09]} castShadow>
            <boxGeometry args={[1.9, 0.22, 0.2]} />
            <meshStandardMaterial color="#141b20" metalness={0.72} roughness={0.42} />
          </mesh>
          {Array.from({ length: 17 }).map((_, index) => (
            <mesh key={`fint-${index}`} position={[-1.24 + index * 0.1, halfH - 0.22, 0.2]}>
              <boxGeometry args={[0.026, 0.21, 0.03]} />
              <meshStandardMaterial color="#2b353c" metalness={0.9} roughness={0.3} />
            </mesh>
          ))}
          <mesh position={[0.42, halfH - 0.2, 0.196]}>
            <planeGeometry args={[0.52, 0.026]} />
            <meshBasicMaterial color={accent} toneMapped={false} transparent opacity={0.8} />
          </mesh>
        </group>
      ) : vrmStyle === 'split' ? (
        <group>
          <mesh position={[-0.42, halfH - 0.22, 0.09]} castShadow>
            <boxGeometry args={[1.16, 0.2, 0.19]} />
            <meshStandardMaterial {...MAT.steelDeep} />
          </mesh>
          {Array.from({ length: 13 }).map((_, index) => (
            <mesh key={`fint-${index}`} position={[-0.97 + index * 0.09, halfH - 0.22, 0.19]}>
              <boxGeometry args={[0.026, 0.19, 0.03]} />
              <meshStandardMaterial color="#2b353c" metalness={0.9} roughness={0.3} />
            </mesh>
          ))}
          {/* 左侧竖排散热片 */}
          <mesh position={[-halfW + 0.28, 0.72, 0.09]} castShadow>
            <boxGeometry args={[0.19, 0.86, 0.19]} />
            <meshStandardMaterial {...MAT.steelDeep} />
          </mesh>
        </group>
      ) : (
        <mesh position={[-0.42, halfH - 0.22, 0.08]} castShadow>
          <boxGeometry args={[1.3, 0.14, 0.15]} />
          <meshStandardMaterial color="#3a444b" metalness={0.9} roughness={0.38} />
        </mesh>
      )}

      {/* IO 装甲：中高端板才有，入门板就是裸接口 */}
      {hasIoShield && (
        <>
          <mesh position={[-halfW + 0.45, 0.86, 0.11]} castShadow>
            <boxGeometry args={[0.58, 0.96, 0.24]} />
            <meshStandardMaterial color="#0f1519" metalness={0.72} roughness={0.42} />
          </mesh>
          <mesh position={[-halfW + 0.45, 1.28, 0.235]}>
            <boxGeometry args={[0.3, 0.032, 0.012]} />
            <meshBasicMaterial color={accentColor} toneMapped={false} />
          </mesh>
        </>
      )}

      {/* 芯片组散热片（部分高端板带小风扇） */}
      <mesh position={[bx(0.5), -0.62, 0.075]} castShadow>
        <boxGeometry args={[0.72, 0.46, 0.15]} />
        <meshStandardMaterial color="#131a1f" metalness={0.8} roughness={0.38} />
      </mesh>
      {hasChipsetFan ? (
        <group position={[bx(0.5), -0.62, 0.16]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh>
            <cylinderGeometry args={[0.14, 0.14, 0.03, 20]} />
            <meshStandardMaterial color="#0a0e11" metalness={0.5} roughness={0.6} />
          </mesh>
          {Array.from({ length: 7 }).map((_, index) => (
            <mesh
              key={`csfan-${index}`}
              rotation={[0, 0, (index / 7) * TAU]}
              position={[0, 0.018, 0]}
            >
              <boxGeometry args={[0.09, 0.004, 0.03]} />
              <meshStandardMaterial color="#39434b" metalness={0.7} roughness={0.4} />
            </mesh>
          ))}
        </group>
      ) : (
        Array.from({ length: 5 }).map((_, index) => (
          <mesh
            key={`cf-${index}`}
            position={[bx(0.5) - 0.28 + index * 0.14, -0.62, 0.16]}
            rotation={[0, 0, 0.3]}
          >
            <boxGeometry args={[0.028, 0.42, 0.024]} />
            <meshStandardMaterial color="#2a343b" metalness={0.92} roughness={0.26} />
          </mesh>
        ))
      )}
      <mesh position={[bx(0.5), -0.62, 0.152]}>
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

      {/* PCIe 插槽：数量随板型变化 */}
      {Array.from({ length: clamp(pcieSlots, 1, 4) }).map((_, index) => (
        <group key={`pcie-${index}`} position={[-0.28, -0.32 - index * 0.34, 0.055]}>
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

      {/* 24pin 供电（靠板右侧，随板宽内收） */}
      <mesh position={[bx(1.3), 0.2, 0.11]}>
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
      <group position={[bx(1.42), 0.66, 0]}>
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
      <group position={[bx(1.36), -0.9, 0.03]}>
        <mesh>
          <boxGeometry args={[0.22, 0.13, 0.022]} />
          <meshStandardMaterial color="#0a0d10" metalness={0.3} roughness={0.72} />
        </mesh>
        <mesh position={[0, 0, 0.012]}>
          <planeGeometry args={[0.11, 0.042]} />
          <meshBasicMaterial color="#ff5a3c" toneMapped={false} />
        </mesh>
      </group>

      {/* 主板螺丝：跟着板子尺寸走，不会出现板外螺丝 */}
      {[
        [-halfW + 0.11, halfH - 0.12],
        [halfW - 0.11, halfH - 0.12],
        [-halfW + 0.11, -halfH + 0.12],
        [halfW - 0.11, -halfH + 0.12],
        [0, -halfH + 0.12],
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
export function Cpu({ position = [0, 0, 0], profile }) {
  /*
   * 真实 CPU 是三层结构：
   * 绿色基板（比顶盖大一圈）→ 一圈密封胶 → 不锈钢 IHS 顶盖（镀镍，有台阶）
   * 基板形状与顶盖比例随机型不同：Intel 是矩形基板，AMD AM5 是八角形基板。
   */
  const { ihsW = 0.368, ihsH = 0.3, substrate = 'rect', socketBrand = 'intel' } = profile ?? {}
  const baseW = ihsW + 0.084
  const baseH = ihsH + 0.078

  return (
    <group position={position}>
      {/* 基板：Intel 矩形 / AMD 八角形 */}
      {substrate === 'octagon' ? (
        <mesh position={[0, 0, 0.006]} rotation={[0, 0, Math.PI / 8]} castShadow receiveShadow>
          <cylinderGeometry args={[baseW * 0.58, baseW * 0.58, 0.012, 8]} />
          <meshStandardMaterial color="#0e2a1d" metalness={0.1} roughness={0.74} />
        </mesh>
      ) : (
        <mesh position={[0, 0, 0.006]} castShadow receiveShadow>
          <boxGeometry args={[baseW, baseH, 0.012]} />
          <meshStandardMaterial color="#0e2a1d" metalness={0.1} roughness={0.74} />
        </mesh>
      )}

      {/* 基板边缘贴片电容 */}
      {Array.from({ length: 10 }).map((_, index) => (
        <mesh key={`smd-${index}`} position={[-0.19 + index * 0.042, -baseH / 2 + 0.012, 0.0135]}>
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
        <planeGeometry args={[ihsW * 0.57, ihsH * 0.25]} />
        <meshStandardMaterial color="#8d9499" metalness={0.92} roughness={0.44} />
      </mesh>
      <mesh position={[0, 0.012, 0.0375]}>
        <planeGeometry args={[ihsW * 0.4, 0.011]} />
        <meshBasicMaterial color="#5b6368" toneMapped={false} transparent opacity={0.78} />
      </mesh>
      <mesh position={[0, -0.008, 0.0375]}>
        <planeGeometry args={[ihsW * 0.3, 0.008]} />
        <meshBasicMaterial color="#666e73" toneMapped={false} transparent opacity={0.6} />
      </mesh>

      {/* 三角防呆标记（对应插座缺角，Intel 在左下、AMD 在左上） */}
      <mesh
        position={[-baseW / 2 + 0.018, socketBrand === 'intel' ? -baseH / 2 + 0.018 : baseH / 2 - 0.018, 0.0132]}
        rotation={[0, 0, Math.PI / 4]}
      >
        <boxGeometry args={[0.028, 0.028, 0.0016]} />
        <meshStandardMaterial color="#b09a4a" metalness={0.9} roughness={0.38} />
      </mesh>
    </group>
  )
}

/* ------------------------------------------------------------------ *
 * 塔式风冷
 * ------------------------------------------------------------------ */
export function AirCooler({ position = [0, 0, 0], profile, offset = 0 }) {
  const topColor = useRgbColor(offset + 0.02, 0.75, 0.5)
  const {
    layout = 'single-tower',
    heatPipes = 6,
    finCount = 30,
    towerDepth = 1.1,
    fanCount = 1,
    topCover = 'solid',
    accent = '#7ad7ff',
    height = 1.1,
  } = profile ?? {}

  const baseY = -0.52
  const towerH = clamp(height, 0.5, 1.16)

  /* ---- 下压式：铜底 + 水平鳍片 + 卧式风扇，整体扁平 ---- */
  if (layout === 'lowprofile') {
    const stackH = clamp(height * 0.55, 0.18, 0.34)
    return (
      <group position={position}>
        <mesh position={[0, baseY + 0.012, 0]} castShadow>
          <boxGeometry args={[0.46, 0.05, 0.46]} />
          <meshStandardMaterial {...MAT.copper} />
        </mesh>
        {Array.from({ length: 13 }).map((_, index) => (
          <mesh
            key={`lp-fin-${index}`}
            position={[0, baseY + 0.04 + (index / 12) * stackH, 0]}
            castShadow
          >
            <boxGeometry args={[1.0, 0.007, 0.86]} />
            <meshStandardMaterial {...MAT.alu} roughness={0.42} />
          </mesh>
        ))}
        {/* 热管弯成 U 形绕过鳍片堆 */}
        {[-0.22, 0, 0.22].map((x) => (
          <mesh key={`lp-hp-${x}`} position={[x, baseY + 0.03, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.024, 0.024, 0.9, 12]} />
            <meshStandardMaterial {...MAT.copper} />
          </mesh>
        ))}
        {/* 卧式风扇压在最上面 */}
        <Fan
          position={[0, baseY + 0.06 + stackH + 0.1, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          size={0.96}
          offset={offset + 0.02}
          spin={2.4}
        />
      </group>
    )
  }

  /* ---- 塔式 / 双塔：立式鳍片堆 + 竖直热管 + 侧挂风扇 ---- */
  const dual = layout === 'dual-tower'
  const stacks = dual
    ? [
        { z: -towerDepth * 0.27, d: towerDepth * 0.4 },
        { z: towerDepth * 0.27, d: towerDepth * 0.4 },
      ]
    : [{ z: 0, d: towerDepth }]

  const stackBottom = baseY + 0.05
  const stackCenterY = stackBottom + towerH / 2
  const pipeRows = heatPipes >= 5 ? 2 : 1
  const pipesPerRow = Math.ceil(heatPipes / pipeRows)

  return (
    <group position={position}>
      {/* 铜底 + 压扣 */}
      <mesh position={[0, baseY, 0]} castShadow>
        <boxGeometry args={[0.5, 0.07, 0.5]} />
        <meshStandardMaterial {...MAT.copper} />
      </mesh>

      {/* 竖直热管：从底座一路上到塔顶 */}
      {Array.from({ length: heatPipes }).map((_, index) => {
        const row = index % pipeRows
        const col = Math.floor(index / pipeRows)
        const x = (col - (pipesPerRow - 1) / 2) * 0.15
        const z = row === 0 ? -0.1 : 0.1
        return (
          <mesh key={`pipe-${index}`} position={[x, stackCenterY, z]}>
            <cylinderGeometry args={[0.028, 0.028, towerH + 0.02, 14]} />
            <meshStandardMaterial {...MAT.copper} />
          </mesh>
        )
      })}

      {/* 鳍片堆（双塔就是两摞，中间留出风道） */}
      {stacks.map((stack, stackIndex) => (
        <group key={`stack-${stackIndex}`}>
          {Array.from({ length: clamp(finCount, 12, 42) }).map((_, index, arr) => (
            <mesh
              key={`fin-${stackIndex}-${index}`}
              position={[
                0,
                stackCenterY,
                stack.z - stack.d / 2 + (index / Math.max(arr.length - 1, 1)) * stack.d,
              ]}
              castShadow
            >
              <boxGeometry args={[1.26, towerH, 0.011]} />
              <meshStandardMaterial {...MAT.alu} roughness={0.42} />
            </mesh>
          ))}
          {/* 鳍片侧边折边，让塔体有厚度感 */}
          {[1, -1].map((side) => (
            <mesh
              key={`edge-${stackIndex}-${side}`}
              position={[side * 0.62, stackCenterY, stack.z]}
            >
              <boxGeometry args={[0.02, towerH, stack.d]} />
              <meshStandardMaterial color="#8f9aa2" metalness={1} roughness={0.4} />
            </mesh>
          ))}
        </group>
      ))}

      {/* 顶盖：实板 / 网板 / 玻璃视窗，三种真实做法 */}
      <mesh position={[0, stackBottom + towerH + 0.02, 0]} castShadow>
        <boxGeometry args={[1.3, 0.045, towerDepth + 0.02]} />
        <meshStandardMaterial
          color="#1c242a"
          metalness={0.9}
          roughness={0.32}
          transparent={topCover === 'glass'}
          opacity={topCover === 'glass' ? 0.42 : 1}
        />
      </mesh>
      <mesh position={[0, stackBottom + towerH + 0.045, 0]}>
        <planeGeometry args={[0.42, 0.02]} />
        <meshBasicMaterial color={topColor} toneMapped={false} />
      </mesh>
      {topCover === 'mesh' && (
        <mesh position={[0, stackBottom + towerH + 0.044, 0]}>
          <planeGeometry args={[1.18, towerDepth * 0.9]} />
          <meshStandardMaterial color={accent} metalness={0.6} roughness={0.4} transparent opacity={0.22} />
        </mesh>
      )}

      {/* 风扇：单塔一把，双塔两把（前 + 中） */}
      {Array.from({ length: Math.max(fanCount, dual ? 2 : 1) }).map((_, index) => {
        const z = dual
          ? index === 0
            ? 0
            : towerDepth * 0.62
          : towerDepth * 0.62
        return (
          <Fan
            key={`cfan-${index}`}
            position={[0, stackCenterY, z]}
            size={clamp(towerH * 1.05, 0.9, 1.14)}
            offset={offset + 0.02 + index * 0.05}
            spin={3.2}
          />
        )
      })}

      {/* 风扇挂钩（真实塔冷的金属线扣） */}
      {[1, -1].map((side) => (
        <mesh
          key={`clip-${side}`}
          position={[side * (1.2 / 2 + 0.01), stackCenterY + towerH * 0.3, towerDepth * 0.5]}
          rotation={[0, 0, Math.PI / 2]}
        >
          <torusGeometry args={[0.06, 0.008, 6, 12, Math.PI]} />
          <meshStandardMaterial {...MAT.chrome} />
        </mesh>
      ))}
    </group>
  )
}

/* ------------------------------------------------------------------ *
 * 一体式水冷：冷排 + 风扇 + 冷头 + 双管
 * ------------------------------------------------------------------ */
export function AioCooler({ profile, offset = 0, caseHeight = 4.6 }) {
  const headColor = useRgbColor(offset + 0.05, 0.9, 0.55)
  const tubeColor = useMemo(() => new THREE.Color('#1b2228'), [])
  const { radiatorWidth = 2.9, radiatorFans = 3, finCount = 26, accent = '#7ad7ff' } =
    profile ?? {}
  const fanCount = clamp(radiatorFans, 1, 3)
  // 冷排贴着机箱顶板安装：机箱变高，冷排跟着上去，不能吊在半空
  const radY = caseHeight - 0.52

  const pipePath = useMemo(() => {
    const curves = []
    for (let i = 0; i < 2; i += 1) {
      const zOff = i === 0 ? -0.16 : 0.16
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.99 + zOff * 0.5, 3.16, -0.62),
        new THREE.Vector3(-1.05 + zOff, 3.16 + (radY - 4.08) * 0.4 + 0.34, -0.42),
        new THREE.Vector3(-1.22 + zOff, radY - 0.24, -0.16),
        new THREE.Vector3(-1.38 + zOff * 0.7, radY - 0.08, 0.04),
      ])
      curves.push(curve)
    }
    return curves
  }, [radY])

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
      <group position={[0.05, radY, 0.02]}>
        <mesh castShadow>
          <boxGeometry args={[radiatorWidth, 0.3, 1.34]} />
          <meshStandardMaterial color="#181f24" metalness={0.6} roughness={0.48} />
        </mesh>
        {Array.from({ length: Math.round(radiatorWidth * 9) }).map((_, index, arr) => (
          <mesh
            key={`radfin-${index}`}
            position={[-radiatorWidth / 2 + 0.1 + index * ((radiatorWidth - 0.2) / Math.max(arr.length - 1, 1)), 0, 0]}
          >
            <boxGeometry args={[0.012, 0.29, 1.3]} />
            <meshStandardMaterial color="#333d45" metalness={0.7} roughness={0.44} />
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

/** 圆角矩形路径（显卡罩体 / 装饰面板用） */
function roundedRectShape(w, h, r) {
  const shape = new THREE.Shape()
  const hw = w / 2
  const hh = h / 2
  const radius = Math.min(r, hw * 0.9, hh * 0.9)
  shape.moveTo(-hw + radius, -hh)
  shape.lineTo(hw - radius, -hh)
  shape.absarc(hw - radius, -hh + radius, radius, -Math.PI / 2, 0, false)
  shape.lineTo(hw, hh - radius)
  shape.absarc(hw - radius, hh - radius, radius, 0, Math.PI / 2, false)
  shape.lineTo(-hw + radius, hh)
  shape.absarc(-hw + radius, hh - radius, radius, Math.PI / 2, Math.PI, false)
  shape.lineTo(-hw, -hh + radius)
  shape.absarc(-hw + radius, -hh + radius, radius, Math.PI, (Math.PI * 3) / 2, false)
  shape.closePath()
  return shape
}

/** 切角矩形（棱角硬朗那类显卡的罩体） */
function chamferRectShape(w, h, c) {
  const shape = new THREE.Shape()
  const hw = w / 2
  const hh = h / 2
  shape.moveTo(-hw + c, -hh)
  shape.lineTo(hw - c, -hh)
  shape.lineTo(hw, -hh + c)
  shape.lineTo(hw, hh - c)
  shape.lineTo(hw - c, hh)
  shape.lineTo(-hw + c, hh)
  shape.lineTo(-hw, hh - c)
  shape.lineTo(-hw, -hh + c)
  shape.closePath()
  return shape
}

/**
 * 显卡
 * 传入 profile（见 silhouette.js）后，卡长 / 槽厚 / 风扇数 / 背板开孔型 /
 * 罩体造型 / 供电接口形态全部来自该型号的真实规格，
 * 不同型号不再是同一块黑砖。
 */
export function Gpu({ profile, offset = 0, image = null }) {
  const sideColor = useRgbColor(offset + 0.15, 0.9, 0.55)
  const product = useProductTexture(image)

  const {
    length = 2.95,
    thickness = 0.56,
    fanCount = 3,
    depth = 1.15,
    shroud = 'angular',
    hasBackplate = true,
    backplateHoles = 'circle',
    hasSideStrip = true,
    connectorCount = 1,
    wideConnector = false,
    slots = 2,
    accent = '#7ad7ff',
  } = profile ?? {}

  const fanSize = length / fanCount - 0.012
  const pcbY = thickness * 0.3

  // 背板开孔：三种真实工艺，不同型号不一样
  const backplateGeo = useMemo(() => {
    const W = length
    const D = depth
    const shape = roundedRectShape(W, D, 0.03)
    if (backplateHoles === 'slot') {
      const count = fanCount * 3
      for (let i = 0; i < count; i += 1) {
        const cx = -W * 0.34 + (i / Math.max(count - 1, 1)) * W * 0.68
        shape.holes.push(slotPath(cx, 0, W * 0.038, D * 0.6, 0.026))
      }
    } else if (backplateHoles === 'honeycomb') {
      const cols = Math.round(W / 0.16)
      const rows = Math.round(D / 0.16)
      for (let c = 0; c < cols; c += 1) {
        for (let r = 0; r < rows; r += 1) {
          const cx = -W / 2 + 0.09 + c * ((W - 0.18) / Math.max(cols - 1, 1))
          const cy = -D / 2 + 0.09 + r * ((D - 0.18) / Math.max(rows - 1, 1)) + (c % 2) * 0.04
          const hole = new THREE.Path()
          hole.absarc(cx, cy, 0.045, 0, TAU, true)
          shape.holes.push(hole)
        }
      }
    } else {
      for (let g = 0; g < fanCount; g += 1) {
        const cx0 = -W / 2 + (W / fanCount) * (g + 0.5)
        for (let i = 0; i < 6; i += 1) {
          const hole = new THREE.Path()
          hole.absarc(cx0, -D * 0.28 + i * (D * 0.112), 0.038, 0, TAU, true)
          shape.holes.push(hole)
        }
      }
    }
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.014,
      bevelEnabled: false,
      curveSegments: 10,
    })
    geo.translate(0, 0, -0.007)
    return geo
  }, [length, depth, backplateHoles, fanCount])

  // 侧装饰面板的轮廓：圆角 / 切角 / 平直，是最一眼能看出的造型差异
  const decorGeo = useMemo(() => {
    const w = length * 0.97
    const h = thickness * 0.62
    let shape
    if (shroud === 'rounded') shape = roundedRectShape(w, h, h * 0.42)
    else if (shroud === 'angular') shape = chamferRectShape(w, h, Math.min(0.07, h * 0.4))
    else shape = roundedRectShape(w, h, 0.012)
    if (shroud === 'vented') {
      for (let i = 0; i < 3; i += 1) {
        const cx = -w * 0.3 + i * (w * 0.3)
        shape.holes.push(slotPath(cx, h * 0.16, w * 0.17, h * 0.26, 0.02))
      }
    }
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.05,
      bevelEnabled: false,
      curveSegments: 12,
    })
    geo.translate(0, 0, -0.025)
    return geo
  }, [length, thickness, shroud])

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

      {hasBackplate ? (
        <>
          {/* 背板：带真实镂空开孔的铝板，孔型随机型工艺不同 */}
          <mesh
            geometry={backplateGeo}
            position={[0, thickness / 2 - 0.008, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            castShadow
            receiveShadow
          >
            <meshStandardMaterial color="#3a4248" metalness={0.42} roughness={0.56} />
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
        </>
      ) : (
        /* 无背板的入门卡：露出散热鳍片顶部，四周用塑料框收边 */
        <group>
          {/* 边框：没有它，鳍片堆会看起来像一块发白的板子 */}
          {[
            [[0, thickness / 2 - 0.04, depth / 2 - 0.02], [length, 0.075, 0.04]],
            [[0, thickness / 2 - 0.04, -depth / 2 + 0.02], [length, 0.075, 0.04]],
            [[-length / 2 + 0.02, thickness / 2 - 0.04, 0], [0.04, 0.075, depth]],
            [[length / 2 - 0.02, thickness / 2 - 0.04, 0], [0.04, 0.075, depth]],
          ].map(([pos, size], index) => (
            <mesh key={`open-frame-${index}`} position={pos} castShadow>
              <boxGeometry args={size} />
              <meshStandardMaterial color="#12181d" metalness={0.3} roughness={0.6} />
            </mesh>
          ))}
          {Array.from({ length: Math.round(length * 13) }).map((_, index, arr) => (
            <mesh
              key={`open-fin-${index}`}
              position={[
                -length / 2 + 0.07 + index * ((length - 0.14) / Math.max(arr.length - 1, 1)),
                thickness / 2 - 0.04,
                0,
              ]}
            >
              <boxGeometry args={[0.008, 0.07, depth * 0.9]} />
              <meshStandardMaterial color="#454d54" metalness={0.5} roughness={0.62} />
            </mesh>
          ))}
        </group>
      )}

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
       * 轮廓由 profile.shroud 决定——圆角 / 切角 / 平直 / 带通风槽，
       * 这是不同型号显卡最直观的造型差异之一。
       */}
      <mesh
        geometry={decorGeo}
        position={[0, -0.03, depth / 2 - 0.052]}
        castShadow
      >
        <meshStandardMaterial color="#1a2126" metalness={0.44} roughness={0.5} />
      </mesh>
      {/* 装饰面板上的横向凹槽 */}
      {shroud !== 'vented' &&
        [-0.11, 0.05].map((y, index) => (
          <mesh key={`groove-${index}`} position={[0, y, depth / 2 - 0.0255]}>
            <boxGeometry args={[length * 0.86, 0.011, 0.005]} />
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

      {/* 侧面灯条：只在带灯型号上出现，素面卡就是干净的装饰板 */}
      {hasSideStrip && (
        <>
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
        </>
      )}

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

      {/* 供电接口：无 / 单 8pin / 双 8pin / 16pin，位置与宽度按类型变化 */}
      {connectorCount > 0 &&
        Array.from({ length: connectorCount }).map((_, index) => {
          const wide = wideConnector
          const w = wide ? 0.3 : 0.17
          const x =
            connectorCount === 1
              ? length * 0.3
              : length * 0.26 + index * (w + 0.05)
          return (
            <group key={`conn-${index}`} position={[x, thickness / 2 + 0.026, -0.1]}>
              <mesh castShadow>
                <boxGeometry args={[w, wide ? 0.05 : 0.045, 0.11]} />
                <meshStandardMaterial color="#0a0d10" metalness={0.35} roughness={0.62} />
              </mesh>
              {Array.from({ length: wide ? 6 : 4 }).map((__, pin) => (
                <mesh
                  key={`pin-${pin}`}
                  position={[-w / 2 + 0.025 + pin * ((w - 0.05) / (wide ? 5 : 3)), 0.028, 0]}
                >
                  <boxGeometry args={[0.011, 0.011, 0.085]} />
                  <meshStandardMaterial {...MAT.gold} />
                </mesh>
              ))}
            </group>
          )
        })}

      {/* 型号配色描边：不同品牌/系列在装饰板边缘有一道自己的色线 */}
      <mesh position={[0, -0.03, depth / 2 - 0.0268]}>
        <planeGeometry args={[length * 0.9, thickness * 0.56]} />
        <meshBasicMaterial color={accent} toneMapped={false} transparent opacity={0.06} />
      </mesh>
      <mesh position={[0, thickness * 0.115, depth / 2 - 0.0262]}>
        <planeGeometry args={[length * 0.9, 0.006]} />
        <meshBasicMaterial color={accent} toneMapped={false} transparent opacity={0.5} />
      </mesh>

      {/* 金手指（插入 PCIe 槽的一段） */}
      <mesh position={[-length / 2 + 0.44, pcbY - 0.008, -depth / 2 + 0.03]}>
        <boxGeometry args={[0.74, 0.016, 0.075]} />
        <meshStandardMaterial {...MAT.gold} />
      </mesh>

      {/* IO 挡板：高度随槽位变化（2 槽 / 2.5 槽 / 3 槽） */}
      <mesh position={[-length / 2 - 0.006, 0.02, 0.05]}>
        <boxGeometry args={[0.014, 0.16 + slots * 0.13, 0.68]} />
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
/**
 * 内存条
 * profile 决定：马甲高度（矮马甲 / 标准 / 高马甲灯条）、
 * 有无导光条、DDR4 与 DDR5 的防呆缺口位置、套装条数占用的插槽。
 */
export function Ram({ profile, offset = 0, image = null }) {
  const glowColor = useRgbColor(offset + 0.22, 0.92, 0.56)
  const product = useProductTexture(image)

  const {
    height = 0.34,
    hasRgbBar = false,
    notch = 0.58,
    spreader = 'smooth',
    slots = [0, 1, 2, 3],
    accent = '#8fd8ff',
  } = profile ?? {}

  const dimmLength = 1.33
  const zDepth = height
  const halfZ = zDepth / 2

  // 防呆缺口：把金手指切成两段，缺口位置随机型代际不同
  const gapCenter = (notch - 0.5) * zDepth * 1.6
  const gapWidth = 0.016
  const fingerA = { from: -halfZ, to: gapCenter - gapWidth / 2 }
  const fingerB = { from: gapCenter + gapWidth / 2, to: halfZ }

  /*
   * 真实内存条是「三明治」：一片薄 PCB 夹在两片铝马甲之间，
   * 马甲上缘向内折边，高马甲型号在折边里嵌一条导光条。
   */
  return (
    <group>
      {slots.map((slotIndex, index) => {
        const x = 0.06 + slotIndex * 0.135
        return (
          <group key={`ram-${slotIndex}`} position={[x, 3.12, -0.82]}>
            {/* PCB 本体（从马甲开窗和底部露出来） */}
            <mesh castShadow>
              <boxGeometry args={[0.014, dimmLength * 0.9, zDepth * 0.96]} />
              <meshStandardMaterial color="#0d2a1c" metalness={0.1} roughness={0.72} />
            </mesh>

            {/* 双面铝马甲 */}
            {[1, -1].map((side) => (
              <group key={`hs-${side}`} position={[side * 0.023, 0, 0]}>
                <mesh castShadow receiveShadow>
                  <boxGeometry args={[0.01, dimmLength * 0.87, zDepth]} />
                  <meshStandardMaterial
                    color={index % 2 === 0 ? '#39434c' : '#434e58'}
                    metalness={0.9}
                    roughness={0.32}
                  />
                </mesh>
                {/* 开窗：露出 PCB 与颗粒，是马甲的真实特征 */}
                {(spreader === 'finned' ? [0.4, 0.16, -0.08, -0.32] : [0.36, 0.08, -0.2]).map(
                  (y) => (
                    <mesh key={`win-${y}`} position={[side * 0.006, y, 0]}>
                      <boxGeometry args={[0.004, 0.11, zDepth * 0.66]} />
                      <meshStandardMaterial color="#080b0d" metalness={0.28} roughness={0.8} />
                    </mesh>
                  ),
                )}
                {/* 拉丝纹理：纵向细槽，是金属马甲的加工痕迹 */}
                {spreader === 'brushed' &&
                  [-0.3, -0.15, 0, 0.15, 0.3].map((z) => (
                    <mesh key={`br-${z}`} position={[side * 0.0056, 0.1, z * zDepth]}>
                      <boxGeometry args={[0.0012, dimmLength * 0.6, 0.006]} />
                      <meshStandardMaterial color="#5a656e" metalness={0.95} roughness={0.24} />
                    </mesh>
                  ))}
              </group>
            ))}

            {/* 顶部折边 */}
            <mesh position={[0, dimmLength * 0.45, 0]} castShadow>
              <boxGeometry args={[0.056, 0.05, zDepth]} />
              <meshStandardMaterial color="#1f272e" metalness={0.84} roughness={0.4} />
            </mesh>

            {/* 导光条：只有带灯型号才有，矮马甲就是一条素面折边 */}
            {hasRgbBar ? (
              <>
                <mesh position={[0, dimmLength * 0.45 + 0.029, 0]}>
                  <boxGeometry args={[0.04, 0.014, zDepth * 0.9]} />
                  <meshBasicMaterial color={glowColor} toneMapped={false} />
                </mesh>
                <mesh position={[0, dimmLength * 0.45 + 0.034, 0]}>
                  <boxGeometry args={[0.078, 0.052, zDepth * 0.96]} />
                  <meshBasicMaterial
                    color={glowColor}
                    toneMapped={false}
                    transparent
                    opacity={0.18}
                    blending={THREE.AdditiveBlending}
                    depthWrite={false}
                  />
                </mesh>
              </>
            ) : (
              <mesh position={[0, dimmLength * 0.45 + 0.026, 0]}>
                <boxGeometry args={[0.05, 0.008, zDepth * 0.94]} />
                <meshStandardMaterial color={accent} metalness={0.6} roughness={0.42} />
              </mesh>
            )}

            {/* 金手指：分成两段，中间是防呆缺口 */}
            {[fingerA, fingerB].map((seg, segIndex) => (
              <mesh
                key={`finger-${segIndex}`}
                position={[0, -dimmLength * 0.455, (seg.from + seg.to) / 2]}
              >
                <boxGeometry args={[0.016, 0.052, Math.max(seg.to - seg.from, 0.02)]} />
                <meshStandardMaterial {...MAT.gold} />
              </mesh>
            ))}

            {/* 型号贴纸只贴第一条，且是很小一块（面朝玻璃侧） */}
            {product && index === 0 && (
              <Sticker
                product={product}
                width={zDepth * 0.72}
                height={0.56}
                position={[0, -0.24, halfZ + 0.007]}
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
export function M2Ssd({ profile, offset = 0, image = null }) {
  const glowColor = useRgbColor(offset + 0.3, 0.8, 0.5)
  const product = useProductTexture(image)
  const { heatsink = false, readSpeed = 3500 } = profile ?? {}

  return (
    <group position={[-0.16, 1.65, -0.945]}>
      {/* 薄 PCB 本体 */}
      <mesh castShadow>
        <boxGeometry args={[1.1, 0.13, 0.016]} />
        <meshStandardMaterial color="#123626" metalness={0.12} roughness={0.7} />
      </mesh>
      {/* 主控 + 颗粒：M.2 最直观的特征就是一排黑色封装芯片 */}
      {[-0.34, -0.06, 0.24].map((x, index) => (
        <mesh key={`chip-${index}`} position={[x, 0, 0.011]}>
          <boxGeometry args={[index === 1 ? 0.12 : 0.2, 0.1, 0.008]} />
          <meshStandardMaterial color="#0b0f12" metalness={0.2} roughness={0.78} />
        </mesh>
      ))}
      {/* 高速盘带着覆铜散热贴/马甲；入门盘就是裸片 */}
      {heatsink ? (
        <group>
          <mesh position={[0, 0, 0.03]} castShadow>
            <boxGeometry args={[1.06, 0.126, 0.026]} />
            <meshStandardMaterial color="#1a2228" metalness={0.86} roughness={0.36} />
          </mesh>
          {Array.from({ length: 7 }).map((_, index) => (
            <mesh key={`hsfin-${index}`} position={[-0.45 + index * 0.15, 0, 0.046]}>
              <boxGeometry args={[0.028, 0.12, 0.012]} />
              <meshStandardMaterial color="#333d45" metalness={0.92} roughness={0.32} />
            </mesh>
          ))}
        </group>
      ) : (
        product && (
          <mesh position={[0, 0, 0.0175]}>
            <planeGeometry args={[1.06, 0.124]} />
            <meshStandardMaterial
              map={product.texture}
              transparent
              alphaTest={0.05}
              metalness={0.3}
              roughness={0.55}
            />
          </mesh>
        )
      )}
      {/* 状态灯 + 金手指 */}
      <mesh position={[0.3, 0, 0.024]}>
        <planeGeometry args={[0.34, 0.016]} />
        <meshBasicMaterial color={glowColor} toneMapped={false} transparent opacity={0.7} />
      </mesh>
      <mesh position={[-0.52, 0, 0.01]}>
        <boxGeometry args={[0.035, 0.05, 0.012]} />
        <meshStandardMaterial {...MAT.gold} />
      </mesh>
      {/* 尾部固定螺丝 */}
      {heatsink && (
        <Screw position={[-0.5, 0, 0.046]} radius={0.016} height={0.008} color="#8e9aa4" />
      )}
      {readSpeed >= 7000 && (
        <mesh position={[0, 0, heatsink ? 0.055 : 0.019]}>
          <planeGeometry args={[0.9, 0.05]} />
          <meshBasicMaterial color={glowColor} toneMapped={false} transparent opacity={0.22} />
        </mesh>
      )}
    </group>
  )
}

/* ------------------------------------------------------------------ *
 * 3.5 寸机械硬盘
 * ------------------------------------------------------------------ */
/**
 * 机械硬盘
 * profile 决定盘体厚度（盘片数）、顶盖处理与标签样式。
 */
export function Hdd({ profile, offset = 0, image = null }) {
  const ledColor = useRgbColor(offset + 0.34, 0.85, 0.55)
  const product = useProductTexture(image)
  const { thickness = 0.26, label = 'paper', capacity = 2000 } = profile ?? {}
  const halfH = thickness / 2

  return (
    <group position={[1.35, 0.44, 0]}>
      {/* 铝壳体 */}
      <mesh castShadow>
        <boxGeometry args={[1.42, thickness, 1.0]} />
        <meshStandardMaterial color="#8b939a" metalness={0.85} roughness={0.42} />
      </mesh>
      {/* 顶盖（略凹，真实硬盘顶盖是冲压件） */}
      <mesh position={[0, halfH + 0.006, 0]}>
        <boxGeometry args={[1.38, 0.012, 0.96]} />
        <meshStandardMaterial color="#5f676e" metalness={0.88} roughness={0.38} />
      </mesh>
      {/* 主轴电机凸台：顶盖上那个圆鼓包，是机械硬盘最好认的特征 */}
      <mesh position={[-0.24, halfH + 0.014, 0]} castShadow>
        <cylinderGeometry args={[0.19, 0.2, 0.012, 32]} />
        <meshStandardMaterial color="#6b747b" metalness={0.9} roughness={0.34} />
      </mesh>
      {/* 中央标签：只占中间一块，不是铺满整个顶面 */}
      {product ? (
        <mesh position={[0.16, halfH + 0.0135, 0.02]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={fitPlane(product, 0.86, 0.52)} />
          <meshStandardMaterial
            map={product.texture}
            transparent
            alphaTest={0.05}
            metalness={0.06}
            roughness={0.78}
            opacity={label === 'metal' ? 0.8 : 0.95}
          />
        </mesh>
      ) : (
        <mesh position={[0.16, halfH + 0.0125, 0.02]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.84, 0.5]} />
          <meshStandardMaterial
            color={label === 'metal' ? '#9aa3aa' : '#c9cfd4'}
            metalness={label === 'metal' ? 0.8 : 0.05}
            roughness={label === 'metal' ? 0.36 : 0.84}
          />
        </mesh>
      )}
      <mesh position={[0.16, halfH + 0.0141, -0.14]}>
        <planeGeometry args={[0.7, 0.02]} />
        <meshBasicMaterial color="#2f3a42" toneMapped={false} />
      </mesh>
      {/* 盘片数标记：容量越大盘片越多，侧边台阶越明显 */}
      {capacity >= 8000 && (
        <mesh position={[0, halfH + 0.001, 0.4]}>
          <boxGeometry args={[1.3, 0.006, 0.1]} />
          <meshStandardMaterial color="#4a535a" metalness={0.9} roughness={0.4} />
        </mesh>
      )}
      {/* 螺丝 */}
      {[
        [-0.62, halfH + 0.004, 0.42],
        [0.62, halfH + 0.004, 0.42],
        [-0.62, halfH + 0.004, -0.42],
        [0.62, halfH + 0.004, -0.42],
      ].map((pos, index) => (
        <mesh key={index} position={pos}>
          <cylinderGeometry args={[0.028, 0.028, 0.02, 8]} />
          <meshStandardMaterial {...MAT.chrome} />
        </mesh>
      ))}
      {/* SATA + 供电接口 */}
      <group position={[0.42, -0.02, -0.505]}>
        <mesh>
          <boxGeometry args={[0.2, 0.09, 0.02]} />
          <meshStandardMaterial color="#14191d" metalness={0.3} roughness={0.7} />
        </mesh>
        <mesh position={[-0.14, 0, 0]}>
          <boxGeometry args={[0.16, 0.09, 0.02]} />
          <meshStandardMaterial color="#14191d" metalness={0.3} roughness={0.7} />
        </mesh>
      </group>
      <mesh position={[0.62, -0.02, 0.505]}>
        <planeGeometry args={[0.06, 0.02]} />
        <meshBasicMaterial color={ledColor} toneMapped={false} />
      </mesh>
    </group>
  )
}

/* ------------------------------------------------------------------ *
 * 2.5 寸 SATA 固态硬盘
 * 与 M.2 完全是两种东西：一方金属扁盒，贴在硬盘架上，不插主板
 * ------------------------------------------------------------------ */
export function SataSsd({ profile, offset = 0, image = null }) {
  const product = useProductTexture(image)
  const { capacity = 1000 } = profile ?? {}
  const h = 0.07

  return (
    <group position={[0.95, 1.24, 0.45]} rotation={[0, 0.06, 0]}>
      {/* 铝壳 */}
      <mesh castShadow>
        <boxGeometry args={[0.7, h, 1.0]} />
        <meshStandardMaterial color="#8d959c" metalness={0.86} roughness={0.4} />
      </mesh>
      {/* 顶盖压边 */}
      <mesh position={[0, h / 2 + 0.002, 0]}>
        <boxGeometry args={[0.66, 0.006, 0.94]} />
        <meshStandardMaterial color="#6d767d" metalness={0.9} roughness={0.36} />
      </mesh>
      {/* 标签 */}
      {product ? (
        <mesh position={[0, h / 2 + 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={fitPlane(product, 0.58, 0.8)} />
          <meshStandardMaterial
            map={product.texture}
            transparent
            alphaTest={0.05}
            metalness={0.06}
            roughness={0.76}
          />
        </mesh>
      ) : (
        <mesh position={[0, h / 2 + 0.0055, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.56, 0.78]} />
          <meshStandardMaterial color="#cfd5da" metalness={0.05} roughness={0.8} />
        </mesh>
      )}
      {/* 容量丝印条 */}
      <mesh position={[0, h / 2 + 0.0062, -0.3]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.4, 0.03]} />
        <meshBasicMaterial color="#2f3a42" toneMapped={false} opacity={0.7} transparent />
      </mesh>
      {/* SATA 接口 */}
      <mesh position={[0, 0, -0.505]}>
        <boxGeometry args={[0.3, 0.05, 0.02]} />
        <meshStandardMaterial color="#0f1418" metalness={0.4} roughness={0.6} />
      </mesh>
    </group>
  )
}

/* ------------------------------------------------------------------ *
 * 电源
 * ------------------------------------------------------------------ */
export function Psu({ profile, offset = 0, image = null }) {
  const ledColor = useRgbColor(offset + 0.4, 0.8, 0.5)
  const product = useProductTexture(image)
  const {
    length = 1.5,
    width = 1.5,
    height = 0.86,
    modular = true,
    grille = 'rings',
    fanSize = 1.2,
    badge = '#c9d3d9',
    power = 650,
    efficiency = 'Bronze',
  } = profile ?? {}
  const L = length
  const W = width
  const H = height
  // 电源后端贴住机箱背板固定，长度差异全部向机箱前方生长
  const originX = -2.14 + L / 2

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

  const ventCount = Math.max(3, Math.round(L / 0.28))

  return (
    <group position={[originX, 0.5, 0]}>
      {/* 钣金外壳：长度按额定功率对应的真实 ATX 尺寸 */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[L, H, W]} />
        <meshStandardMaterial color="#1b2228" metalness={0.44} roughness={0.46} />
      </mesh>

      {/* 顶面折边（钣金冲压件才有的高光边线） */}
      {[
        [[0, H / 2 + 0.003, W / 2 - 0.011], [L, 0.014, 0.022]],
        [[0, H / 2 + 0.003, -W / 2 + 0.011], [L, 0.014, 0.022]],
        [[L / 2 - 0.011, H / 2 + 0.003, 0], [0.022, 0.014, W]],
        [[-L / 2 + 0.011, H / 2 + 0.003, 0], [0.022, 0.014, W]],
      ].map(([pos, size], index) => (
        <mesh key={`fold-${index}`} position={pos}>
          <boxGeometry args={size} />
          <meshStandardMaterial {...MAT.steelLight} />
        </mesh>
      ))}

      {/* 顶面散热格栅 */}
      {Array.from({ length: ventCount }).map((_, index) => (
        <mesh
          key={`vent-${index}`}
          position={[
            (index - (ventCount - 1) / 2) * (L / (ventCount + 0.4)),
            H / 2 + 0.0035,
            -W * 0.17,
          ]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[0.13, W * 0.37]} />
          <meshStandardMaterial color="#06090b" metalness={0.2} roughness={0.86} />
        </mesh>
      ))}

      {/* 底部风扇（朝下进风）：120mm 或 140mm，随功率档变化 */}
      <Fan
        position={[0, -H / 2 + 0.09, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        size={fanSize}
        offset={offset + 0.42}
        spin={1.4}
        glowing={false}
      />

      {/* 风扇网罩：同心环 / 蜂窝 / 钢丝，三种真实工艺 */}
      <group position={[0, -H / 2 - 0.002, 0]} rotation={[Math.PI / 2, 0, 0]}>
        {(grille === 'rings'
          ? [0.28, 0.42, 0.56]
          : grille === 'honeycomb'
            ? [0.24, 0.38, 0.52]
            : [0.3, 0.5]
        ).map((rr, index) => (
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
        {Array.from({ length: grille === 'honeycomb' ? 16 : 10 }).map((_, index, arr) => (
          <group
            key={`spoke-${index}`}
            rotation={[0, 0, (index / arr.length) * TAU]}
          >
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

      {/* 模组接口面板：只有全模组/半模组电源才有；非模组是线材直接引出 */}
      {modular ? (
        <group position={[0, -0.02, W / 2 - 0.001]}>
          <mesh>
            <boxGeometry args={[L - 0.18, H - 0.18, 0.02]} />
            <meshStandardMaterial color="#141a1f" metalness={0.5} roughness={0.56} />
          </mesh>
          {modulePorts.slice(0, Math.max(5, Math.round(L * 5))).map((port, index) => (
            <group key={`port-${index}`} position={[port.x * (L / 1.72), port.y * (H / 0.86), 0.014]}>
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
      ) : (
        <group position={[0, -0.02, W / 2 - 0.001]}>
          {/* 非模组电源：侧面只有一个出线橡胶护套，线束直接进机箱 */}
          <mesh>
            <boxGeometry args={[L - 0.2, H - 0.2, 0.014]} />
            <meshStandardMaterial color="#1b2228" metalness={0.5} roughness={0.5} />
          </mesh>
          <mesh position={[-L * 0.22, 0.06, 0.02]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.1, 0.11, 0.06, 20]} />
            <meshStandardMaterial color="#0b0e11" metalness={0.1} roughness={0.9} />
          </mesh>
          {[0, 1, 2, 3].map((index) => (
            <mesh
              key={`bundle-${index}`}
              position={[-L * 0.15 + index * 0.06, 0.34 + index * 0.03, 0.1]}
              rotation={[0.4, 0, 0.2]}
            >
              <cylinderGeometry args={[0.026, 0.026, 0.5, 10]} />
              <meshStandardMaterial color="#0d1114" metalness={0.08} roughness={0.88} />
            </mesh>
          ))}
        </group>
      )}

      {/* 规格铭牌（真实电源侧面的贴纸，只占一块） */}
      <Sticker
        product={product}
        width={L * 0.5}
        height={H * 0.55}
        position={[-L * 0.21, 0.08, W / 2 + 0.002]}
      />
      {!product && (
        <mesh position={[-L * 0.21, 0.08, W / 2 + 0.001]}>
          <planeGeometry args={[L * 0.46, H * 0.49]} />
          <meshStandardMaterial color="#c3c8cc" metalness={0.05} roughness={0.82} />
        </mesh>
      )}
      {/* 80PLUS 等级色标 + 额定功率丝印 */}
      <mesh position={[L * 0.2, 0.22, W / 2 + 0.002]}>
        <planeGeometry args={[0.34, 0.09]} />
        <meshBasicMaterial color={badge} toneMapped={false} transparent opacity={0.85} />
      </mesh>
      <mesh position={[L * 0.2, 0.06, W / 2 + 0.002]}>
        <planeGeometry args={[0.3, 0.025]} />
        <meshBasicMaterial color="#5a646b" toneMapped={false} transparent opacity={0.9} />
      </mesh>

      {/* 电源插座与开关（背面） */}
      <group position={[L * 0.17, 0, -W / 2 - 0.001]} rotation={[0, Math.PI, 0]}>
        <mesh position={[-0.2, 0, 0]} castShadow>
          <boxGeometry args={[0.24, 0.2, 0.03]} />
          <meshStandardMaterial color="#0a0d10" metalness={0.3} roughness={0.66} />
        </mesh>
        <mesh position={[0.16, 0, 0]} castShadow>
          <boxGeometry args={[0.11, 0.13, 0.026]} />
          <meshStandardMaterial color="#151b20" metalness={0.4} roughness={0.6} />
        </mesh>
      </group>

      {/* 电源指示灯 */}
      <mesh position={[L / 2 - 0.14, H * 0.33, W / 2 + 0.003]}>
        <planeGeometry args={[0.035, 0.035]} />
        <meshBasicMaterial color={ledColor} toneMapped={false} />
      </mesh>
      {/* 功率铭牌辅助线：把额定功率与效率等级写进语义，供调试识别 */}
      <mesh visible={false} name={`psu-${power}w-${efficiency}`} />
    </group>
  )
}

/* ------------------------------------------------------------------ *
 * 玻璃侧板
 * ------------------------------------------------------------------ */
export function GlassPanel({ position = [0, 0, 0], profile }) {
  const { depth = 4.36, width = 2.1, height = 4.6 } = profile ?? {}
  const gw = depth - 0.12
  const gh = height - 0.24
  const zMax = -1.05 + width
  const ax = -2.18 + depth / 2

  return (
    <group position={[ax, height / 2, zMax - 0.02]}>
      <mesh renderOrder={20}>
        <boxGeometry args={[gw, gh, 0.028]} />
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
      <mesh position={[-gw * 0.17, gh * 0.21, 0.02]} rotation={[0, 0, 0.34]} renderOrder={21}>
        <planeGeometry args={[0.9, gh * 1.19]} />
        <meshBasicMaterial
          color="#cfe9f5"
          transparent
          opacity={0.03}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh position={[gw * 0.25, gh * 0.05, 0.02]} rotation={[0, 0, 0.34]} renderOrder={21}>
        <planeGeometry args={[0.42, gh * 1.05]} />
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
        [[0, gh / 2, 0], [gw + 0.04, 0.05, 0.05]],
        [[0, -gh / 2, 0], [gw + 0.04, 0.05, 0.05]],
        [[-gw / 2, 0, 0], [0.05, gh, 0.05]],
        [[gw / 2, 0, 0], [0.05, gh, 0.05]],
      ].map(([pos, size], index) => (
        <mesh key={index} position={pos}>
          <boxGeometry args={size} />
          <meshStandardMaterial color="#0d1216" metalness={0.8} roughness={0.4} />
        </mesh>
      ))}
      {/* 固定螺丝 */}
      {[
        [-gw / 2 + 0.12, gh / 2 - 0.12],
        [gw / 2 - 0.12, gh / 2 - 0.12],
        [-gw / 2 + 0.12, -gh / 2 + 0.12],
        [gw / 2 - 0.12, -gh / 2 + 0.12],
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
export function CaseShell({ exploding = 0, offset = 0, profile }) {
  const meshMap = useMeshTexture(6)
  const stripColor = useRgbColor(offset + 0.5, 0.9, 0.52)
  const floorColor = useRgbColor(offset + 0.5, 0.9, 0.46)

  /*
   * 机箱三围来自型号特征（全塔 / 中塔 / 紧凑型 / 迷你），
   * 但扩张方向是固定的：从「后下方」这个角向外长。
   * 这样内部装配参照系（主板托盘 z、背板 x、底板 y）完全不变，
   * 任何尺寸的机箱都不会让内部硬件悬空或穿模。
   */
  const {
    depth = 4.36,
    width = 2.1,
    height = 4.6,
    front = 'mesh',
    top = 'vent',
    color = '#1a1f24',
    colorDark = '#0d1114',
    feet = 0.09,
    psuShroud = true,
    accent = '#7ad7ff',
    pcieSlots = 4,
    isWhite = false,
  } = profile ?? {}

  const REAR_X = -2.18
  const Z_MIN = -1.05
  const frontX = REAR_X + depth
  const centerX = REAR_X + depth / 2
  const zMax = Z_MIN + width
  const cz = Z_MIN + width / 2

  const frontVents = useMemo(() => {
    const count = Math.max(8, Math.round(width / 0.125))
    const list = []
    for (let i = 0; i < count; i += 1) {
      list.push(cz - width * 0.44 + i * ((width * 0.88) / (count - 1)))
    }
    return list
  }, [width, cz])

  return (
    <group>
      {/* 底板 */}
      <mesh position={[centerX, 0.03, cz]} receiveShadow>
        <boxGeometry args={[depth, 0.06, width]} />
        <meshStandardMaterial color={colorDark} metalness={0.08} roughness={0.78} />
      </mesh>

      {/* 顶部散热网 + 顶板：向上抽离 */}
      <Shifted base={[0, 0, 0]} shift={[0, 1.7, 0]} explode={exploding}>
        {/* 中央防尘网（实板顶盖就没有网） */}
        {top === 'vent' && (
          <mesh position={[centerX, height - 0.055, cz]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[depth - 1.04, width - 0.5]} />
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
        )}
        {/* 顶板实心边框（四周） */}
        {[
          [[centerX, height - 0.04, cz + width / 2 - 0.12], [depth, 0.06, 0.24]],
          [[centerX, height - 0.04, cz - width / 2 + 0.12], [depth, 0.06, 0.24]],
          [[centerX - depth / 2 + 0.11, height - 0.04, cz], [0.22, 0.06, width]],
          [[centerX + depth / 2 - 0.11, height - 0.04, cz], [0.22, 0.06, width]],
        ].map(([pos, size], index) => (
          <mesh key={`topedge-${index}`} position={pos} castShadow>
            <boxGeometry args={size} />
            <meshStandardMaterial color={color} metalness={0.24} roughness={0.5} />
          </mesh>
        ))}
        {/* 顶盖压边 */}
        <mesh position={[centerX, height, cz]}>
          <boxGeometry args={[depth + 0.04, 0.02, width + 0.04]} />
          <meshStandardMaterial color={colorDark} metalness={0.6} roughness={0.42} />
        </mesh>
      </Shifted>

      {/* 后侧板（主板托架） */}
      <mesh position={[centerX, height / 2, Z_MIN + 0.03]} receiveShadow>
        <boxGeometry args={[depth, height, 0.05]} />
        <meshStandardMaterial color={colorDark} metalness={0.2} roughness={0.56} />
      </mesh>
      {/* 走线孔 */}
      {[
        [[-1.7, 3.1], [0.34, 0.5]],
        [[-1.7, 2.2], [0.34, 0.34]],
        [[1.6, 2.6], [0.3, 0.42]],
      ].map(([pos, size], index) => (
        <mesh key={`hole-${index}`} position={[pos[0], pos[1], Z_MIN + 0.06]}>
          <planeGeometry args={size} />
          <meshStandardMaterial color="#05080a" roughness={0.95} metalness={0.1} />
        </mesh>
      ))}

      {/* 前面板：向前抽出。样式由机箱型号决定 */}
      <Shifted base={[0, 0, 0]} shift={[1.45, 0, 0.55]} explode={exploding}>
        <mesh position={[frontX, height / 2, cz]} castShadow>
          <boxGeometry args={[0.07, height, width]} />
          <meshStandardMaterial color={colorDark} metalness={0.2} roughness={0.54} />
        </mesh>

        {/* 网孔前脸：冲孔网 + 横向加强筋 */}
        {front === 'mesh' && (
          <>
            <mesh position={[frontX - 0.036, height * 0.56, cz]} rotation={[0, -Math.PI / 2, 0]}>
              <planeGeometry args={[width - 0.16, height * 0.63]} />
              <meshStandardMaterial
                color="#1c242a"
                metalness={0.28}
                roughness={0.62}
                alphaMap={meshMap}
                transparent
                alphaTest={0.35}
                side={THREE.DoubleSide}
              />
            </mesh>
            {frontVents.map((z) => (
              <mesh key={`fv-${z}`} position={[frontX - 0.032, height * 0.56, z]}>
                <boxGeometry args={[0.02, height * 0.63, 0.012]} />
                <meshStandardMaterial color={isWhite ? '#e2e7ea' : '#2b333a'} metalness={0.5} roughness={0.52} />
              </mesh>
            ))}
          </>
        )}

        {/* 玻璃前脸：能直接看到前置进风风扇 */}
        {front === 'glass' && (
          <>
            <mesh position={[frontX - 0.018, height * 0.55, cz]} rotation={[0, -Math.PI / 2, 0]}>
              <planeGeometry args={[width - 0.12, height * 0.72]} />
              <meshPhysicalMaterial
                color="#2b3f47"
                transparent
                opacity={0.24}
                metalness={0.1}
                roughness={0.06}
                clearcoat={0.7}
                clearcoatRoughness={0.05}
              />
            </mesh>
            {/* 玻璃四周窄边框 */}
            {[
              [[frontX - 0.03, height * 0.55 + height * 0.37, cz], [0.03, 0.04, width - 0.1]],
              [[frontX - 0.03, height * 0.55 - height * 0.37, cz], [0.03, 0.04, width - 0.1]],
            ].map(([pos, size], index) => (
              <mesh key={`gf-${index}`} position={pos}>
                <boxGeometry args={size} />
                <meshStandardMaterial color={color} metalness={0.7} roughness={0.4} />
              </mesh>
            ))}
          </>
        )}

        {/* 实心铝前脸：两侧留窄进气缝，大部分是整块面板 */}
        {front === 'solid' && (
          <>
            <mesh position={[frontX - 0.022, height * 0.55, cz]}>
              <boxGeometry args={[0.03, height * 0.74, width - 0.1]} />
              <meshStandardMaterial
                color={isWhite ? '#d6dbde' : '#22282e'}
                metalness={0.38}
                roughness={0.48}
              />
            </mesh>
            {[cz - width / 2 + 0.06, cz + width / 2 - 0.06].map((z) => (
              <mesh key={`gap-${z}`} position={[frontX - 0.04, height * 0.55, z]}>
                <boxGeometry args={[0.014, height * 0.66, 0.05]} />
                <meshStandardMaterial color="#05080a" metalness={0.2} roughness={0.9} />
              </mesh>
            ))}
          </>
        )}

        {/* 竖向格栅：一排等距铝条，中间留缝 */}
        {front === 'slats' && (
          <>
            {Array.from({ length: 11 }).map((_, index) => {
              const step = (width - 0.14) / 10
              const z = cz - (width - 0.14) / 2 + index * step
              return (
                <mesh
                  key={`slat-${index}`}
                  position={[frontX - 0.045, height * 0.55, z]}
                  castShadow
                >
                  <boxGeometry args={[0.055, height * 0.72, step * 0.52]} />
                  <meshStandardMaterial
                    color={isWhite ? '#e5e9ec' : '#232a31'}
                    metalness={0.88}
                    roughness={0.3}
                  />
                </mesh>
              )
            })}
          </>
        )}

        {/* 织物网前脸：细密网面 + 无装饰条 */}
        {front === 'fabric' && (
          <>
            <mesh position={[frontX - 0.03, height * 0.55, cz]} rotation={[0, -Math.PI / 2, 0]}>
              <planeGeometry args={[width - 0.08, height * 0.78]} />
              <meshStandardMaterial
                color={isWhite ? '#e8ebe6' : '#22282c'}
                metalness={0.08}
                roughness={0.95}
              />
            </mesh>
            {/* 织物编织纹：水平细线 */}
            {Array.from({ length: 18 }).map((_, index) => (
              <mesh
                key={`weave-${index}`}
                position={[
                  frontX - 0.036,
                  height * 0.55 - height * 0.37 + index * ((height * 0.74) / 17),
                  cz,
                ]}
              >
                <boxGeometry args={[0.006, 0.006, width - 0.1]} />
                <meshStandardMaterial color={isWhite ? '#cfd5d0' : '#101518'} metalness={0.1} roughness={0.9} />
              </mesh>
            ))}
          </>
        )}

        {/* 顶部 IO */}
        <mesh position={[frontX - 0.18, height - 0.1, cz + width * 0.29]}>
          <cylinderGeometry args={[0.06, 0.06, 0.03, 16]} />
          <meshStandardMaterial color="#39444c" metalness={0.9} roughness={0.3} />
        </mesh>
        {/* 电源键 */}
        <mesh position={[frontX - 0.05, height - 0.28, cz - width * 0.3]}>
          <cylinderGeometry args={[0.12, 0.12, 0.05, 20]} />
          <meshStandardMaterial color="#1b232a" metalness={0.7} roughness={0.4} />
        </mesh>
        <mesh position={[frontX - 0.078, height - 0.28, cz - width * 0.3]} rotation={[0, -Math.PI / 2, 0]}>
          <ringGeometry args={[0.07, 0.1, 24]} />
          <meshBasicMaterial color={stripColor} toneMapped={false} />
        </mesh>
        {/* 前面板灯带：网孔与格栅款有，实心/织物款是素面 */}
        {(front === 'mesh' || front === 'slats') &&
          [cz - width / 2 + 0.09, cz + width / 2 - 0.09].map((z) => (
            <mesh key={`fs-${z}`} position={[frontX - 0.039, height / 2, z]}>
              <planeGeometry args={[0.026, height * 0.78]} />
              <meshBasicMaterial color={stripColor} toneMapped={false} />
            </mesh>
          ))}
      </Shifted>

      {/* 后面板：向后抽出 */}
      <Shifted base={[0, 0, 0]} shift={[-1.6, 0, 0]} explode={exploding}>
        <mesh position={[REAR_X, height / 2, cz]} castShadow>
          <boxGeometry args={[0.06, height, width]} />
          <meshStandardMaterial color={color} metalness={0.28} roughness={0.48} />
        </mesh>
        {/* 主板 IO 开口 */}
        <mesh position={[REAR_X + 0.04, 3.36, -0.35]}>
          <planeGeometry args={[0.5, 0.5]} />
          <meshStandardMaterial color="#05080a" roughness={0.95} metalness={0.1} />
        </mesh>
        {/* 后置风扇开孔 */}
        <mesh position={[REAR_X + 0.04, 3.06, -0.55]} rotation={[0, Math.PI / 2, 0]}>
          <circleGeometry args={[0.58, 32]} />
          <meshStandardMaterial color="#06090b" roughness={0.9} metalness={0.1} side={THREE.DoubleSide} />
        </mesh>
        {/* 电源开孔 */}
        <mesh position={[REAR_X + 0.04, 0.5, 0]}>
          <planeGeometry args={[1.7, 0.84]} />
          <meshStandardMaterial color="#05080a" roughness={0.95} metalness={0.1} />
        </mesh>
        {/* 扩展槽挡板：数量随机箱型号 */}
        {Array.from({ length: clamp(pcieSlots, 3, 8) }).map((_, index) => (
          <mesh key={`slot-${index}`} position={[REAR_X + 0.04, 2.28 - index * 0.2, -0.42]}>
            <boxGeometry args={[0.02, 0.16, 0.7]} />
            <meshStandardMaterial color="#2b343b" metalness={0.9} roughness={0.35} />
          </mesh>
        ))}
      </Shifted>

      {/* 电源仓隔板：中塔以上才有遮蔽，紧凑型是开放式 */}
      {psuShroud && (
        <group>
          <mesh position={[0.28, 1.14, cz]} receiveShadow>
            <boxGeometry args={[depth - 0.66, 0.04, width - 0.08]} />
            <meshStandardMaterial color={colorDark} metalness={0.06} roughness={0.82} />
          </mesh>
          {/* 隔板铭牌 */}
          <mesh position={[0.28, 1.13, cz + width / 2 - 0.07]}>
            <planeGeometry args={[1.1, 0.014]} />
            <meshBasicMaterial color={floorColor} toneMapped={false} transparent opacity={0.85} />
          </mesh>
          {/* 显卡支架 */}
          <mesh position={[0.5, 1.6, -0.4]}>
            <boxGeometry args={[0.06, 0.9, 0.06]} />
            <meshStandardMaterial color="#232b32" metalness={0.85} roughness={0.4} />
          </mesh>
        </group>
      )}

      {/* 底部脚垫：高度随型号（静音垫脚 vs 矮脚） */}
      {[
        [centerX - depth / 2 + 0.28, cz - width / 2 + 0.2],
        [centerX + depth / 2 - 0.28, cz - width / 2 + 0.2],
        [centerX - depth / 2 + 0.28, cz + width / 2 - 0.2],
        [centerX + depth / 2 - 0.28, cz + width / 2 - 0.2],
      ].map(([x, z], index) => (
        <mesh key={`foot-${index}`} position={[x, -feet / 2, z]}>
          <cylinderGeometry args={[0.13, 0.15, feet, 16]} />
          <meshStandardMaterial color="#080b0d" metalness={0.1} roughness={0.9} />
        </mesh>
      ))}

      {/* 底部灯带（照亮桌面） */}
      <mesh position={[centerX + 0.4, 0.02, cz + width * 0.33]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[depth - 1.16, 0.06]} />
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
export function FrontFans({ offset = 0, count = 3, profile }) {
  const { depth = 4.36, width = 2.1, height = 4.6 } = profile ?? {}
  const frontX = -2.18 + depth
  const cz = -1.05 + width / 2
  const startY = 1.72 + (height - 4.6) * 0.4

  return (
    <group position={[frontX - 0.36, 0, cz]}>
      {Array.from({ length: count }).map((_, index) => (
        <Fan
          key={`ff-${index}`}
          position={[0, startY + index * 1.12, 0]}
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
export function RearFan({ offset = 0, profile }) {
  const { depth = 4.36, width = 2.1 } = profile ?? {}
  const rearX = -2.18 + depth
  const cz = -1.05 + width / 2

  return (
    <Fan
      position={[rearX - depth + 0.12, 3.06, cz - width / 2 + 0.5]}
      rotation={[0, -Math.PI / 2, 0]}
      size={1.12}
      offset={offset + 0.5}
      spin={2.2}
    />
  )
}
