import { OrbitControls } from '@react-three/drei/core/OrbitControls.js'
import { CpuLesson, CpuControls } from './CpuLesson'
import { cpuStep, startCpu } from './cpu'
import { StudioEnvironment } from '../pc/PCBuildScene'
import MemoryLesson from './MemoryLesson'
import { advance, initial, slots, slotX, slotZ } from './memory'
import { useReducer, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import * as T from 'three'
import {
  ArrowRight,
  Map,
  LocateFixed,
  X,
  ChevronUp,
  ChevronLeft,
  ChevronDown,
  ChevronRight,
} from 'lucide-react'
import { Cpu, CaseShell, Motherboard, RearFan } from '../pc/parts'
import { buildRoom, walkable } from './roomV2'
import './classroom.css'

const courses = [
  ['组装与维修', '装机工位 · 故障诊断 · 性能仿真'],
  ['网络拓扑', '交换机与路由器 · 网络布线'],
  ['数据工程', '计算集群 · 数据处理与可视化'],
  ['网络安全', '隔离实验环境 · 日志分析'],
]
function LooseMemory({ fitted }) {
  return (fitted ? [1.67] : [1.67, 1.74]).map((x, i) => (
    <group key={i} position={[x, 0.808, 3.416]}>
      <mesh castShadow>
        <boxGeometry args={[0.034, 0.002, 0.14]} />
        <meshStandardMaterial color={i ? '#136348' : '#203d62'} />
      </mesh>
      <mesh position={[0.016, 0.001, 0]}>
        <boxGeometry args={[0.003, 0.001, 0.137]} />
        <meshStandardMaterial color="#dfb853" metalness={0.72} />
      </mesh>
      {Array.from({ length: 8 }, (_, k) => (
        <mesh key={k} position={[0, 0.002, -0.056 + k * 0.016]}>
          <boxGeometry args={[0.019, 0.002, 0.013]} />
          <meshStandardMaterial color="#13171b" />
        </mesh>
      ))}
    </group>
  ))
}
function Interior({ lesson, open, installed, fitted }) {
  const room = useMemo(() => buildRoom(), [])
  const campus = useLoader(T.TextureLoader, '/campus.png')
  campus.colorSpace = T.SRGBColorSpace
  useEffect(() => {
    room.children.forEach((m) => {
      if (m.name === 'bench-shadow') m.visible = !lesson
    })
  }, [room, lesson])
  useEffect(
    () => () =>
      room.children.forEach((m) => {
        m.geometry.dispose()
        m.material.map?.dispose()
        m.material.dispose()
        m.dispose?.()
      }),
    [room],
  )
  return (
    <>
      <primitive object={room} />
      {!lesson && <LooseMemory fitted={fitted} />}
      <StudioEnvironment strength={0.38} />
      <mesh position={[-6, 1.45, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[36, 12]} />
        <meshBasicMaterial map={campus} toneMapped={false} />
      </mesh>
      <hemisphereLight args={['#fffaf5', '#dae1f0', 1.16]} />
      <directionalLight position={[2, 3, 4]} intensity={0.65} />
      <directionalLight
        position={[-9, 3.62, -2.6]}
        color="#fff1d6"
        intensity={4.05}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-normalBias={0.004}
        shadow-bias={-0.00015}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
      />
      <pointLight position={[1.3, 1.38, 3.47]} intensity={0.54} distance={1.1} />
      <group visible={!lesson} position={[1.19, 0.812, 3.079]} rotation={[0, -0.315, 0]} scale={0.11}>
        <CaseShell profile={{ color: '#313339', colorDark: '#24262a' }} />
        <RearFan />
      </group>
      <group position={[1.25, 0.815, 3.405]} rotation={[-Math.PI / 2, 0, 0]} scale={0.11}>
        <Motherboard glowing={false} open={open} />
        {installed && <Cpu position={[-0.54, 0.42, 0.082]} />}
      </group>
    </>
  )
}

function Walk({ control, practice }) {
  const { camera, gl, invalidate, size } = useThree()
  useEffect(() => {
    const canvas = gl.domElement,
      keys = control.current.keys
    let drag
    function reset() {
      if (size.width < size.height) {
        camera.position.set(1.26, 1.51, 4.77)
        camera.lookAt(1.31, 1.1, 3.23)
        invalidate()
        return
      }
      camera.position.set(0.91, 1.41, 4.57)
      camera.rotation.set(-0.19, -0.058, 0, 'YXZ')
      invalidate()
    }
    camera.fov = practice ? 62 : 59
    camera.updateProjectionMatrix()
    reset()
    if (practice === 'review') {
      const h = Math.max(0.263, (0.32 * size.height) / size.width)
      camera.position.set(1.25 + h * 0.79, 0.826 + h * 0.72, 3.4 + h * 0.55)
      camera.lookAt(1.25, 0.819, 3.4)
      invalidate()
      return
    }
    if (practice === 'cpu') {
      const h = Math.max(0.218, (0.35 * size.height) / size.width)
      camera.position.set(1.326, 0.825 + h, 3.359 + h * 0.085)
      camera.lookAt(1.326, 0.825, 3.359)
      invalidate()
      return
    }
    if (practice === 'memory') {
      const height = Math.max(0.264, (0.32 * size.height) / size.width)
      camera.position.set(1.391, 0.825 + height, 3.359 + height * 0.065)
      camera.lookAt(1.391, 0.825, 3.359)
      invalidate()
      return
    }
    if (practice) {
      const scale = Math.max(1, (1.4 * size.height) / size.width)
      camera.position.set(1.52, 0.845 + 0.715 * scale, 3.35 + 0.47 * scale)
      camera.lookAt(1.52, 0.845, 3.35)
      invalidate()
      return
    }
    control.current.reset = reset
    control.current.invalidate = invalidate
    const down = (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return
      keys.add(e.code)
      invalidate()
    }
    const up = (e) => keys.delete(e.code)
    const clear = () => {
      keys.clear()
      drag = null
    }
    const start = (e) => {
      canvas.setPointerCapture(e.pointerId)
      drag = [e.clientX, e.clientY, e.pointerId]
    }
    function move(e) {
      if (!drag || drag[2] !== e.pointerId) return
      camera.rotation.y -= (e.clientX - drag[0]) * 0.004
      camera.rotation.x = T.MathUtils.clamp(
        camera.rotation.x - (e.clientY - drag[1]) * 0.004,
        -1.48,
        1.35,
      )
      drag = [e.clientX, e.clientY, e.pointerId]
      invalidate()
    }
    const stop = () => {
      drag = null
    }
    const events = [
      [window, 'keydown', down],
      [window, 'keyup', up],
      [window, 'blur', clear],
      [canvas, 'pointerdown', start],
      [canvas, 'pointermove', move],
      [canvas, 'lostpointercapture', stop],
    ]
    events.forEach(([el, n, f]) => el.addEventListener(n, f))
    return () => events.forEach(([el, n, f]) => el.removeEventListener(n, f))
  }, [camera, gl, control, invalidate, practice, size.width, size.height])
  useFrame((_, dt) => {
    const k = control.current.keys
    if (practice || !k.size) return
    const axis = (a, b) => Number(k.has(a)) - Number(k.has(b))
    const x = axis('KeyD', 'KeyA'),
      z = axis('KeyS', 'KeyW')
    const speed = Math.min(dt, 0.05) * 1.65
    camera.rotation.y += axis('ArrowLeft', 'ArrowRight') * speed
    camera.rotation.x = T.MathUtils.clamp(
      camera.rotation.x + axis('ArrowUp', 'ArrowDown') * speed,
      -1.48,
      1.35,
    )
    const v = new T.Vector3(x, 0, z)
      .normalize()
      .multiplyScalar(speed)
      .applyAxisAngle(new T.Vector3(0, 1, 0), camera.rotation.y)
    const p = camera.position
    if (walkable(p.x + v.x, p.z)) p.x += v.x
    if (walkable(p.x, p.z + v.z)) p.z += v.z
    invalidate()
  })
  return null
}

const parts = ['内存条', '主板', '机箱']
const uses = [
  '临时存放运行中的数据。',
  '连接处理器、内存和扩展卡。',
  '固定和保护内部配件。',
  '用于拧紧或松开螺丝。',
  '显示电脑输出的画面。',
]
function Targets({ onPick, walking = false }) {
  const { gl, camera } = useThree()
  const group = useRef()
  const targets = [
    [1.67, 0.819, 3.416, 0.049, 0.022, 0.15, 0],
    [1.74, 0.819, 3.416, 0.049, 0.022, 0.15, 0],
    [1.25, 0.833, 3.405, 0.335, 0.052, 0.27, 1],
    [1.19, 1.066, 3.079, 0.49, 0.51, 0.235, 2],
    [1.918, 0.82, 3.49, 0.32, 0.04, 0.06, 3],
    [1.99, 1.158, 3.08, 0.555, 0.327, 0.042, 4],
  ]
  useEffect(() => {
    const el = gl.domElement,
      ray = new T.Raycaster()
    let start
    function down(e) {
      start = [e.clientX, e.clientY, e.pointerId]
    }
    function up(e) {
      if (
        !start ||
        start[2] !== e.pointerId ||
        Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 5
      )
        return
      start = null
      const r = el.getBoundingClientRect()
      camera.updateMatrixWorld()
      group.current.updateWorldMatrix(true, true)
      ray.setFromCamera(
        { x: (2 * (e.clientX - r.left)) / r.width - 1, y: 1 - (2 * (e.clientY - r.top)) / r.height },
        camera,
      )
      const hit = ray.intersectObjects(group.current.children, false)[0]
      if (hit && (!walking || hit.distance < 2.4)) onPick(hit.object.userData.part)
    }
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointerup', up)
    return () => {
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointerup', up)
    }
  }, [camera, gl, walking, onPick])
  return (
    <group ref={group} visible={false}>
      {targets.map(([x, y, z, w, h, d, part], i) => (
        <mesh key={i} position={[x, y, z]} rotation={[0, part === 2 ? -0.315 : 0, 0]} userData={{ part }}>
          <boxGeometry args={[w, h, d]} />
        </mesh>
      ))}
    </group>
  )
}

export default function Classroom({ enter }) {
  const [cpu, send] = useReducer(cpuStep, startCpu)
  function beginCpu() {
    control.current.keys.clear()
    setMap(false)
    send({ type: 'reset' })
    setPractice('cpu')
  }
  const [memory, dispatch] = useReducer(advance, initial)

  function startMemory() {
    control.current.keys.clear()
    setMap(false)
    dispatch({ type: 'reset' })
    setPractice('memory')
  }
  const [map, setMap] = useState(false)
  const [practice, setPractice] = useState(false)
  const lesson = practice === 'memory'
  const [step, setStep] = useState(0)
  const [feedback, setFeedback] = useState('')
  function begin() {
    control.current.keys.clear()
    setMap(false)
    setPractice(true)
    setStep(0)
    setFeedback('观察桌上的实物，按提示选择。')
  }
  function pick(i) {
    if (step === 3) return
    const hint = [...parts, '螺丝刀', '显示器'][i] + '，' + uses[i]
    if (i === step) {
      setStep(step + 1)
      setFeedback('正确！' + hint)
    } else setFeedback('这是' + hint + ' 请再试一次。')
  }
  const control = useRef({ keys: new Set() })
  useEffect(() => {
    function escape(e) {
      if (e.key === 'Escape') {
        setMap(false)
        setPractice(false)
      }
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [])
  return (
    <main className="classroom">
      <Canvas
        shadows
        frameloop="demand"
        dpr={[1, 1.5]}
        camera={{ fov: 62, near: 0.025, far: 55 }}
        gl={{ antialias: true, toneMapping: T.NoToneMapping }}
      >
        <color attach="background" args={['#dfecfa']} />
        {practice === 'review' && (
          <OrbitControls
            target={[1.25, 0.819, 3.4]}
            enablePan={false}
            minPolarAngle={0.1}
            maxPolarAngle={1.28}
            minAzimuthAngle={-1.45}
            maxAzimuthAngle={1.45}
            minDistance={0.155}
            maxDistance={1.25}
          />
        )}
        <Walk control={control} practice={practice} />
        {!practice && (
          <Targets
            walking
            onPick={(i) => {
              if (i === 0) startMemory()
              else if (i === 1) beginCpu()
              else if (i === 2) enter()
              else begin()
            }}
          />
        )}
        {practice === true && <Targets onPick={pick} />}
        <Interior
          fitted={memory.phase === 'done' && practice !== true}
          lesson={lesson || practice === 'cpu'}
          open={practice === 'cpu' && !['closed', 'locked'].includes(cpu.phase)}
          installed={practice !== true && practice !== 'cpu' && cpu.phase === 'locked'}
        />
        {practice === 'cpu' && <CpuLesson state={cpu} dispatch={send} />}
        {(lesson || (practice !== true && memory.phase === 'done')) && (
          <MemoryLesson state={memory} dispatch={dispatch} review={!lesson} />
        )}
      </Canvas>
      {practice === 'review' && (
        <>
          <header>
            <button onClick={() => setPractice(false)}>返回教室</button>
            <strong>A1　已安装{cpu.phase === 'locked' ? '处理器和' : ''}内存</strong>
          </header>
          <footer>
            <span>拖动旋转 · 滚轮缩放</span>
            <button onClick={beginCpu}>重练处理器</button>
            <button onClick={startMemory}>重练内存</button>
            <button className="start" onClick={enter}>
              自由装机
            </button>
          </footer>
        </>
      )}
      {practice === 'cpu' && (
        <CpuControls state={cpu} dispatch={send} exit={() => setPractice(false)} next={startMemory} />
      )}
      {!practice && (
        <>
          <header>
            <button onClick={() => setMap(!map)} aria-expanded={map}>
              <Map size={19} />
              教室导航
            </button>
            <strong>101　组装与维修实训室</strong>
          </header>
          {map && (
            <section aria-label="教室导航">
              <button aria-label="关闭导航" onClick={() => setMap(false)}>
                <X size={18} />
              </button>
              <h2>计算机实验中心</h2>
              {courses.map(([title, desc], i) => (
                <button
                  key={title}
                  disabled={i > 0}
                  onClick={() => {
                    control.current.reset?.()
                    setMap(false)
                  }}
                >
                  <b>
                    10{i + 1}　{title}
                  </b>
                  <span>{i ? '筹建中' : '当前教室'}</span>
                  <small>{desc}</small>
                </button>
              ))}
            </section>
          )}
          <footer>
            <button onClick={() => control.current.reset?.()}>
              <LocateFixed size={17} />
              回到 A1
            </button>
            <span>WASD 移动 · 点击设备</span>
            <button onClick={begin}>认识配件</button>
            <button className="start" onClick={beginCpu}>
              安装处理器
            </button>
            <button onClick={startMemory}>安装内存</button>
            <button className="start" onClick={enter}>
              装机工作台 <ArrowRight size={18} />
            </button>
          </footer>
          <aside>
            {[ChevronLeft, ChevronUp, ChevronDown, ChevronRight].map((Icon, i) => {
              const key = ['KeyA', 'KeyW', 'KeyS', 'KeyD'][i]
              return (
                <button
                  key={key}
                  aria-label={['向左', '前进', '后退', '向右'][i]}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId)
                    control.current.keys.add(key)
                    control.current.invalidate?.()
                  }}
                  onLostPointerCapture={() => control.current.keys.delete(key)}
                >
                  <Icon />
                </button>
              )
            })}
          </aside>
        </>
      )}
      {practice === true && (
        <>
          <header>
            <button onClick={() => setPractice(false)}>退出练习</button>
            <strong>{step === 3 ? '辨认完成' : '请点击' + parts[step] + '　' + (step + 1) + '/3'}</strong>
          </header>
          <footer aria-live="polite">
            <div>{feedback}</div>
            {step === 3 && <button onClick={begin}>再练一次</button>}
            <button className="start" onClick={beginCpu}>
              安装处理器
            </button>
          </footer>
        </>
      )}
      {lesson && (
        <>
          <header>
            <button onClick={() => setPractice(false)}>退出练习</button>
            <strong>内存安装 · DDR5 / A2</strong>
          </header>
          <footer className="memory-controls" aria-live="polite">
            <div>{memory.message}</div>
            {memory.phase === 'align' && (
              <nav aria-label="选择插槽">
                {slots.map((name, i) => (
                  <button key={name} onClick={() => dispatch({ type: 'drop', x: slotX(i), z: slotZ })}>
                    {name}
                  </button>
                ))}
              </nav>
            )}
            {memory.phase !== 'done' && (
              <button disabled={!memory.held} onClick={() => dispatch({ type: 'turn' })}>
                调转 180°
              </button>
            )}
            {memory.phase !== 'done' && memory.clips !== 3 && (
              <button
                onClick={() => {
                  dispatch({ type: 'clip', side: 1 })
                  dispatch({ type: 'clip', side: 2 })
                }}
              >
                打开卡扣
              </button>
            )}
            {memory.phase === 'ready' && (
              <button className="start" onClick={() => dispatch({ type: 'press' })}>
                按压两端
              </button>
            )}
            <button onClick={startMemory}>{memory.phase === 'done' ? '再练一次' : '重置'}</button>
            {memory.phase === 'done' && (
              <button className="start" onClick={() => setPractice('review')}>
                查看成果
              </button>
            )}
          </footer>
        </>
      )}
    </main>
  )
}
