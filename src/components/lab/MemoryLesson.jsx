import { usePartMotion } from './usePartMotion'
import { useEffect, useMemo, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import * as T from 'three'
import { slots, slotX, slotZ } from './memory'

function Block({ at, size, color }) {
  return (
    <mesh position={at} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} />
    </mesh>
  )
}
function Mark({ text, x, z, y = 0.83, w = 0.014 }) {
  const map = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 256
    c.height = 128
    const ctx = c.getContext('2d')
    ctx.fillStyle = '#162f46'
    ctx.fillRect(0, 0, 256, 128)
    ctx.font = 'bold 88px Arial'
    ctx.fillStyle = 'white'
    ctx.textAlign = 'center'
    ctx.fillText(text, 128, 95, 240)
    const t = new T.CanvasTexture(c)
    t.colorSpace = T.SRGBColorSpace
    return t
  }, [text])
  useEffect(() => () => map.dispose(), [map])
  return (
    <mesh position={[x, y, z]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[w, w / 2]} />
      <meshBasicMaterial map={map} />
    </mesh>
  )
}
const tray = [1.457, 1.517]
const surface = new T.Plane(new T.Vector3(0, 1, 0), -0.825)
function point(e) {
  return e.ray.intersectPlane(surface, new T.Vector3())
}

function Module({ id, x, state, dispatch, review }) {
  const active = state.held === id,
    seated = active && ['ready', 'done'].includes(state.phase)
  const drag = useRef(null)
  const invalidate = useThree((s) => s.invalidate)
  const key = id === 5 ? 0.009 : -0.005
  const pos = seated
    ? [slotX(1), state.phase === 'done' ? 0.836 : 0.852, slotZ]
    : [x, active ? 0.828 : 0.81, slotZ]
  const ref = usePartMotion(
    pos,
    [0, active && state.flipped ? Math.PI : 0, seated ? Math.PI / 2 : 0],
    drag,
  )
  function down(e) {
    e.stopPropagation()
    if (state.phase === 'done') return
    if (seated) {
      dispatch({ type: 'press' })
      return
    }
    e.target.setPointerCapture(e.pointerId)
    drag.current = { x: e.clientX, y: e.clientY }
    if (!active) dispatch({ type: 'pick', id })
  }
  function move(e) {
    if (!drag.current) return
    const p = point(e)
    if (p) {
      ref.current.position.set(p.x, 0.872, p.z)
      invalidate()
    }
  }
  function up(e) {
    if (!drag.current) return
    e.stopPropagation()
    const start = drag.current
    drag.current = null
    e.target.releasePointerCapture(e.pointerId)
    invalidate()
    const p = point(e)
    if (p && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 5)
      dispatch({ type: 'drop', x: p.x, z: p.z })
  }
  return (
    <>
      <group ref={ref}>
        <Block at={[0.002, 0, 0]} size={[0.029, 0.002, 0.138]} color={id === 5 ? '#136348' : '#203d62'} />
        {[-1, 1].map((side) => (
          <Block
            key={side}
            at={[-0.014, 0, (side * 0.069 + key + side * 0.002) / 2]}
            size={[0.004, 0.002, Math.abs(side * 0.069 - key) - 0.002]}
            color="#e9b848"
          />
        ))}
        {Array.from({ length: 8 }, (_, i) => (
          <Block
            key={i}
            at={[0, 0.002, -0.056 + i * 0.016]}
            size={[0.018, 0.002, 0.012]}
            color="#151b24"
          />
        ))}
        {Array.from({ length: 64 }, (_, i) => -0.068 + i * 0.00215)
          .filter((z) => Math.abs(z - key) > 0.002)
          .map((z) => (
            <Block key={z} at={[-0.014, 0.0011, z]} size={[0.004, 0.0002, 0.00042]} color="#7f5626" />
          ))}
        {!review && (
          <mesh
            onClick={(e) => e.stopPropagation()}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={() => {
              drag.current = null
              invalidate()
            }}
          >
            <boxGeometry args={[0.041, 0.012, 0.145]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        )}
      </group>
      {!review && <Mark text={'DDR' + id} x={x} z={slotZ + 0.09} y={0.804} w={0.045} />}
      {active && !seated && <Block at={[x, 0.805, slotZ]} size={[0.041, 0.001, 0.15]} color="#79bfee" />}
    </>
  )
}
export default function MemoryLesson({ state, dispatch, review = false }) {
  if (review) return <Module id={5} x={tray[1]} state={state} dispatch={dispatch} review />
  return (
    <>
      <pointLight position={[1.29, 1.09, 3.41]} intensity={0.15} distance={0.75} />
      <mesh
        position={[1.35, 0.79, slotZ]}
        rotation={[-Math.PI / 2, 0, 0]}
        onPointerDown={(e) => {
          e.stopPropagation()
          const p = point(e)
          if (p) dispatch({ type: 'drop', x: p.x, z: p.z })
        }}
      >
        <planeGeometry args={[0.8, 0.6]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {slots.map((name, i) => {
        const x = slotX(i),
          locked = i === 1 && state.phase === 'done'
        return (
          <group key={name}>
            <Mark text={name} x={x} z={slotZ - 0.094} y={0.838} />
            {[-1, 1].map((side) => (
              <group key={side}>
                <Block
                  at={[x + 0.003 * side, 0.826, slotZ]}
                  size={[0.002, 0.004, 0.142]}
                  color={i === 1 ? '#54d8ed' : '#949eac'}
                />
                <mesh
                  position={[
                    x,
                    0.831,
                    slotZ + side * (i === 1 && state.clips & (side < 0 ? 1 : 2) ? 0.081 : 0.071),
                  ]}
                  rotation={[i === 1 && state.clips & (side < 0 ? 1 : 2) ? side * 0.75 : 0, 0, 0]}
                  onPointerDown={(e) => {
                    e.stopPropagation()
                    if (i === 1) dispatch({ type: 'clip', side: side < 0 ? 1 : 2 })
                  }}
                >
                  <boxGeometry args={[0.01, 0.014, 0.009]} />
                  <meshStandardMaterial color={locked ? '#70e9a3' : i === 1 ? '#e5ac38' : '#dee2e0'} />
                </mesh>
              </group>
            ))}
            <Block at={[x, 0.827, slotZ - 0.009]} size={[0.006, 0.004, 0.004]} color="#ffc24b" />
          </group>
        )
      })}
      {tray.map((x, i) => (
        <Module key={i} id={4 + i} x={x} state={state} dispatch={dispatch} />
      ))}
    </>
  )
}
