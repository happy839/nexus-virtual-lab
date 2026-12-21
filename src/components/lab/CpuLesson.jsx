import { usePartMotion } from './usePartMotion'
import { useRef } from 'react'
import { useThree } from '@react-three/fiber'
import * as T from 'three'
import { Cpu } from '../pc/parts'
import { socket } from './cpu'

const surface = new T.Plane(new T.Vector3(0, 1, 0), -0.825)
function point(e) {
  return e.ray.intersectPlane(surface, new T.Vector3())
}
function Index({ position }) {
  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, Math.PI / 4]}>
      <circleGeometry args={[0.0048, 3, Math.PI]} />
      <meshBasicMaterial color="#ffc329" />
    </mesh>
  )
}
export function CpuLesson({ state, dispatch }) {
  const drag = useRef(null)
  const invalidate = useThree((s) => s.invalidate)
  const { phase, angle } = state
  const seated = phase === 'placed' || phase === 'locked'
  const pos = seated ? [socket.x, 0.824, socket.z] : [1.466, phase === 'held' ? 0.844 : 0.805, socket.z]
  const ref = usePartMotion(pos, [0, (angle * Math.PI) / 2, 0], drag)
  function down(e) {
    e.stopPropagation()
    if (seated) return
    dispatch({ type: 'pick' })
    if (phase === 'closed') return
    e.target.setPointerCapture(e.pointerId)
    drag.current = [e.clientX, e.clientY]
  }
  function move(e) {
    if (!drag.current) return
    const p = point(e)
    if (p) {
      ref.current.position.set(p.x, 0.877, p.z)
      invalidate()
    }
  }
  function cancel() {
    drag.current = null

    invalidate()
  }
  function up(e) {
    if (!drag.current) return
    const [x, y] = drag.current
    cancel()
    e.target.releasePointerCapture(e.pointerId)
    if (Math.hypot(e.clientX - x, e.clientY - y) > 5) dispatch({ type: 'drop', ...point(e) })
  }
  return (
    <>
      <pointLight position={[1.21, 1.06, 3.43]} intensity={0.125} distance={0.67} />
      <mesh
        position={[1.32, 0.79, socket.z]}
        rotation={[-Math.PI / 2, 0, 0]}
        onPointerDown={(e) => {
          const p = point(e)
          if (!p) return
          const inside = Math.abs(p.x - socket.x) < 0.04 && Math.abs(p.z - socket.z) < 0.045
          if (inside && phase === 'closed') dispatch({ type: 'open' })
          else if (inside && phase === 'placed') dispatch({ type: 'lock' })
          else dispatch({ type: 'drop', x: p.x, z: p.z })
        }}
      >
        <planeGeometry args={[0.85, 0.65]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <Index position={[socket.x - 0.029, 0.83, socket.z + 0.029]} />
      <mesh position={[1.466, 0.803, socket.z]}>
        <boxGeometry args={[0.079, 0.003, 0.076]} />
        <meshStandardMaterial color="#232b33" />
      </mesh>
      <group ref={ref}>
        <group rotation={[-Math.PI / 2, 0, 0]} scale={0.11}>
          <Cpu />
        </group>
        <Index position={[-0.021, 0.004, 0.018]} />
        {!seated && (
          <mesh onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel}>
            <boxGeometry args={[0.063, 0.013, 0.061]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        )}
      </group>
    </>
  )
}

export function CpuControls({ state, dispatch, exit, next }) {
  const { phase, message } = state
  const button = (type, label) => (
    <button className="start" onClick={() => dispatch({ type })}>
      {label}
    </button>
  )
  return (
    <>
      <header>
        <button onClick={exit}>退出练习</button>
        <strong>A1　处理器安装</strong>
      </header>
      <footer className="memory-controls" aria-live="polite">
        <div>{message}</div>
        {phase === 'closed' && button('open', '打开压板')}
        {phase === 'open' && button('pick', '拿起处理器')}
        {phase === 'held' && button('rotate', '旋转 90°')}
        {phase === 'placed' && button('lock', '锁紧拉杆')}
        {phase === 'locked' && (
          <button className="start" onClick={next}>
            继续安装内存
          </button>
        )}
        <button onClick={() => dispatch({ type: 'reset' })}>重置</button>
      </footer>
    </>
  )
}
