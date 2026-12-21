import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { Vector3, Quaternion, Euler } from 'three'

// Update only while moving. During drag, keep the component above the board.
export function usePartMotion(position, rotation, drag) {
  const ref = useRef()
  const destination = new Vector3(...position)
  const orientation = new Quaternion().setFromEuler(new Euler(...rotation))
  const first = useRef(true)
  useFrame(({ invalidate }, dt) => {
    const obj = ref.current
    if (!obj || drag.current) return
    const t = first.current ? 1 : 1 - Math.exp(-Math.min(dt, 0.04) * 16)
    first.current = false
    obj.position.lerp(destination, t)
    obj.quaternion.slerp(orientation, t)
    if (obj.position.distanceTo(destination) > 0.0001 || obj.quaternion.angleTo(orientation) > 0.003)
      invalidate()
    else {
      obj.position.copy(destination)
      obj.quaternion.copy(orientation)
    }
  })
  return ref
}
