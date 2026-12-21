import {boardLayout} from './boardLayout'
import {hardwareIndex} from '../../data/hardwareCatalog'
import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { Vector3 } from 'three'
import { resolveProfile } from './silhouette'

// Centre, dimensions and displacement at full separation, in case coordinates.
const mounts = {
  CPU: [[-0.99, 3.12, -0.81], [0.54, 0.54, 0.14], [0, 0, 0.35], '处理器插座'],
  Motherboard: [[-0.45, 2.7, -0.93], [2.64, 2.28, 0.15], [0, 0, 0.35], '主板托盘'],
  Memory: [[0.253, 3.12, -0.72], [0.49, 1.35, 0.24], [0, 0.12, 0.95], '内存槽'],
  GPU: [[-0.6, 2.16, -0.42], [2.55, 0.51, 1.06], [0, -0.15, 1.3], '显卡位'],
  Cooler: [[-0.99, 3.12, -0.17], [1.1, 1.15, 0.98], [0, 0.35, 1.75], '散热器位'],
  PSU: [[-1.28, 0.5, 0], [1.55, 0.83, 1.45], [-0.78, 0.11, 0.82], '电源仓'],
  HDD: [[1.35, 0.44, 0], [1.38, 0.29, 0.94], [0.4, 0.15, 1.18], '机械硬盘位'],
  SSD: [[-0.74, 1.69, -0.87], [1.08, 0.19, 0.08], [0, 0, 0.35], 'M.2 插槽'],
  SATA: [[0.95, 1.24, 0.45], [0.7, 0.1, 1], [0.8, 0.1, 1.3], '2.5 英寸盘位'],
}
export function needsTarget(type) {
  return Object.hasOwn(mounts, type)
}
export function acceptsDrop(element, type, x, y) {
  if (!needsTarget(type)) return true
  if (!element || element.dataset.mount !== type) return false
  const r = element.getBoundingClientRect()
  return r.width > 0 && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom
}

export function ProjectMount({ selection, item, marker, explode }) {
  const { points, name } = useMemo(() => {
    const sata = item.type === 'SSD' && !resolveProfile('SSD', item).isM2
    let [center, size, delta, name] = mounts[sata ? 'SATA' : item.type]

    const part = type=>resolveProfile(type,item.type===type?item:hardwareIndex.pc.get(selection?.[type]))
    const gpu=part('GPU'), l=boardLayout(part('Motherboard'),gpu)
    if(item.type==='CPU') center=l.at(l.cpu,.1)
    if(item.type==='Cooler') center=l.at(l.cpu,.76)
    if(item.type==='SSD'&&!sata) center=l.at(l.drive,.062)
    if(item.type==='Motherboard'){center=l.at([l.w/2,l.h/2]);size=[l.w,l.h,.15]}
    if(item.type==='Memory'){center=l.at([l.ram[0]+.0675*(l.n-1),l.ram[1]],.21);size=[l.n*.135,1.35,.24]}
    if(item.type==='GPU'){center=l.gpuCenter;size=[gpu.length,gpu.thickness,gpu.depth]}
    const points = Array.from(
      { length: 8 },
      (_, mask) =>
        new Vector3(
          ...center.map((v, i) => v + delta[i] * explode + size[i] * ((mask >> i) & 1 ? 0.5 : -0.5)),
        ),
    )
    return { points, name }
  }, [item, explode, selection])
  useFrame(({ camera, size }) => {
    const el = marker.current
    if (!el) return
    const px = points.map((v) => v.clone().project(camera))
    const xs = px.map((p) => ((p.x + 1) * size.width) / 2),
      ys = px.map((p) => ((1 - p.y) * size.height) / 2)
    const left = Math.min(...xs),
      right = Math.max(...xs),
      top = Math.min(...ys),
      bottom = Math.max(...ys)
    const w = Math.max(48, right - left + 10),
      h = Math.max(40, bottom - top + 10)
    const visible =
      right >= 0 && left <= size.width && bottom >= 0 && top <= size.height && px.every((p) => p.z < 1)
    el.dataset.mount = visible ? item.type : ''
    const title = visible ? name : '请重置视角后再拖放'
    if (el.textContent !== title) el.textContent = title
    Object.assign(el.style, {
      width: visible ? w + 'px' : 'auto',
      height: visible ? h + 'px' : 'auto',
      left: visible ? (left + right - w) / 2 + 'px' : '30%',
      top: visible ? (top + bottom - h) / 2 + 'px' : '45%',
    })
  })
  return null
}
