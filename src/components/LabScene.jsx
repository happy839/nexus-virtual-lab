import { Suspense, useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei/core/OrbitControls.js'
import * as THREE from 'three'
import {
  DataWorkbench,
  NetworkCore,
  SecurityBay,
  ServerRackStation,
} from './lab/StationModels'
import LabRoom, { LightBeacon } from './lab/LabRoom'

const stationComponents = {
  serverRack: ServerRackStation,
  networkCore: NetworkCore,
  dataWorkbench: DataWorkbench,
  securityBay: SecurityBay,
}

function roundedRect(context, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2)
  context.beginPath()
  context.moveTo(x + r, y)
  context.arcTo(x + width, y, x + width, y + height, r)
  context.arcTo(x + width, y + height, x, y + height, r)
  context.arcTo(x, y + height, x, y, r)
  context.arcTo(x, y, x + width, y, r)
  context.closePath()
}

function createStationLabelTexture(station, zone, selected, hovered) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 128
  const context = canvas.getContext('2d')

  if (!context) return null

  context.clearRect(0, 0, canvas.width, canvas.height)

  context.fillStyle = selected
    ? 'rgba(10, 16, 19, 0.97)'
    : 'rgba(8, 12, 15, 0.88)'
  roundedRect(context, 4, 18, 504, 92, 12)
  context.fill()

  context.strokeStyle = selected
    ? zone.tone
    : hovered
      ? 'rgba(157, 184, 190, 0.46)'
      : 'rgba(157, 184, 190, 0.22)'
  context.lineWidth = selected ? 3 : 2
  context.stroke()

  context.globalAlpha = selected ? 0.2 : 0.13
  context.fillStyle = zone.tone
  roundedRect(context, 18, 32, 70, 64, 8)
  context.fill()
  context.globalAlpha = 1

  context.fillStyle = zone.tone
  context.font = '600 25px "Segoe UI", sans-serif'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(zone.index, 53, 65)

  context.textAlign = 'left'
  context.fillStyle = '#edf1ee'
  context.font =
    '500 31px "Microsoft YaHei", "PingFang SC", "Segoe UI", sans-serif'
  context.fillText(station.name, 108, 56)

  context.fillStyle = '#7f8e90'
  context.font =
    '500 17px "Microsoft YaHei", "PingFang SC", "Segoe UI", sans-serif'
  context.fillText(`${station.statusLabel}  /  ${zone.code}`, 109, 88)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.minFilter = THREE.LinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.needsUpdate = true
  return texture
}

function StationLabel({ station, zone, selected, hovered }) {
  const texture = useMemo(
    () => createStationLabelTexture(station, zone, selected, hovered),
    [hovered, selected, station, zone],
  )
  const spriteRef = useRef(null)

  useEffect(() => () => texture?.dispose(), [texture])

  useFrame((state) => {
    if (spriteRef.current) {
      spriteRef.current.position.y =
        3.64 + Math.sin(state.clock.elapsedTime * 1.4) * 0.035
    }
  })

  if (!texture) return null

  return (
    <sprite
      ref={spriteRef}
      position={[0, 3.64, 0]}
      scale={selected ? [2.42, 0.605, 1] : [2.28, 0.57, 1]}
      renderOrder={20}
    >
      <spriteMaterial
        map={texture}
        transparent
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
      />
    </sprite>
  )
}

function CameraRig({ view }) {
  const controlsRef = useRef(null)
  const transitionRef = useRef(null)
  const { camera } = useThree()

  useEffect(() => {
    if (!controlsRef.current) return

    transitionRef.current = {
      fromPosition: camera.position.clone(),
      toPosition: new THREE.Vector3(...view.position),
      fromTarget: controlsRef.current.target.clone(),
      toTarget: new THREE.Vector3(...view.target),
      startedAt: performance.now(),
      duration: 900,
    }
  }, [camera, view])

  useFrame(() => {
    const transition = transitionRef.current
    if (!transition || !controlsRef.current) return

    const elapsed = performance.now() - transition.startedAt
    const rawProgress = Math.min(elapsed / transition.duration, 1)
    const progress = 1 - Math.pow(1 - rawProgress, 3)

    camera.position.lerpVectors(
      transition.fromPosition,
      transition.toPosition,
      progress,
    )
    controlsRef.current.target.lerpVectors(
      transition.fromTarget,
      transition.toTarget,
      progress,
    )
    controlsRef.current.update()

    if (rawProgress === 1) {
      transitionRef.current = null
    }
  })

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.075}
      rotateSpeed={0.55}
      zoomSpeed={0.75}
      panSpeed={0.55}
      minDistance={5}
      maxDistance={30}
      minPolarAngle={0.32}
      maxPolarAngle={Math.PI / 2.06}
      target={view.target}
    />
  )
}

function StationAnchor({
  station,
  zone,
  selected,
  hovered,
  onHover,
  onSelect,
  children,
}) {
  const ringRef = useRef(null)
  const StationModel = stationComponents[station.model]

  useFrame((state) => {
    if (ringRef.current) {
      const pulse = selected ? 1.04 + Math.sin(state.clock.elapsedTime * 2.2) * 0.045 : 1
      ringRef.current.scale.setScalar(pulse)
      ringRef.current.rotation.z = state.clock.elapsedTime * 0.08
    }
  })

  return (
    <group
      position={station.position}
      rotation={station.rotation}
      onClick={(event) => {
        event.stopPropagation()
        onSelect(station.id)
      }}
      onPointerOver={(event) => {
        event.stopPropagation()
        onHover(station.id)
        document.body.classList.add('is-pointing-station')
      }}
      onPointerOut={() => {
        onHover(null)
        document.body.classList.remove('is-pointing-station')
      }}
    >
      <StationModel active={selected || hovered} />
      {children}
      <StationLabel
        station={station}
        zone={zone}
        selected={selected}
        hovered={hovered}
      />

      <mesh
        position={[0, -0.04, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <circleGeometry args={[3.1, 64]} />
        <meshBasicMaterial
          color={zone.tone}
          transparent
          opacity={selected ? 0.09 : hovered ? 0.06 : 0.025}
          depthWrite={false}
        />
      </mesh>

      <mesh
        ref={ringRef}
        position={[0, 0.015, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <ringGeometry args={[2.7, 2.74, 64]} />
        <meshBasicMaterial
          color={zone.tone}
          transparent
          opacity={selected ? 0.9 : hovered ? 0.55 : 0.18}
          depthWrite={false}
        />
      </mesh>

      <mesh position={[0, 1.15, 0]}>
        <boxGeometry args={[4.8, 3.1, 3.4]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

    </group>
  )
}

function SceneContent({
  zones,
  selectedStationId,
  hoveredStationId,
  onHoverStation,
  onSelectStation,
  activeSession,
}) {
  const { camera } = useThree()

  useEffect(() => {
    camera.position.set(...[13.5, 10.5, 15])
    camera.lookAt(0, 1.2, 0)
  }, [camera])

  return (
    <>
      <color attach="background" args={['#080b0e']} />
      <fog attach="fog" args={['#080b0e', 22, 38]} />

      <ambientLight intensity={0.55} />
      <hemisphereLight
        color="#c9e9ef"
        groundColor="#11100d"
        intensity={0.65}
      />
      <directionalLight
        castShadow
        position={[7, 13, 8]}
        intensity={2.2}
        color="#fff4df"
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-far={35}
        shadow-camera-left={-14}
        shadow-camera-right={14}
        shadow-camera-top={14}
        shadow-camera-bottom={-14}
      />
      <pointLight
        position={[-8, 4.8, 3]}
        intensity={18}
        distance={10}
        color="#53d8d0"
      />
      <pointLight
        position={[8, 4.8, 2]}
        intensity={14}
        distance={9}
        color="#f0b35a"
      />
      <pointLight
        position={[0, 4.5, -6]}
        intensity={12}
        distance={11}
        color="#6b8cff"
      />

      <LabRoom />

      {zones.map((zone) => (
        <StationAnchor
          key={zone.station.id}
          station={zone.station}
          zone={zone}
          selected={
            selectedStationId === zone.station.id ||
            activeSession?.stationId === zone.station.id
          }
          hovered={hoveredStationId === zone.station.id}
          onHover={onHoverStation}
          onSelect={onSelectStation}
        >
          <LightBeacon color={zone.tone} />
        </StationAnchor>
      ))}
    </>
  )
}

export default function LabScene({
  zones,
  selectedStationId,
  hoveredStationId,
  cameraView,
  onHoverStation,
  onSelectStation,
  activeSession,
}) {
  return (
    <div className="lab-canvas" aria-label="三维虚拟实验室场景">
      <Canvas
        shadows
        dpr={[1, 1.65]}
        camera={{ position: cameraView.position, fov: 39, near: 0.1, far: 100 }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMappingExposure: 1.05,
        }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping
          gl.outputColorSpace = THREE.SRGBColorSpace
        }}
        onPointerMissed={() => onHoverStation(null)}
      >
        <Suspense fallback={null}>
          <SceneContent
            zones={zones}
            selectedStationId={selectedStationId}
            hoveredStationId={hoveredStationId}
            onHoverStation={onHoverStation}
            onSelectStation={onSelectStation}
            activeSession={activeSession}
          />
          <CameraRig view={cameraView} />
        </Suspense>
      </Canvas>
    </div>
  )
}
