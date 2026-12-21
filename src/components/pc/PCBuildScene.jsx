import {boardLayout} from './boardLayout'
import InstalledBoard from './InstalledBoard'
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { hardwareIndex } from '../../data/hardwareCatalog'
import {Harness} from './Detail'
import {
  AirCooler,
  AioCooler,
  CaseShell,
  Cpu,
  FrontFans,
  GlassPanel,
  Gpu,
  Hdd,
  InvalidHalo,
  M2Ssd,
  Psu,
  Ram,
  RearFan,
  SataSsd,
  Shifted,
  rgbState,
} from './parts'
import { buildRig } from './silhouette'

/* 环境反射：让玻璃和金属有真实高光 */
export function StudioEnvironment({strength=.55}) {
  const gl = useThree((state) => state.gl)
  const scene = useThree((state) => state.scene)

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl)
    const room = new RoomEnvironment()
    const target = pmrem.fromScene(room, 0.03)
    scene.environment = target.texture
    // 环境反射要够强才能看出金属材质，但金属 metalness 已压到 0.2 左右，不会整片反白
    scene.environmentIntensity = strength
    room.dispose()
    return () => {
      target.dispose()
      pmrem.dispose()
      scene.environment = null
    }
  }, [gl, scene,strength])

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
      innerLight.current.intensity = rgbState.enabled ? (simulating ? 2.2 : 1) : 0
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
      <pointLight position={[0.05, 3.5, 0.55]} intensity={1.48} distance={5.6} decay={2} color="#ffffff" />
      <pointLight position={[0, 1.5, 0.7]} intensity={1.2} distance={4.6} decay={2} color="#e6f2ff" />
      <pointLight position={[-0.9, 2.2, 0.5]} intensity={1.1} distance={3.8} decay={2} color="#cdd9ee" />
    </>
  )
}

/* 写实布光 */
function StudioLights({ simulating }) {
  return (
    <>
      <pointLight position={[1.54,3.78,.13]} color="#a5ddff" intensity={2.8} distance={4.1} />
      <ambientLight intensity={0.19} />
      <hemisphereLight color="#cfe6ee" groundColor="#0a1015" intensity={0.38} />
      <directionalLight
        castShadow
        position={[-3, 5, 9]}
        intensity={2.65}
        color="#edf5ff"
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
        shadow-bias={-0.00015} shadow-normalBias={.006}
      />
      <directionalLight position={[-9, 6, -7]} intensity={1.25} color="#d8e8ff" />
      <directionalLight position={[2, 3, -9]} intensity={0.9} color="#ffd9a8" />
      <spotLight
        position={[1, 9.5, 5]}
        angle={0.68}
        penumbra={1}
        intensity={simulating ? 14 : 9}
        distance={30}
        color="#ffffff"
      />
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

/* 外设：显示器 / 键盘 / 鼠标 / 音箱（尺寸随型号规格变化） */
function Peripherals({ selection, rig }) {
  const screenGlow = useMemo(() => new THREE.Color('#0e2833'), [])
  const mon = rig?.Monitor
  const scrW = mon?.width ?? 2.7
  const scrH = scrW / (mon?.ratio ?? 1.78)
  const kb = rig?.Keyboard
  const ms = rig?.Mouse
  const spk = rig?.Speaker

  return (
    <group>
      {selection.Monitor && (
        <group position={[4.7, 1.62, 0.1]} rotation={[0, -0.28, 0]}>
          {/* 屏体 */}
          <mesh castShadow>
            <boxGeometry args={[scrW, scrH, 0.07]} />
            <meshStandardMaterial color="#0a0e11" metalness={0.72} roughness={0.34} />
          </mesh>
          <mesh position={[0, 0, 0.038]}>
            <planeGeometry args={[scrW * 0.955, scrH * 0.92]} />
            <meshBasicMaterial color={screenGlow} toneMapped={false} />
          </mesh>
          {/* 屏幕内容条：条数与高刷型号对应，看起来更"在跑东西" */}
          {Array.from({ length: Math.min(6, Math.round((mon?.refresh ?? 60) / 30)) }).map((_, index) => (
            <mesh key={index} position={[-scrW * 0.18 + index * 0.12, scrH * 0.26 - index * scrH * 0.16, 0.04]}>
              <planeGeometry args={[scrW * 0.33 - index * 0.14, scrH * 0.032]} />
              <meshBasicMaterial
                color={index % 2 === 0 ? '#2f7f8e' : '#1d4f5c'}
                toneMapped={false}
                transparent
                opacity={0.8}
              />
            </mesh>
          ))}
          {/* 带鱼屏两侧的面板边框更窄，这里用描边区分 */}
          {mon?.isUltra && (
            <mesh position={[0, 0, 0.041]}>
              <planeGeometry args={[scrW * 0.99, scrH * 0.03]} />
              <meshBasicMaterial color="#2a6a78" toneMapped={false} transparent opacity={0.5} />
            </mesh>
          )}
          {/* 支架 */}
          <mesh position={[0, -scrH / 2 - 0.24, -0.06]}>
            <boxGeometry args={[0.12, 0.52, 0.1]} />
            <meshStandardMaterial color="#1a2228" metalness={0.85} roughness={0.3} />
          </mesh>
          <mesh position={[0, -scrH / 2 - 0.52, -0.02]}>
            <boxGeometry args={[0.86, 0.05, 0.5]} />
            <meshStandardMaterial color="#151c21" metalness={0.8} roughness={0.36} />
          </mesh>
        </group>
      )}

      {selection.Keyboard && (
        <group position={[4.3, 0.035, 2.3]} rotation={[0, -0.16, 0]}>
          <mesh castShadow>
            <boxGeometry args={[kb?.compact ? 1.42 : 1.9, 0.06, 0.56]} />
            <meshStandardMaterial color="#12181d" metalness={0.55} roughness={0.5} />
          </mesh>
          {Array.from({ length: kb?.rows ?? 5 }).map((_, row) =>
            Array.from({ length: kb?.compact ? 12 : 15 }).map((__, col) => (
              <mesh
                key={`${row}-${col}`}
                position={[
                  -(kb?.compact ? 0.6 : 0.84) + col * (kb?.compact ? 0.11 : 0.12),
                  0.038,
                  -0.2 + row * 0.1,
                ]}
              >
                <boxGeometry args={[0.1, 0.022, 0.086]} />
                <meshStandardMaterial color="#1e262c" metalness={0.3} roughness={0.62} />
              </mesh>
            )),
          )}
          <mesh position={[0, 0.04, -0.24]}>
            <planeGeometry args={[kb?.compact ? 1.24 : 1.7, 0.012]} />
            <meshBasicMaterial color={kb?.accent ?? '#3f8fa0'} toneMapped={false} transparent opacity={0.55} />
          </mesh>
        </group>
      )}

      {selection.Mouse && (
        <group position={[5.9, 0.09, 2.15]} rotation={[0, -0.2, 0]}>
          <mesh castShadow scale={ms?.shape === 'slim' ? [1, 0.42, 1.5] : ms?.shape === 'ergo' ? [1.08, 0.62, 1.52] : [1, 0.62, 1.5]}>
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
                <circleGeometry args={[spk?.subwoofer ? 0.21 : 0.185, 28]} />
                <meshStandardMaterial color="#070a0c" metalness={0.5} roughness={0.6} />
              </mesh>
              <mesh position={[0, 0.3, 0.267]}>
                <ringGeometry args={[0.14, 0.17, 28]} />
                <meshBasicMaterial color="#2f6f7c" toneMapped={false} transparent opacity={0.6} />
              </mesh>
            </group>
          ))}
          {/* 低音炮：2.1 / 5.1 系统才有 */}
          {spk?.subwoofer && (
            <group position={[4.2, 0.28, -0.55]}>
              <mesh castShadow>
                <boxGeometry args={[0.62, 0.56, 0.62]} />
                <meshStandardMaterial color="#12181c" metalness={0.35} roughness={0.7} />
              </mesh>
              <mesh position={[0, 0, 0.315]}>
                <circleGeometry args={[0.2, 28]} />
                <meshStandardMaterial color="#06090b" metalness={0.5} roughness={0.62} />
              </mesh>
            </group>
          )}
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
  invalidType,
  simulating,
  report,
  glass,
  explode = 0,
  trailing = null,
}) {
  const has = (type) => Boolean(pcSelection[type])
  const invalid = (type) => invalidType === type


  /*
   * 每个已选型号解析出一组几何特征（卡长、板型、机箱三围、马甲高度……），
   * 部件不再共用硬编码常量，而是渲染自己的那一份。
   */
  const rig = useMemo(
    () => buildRig(pcSelection, hardwareIndex.pc),
    [pcSelection],
  )

  const layout = useMemo(()=>boardLayout(rig.Motherboard,rig.GPU),[rig])
  const [cx,cy]=layout.at(layout.cpu), [rx,ry]=layout.at(layout.ram), [gx,gy,gz]=layout.gpuCenter
  const isAio = rig.Cooler?.isAio ?? false
  const gpuName = hardwareIndex.pc.get(pcSelection.GPU)?.name ?? "GPU"
  const plate = gpuName.match(/(?:RTX|GTX|RX|ARC)\s*\w+(?:\s+(?:Ti|SUPER|XTX|XT))?/i)?.[0] ?? gpuName

  return (
    <group>
      <StudioEnvironment strength={.54} />
      <StudioLights simulating={simulating} />
      <Desk />
      <RgbDriver simulating={simulating} />

      {/* ---------- 机箱结构（三围由型号决定） ---------- */}
      <Shifted base={[0, 0, 0]} shift={[0, 0, 0]} explode={explode}>
        <CaseShell board={rig.Motherboard} offset={0} profile={rig.Case} />
      </Shifted>

      {glass && explode===0 && <GlassPanel profile={rig.Case}/>}

      {/* 前置进风风扇：向前抽出 */}
      <Shifted base={[0, 0, 0]} shift={[1.5, 0, 0]} explode={explode}>
        <FrontFans offset={0} count={3} profile={rig.Case} />
      </Shifted>

      {/* ---------- 主板层 ---------- */}
      <Shifted base={[0,0,0]} shift={[0, 0, 0.35]} explode={explode}>
        {["Motherboard","CPU","GPU","Memory","SSD","Cooler"].some(has) && <InstalledBoard layout={layout} model={hardwareIndex.pc.get(pcSelection.Motherboard)?.name} /> }
        {has('CPU') && <Cpu position={layout.at(layout.cpu,.068)} profile={rig.CPU} />}
        {has("SSD") && rig.SSD?.isM2!==false && <M2Ssd profile={rig.SSD} position={layout.at(layout.drive,.062)}/>}
        {invalid('CPU') && <InvalidHalo position={layout.at(layout.cpu,.1)} size={[0.5, 0.5, 0.16]} />}
        {invalid('Memory') && <InvalidHalo position={[rx+.18,ry,-.78]} size={[0.6, 1.4, 0.2]} />}
      </Shifted>

      {has("SSD") && rig.SSD?.isM2===false && <Shifted shift={[.8,.1,1.3]} explode={explode}><SataSsd profile={rig.SSD}/></Shifted>}
      {has("PSU") && explode===0 && <Harness rig={rig} selection={pcSelection}/>}
      {/* 内存：插几条由套装规格决定（单条 / 双条隔槽 / 四条全插） */}
      {has('Memory') && (
        <Shifted base={[rx-.05,ry-3.12,0]} shift={[0, 0.12, 0.95]} explode={explode}>
          <Ram offset={0} profile={layout.n===2?{...rig.Memory,slots:rig.Memory.slots.slice(0,2).map((_,i)=>i)}:rig.Memory} />
        </Shifted>
      )}

      {/* 散热器：下压式 / 单塔 / 双塔 / 一体水冷，四种结构 */}
      {has('Cooler') && (
        <Shifted base={[cx+.99,cy-(isAio?3.16:3.12),0]} shift={[0, 0.35, 1.75]} explode={explode}>
          {isAio ? (
            <AioCooler
              profile={rig.Cooler}
              offset={0}
              caseHeight={rig.Case?.height ?? 4.6}
            />
          ) : (
            <group position={[-.99,3.12,-.78]} rotation={[Math.PI/2,Math.PI/2,0]}>
              <AirCooler position={[0,.52,0]} profile={rig.Cooler} offset={0}/>
            </group>
          )}
        </Shifted>
      )}

      {/* 显卡：卡长 / 槽厚 / 风扇数 / 造型全部来自型号 */}
      {has('GPU') ? (
        <Shifted base={[gx+.6,gy-2.16,gz+.42]} shift={[0, -0.15, 1.3]} explode={explode}>
          <Gpu offset={0} model={plate} profile={rig.GPU} />
        </Shifted>
      ) : null}
      {invalid('GPU') && <InvalidHalo position={layout.gpuCenter} size={[2.9, 0.6, 1.15]} />}

      {/* 机械硬盘 */}
      {has('HDD') ? (
        <Shifted base={[0, 0, 0]} shift={[.4,.15,1.18]} explode={explode}>
          <Hdd offset={0} profile={rig.HDD} />
        </Shifted>
      ) : null}

      {/* 电源：长度 / 模组化 / 网罩工艺来自型号 */}
      {has('PSU') ? (
        <Shifted base={[0, 0, 0]} shift={[-.78,.11,.82]} explode={explode}>
          <Psu offset={0} profile={rig.PSU} />
        </Shifted>
      ) : null}
      {invalid('PSU') && <InvalidHalo position={[-1.28, 0.5, 0]} size={[1.72, 0.88, 1.62]} />}

      {/* 后置排风 */}
      <Shifted base={[0, 0, 0]} shift={[-1.35, 0, 0]} explode={explode}>
        <RearFan offset={0} profile={rig.Case} />
      </Shifted>

      {trailing}

      {/* 外设 */}
      <Peripherals selection={pcSelection} rig={rig} />
    </group>
  )
}

export default PcBuild
