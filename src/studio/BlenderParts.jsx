import { useMemo } from 'react'
import { useLoader } from '@react-three/fiber'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import * as T from 'three'
import { boards } from './blueprints'
import { memoryMounts } from './mountClearance'

export const boardKit = {
  Motherboard: 'mb-x870-tomahawk',
  Memory: 'ram-32-ddr5-6000',
  SSD: 'ssd-kst-kc3000-2048',
}

export const showcase = {
  ...boardKit,
  Case: 'case-fd-north-xl',
  CPU: 'cpu-r7-7800x3d',
  Cooler: 'cool-ak400',
  GPU: 'gpu-rtx4080s-16g',
  PSU: 'psu-750-gold',
  HDD: 'hdd-barracuda-2t',
}

export const alternates = {
  CPU: 'cpu-i7-14700k',
  Cooler: 'cool-nhu12s',
  SSD: 'ssd-mx500-1t',
}
export const intelKit = {...showcase,...alternates,Motherboard:'mb-b760m-a-ddr5'}
export const gpuAssets = {
  'gpu-rtx4090-24g': 'gpu4090',
  'gpu-rtx4080s-16g': 'suprim',
}
export const isDetailedGPU = id => Object.hasOwn(gpuAssets, id)
export const boardAssets = {
  ...Object.fromEntries(Object.entries(boards).filter(([, board]) => board.asset).map(([id, board]) => [id, board.asset])),
  'mb-b760m-a-ddr5': 'proB760',
  'mb-a620m-k': 'primeA620',
  'mb-h610m-ddr5': 'primeH610',
}
export const isDetailedBoard = id => id === boardKit.Motherboard || Object.hasOwn(boardAssets, id)
export const nvmeAssets = {
  'ssd-sn850x-2t': 'sn850x2',
  'ssd-990evo-2t': 'evo9902',
  'ssd-kst-nv3-1000': 'nv3k1',
}
export const isDetailedNvme = id => id === boardKit.SSD || Object.hasOwn(nvmeAssets, id)
export const caseAssets = {
  'case-fd-north': 'north',
  'case-fd-north-xl': 'northXL',
  'case-fd-meshify-2-compact': 'meshify2c',
  'case-fd-pop-air': 'popAir',
  'case-fd-pop-mini-air': 'popMini',
  'case-fd-pop-xl-air': 'popXL',
  'case-zol-1948359': 'z1948359',
  'case-zol-1999765': 'z1999765',
  'case-zol-1389602': 'z1389602',
  'case-zol-1935586': 'z1935586',
  'case-zol-1948010': 'z1948010',
  'case-zol-1949786': 'z1949786',
  'case-zol-1980881': 'z1980881',
  'case-zol-1235067': 'z1235067',
  'case-zol-1268457': 'z1268457',
  'case-zol-1389598': 'z1389598',
  'case-zol-2109051': 'z2109051',
  'case-zol-1950085': 'z1950085',
  'case-zol-2125241': 'z2125241',
  'case-zol-1999756': 'z1999756',
  'case-zol-2125072': 'z2125072',
  'case-zol-2166582': 'z2166582',
  'case-zol-2161177': 'z2161177',
  'case-zol-2136119': 'z2136119',
  'case-zol-1841482': 'z1841482',
  'case-zol-1490098': 'z1490098',
  'case-zol-1435136': 'z1435136',
  'case-zol-1277799': 'z1277799',
  'case-zol-1935497': 'z1935497',
  'case-zol-1099796': 'z1099796',
  'case-zol-2180707': 'z2180707',
  'case-zol-2115692': 'z2115692',
  'case-zol-1947816': 'z1947816',
  'case-zol-377901': 'z377901',
  'case-zol-1948017': 'z1948017',
  'case-zol-1373371': 'z1373371',
  'case-zol-2118284': 'z2118284',
  'case-zol-2166289': 'z2166289',
  'case-zol-1981741': 'z1981741',
  'case-zol-2090335': 'z2090335',
  'case-zol-1955915': 'z1955915',
  'case-zol-1955966': 'z1955966',
  'case-zol-2150533': 'z2150533',
  'case-zol-2180704': 'z2180704',
  'case-zol-2180705': 'z2180705',
  'case-zol-2172438': 'z2172438',
  'case-zol-1313096': 'z1313096',
  'case-zol-2131234': 'z2131234',
  'case-zol-1432961': 'z1432961',
  'case-zol-2173465': 'z2173465',
  'case-zol-2170761': 'z2170761',
}
const ids = new Set([...Object.values(showcase), ...Object.values(alternates), ...Object.keys(caseAssets), ...Object.keys(nvmeAssets), ...Object.keys(boardAssets), ...Object.keys(gpuAssets)])
export const isBlender = id => ids.has(id)
// These 45 cases keep a parametric shell matched to the catalog size class; they are not scans of the retail chassis.
export const isEstimatedCase = id => id.startsWith('case-zol-') && Object.hasOwn(caseAssets, id)

// The Blender master is in metres. The workbench uses 100 mm per scene unit.
function Asset({ name, exposed = false }) {
  const { scene } = useLoader(GLTFLoader, '/models/x870/' + name + '.glb')
  const model = useMemo(() => {
    const result = scene.clone(true)
    result.traverse((child) => {
      if (child.name.startsWith('Shield')) child.visible = !exposed
      if (!child.isMesh) return
      child.castShadow = true
      child.receiveShadow = true
      if (child.material.map) child.material.map.anisotropy = 8
    })
    return result
  }, [scene, exposed])
  return <primitive object={model} rotation={[Math.PI/2,0,0]} scale={10} dispose={null} />
}

const faceRam = new T.Quaternion().setFromRotationMatrix(
  new T.Matrix4().makeBasis(new T.Vector3(0,0,1),new T.Vector3(1,0,0),new T.Vector3(0,1,0))
)
export function PremiumPart({ id, type, l, rig, isolated, driveMounted, memoryIndex }) {
  if (id === alternates.SSD) return <group position={l.sataSeat}>
    <Asset name="mx500"/>
    {!isolated && [-1,1].map(side => <group key={side} position={[side*.354,0,-.012]}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[.048,1.016,.094]}/>
        <meshStandardMaterial color="#41444a" roughness={.36} metalness={.7}/>
      </mesh>
      {[-.4,.36].map(y => <mesh key={y} position={[0,y,.038]} rotation={[Math.PI/2,0,0]}>
        <cylinderGeometry args={[.021,.021,.015,12]}/>
        <meshStandardMaterial color="#a7aaae" metalness={.78} roughness={.32}/>
      </mesh>)}
    </group>)}
  </group>
  if (id === alternates.CPU) return <group position={l.at(l.cpu,l.detailed ? .057 : .096)}><Asset name="raptor"/></group>
  if (id === alternates.Cooler) return <group position={l.at(l.cpu,l.heatSeat)}><Asset name="noctua"/></group>
  if (type === 'Case') return <Asset name={caseAssets[id] || 'northXL'}/>
  if (type === 'CPU') return <group position={l.at(l.cpu,l.detailed && l.am5 ? .057 : .096)}><Asset name="ryzen"/></group>
  if (type === 'Cooler') return <group position={l.at(l.cpu,l.heatSeat)}><Asset name="ak400"/></group>
  if (type === 'GPU') return <group position={l.gpuCenter}><Asset name={gpuAssets[id] || 'suprim'}/></group>
  if (type === 'PSU') return <group position={[-1.41,.69,0]}><Asset name="focus"/></group>
  if (type === 'HDD') return <group position={[.59,.70,0]}><Asset name="barracuda"/></group>
  if (type === 'Motherboard') return <group position={l.origin}>
    <Asset name={boardAssets[id] || "board"} exposed={driveMounted}/>
  </group>
  if (type === 'SSD') return <group position={l.at(l.drive, l.detailed ? (l.seatHeight ?? 6.1) / 100 : l.crop ? 0.097 : 0.072)} rotation={[0,0,l.m2Side === -1 ? Math.PI : 0]}>
    <Asset name={nvmeAssets[id] || "ssd"}/>
  </group>
  if (isolated) return <group position={l.at(l.ram,0.32)} quaternion={faceRam}>
    <group position={[0,0,-0.1745]}><Asset name="ram"/></group>
  </group>
  return memoryMounts(l, rig.Memory.slots).map((position, index) => (memoryIndex === undefined || memoryIndex === index) && (
    <group key={index} position={position}><Asset name="ram"/></group>
  ))
}
