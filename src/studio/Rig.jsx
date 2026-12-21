import { PremiumPart, showcase, alternates, isBlender, isDetailedNvme, isDetailedGPU, caseAssets } from './BlenderParts'
import { Solid, Blower } from './Hardware'
import { Cooling } from './Cooling'
import { Package, Storage, Module } from './Components'
import Disk from './Disk'
import MeasuredBoard from './MeasuredBoard'
import { BoardBack, Marking } from './SurfaceDetail'
import Tower from './Tower'
import Finish from './Finish'
import { Suspense, useMemo, useRef, useEffect } from 'react'
import * as T from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Html } from '@react-three/drei/web/Html.js'
import { OrbitControls } from '@react-three/drei/core/OrbitControls.js'
import { Environment } from '@react-three/drei/core/Environment.js'
import { Lightformer } from '@react-three/drei/core/Lightformer.js'
import { Batch, Plate } from '../components/pc/Detail'
import InstalledBoard from '../components/pc/InstalledBoard'
import { buildRig } from '../components/pc/silhouette'
import { hardwareIndex } from '../data/hardwareCatalog'
import { boardCableRoute, gpuCableRoute, gpuSocket, wireRadius } from './gpuCable'
import { assemblyLayout, assemblyPlacement } from './assemblyLayout'
import { memoryMounts } from './mountClearance'
import { m2Travel, serviceBenchView, servicePart } from './disassembly'
import { fastenerStateLabel, fastenerValue, partFasteners } from './fasteners'

const graphite = '#22252a',
  silver = '#abb1b9',
  black = '#101115'
function Frame({ rig, l, run }) {
  const width = Math.max(4.42, rig.Case.depth),
    right = width - 2.18,
    x = right - width / 2,
    f = right - 0.692
  const vents = useMemo(() => {
    const v = []
    for (let i = 0; i < 60; i++)
      for (let j = 0; j < 3; j++)
        v.push([-1.994 + (i * (width - 0.36)) / 60, 4.435 + 0.038 * j, 1.023, 0.044, 0.021, 0.008, black])
    for (let i = 0; i < 12; i++)
      for (let j = 0; j < 12; j++)
        v.push([-0.388 + i * 0.066, 0.284 + j * 0.054, 0.972, 0.039, 0.027, 0.014, black])
    for (let i = 0; i < 29; i++)
      for (let j = 0; j < 2; j++)
        v.push([0.535 + j * 0.155, 1.54 + i * 0.085, -0.917, 0.088, 0.043, 0.015, black])
    for (let i = 0; i < 7; i++) v.push([-0.925 + i * 0.3, 1.266, -0.968, 0.25, 0.074, 0.032, graphite])
    return v
  }, [width])
  return (
    <>
      <Solid p={[x, 2.29, -1.028]} d={[width, 4.51, 0.066]} c="#353942" />
      <Solid p={[x, 0.089, 0]} d={[width, 0.15, 2.07]} />
      <Solid p={[x, 4.48, 0]} d={[width, 0.128, 2.04]} />
      <Solid p={[x, 1.102, 0]} d={[width, 0.108, 2.03]} />
      <Solid p={[-2.174, 2.248, 0]} d={[0.064, 4.42, 2.04]} />
      <Solid p={[right, 2.248, 0]} d={[0.08, 4.47, 2.08]} />
      <Solid p={[0, 0.59, 0.912]} d={[0.935, 0.92, 0.11]} />
      <Solid p={[0.613, 2.73, -0.965]} d={[0.34, 3.035, 0.084]} />
      <Batch items={vents} />
      {[-1, 1].map((s) => (
        <Solid key={s} p={[1.295 + s * 0.734, 0.596, 0]} d={[0.054, 0.87, 1.57]} c="#30343a" />
      ))}
      {[0.23, 0.758].map((y) => (
        <Solid key={y} p={[1.295, y, 0]} d={[1.48, 0.076, 1.56]} c="#25272b" />
      ))}
      <Batch
        round
        metal={0.86}
        items={[-1, 1].flatMap((s) =>
          [0.34, 0.897].map((y) => [1.295 + s * 0.734, y, 0.795, 0.039, 0.039, 0.027, silver]),
        )}
      />
      <Solid p={[x, 1.034, 1.02]} d={[width - 0.22, 0.22, 0.041]} c="#323338" />
      <Batch
        items={Array.from({ length: 55 }, (_, i) => [
          -1.93 + (i * (width - 0.48)) / 54,
          1.032,
          1.042,
          0.036,
          0.104,
          0.009,
          black,
        ])}
      />
      <Solid p={[x, 1.152, 1.029]} d={[width - 0.22, 0.014, 0.021]} c="#969da6" />
      <Batch
        items={Array.from({ length: 48 }, (_, i) => [
          -1.961 + (i * (width - 0.42)) / 47,
          1.156,
          0.75,
          0.046,
          0.003,
          0.34,
          '#0a0b10',
        ])}
      />

      <Batch
        round
        metal={0.85}
        items={l.mounts.map((h) => [...l.at(h, -0.0435), 0.07, 0.07, 0.047, '#ceb172'])}
      />
      {[-2.127, right - 0.047].map((a) => (
        <group key={a}>
          <Solid p={[a, 2.27, 1.013]} d={[0.114, 4.49, 0.103]} c="#383a40" />
          <Solid p={[a - 0.02, 2.27, 1.066]} d={[0.012, 4.36, 0.009]} c={silver} />
          <Batch
            round
            metal={0.84}
            items={[0.11, 1.09, 2.28, 3.56, 4.45].map((y) => [
              a + 0.012,
              y,
              1.071,
              0.055,
              0.055,
              0.021,
              silver,
            ])}
          />
        </group>
      ))}
      <Solid p={[x, 1.083, 1.005]} d={[width - 0.2, 0.083, 0.058]} />
      <Plate text="A T X   /   0 1" width={0.68} height={0.119} position={[0, 0.581, 0.99]} />
      {[1.708, 2.78, 3.852].map((y) => (
        <Blower key={y} p={[f, y, -0.984]} size={1.068} run={run} lit={run} />
      ))}
      <group position={[-2.139, 3.646, 0.197]} rotation={[0, Math.PI / 2, 0]}>
        <Blower size={1.16} run={run} lit={run} />
      </group>
      {Array.from({ length: 6 }, (_, i) => (
        <Solid key={i} p={[-2.12, 2.44 - i * 0.207, 0.06]} d={[0.046, 0.176, 1.375]} c="#41434a" />
      ))}
      {run && <pointLight position={[f, 2.95, -0.38]} intensity={1.24} color="#ff9d46" distance={3.4} />}
    </>
  )
}
function Graphics({ rig, l, item, run }) {
  const { length: w, depth: d, thickness: t, fanCount: n, connectorCount, wideConnector } = rig.GPU
  const redTrim = /Radeon/.test(item.name)
  const arc = /Intel/.test(item.name)
  const passive = /NVIDIA L4/.test(item.name)
  const fanSize = Math.min(w / n - 0.017, d - 0.12)
  const fanFaceY = -t * 0.29 - fanSize * 0.166
  const labelWidth = Math.min(0.919, w / 2 - 0.44)
  const centers = Array.from({ length: n }, (_, i) => ((i + 0.5) * w) / n - w / 2)
  const face = useMemo(() => {
    const shape = new T.Shape()
    const x = w / 2,
      y = d / 2
    const bevel = redTrim ? 0.022 : 0.093
    shape.moveTo(-x + bevel, -y)
    for (const point of [
      [x - bevel, -y],
      [x, -y + bevel],
      [x, y - bevel],
      [x - bevel, y],
      [-x + bevel, y],
      [-x, y - bevel],
      [-x, -y + bevel],
    ]) {
      shape.lineTo(...point)
    }
    shape.closePath()
    for (let i = 0; i < (passive ? 0 : n); i++) {
      const hole = new T.Path()
      hole.absarc(((i + 0.5) * w) / n - w / 2, 0, fanSize * 0.455, 0, Math.PI * 2, true)
      shape.holes.push(hole)
    }
    return shape
  }, [w, d, n, fanSize, redTrim, passive])
  const fins = Array.from({ length: Math.floor(w * 34) - 3 }, (_, i) => [
    -w / 2 + 0.064 + i / 34,
    0,
    0,
    0.012,
    t * 0.61,
    d - 0.05,
    '#646970',
  ])
  return (
    <group position={l.gpuCenter}>
      <Batch items={fins} metal={0.66} />
      <group position={[-w/2+0.67,t*0.3,-d/2-0.067]}>
        <Solid d={[0.902,0.016,0.138]} r={0.003} c="#17221f"/>
        <Batch metal={0.78} items={[-1,1].flatMap(side=>Array.from({length:82},(_,i)=>[
          -0.421+i*0.01+(i>10?0.028:0),side*0.009,-0.019,0.007,0.002,0.093,'#d6aa59'
        ]))}/>
      </group>
      <Solid p={[0, t * 0.3, 0]} d={[w, 0.034, d]} c="#14231f" />
      <Solid p={[0, t * 0.3 + 0.044, 0.05]} d={[w, 0.052, d - 0.085]} c="#393c41" finish="brushed" />
      <Batch
        round
        metal={0.8}
        items={Array.from({ length: 9 }, (_, i) => [
          -w / 2 + 0.104 + (i * (w - 0.208)) / 8,
          0.034,
          d / 2 + 0.008,
          0.034,
          0.034,
          0.023,
          silver,
        ])}
      />
      <Batch
        items={Array.from({ length: 16 }, (_, i) => [
          w / 2 - 0.062 - i * 0.041,
          t * 0.3 + 0.074,
          0.06,
          0.024,
          0.012,
          d * 0.68,
          black,
        ])}
      />
      <group position={[-w * 0.223, t * 0.3 + 0.078, 0.015]} rotation={[-Math.PI / 2, 0, 0]}>
        <Marking position={[0,0,0]} width={Math.min(0.96,w*0.45)} height={0.242} title={item.name}
          line={'PCIe '+item.compatible.pcieGen+'.0  x'+item.compatible.pcieLanes} accent={redTrim ? '#ba3430' : arc ? '#4377c9' : '#78ac40'}/>
        <Batch
          round
          metal={0.9}
          items={[-1, 1].flatMap((a) =>
            [-1, 1].map((b) => [a * 0.503, b * 0.344, 0, 0.052, 0.052, 0.021, silver]),
          )}
        />
      </group>
      <Solid p={[0, -0.061, d / 2]} d={[w, 0.234, 0.072]} c="#17181c" finish="polymer" />
      <Plate
        text={item.name.match(/(?:RTX|GTX|RX|ARC)\s*\w+(?:\s+(?:SUPER|Ti|XT|XTX))?/i)?.[0] || item.name}
        width={labelWidth}
        height={0.18}
        position={[w / 2 - 0.083 - labelWidth / 2, -0.069, d / 2 + 0.038]}
      />
      <Solid p={[-w * 0.235, -0.093, d / 2 + 0.04]} d={[w * 0.41, 0.019, 0.008]} c="#545961" />
      {[-1, 1].map((side) => (
        <Solid key={side} p={[0, (fanFaceY - 0.143) / 2, 0.033 + side * (d / 2 - 0.026)]}
          d={[w - 0.19, -0.143 - fanFaceY, 0.047]} c="#202227" finish="polymer" r={0.007} />
      ))}
      <group position={[0, fanFaceY, 0.033]} rotation={[Math.PI / 2, 0, 0]}>
        <mesh castShadow receiveShadow>
          <extrudeGeometry
            args={[
              face,
              {
                depth: 0.006,
                bevelThickness: 0.003,
                bevelSize: 0.005,
                bevelSegments: 2,
                curveSegments: 48,
              },
            ]}
          />
          <meshStandardMaterial
            color={redTrim ? '#35363b' : arc ? '#252b40' : '#2f3238'}
            roughness={0.62}
            metalness={0.18}
          />
        </mesh>
        {redTrim &&
          [-1, 1].map((sign) => (
            <mesh
              key={sign}
              position={[sign * w * 0.15, sign * (d / 2 - 0.038), 0.011]}
              rotation={[0, 0, sign * Math.PI]}
            >
              <circleGeometry args={[0.098, 3]} />
              <meshStandardMaterial color="#a72828" roughness={0.58} metalness={0.22} />
            </mesh>
          ))}
      </group>
      <group position={[-w / 2 - 0.009, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <Solid d={[d + 0.066, t + 0.099, 0.027]} c="#9098a2" finish="brushed" />
        <Batch
          items={Array.from({ length: 4 }, (_, i) => [
            -d * 0.34 + i * d * 0.22,
            0.052,
            0.02,
            0.14,
            0.063,
            0.019,
            '#101216',
          ])}
        />
        <Batch
          items={Array.from({ length: 10 }, (_, i) => [
            -d * 0.37 + i * d * 0.081,
            -0.088,
            0.021,
            0.054,
            0.062,
            0.013,
            '#383d46',
          ])}
        />
      </group>
      {connectorCount > 0 && (
        <group position={[0.216, 0, d / 2 + 0.046]}>
          <Solid d={[0.324, 0.16, 0.067]} c="#26272b" finish="polymer" />
          <Batch
            items={Array.from({ length: wideConnector ? 12 : connectorCount * 8 }, (_, i) => {
              const columns = wideConnector ? 6 : connectorCount * 4
              return [
                ((i % columns) - (columns - 1) / 2) * (0.24 / columns),
                i < columns ? -0.033 : 0.033,
                0.037,
                0.021,
                0.036,
                0.008,
                '#090a0e',
              ]
            })}
          />
        </group>
      )}
      {!passive && centers.map((x, i) => (
        <group key={i} position={[x, -t * 0.29, 0.033]} rotation={[Math.PI / 2, 0, 0]}>
          <Blower size={fanSize} bladeCount={arc ? 9 : redTrim ? 11 : 9} run={run} lit={false} embedded />
        </group>
      ))}
    </group>
  )
}
function GraphicsPower({ selection, rig, gpuCenter, width }) {
  const { GPU, Case } = selection
  const route = useMemo(() => {
    const localSocket = gpuSocket(GPU, rig.GPU.depth)
    const socket = gpuCenter.map((coordinate, axis) => coordinate + localSocket[axis])
    return gpuCableRoute(Case, width, socket, rig.GPU)
  }, [GPU, Case, gpuCenter, width, rig.GPU])
  return <CableHarness route={route} source="GPU" />
}
function BoardPower({ caseId, layout, height, width }) {
  const route = useMemo(() => boardCableRoute(caseId, height, width, layout.at(layout.power, .17), layout.origin[0] + layout.w),
    [caseId, layout, height, width])
  return <CableHarness route={route} source="Motherboard" />
}
function CableHarness({ route, source }) {
  const harness = useRef(null)
  useFrame(() => {
    const group = harness.current
    if (!group?.parent) return
    group.visible = [`mounted-${source}`, 'mounted-Case', 'mounted-PSU'].every((name) => {
      const hardware = group.parent.children.find((child) => child.name === name)
      return hardware?.children.length && Math.abs(hardware.position.z) < 0.02
    })
  })
  if (!route) return null
  return <group ref={harness} visible={false} name={`${source} power harness`}>
    <Solid p={route.plug} d={route.plugSize} c={black} finish="polymer" r={0.008} />
    {route.wires.map((wire, index) => (
      <mesh key={index} castShadow>
        <tubeGeometry args={[wire, 48, wireRadius, 10, false]} />
        <meshStandardMaterial color={index % 3 ? '#25272c' : '#4b4e57'} roughness={0.63} />
      </mesh>
    ))}
  </group>
}
function PowerSupply({ profile, run, item }) {
  const { length, power, efficiency, modular } = profile
  const x = -2.108 + length / 2
  const opening = Math.min(length * 0.397, 0.606)
  const lid = useMemo(() => {
    const s = new T.Shape()
    const half = (length - 0.022) / 2
    s.moveTo(-half, -0.775)
    s.lineTo(half, -0.775)
    s.lineTo(half, 0.775)
    s.lineTo(-half, 0.775)
    s.closePath()
    const hole = new T.Path()
    hole.absarc(0, 0, opening, 0, Math.PI * 2, true)
    s.holes.push(hole)
    return s
  }, [length, opening])
  return (
    <group position={[x, 0.61, 0]}>
      <group position={[0, 0.406, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh castShadow receiveShadow>
          <extrudeGeometry args={[lid, { depth: 0.023, bevelEnabled: false, curveSegments: 50 }]} />
          <meshStandardMaterial color="#41464e" roughness={0.49} metalness={0.72} />
        </mesh>
        <Blower p={[0, 0, -0.164]} size={opening * 1.99} bladeCount={7} embedded run={run} lit={false} />
        {Array.from({ length: 8 }, (_, i) => (
          <mesh key={i} position={[0, 0, 0.025]}>
            <torusGeometry args={[opening * (0.26 + i * 0.099), 0.007, 7, 56]} />
            <meshStandardMaterial color="#16191d" metalness={0.55} roughness={0.61} />
          </mesh>
        ))}
        <Solid p={[0, 0, 0.028]} d={[opening * 1.96, 0.021, 0.015]} finish="brushed" />
        <Solid p={[0, 0, 0.028]} d={[0.021, opening * 1.96, 0.015]} finish="brushed" />
      </group>
      <Solid p={[0, -0.079, 0]} d={[length, 0.697, 1.56]} c="#25272d" />
      {[-1, 1].map((side) => (
        <Solid key={side} p={[0, 0.375, side * 0.757]} d={[length, 0.097, 0.047]} c="#292c32" />
      ))}
      {[-1, 1].map((side) => (
        <Solid
          key={side}
          p={[side * (length / 2 - 0.023), 0.375, 0]}
          d={[0.047, 0.097, 1.52]}
          c="#292c32"
        />
      ))}
      <Solid p={[0, 0.251, 0.782]} d={[length - 0.089, 0.242, 0.026]} c="#080a0d" finish="polymer" />
      <Marking position={[0,-0.075,0.782]} width={length*0.84} height={0.37}
        title={item.name} line={power+' W  /  '+efficiency.toUpperCase()} accent="#cba361" />
      <Batch
        items={Array.from({ length: 28 }, (_, i) => [
          length * (-0.44 + (i * 0.88) / 27),
          0.251,
          0.802,
          0.026,
          0.218,
          0.028,
          graphite,
        ])}
      />
      <Batch
        round
        metal={0.76}
        items={[-1, 1].flatMap((side) =>
          [-0.334, 0.348].map((y) => [side * (length / 2 - 0.08), y, 0.788, 0.043, 0.043, 0.014, silver]),
        )}
      />
      {modular && (
        <group position={[length / 2, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <Batch
            items={Array.from({ length: 10 }, (_, i) => [
              ((i % 5) - 2) * 0.231,
              i < 5 ? -0.184 : 0.119,
              0.015,
              0.183,
              0.123,
              0.068,
              black,
            ])}
          />
        </group>
      )}
    </group>
  )
}
function Unit({ type, rig, l, item, run, driveMounted, isolated, cooling, memoryIndex }) {
  if (isBlender(item.id)) return <PremiumPart id={item.id} {...{type,rig,l,isolated,driveMounted,memoryIndex}} />
  if (type === 'Case' && item.compatible.dimensions) return <Tower spec={item.compatible} run={run}/>
  if (type === 'Case') return <Frame {...{ rig, l, run }} />
  if (type === 'Motherboard')
    return <><BoardBack l={l}/>{l.crop ? (
      <MeasuredBoard layout={l} drive={driveMounted} id={item.id} />
    ) : (
      <InstalledBoard driveMounted={driveMounted} layout={l} model={item.name} />
    )}</>
  if (type === 'CPU') return <Package {...{ item, l }} />
  if (type === 'Memory') return <Module {...{ item, l, rig, run, memoryIndex }} />
  if (type === 'SSD') return <Storage {...{ item, l, rig }} />
  if (type === 'Cooler') return <Cooling {...{ l, item, run, rig, cooling }} />
  if (type === 'HDD') return <Disk item={item} />
  if (type === 'GPU') return <Graphics {...{ rig, l, run, item }} />
  if (type === 'PSU') return <PowerSupply item={item} profile={rig.PSU} run={run} />
  return null
}

function Lift({ children, amount, type, serviceKey, dock, parked, visible = true, pick, onSeated, onDocked, m2Pivot, m2Side }) {
  const node = useRef()
  const hinge = useRef()
  const progress = useRef(0)
  useFrame((_, dt) => {
    const position = node.current.position
    if (!dock) {
      position.z = T.MathUtils.damp(position.z, amount, 7, dt)
      return
    }
    if (m2Pivot) {
      progress.current = T.MathUtils.clamp(progress.current + (parked ? 1 : -1) * Math.min(dt, .045) * 1.1, 0, 1)
      const pose = m2Travel(progress.current, dock, m2Side)
      position.set(pose.x, 0, pose.z)
      hinge.current.rotation.y = pose.angle
      if (onSeated && progress.current === 0) onSeated(serviceKey)
      if (onDocked && progress.current === 1) onDocked(serviceKey)
      return
    }
    const across = parked || Math.abs(position.x) > .035
    position.z = T.MathUtils.damp(position.z, across ? dock[2] : 0, 13, dt)
    if (!parked || position.z >= dock[2] - .045) {
      position.x = T.MathUtils.damp(position.x, parked ? dock[0] : 0, 8, dt)
    }
    if (!parked && onSeated && Math.abs(position.x) < .023 && position.z < .023) onSeated(serviceKey)
  })
  return (
    <group ref={node} visible={visible} name={`mounted-${serviceKey ?? type}`} position={[0, 0, dock ? 0 : 1.24]}
      onClick={pick ? (event) => {
        if (event.delta > 5) return
        event.stopPropagation()
        pick()
      } : undefined}>
      {m2Pivot ? <group ref={hinge} position={m2Pivot}>
        <group position={m2Pivot.map((coordinate) => -coordinate)}>{children}</group>
      </group> : children}
    </group>
  )
}
function Lens({ center, span, reset, angle, boardFit }) {
  const control = useRef(),
    { camera, size, gl, scene } = useThree()
  const dest = useRef(null)
  const [x, y, z] = center
  useEffect(() => {
    const canvas = gl.domElement
    const picker = new T.Raycaster()
    const pointer = new T.Vector2()
    function pick(event) {
      const rect = canvas.getBoundingClientRect()
      pointer.set(
        2 * (event.clientX - rect.left) / rect.width - 1,
        1 - 2 * (event.clientY - rect.top) / rect.height,
      )
      camera.updateMatrixWorld()
      picker.setFromCamera(pointer, camera)
      picker.near = camera.near
      return picker.intersectObjects(scene.children, true).find(({ object }) => {
        if (!object.isMesh || object.material?.visible === false) return false
        for (let node = object; node; node = node.parent) if (!node.visible) return false
        return true
      })
    }
    function wheel(event) {
      if (!event.deltaY || !control.current) return
      // Take over wheel only. OrbitControls still handles drag and touch gestures.
      event.preventDefault()
      event.stopImmediatePropagation()
      const orbit = control.current
      const hit = pick(event)
      const forward = camera.getWorldDirection(new T.Vector3())
      const cosine = forward.dot(picker.ray.direction)
      const depth = hit ? hit.distance * cosine : camera.position.distanceTo(orbit.target)
      const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 600 : 1)
      const scale = Math.exp(T.MathUtils.clamp(pixels * 0.0018, -0.65, 0.65))
      const next = T.MathUtils.clamp(depth * scale, orbit.minDistance, orbit.maxDistance)
      if ((scale < 1 && next >= depth) || (scale > 1 && next <= depth)) return
      dest.current = null
      // Translate along the pointer ray, keeping the hit at the same screen pixel.
      camera.position.addScaledVector(picker.ray.direction, (depth - next) / cosine)
      orbit.target.copy(camera.position).addScaledVector(forward, next)
      orbit.update()
    }
    function focus(event) {
      const hit = pick(event)
      if (!hit || event.button !== 0) return
      const distance = T.MathUtils.clamp(hit.distance * 0.45, 0.22, 2.5)
      dest.current = {
        target: hit.point,
        eye: hit.point.clone().addScaledVector(camera.getWorldDirection(new T.Vector3()), -distance),
      }
    }
    canvas.addEventListener('wheel', wheel, { capture: true, passive: false })
    canvas.addEventListener('dblclick', focus)
    return () => {
      canvas.removeEventListener('wheel', wheel, true)
      canvas.removeEventListener('dblclick', focus)
    }
  }, [camera, gl, scene])
  useEffect(() => {
    const dist = span * (boardFit ? 1.84 : 1.92) * Math.max(1, ((boardFit ? 0.86 : 1.13) * size.height) / size.width)
    const target = new T.Vector3(x, y, z)
    dest.current = {
      target,
      eye: target
        .clone()
        .add(
          new T.Vector3(...(angle || [span < 4 ? 0.265 : -0.205, 0.152, 1]))
            .normalize()
            .multiplyScalar(dist),
        ),
    }
  }, [camera, x, y, z, span, size.width, size.height, reset, angle, boardFit])
  useFrame((_, dt) => {
    const d = dest.current,
      o = control.current
    if (!d || !o) return
    const t = 1 - Math.exp(-dt * 8)
    camera.position.lerp(d.eye, t)
    o.target.lerp(d.target, t)
    o.update()
    if (camera.position.distanceTo(d.eye) < 0.001) dest.current = null
  })
  return (
    <OrbitControls
      ref={control}
      onStart={() => (dest.current = null)}
      minDistance={0.16}
      zoomToCursor
      maxDistance={32}
      makeDefault
      enableDamping
    />
  )
}
const boardAngle = [0.47,0.21,1]
const ramAngle = [-0.23,0.39,1]
const assembledRamAngle = [1.41,0.24,0.78]
const waterAngle = [-0.2, -0.38, 1]
const driveSideAngle = [.105,.12,1]
const northAngle = [.54,.21,1]
const suprimAngle = [.06,-1,.47]
const explodedAngle = [1.13,.47,1]
const angles = {
  Case: [0.94,0.34,1],
  Cooler: [1.47, 0.56, 1],
  SSD: [0.19, 0.36, 1],
  HDD: [0.28, 1, 0.46],
  GPU: [0.36, -0.93, 1],
  Memory: [1.25, 0.15, 0.73],
  PSU: [0.51, 0.46, 1],
}
function Model({ selection: installed, focus, run, spread, reset, pending, install, solo, seatPortal, showSeat, service, selectService, openFastener, confirmSeated, confirmDocked }) {
  const viewportWidth = useThree((state) => state.size.width)
  const selection = useMemo(
    () => (pending ? { ...installed, [focus]: pending.id } : installed),
    [installed, pending, focus],
  )
  const rig = useMemo(() => buildRig(selection, hardwareIndex.pc), [selection])
  const dimensions = hardwareIndex.pc.get(selection.Case)?.compatible.dimensions
  const l = useMemo(() => assemblyLayout(selection, rig, dimensions), [selection, rig, dimensions])
  const clearance = useMemo(() => assemblyPlacement(selection, hardwareIndex.pc, rig, l), [selection, rig, l])
  const { cooling } = clearance
  const isolated = !!((solo || (pending && clearance.issue)) && (pending || installed[focus]))
  const { at, cpu, ram, drive, gpuCenter } = l
  const water = cooling.radiator
  const studioBoard = l.detailed && !selection.Case
  const fury = selection.Memory === showcase.Memory
  const north = selection.Case === showcase.Case
  const premiumGPU = isDetailedGPU(selection.GPU)
  const positions = {
    Motherboard: at([l.w / 2, l.h / 2], 0.12),
    CPU: at(cpu, 0.136),
    Memory: at([ram[0] + (isolated && fury ? 0 : (l.pitch ?? 0.135)), ram[1]], 0.32),
    Cooler: water ? cooling.roof.center : at(cpu, 0.84),
    SSD: selection.SSD === alternates.SSD ? l.sataSeat : rig.SSD.isM2 ? at(drive, 0.116) : [1.3, 0.88, 0.7],
    GPU: gpuCenter,
    HDD: selection.HDD === showcase.HDD ? [.59,.70,0] : isolated ? [1.295, 0.41, 0.008] : [1.3, 0.44, 0.68],
    PSU: selection.PSU === showcase.PSU ? [-1.41,.69,0] : [-2.108 + rig.PSU.length / 2, 0.61, 0],
    Case: dimensions ? [dimensions[0]/200-2.18, dimensions[2]/200,0] : [0.11, 2.23, 0],
  }
  const spans = {
    Motherboard: l.h + 0.296,
    CPU: isolated ? 0.576 : 0.939,
    Memory: isolated && fury ? 1.31 : 1.98,
    Cooler: water ? water.length + 0.7 : 2.06,
    SSD: selection.SSD === alternates.SSD ? (isolated ? 1.24 : 1.87) : isolated ? (isDetailedNvme(selection.SSD) ? 0.825 : 1.05) : 1.826,
    GPU: rig.GPU.length + (premiumGPU && isolated ? 0.36 : 0.76),
    HDD: isolated ? 1.716 : 2.15,
    PSU: 2.12,
    Case: dimensions ? dimensions[2]/100+0.73 : 5.1,
  }
  const hidden =
    focus === 'CPU'
      ? ['Cooler']
      : focus === 'Motherboard'
        ? ['Cooler', 'GPU', 'Memory', 'SSD', 'CPU']
        : focus === 'SSD' && rig.SSD.isM2
          ? ['GPU', 'Cooler']
          : focus === 'Memory'
            ? ['Cooler']
            : []
  const lifts = {
    Case: 0,
    Motherboard: 0.67,
    CPU: 1.31,
    Memory: 1.53,
    Cooler: 2.35,
    GPU: 1.73,
    PSU: 1.16,
    HDD: 1.16,
    SSD: 1.41,
  }
  const memorySeats = service && selection.Memory ? memoryMounts(l, rig.Memory.slots) : []
  const activeType = servicePart(service?.selected ?? '')
  const activeDetached = service?.removed.includes(service.selected)
  const dockFor = (part, memoryIndex) => {
    const mount = memorySeats[memoryIndex] ?? positions[part]
    const right = dimensions ? dimensions[0] / 100 - 2.18 : 2.24
    const bench = serviceBenchView(part, hardwareIndex.pc.get(selection[part]))
    const parking = bench ? 1.0 : part === 'Case' ? 1.35
      : right + Math.min(1.8, spans[part] / 2 || .45) + .45 - mount[0]
    return [parking, 0, bench ? 1.45 : 2.2]
  }
  const activeMemoryIndex = activeType === 'Memory' ? Number(service.selected.split(':')[1]) : undefined
  const servicePosition = service && positions[activeType]
    ? (memorySeats[activeMemoryIndex] ?? positions[activeType]) : null
  const activeDock = servicePosition && dockFor(activeType, activeMemoryIndex)
  const narrowDock = activeDetached && viewportWidth < 480
  const driveClose = service?.selected === 'SSD' && rig.SSD.isM2 && activeDetached
  let serviceCamera = positions.Case
  let serviceSpan = spans.Case
  if (servicePosition && activeDock) {
    if (driveClose) {
      const parked = service.docked.includes('SSD')
      serviceCamera = servicePosition.map((coordinate, axis) => coordinate + (parked ? activeDock[axis] : 0))
      serviceSpan = parked ? 1.12 : 1.65
    } else if (narrowDock) {
      serviceCamera = servicePosition.map((coordinate, axis) => coordinate + activeDock[axis])
      serviceSpan = (spans[activeType] ?? 2.12) + .25
    } else if (service.bench) {
      serviceCamera = servicePosition.map((coordinate, axis) => coordinate + (activeDetached ? activeDock[axis] * .5 : 0))
      serviceSpan = (spans[activeType] ?? 2.12) + (activeDetached ? 1.4 : .25)
    } else if (activeDetached) {
      serviceCamera = [positions.Case[0] + 1.45, positions.Case[1], .93]
      serviceSpan = 7.35
    }
  }
  const serviceAngle = service ? [.18, .19, 1] : null
  const m2Side = l.m2Side ?? 1
  const m2Pivot = service && rig.SSD.isM2 ? at([drive[0] + .40 * m2Side, drive[1]],
    l.detailed ? (l.seatHeight ?? 6.1) / 100 : .095) : null
  const fastenerMarks = service && !activeDetached && openFastener && viewportWidth >= 510
    ? partFasteners(service.selected, selection.Motherboard, service.target)
      .filter((spec) => !water || activeType !== 'Cooler' || ['pumpTopLeft', 'radiatorRight'].includes(spec.id)) : []
  function fastenerPosition(id) {
    if (id === 'gpuScrew') return [-2.103, gpuCenter[1] + rig.GPU.thickness * .46 + .12, gpuCenter[2] + .50]
    if (id === 'gpuLatch') {
      const origin = l.point && l.slots?.[0] ? l.point(l.slots[0]) : [.18, l.slot]
      return at([origin[0] + (l.tomahawk ? .96 : .93), origin[1] - .04], .18)
    }
    if (id === 'cpuLever') return at([cpu[0] + .24, cpu[1] + .15], .2)
    if (id === 'cpuPlate') return at([cpu[0] - .14, cpu[1] - .23], .16)
    if (id === 'coolerLeft' || id === 'coolerRight') {
      return at([cpu[0] + (id === 'coolerLeft' ? -.38 : .38), cpu[1]], .35)
    }
    if (id === 'pumpTopLeft') return at([cpu[0] - .25, cpu[1] - .22], .41)
    if (id === 'radiatorRight' && cooling.roof) return [cooling.roof.right - .16, cooling.roof.center[1] - .095, cooling.roof.center[2]]
    if (id === 'driveScrew') return at([drive[0] - .40 * (l.m2Side ?? 1), drive[1]], .13)
    const seat = memorySeats[activeMemoryIndex]
    return [seat[0], seat[1] + (id === 'ramTop' ? .72 : -.72), seat[2] + .13]
  }
  const particles = Object.keys(lifts).flatMap((type) => service && type === 'Memory'
    ? memorySeats.map((_, memoryIndex) => ({ type, memoryIndex, key: `Memory:${memoryIndex}` }))
    : [{ type, key: type }])
  return (
    <>
      <Lens
        boardFit={!service && !spread && ((!focus && studioBoard) || (focus === 'Motherboard' && l.detailed))}
        angle={serviceAngle || (north && spread ? explodedAngle
          : north && selection.SSD === alternates.SSD && (!focus || focus === 'SSD') && !isolated ? driveSideAngle
          : north && !focus && !spread ? northAngle
          : premiumGPU && isolated && focus === 'GPU' ? suprimAngle
          : focus === 'Memory' && fury ? (isolated ? ramAngle : assembledRamAngle)
          : (!focus && studioBoard && !spread) || (l.detailed && focus === 'Motherboard') ? boardAngle
          : isolated ? (focus === 'Cooler' && water ? waterAngle : angles[focus]) : null)}
        center={service ? serviceCamera : spread ? [0.1, 2.3, 1.25] : positions[focus] || (studioBoard ? positions.Motherboard : positions.Case)}
        span={service ? serviceSpan : spread ? 6.86 : spans[focus] || (studioBoard ? 3.12 : spans.Case)}
        reset={reset}
      />
      {particles.map(
        ({ type, key, memoryIndex }) =>
          selection[type] &&
          (!isolated || type === focus) &&
          (type !== clearance.part || !clearance.issue || isolated || (service && service.removed.includes(key))) &&
          !hidden.includes(type) && (
            <Lift
              key={service ? `${service.version}-${key}` : selection[type]}
              type={type}
              serviceKey={service ? key : undefined}
              dock={service ? dockFor(type, memoryIndex) : null}
              parked={service?.removed.includes(key)}
              onSeated={service?.settling.includes(key) ? confirmSeated : null}
              onDocked={key === 'SSD' && m2Pivot && service.removed.includes(key) && !service.docked.includes(key) ? confirmDocked : null}
              m2Pivot={type === 'SSD' ? m2Pivot : null}
              m2Side={m2Side}
              visible={!service || ((!service.bench || service.selected === key) &&
                (!service.removed.includes(key) || service.selected === key))}
              pick={service && (!service.bench || service.selected === key) &&
                (!service.removed.includes(key) || service.selected === key) ? () => selectService(key) : null}
              amount={spread ? lifts[type] : pending?.type === type && !isolated ? 0.34 : 0}
            >
              <Suspense fallback={null}>
                <Unit
                  driveMounted={!isolated && !!selection.SSD && rig.SSD.isM2 && !hidden.includes('SSD')}
                  isolated={isolated}
                  type={type}
                  item={hardwareIndex.pc.get(selection[type])}
                  {...{ rig, l, run, cooling, memoryIndex }}
                />
              </Suspense>
            </Lift>
          ),
      )}
      {selection.PSU &&
        selection.Motherboard &&
        Object.hasOwn(caseAssets, selection.Case) &&
        dimensions &&
        !service?.bench &&
        !service?.removed.some((key) => ['PSU', 'Motherboard', 'Case'].includes(key)) &&
        !pending &&
        !spread &&
        !isolated &&
        <BoardPower caseId={selection.Case} layout={l} height={dimensions[2]} width={dimensions[1]} />}
      {selection.GPU &&
        Object.hasOwn(caseAssets, selection.Case) &&
        dimensions &&
        selection.PSU &&
        !service?.bench &&
        !service?.removed.some((key) => ['PSU', 'GPU', 'Case'].includes(key)) &&
        clearance.part !== 'GPU' &&
        !pending &&
        rig.GPU.connectorCount > 0 &&
        !hidden.includes('GPU') &&
        !spread &&
        !isolated && (
          <GraphicsPower selection={selection} rig={rig} gpuCenter={gpuCenter} width={dimensions[1]} />
        )}
      {showSeat && pending && !isolated && (
        <Html portal={seatPortal} position={positions[pending.type]} center zIndexRange={[4, 3]}>
          <button className="seat" onClick={install}>
            ＋ 安装到此处
          </button>
        </Html>
      )}
      {fastenerMarks.map((spec) => (
        <Html key={`${service.selected}-${spec.id}`} portal={seatPortal} position={fastenerPosition(spec.id)} center zIndexRange={[3, 2]}>
          <button className="fastener-marker" data-fastener-marker={spec.id}
            onClick={(event) => { event.stopPropagation(); openFastener(spec.id) }}>
            {spec.label}<small>{fastenerStateLabel(spec, fastenerValue(service.locks, service.selected, spec.id))}</small>
          </button>
        </Html>
      ))}
    </>
  )
}
export default function Rig(props) {
  const seatPortal = useRef(null)
  const hero = isBlender(props.pending?.id) || Object.values(props.selection).some(isBlender)
  return <>
    <div ref={seatPortal} className="seat-portal" />
    <Canvas
      shadows
      camera={{ position: [-2.13, 3.75, 9.66], fov: 34, near: 0.006, far: 90 }}
      gl={{ antialias: true }}
      dpr={[1, 1.75]}
    >
      <Environment resolution={hero ? 256 : 128} environmentIntensity={hero ? 0.84 : 0.62}>
        <Lightformer
          intensity={6}
          position={[0, 4, -2]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[9, 3, 1]}
        />
        <Lightformer
          intensity={4}
          color="#bad7ff"
          position={[-5, 1, 1]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[4, 9, 1]}
        />
        <Lightformer
          intensity={5}
          color="#ffdbac"
          position={[5, 0, 1]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[2, 6, 1]}
        />
        {hero && <>
          <Lightformer intensity={2.2} position={[0,-4,1]} rotation={[-Math.PI/2,0,0]} scale={[7,2,1]}/>
          <Lightformer intensity={3.9} color="#d5e6ff" position={[3.4,1.6,5.2]} rotation={[0,Math.PI+0.52,0]} scale={[1.12,7,1]}/>
          <Lightformer intensity={2.95} color="#fff3dd" position={[-2,4,3]} rotation={[0.8,Math.PI-0.47,0]} scale={[6,0.85,1]}/>
        </>}
        <Lightformer intensity={2} position={[0, 1, 6]} scale={[6, 5, 1]} />
      </Environment>
      {hero && <directionalLight position={[1,-6,1.5]} intensity={props.focus === 'GPU' && (props.solo || props.pending) ? 2.8 : .47} color="#d6e5ff" />}
      <hemisphereLight intensity={0.41} color="#dce8ff" groundColor="#666677" />
      <directionalLight
        castShadow
        position={[-3, 5, 9]}
        intensity={2.89}
        color="#fff2de"
        shadow-mapSize={[2048, 2048]}
        shadow-normalBias={hero ? 0.00135 : 0.004}
        shadow-bias={hero ? -0.000018 : -0.00012}
        shadow-camera-top={5.6}
        shadow-camera-bottom={-2}
      />
      <pointLight position={[-1.65, 3.92, 1.85]} intensity={1.48} color="#badaff" />
      <directionalLight position={[4, 3, -5]} intensity={3.1} color="#c2dafa" />
      <Suspense fallback={null}>
        <Model {...props} seatPortal={seatPortal} />
      </Suspense>
      <Finish />
    </Canvas>
  </>
}
