import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { hardwareIndex } from '../../data/hardwareCatalog'
import { imageFor } from '../../data/hardwareImages'
import {
  AirCooler,
  AioCooler,
  CaseShell,
  Cpu,
  EmptySlot,
  FrontFans,
  GlassPanel,
  Gpu,
  Hdd,
  InvalidHalo,
  M2Ssd,
  Motherboard,
  Psu,
  Ram,
  RearFan,
  Shifted,
  rgbState,
} from './parts'

/* 环境反射：让玻璃和金属有真实高光 */
function StudioEnvironment() {
  const gl = useThree((state) => state.gl)
  const scene = useThree((state) => state.scene)

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl)
    const room = new RoomEnvironment()
    const target = pmrem.fromScene(room, 0.03)
    scene.environment = target.texture
    // 环境反射要够强才能看出金属材质，但金属 metalness 已压到 0.2 左右，不会整片反白
    scene.environmentIntensity = 0.55
    return () => {
      target.dispose()
      pmrem.dispose()
      scene.environment = null
    }
  }, [gl, scene])

  return null
}

/* 灯效驱动 + 机箱内部氛围光 */
function RgbDriver({ simulating }) {
  const innerLight = useRef(null)
  const color = useMemo(() => new THREE.Color(), [])

  useFrame((_, delta) => {
    if (rgbState.enabled) {
      rgbState.hue = (rgbState.hue + delta * rgbState.speed) % 1
    }
    rgbState.brightness += ((simulating ? 1.2 : 1) - rgbState.brightness) * 0.06

    if (innerLight.current) {
      // 氛围灯只做「补色」，不能盖过材质本色：饱和度和强度都要压下来
      color.setHSL(rgbState.hue, 0.62, 0.52)
      innerLight.current.color.copy(color)
      innerLight.current.intensity = simulating ? 9 : 6
    }
  })

  return (
    <>
      <pointLight
        ref={innerLight}
        position={[0.1, 2.7, 0.25]}
        intensity={3.6}
        distance={7}
        decay={2}
      />
      {/* 机箱内部的中性补光：让硬件的真实颜色和结构能被看清，而不是一片黑或一片紫 */}
      <pointLight position={[0.05, 3.5, 0.55]} intensity={7.2} distance={6} decay={2} color="#ffffff" />
      <pointLight position={[0, 1.5, 0.7]} intensity={5.2} distance={4.8} decay={2} color="#e6f2ff" />
      <pointLight position={[-0.9, 2.2, 0.5]} intensity={3.8} distance={3.8} decay={2} color="#fff2e0" />
      <pointLight position={[-1.3, 1.5, 0.5]} intensity={1.6} distance={4} color="#63d7cf" />
      <pointLight position={[1.2, 3.6, 0.6]} intensity={1.4} distance={4} color="#ffd9b0" />
    </>
  )
}

/* 写实布光 */
function StudioLights({ simulating }) {
  return (
    <>
      <ambientLight intensity={0.46} />
      <hemisphereLight color="#cfe6ee" groundColor="#0a1015" intensity={0.5} />
      <directionalLight
        castShadow
        position={[7.5, 10.5, 8]}
        intensity={1.7}
        color="#fff3e0"
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
        shadow-bias={-0.0008}
      />
      <directionalLight position={[-9, 6, -7]} intensity={1.25} color="#86dcff" />
      <directionalLight position={[2, 3, -9]} intensity={0.9} color="#ffd9a8" />
      <spotLight
        position={[1, 9.5, 5]}
        angle={0.68}
        penumbra={1}
        intensity={simulating ? 14 : 9}
        distance={30}
        color="#ffffff"
      />
      <pointLight position={[-4.5, 1.6, 3.4]} intensity={10} distance={12} color="#4fd7d0" />
      <pointLight position={[4.5, 3.4, -2.6]} intensity={7} distance={11} color="#f2b45d" />
    </>
  )
}

/* 桌面 */
function Desk() {
  return (
    <group>
      <mesh position={[0.6, -0.075, 0.4]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[24, 18]} />
        <meshStandardMaterial color="#0b1013" metalness={0.42} roughness={0.52} />
      </mesh>
      <gridHelper
        args={[24, 48, '#1d3238', '#121c22']}
        position={[0.6, -0.07, 0.4]}
      />
    </group>
  )
}

/* 外设：显示器 / 键盘 / 鼠标 / 音箱 */
function Peripherals({ selection }) {
  const screenGlow = useMemo(() => new THREE.Color('#0e2833'), [])

  return (
    <group>
      {selection.Monitor && (
        <group position={[4.7, 1.62, 0.1]} rotation={[0, -0.28, 0]}>
          {/* 屏体 */}
          <mesh castShadow>
            <boxGeometry args={[2.7, 1.56, 0.07]} />
            <meshStandardMaterial color="#0a0e11" metalness={0.72} roughness={0.34} />
          </mesh>
          <mesh position={[0, 0, 0.038]}>
            <planeGeometry args={[2.58, 1.44]} />
            <meshBasicMaterial color={screenGlow} toneMapped={false} />
          </mesh>
          {/* 屏幕内容条 */}
          {[0.4, 0.15, -0.1, -0.35].map((y, index) => (
            <mesh key={index} position={[-0.5 + index * 0.12, y, 0.04]}>
              <planeGeometry args={[0.9 - index * 0.16, 0.05]} />
              <meshBasicMaterial
                color={index % 2 === 0 ? '#2f7f8e' : '#1d4f5c'}
                toneMapped={false}
                transparent
                opacity={0.8}
              />
            </mesh>
          ))}
          {/* 支架 */}
          <mesh position={[0, -1.02, -0.06]}>
            <boxGeometry args={[0.12, 0.52, 0.1]} />
            <meshStandardMaterial color="#1a2228" metalness={0.85} roughness={0.3} />
          </mesh>
          <mesh position={[0, -1.3, -0.02]}>
            <boxGeometry args={[0.86, 0.05, 0.5]} />
            <meshStandardMaterial color="#151c21" metalness={0.8} roughness={0.36} />
          </mesh>
        </group>
      )}

      {selection.Keyboard && (
        <group position={[4.3, 0.035, 2.3]} rotation={[0, -0.16, 0]}>
          <mesh castShadow>
            <boxGeometry args={[1.9, 0.06, 0.56]} />
            <meshStandardMaterial color="#12181d" metalness={0.55} roughness={0.5} />
          </mesh>
          {Array.from({ length: 5 }).map((_, row) =>
            Array.from({ length: 15 }).map((__, col) => (
              <mesh
                key={`${row}-${col}`}
                position={[-0.84 + col * 0.12, 0.038, -0.2 + row * 0.1]}
              >
                <boxGeometry args={[0.1, 0.022, 0.086]} />
                <meshStandardMaterial color="#1e262c" metalness={0.3} roughness={0.62} />
              </mesh>
            )),
          )}
          <mesh position={[0, 0.04, -0.24]}>
            <planeGeometry args={[1.7, 0.012]} />
            <meshBasicMaterial color="#3f8fa0" toneMapped={false} transparent opacity={0.55} />
          </mesh>
        </group>
      )}

      {selection.Mouse && (
        <group position={[5.9, 0.09, 2.15]} rotation={[0, -0.2, 0]}>
          <mesh castShadow scale={[1, 0.62, 1.5]}>
            <sphereGeometry args={[0.16, 24, 18]} />
            <meshStandardMaterial color="#141b20" metalness={0.55} roughness={0.44} />
          </mesh>
          <mesh position={[0, 0.09, -0.05]}>
            <boxGeometry args={[0.035, 0.02, 0.12]} />
            <meshStandardMaterial color="#39454d" metalness={0.8} roughness={0.3} />
          </mesh>
        </group>
      )}

      {selection.Speaker && (
        <group>
          {[-1, 1].map((side) => (
            <group key={side} position={[4.2 + side * 1.75, 0.62, -1.35]} rotation={[0, side * 0.16, 0]}>
              <mesh castShadow>
                <boxGeometry args={[0.5, 1.24, 0.52]} />
                <meshStandardMaterial color="#141a1f" metalness={0.4} roughness={0.62} />
              </mesh>
              <mesh position={[0, 0.3, 0.265]}>
                <circleGeometry args={[0.14, 28]} />
                <meshStandardMaterial color="#070a0c" metalness={0.5} roughness={0.6} />
              </mesh>
              <mesh position={[0, -0.26, 0.265]}>
                <circleGeometry args={[0.185, 28]} />
                <meshStandardMaterial color="#070a0c" metalness={0.5} roughness={0.6} />
              </mesh>
              <mesh position={[0, 0.3, 0.267]}>
                <ringGeometry args={[0.14, 0.17, 28]} />
                <meshBasicMaterial color="#2f6f7c" toneMapped={false} transparent opacity={0.6} />
              </mesh>
            </group>
          ))}
        </group>
      )}
    </group>
  )
}

/* ------------------------------------------------------------------ *
 * 整机
 * ------------------------------------------------------------------ */
export function PcBuild({
  pcSelection = {},
  dragType,
  invalidType,
  simulating,
  report,
  explode = 0,
  trailing = null,
}) {
  const has = (type) => Boolean(pcSelection[type])
  const invalid = (type) => invalidType === type

  const coolerItem = useMemo(
    () => (pcSelection.Cooler ? hardwareIndex.pc.get(pcSelection.Cooler) : null),
    [pcSelection.Cooler],
  )
  const isAio = useMemo(() => {
    if (!coolerItem) return false
    const text = `${coolerItem.name} ${coolerItem.spec}`
    return /水冷|一体|AIO|LC|Kraken|Frozen/i.test(text)
  }, [coolerItem])

  const radiatorWidth = useMemo(() => {
    if (!coolerItem) return 2.9
    const match = `${coolerItem.name} ${coolerItem.spec}`.match(/(240|280|360|420)/)
    if (!match) return 2.9
    const size = Number(match[1])
    return size >= 360 ? 3.4 : 2.7
  }, [coolerItem])

  const gpuLength = useMemo(() => {
    if (!pcSelection.GPU) return 2.95
    const item = hardwareIndex.pc.get(pcSelection.GPU)
    const text = `${item?.name ?? ''} ${item?.spec ?? ''}`
    if (/4090|4080|7900|5090|5080/i.test(text)) return 3.4
    if (/4060|3060|7600|1650/i.test(text)) return 2.4
    return 2.95
  }, [pcSelection.GPU])

  return (
    <group>
      <StudioEnvironment />
      <StudioLights simulating={simulating} />
      <Desk />
      <RgbDriver simulating={simulating} />

      {/* ---------- 机箱结构 ---------- */}
      <Shifted base={[0, 0, 0]} shift={[0, 0, 0]} explode={explode}>
        <CaseShell offset={0} />
      </Shifted>

      {/* 玻璃侧板：拆解时向观察者方向拉开 */}
      <Shifted base={[0.02, 2.3, 1.03]} shift={[-2.05, 0.35, 1.35]} explode={explode}>
        <GlassPanel />
      </Shifted>

      {/* 前置进风风扇：向前抽出 */}
      <Shifted base={[0, 0, 0]} shift={[1.5, 0, 0]} explode={explode}>
        <FrontFans offset={0} count={3} />
      </Shifted>

      {/* ---------- 主板层 ---------- */}
      <Shifted base={[-0.45, 2.7, -1.0]} shift={[0, 0, 0.35]} explode={explode}>
        <Motherboard offset={0} image={imageFor(pcSelection.Motherboard)} />
        {!has('CPU') && (
          <EmptySlot position={[-0.54, 0.42, 0.1]} size={[0.44, 0.44, 0.1]} color="#f2b45d" />
        )}
        {has('CPU') && <Cpu position={[-0.54, 0.42, 0.075]} />}
        {!has('Memory') && (
          <EmptySlot position={[0.7, 0.42, 0.14]} size={[0.5, 1.36, 0.1]} color="#7ba7ff" />
        )}
        {!has('SSD') && (
          <EmptySlot position={[0.28, -1.08, 0.09]} size={[1.1, 0.12, 0.06]} color="#61d0ff" />
        )}
        {has('SSD') && <M2Ssd offset={0} image={imageFor(pcSelection.SSD)} />}
        {invalid('CPU') && <InvalidHalo position={[-0.54, 0.42, 0.1]} size={[0.5, 0.5, 0.16]} />}
        {invalid('Memory') && <InvalidHalo position={[0.7, 0.42, 0.1]} size={[0.6, 1.4, 0.2]} />}
      </Shifted>

      {/* 内存 */}
      {has('Memory') && (
        <Shifted base={[0, 0, 0]} shift={[0, 0.12, 0.95]} explode={explode}>
          <Ram sticks={4} offset={0} image={imageFor(pcSelection.Memory)} />
        </Shifted>
      )}

      {/* 散热器 */}
      {has('Cooler') && (
        <Shifted base={[0, 0, 0]} shift={[0, 0.35, 1.75]} explode={explode}>
          {isAio ? (
            <AioCooler radiatorWidth={radiatorWidth} offset={0} />
          ) : (
            <AirCooler position={[-0.99, 3.62, -0.72]} heatPipes={6} offset={0} />
          )}
        </Shifted>
      )}
      {!has('Cooler') && (
        <EmptySlot position={[-0.99, 3.75, -0.5]} size={[1.0, 1.1, 0.9]} color="#8fe4da" />
      )}

      {/* 显卡 */}
      {has('GPU') ? (
        <Shifted base={[0, 0, 0]} shift={[0, -0.15, 1.3]} explode={explode}>
          <Gpu length={gpuLength} offset={0} image={imageFor(pcSelection.GPU)} />
        </Shifted>
      ) : (
        <EmptySlot position={[-0.6, 2.14, -0.42]} size={[2.8, 0.56, 1.1]} color="#b7db78" />
      )}
      {invalid('GPU') && <InvalidHalo position={[-0.6, 2.14, -0.42]} size={[2.9, 0.6, 1.15]} />}

      {/* 机械硬盘 */}
      {has('HDD') ? (
        <Shifted base={[0, 0, 0]} shift={[0.7, 0.05, 0.9]} explode={explode}>
          <Hdd offset={0} image={imageFor(pcSelection.HDD)} />
        </Shifted>
      ) : (
        <EmptySlot position={[1.35, 0.44, 0]} size={[1.4, 0.28, 1.0]} color="#8294a2" />
      )}

      {/* 电源 */}
      {has('PSU') ? (
        <Shifted base={[0, 0, 0]} shift={[-1.5, -0.05, 0]} explode={explode}>
          <Psu offset={0} image={imageFor(pcSelection.PSU)} />
        </Shifted>
      ) : (
        <EmptySlot position={[-1.28, 0.5, 0]} size={[1.7, 0.86, 1.6]} color="#f08a5d" />
      )}
      {invalid('PSU') && <InvalidHalo position={[-1.28, 0.5, 0]} size={[1.72, 0.88, 1.62]} />}

      {/* 后置排风 */}
      <Shifted base={[0, 0, 0]} shift={[-1.35, 0, 0]} explode={explode}>
        <RearFan offset={0} />
      </Shifted>

      {trailing}

      {/* 外设 */}
      <Peripherals selection={pcSelection} />
    </group>
  )
}

export default PcBuild
