import { boardLayout } from './boardLayout'
import { useMemo, useLayoutEffect, useRef, useEffect } from 'react'
import * as T from 'three'

export function Batch({ items, round = false, metal = 0.26 }) {
  const ref = useRef()
  useLayoutEffect(() => {
    const m = ref.current,
      matrix = new T.Matrix4()
    items.forEach(([x, y, z, w, h, d, color], i) => {
      matrix.makeScale(w, h, d)
      if (round) matrix.makeRotationX(Math.PI / 2).scale(new T.Vector3(w, d, h))
      matrix.setPosition(x, y, z)
      m.setMatrixAt(i, matrix)
      m.setColorAt(i, new T.Color(color))
    })
    m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true
    m.computeBoundingSphere()
  }, [items, round])
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, items.length]} castShadow receiveShadow>
      {round ? <cylinderGeometry args={[0.5, 0.5, 1, 16]} /> : <boxGeometry />}
      <meshStandardMaterial metalness={metal} roughness={metal > 0.5 ? 0.34 : 0.55} />
    </instancedMesh>
  )
}
export function BoardDetail({ w, h }) {
  const [chips, caps, pads] = useMemo(() => {
    const chips = [],
      caps = [],
      pads = []
    const nickel = '#c5c7c7',
      carbon = '#1d2126'
    for (let i = 0; i < 8; i++) {
      const x = -0.92 + i * 0.137
      chips.push([x, 0.81, 0.069, 0.115, 0.114, 0.081, '#45494d'])
      caps.push(
        [x, 0.703, 0.089, 0.071, 0.071, 0.118, nickel],
        [x, 0.703, 0.15, 0.061, 0.061, 0.005, '#a8aba8'],
      )
      chips.push([x, 0.72, 0.154, 0.053, 0.013, 0.005, '#374853'])
    }
    for (let i = 0; i < 7; i++) {
      const y = 0.025 + i * 0.09
      caps.push(
        [-0.93, y, 0.092, 0.075, 0.075, 0.125, '#58616a'],
        [-0.93, y, 0.157, 0.069, 0.069, 0.006, nickel],
      )
      chips.push([-1.044, y, 0.065, 0.098, 0.074, 0.065, '#53565c'])
    }
    for (let i = 0; i < 12; i++) {
      const x = -0.89 + 0.144 * i
      for (const y of [-0.186, -0.47, -0.83]) {
        if (Math.abs(x) > w / 2 - 0.07 || Math.abs(y) > h / 2 - 0.03 || (x > 0.04 && y < -0.3)) continue
        chips.push([x, y, 0.042, 0.074, 0.037, 0.024, carbon])
        for (let j = 0; j < 5; j++)
          pads.push([x - 0.028 + j * 0.014, y, 0.037, 0.007, 0.058, 0.012, nickel])
      }
    }
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 32; j++) {
        pads.push([0.5 + i * 0.135, 0.42 + (j - 15.5) * 0.04, 0.083, 0.016, 0.021, 0.003, '#a98946'])
      }
    for (const x of [-w / 2 + 0.075, w / 2 - 0.075])
      for (const y of [-h / 2 + 0.08, 0, h / 2 - 0.08]) {
        caps.push(
          [x, y, 0.034, 0.084, 0.084, 0.01, '#ad9560'],
          [x, y, 0.043, 0.052, 0.052, 0.011, '#13191d'],
        )
      }
    for (let j = 0; j < 27; j++)
      for (let k = 0; k < 27; k++) {
        if (j > 7 && j < 19 && k > 7 && k < 19) continue
        pads.push([
          -0.54 + (j - 13) * 0.014,
          0.42 + (k - 13) * 0.014,
          0.079,
          0.009,
          0.009,
          0.006,
          '#d8b66c',
        ])
      }
    for (let i = 0; i < 4; i++)
      for (const sign of [-1, 1])
        chips.push([0.5 + i * 0.135 + sign * 0.028, 0.42, 0.089, 0.012, 1.36, 0.02, '#43464a'])
    for (let i = 0; i < 18; i++) {
      const x = -1.06 + i * 0.098,
        y = -h / 2 + 0.069
      if (i % 6 === 5) continue
      chips.push([x, y, 0.049, 0.089, 0.091, 0.042, '#111418'])
      for (let j = 0; j < 4; j++)
        pads.push([
          x + ((j % 2) - 0.5) * 0.04,
          y + (Math.floor(j / 2) - 0.5) * 0.04,
          0.086,
          0.009,
          0.009,
          0.064,
          '#cfad74',
        ])
    }
    for (const x of [0.06, 0.19, 0.32])
      for (let j = 0; j < 9; j++) {
        const y = j * 0.082 + 0.047
        chips.push([x, y, 0.038, 0.048, 0.026, 0.019, carbon])
        for (const sign of [-1, 1]) pads.push([x + sign * 0.026, y, 0.039, 0.01, 0.024, 0.019, nickel])
      }
    const connector = 0.42 + (0.88 * (w / 2 - 0.49)) / 1.09
    for (let j = 0; j < 12; j++)
      for (const side of [-1, 1])
        chips.push([connector + side * 0.038, 0.014 + j * 0.034, 0.192, 0.056, 0.026, 0.006, '#020508'])
    return [chips, caps, pads]
  }, [w, h])
  return (
    <>
      <Batch items={chips} />
      <Batch items={caps} round metal={0.78} />
      <Batch items={pads} metal={0.67} />
    </>
  )
}

export function ChassisDetail({ shroud, board, width, depth, height }) {
  const [rails, heads] = useMemo(() => {
    const rails = [],
      heads = []
    const x0 = -2.18,
      x1 = x0 + depth,
      z = width - 1.05,
      c = (x0 + x1) / 2
    for (const y of [0.09, height - 0.09]) {
      rails.push([c, y, z - 0.045, depth, 0.15, 0.08, '#252931'])
      for (let j = 0; j < 25; j++)
        rails.push([c + ((j - 12) * depth) / 28, y, z - 0.002, 0.076, 0.033, 0.012, '#080a0e'])
    }
    for (const x of [x0 + 0.055, x1 - 0.055]) {
      rails.push([x, height / 2, z - 0.04, 0.115, height, 0.088, '#23262b'])
      for (const y of [0.14, 1.1, height - 1.1, height - 0.14]) {
        heads.push([x, y, z + 0.012, 0.071, 0.071, 0.025, '#8c9296'])
        rails.push(
          [x, y, z + 0.026, 0.044, 0.009, 0.003, '#16171a'],
          [x, y, z + 0.026, 0.009, 0.044, 0.003, '#16171a'],
        )
      }
    }


    if(shroud){
      rails.push([c,1.065,z-.095,depth-.14,.19,.052,'#202630'],[c,1.149,z-.061,depth-.14,.016,.024,'#626974'])
      for(const side of [-1,1]){
        const x=c+side*(depth/2-.24)
        rails.push([x,.564,z-.116,.32,.82,.04,'#252a32'])
        for(let i=0;i<12;i++)rails.push([x,.248+i*.058,z-.094,.21,.027,.009,'#080b10'])
        for(let i=0;i<17;i++)rails.push([x-side*(.26+i*.081),1.071,z-.065,.036,.095,.013,'#090c0f'])
        for(let i=0;i<14;i++)for(let j=0;j<7;j++)
         rails.push([x-side*(.28+i*.088),1.161,z-.21-j*.099,.047,.003,.06,'#07090c'])
      }
    }
    const channel=x1-.86
    rails.push([channel,2.76,-.956,.412,2.97,.07,'#1b2028'])
    for(const s of [-1,1]){
      rails.push([channel+s*.203,2.76,-.885,.026,2.97,.107,'#464d57'])
      for(let i=0;i<2;i++)heads.push([channel+s*.15,1.36+2.8*i,-.91,.058,.058,.02,'#858b90'])
      for(let i=0;i<25;i++)rails.push([channel+s*.087,1.595+i*.097,-.919,.115,.042,.011,'#070a10'])
    }
    const layout = boardLayout(board)
    for (const hole of layout.mounts) {
      const [x,y] = layout.at(hole)
      heads.push([x,y,-.9715,.072,.072,.047,'#bd9352'],[x,y,-.947,.036,.036,.002,'#121419'])
    }
    for (let j = 0; j < 3; j++) {
      const y = 1.72 + j * 0.865
      if (y + 0.3 > height) continue
      rails.push(
        [x1 - 1.244, y, -0.975, 0.269, 0.589, 0.036, '#50535a'],
        [x1 - 1.244, y, -0.952, 0.24, 0.55, 0.02, '#090c10'],
      )
      for (let i = -3; i <= 3; i++)
        rails.push([x1 - 1.244, y + i * 0.072, -0.939, 0.205, 0.056, 0.012, '#21242a'])
    }
    for (const y of [1.28, height - 0.34]) {
      rails.push([c, y, -0.988, depth - 0.23, 0.044, 0.056, '#54575d'])
    }
    for (let i = 0; i < 42; i++)
      rails.push([c + ((i - 20.5) * depth) / 46, height - 0.06, z - 0.17, 0.026, 0.06, 0.31, '#252931'])
    return [rails, heads]
  }, [width, depth, height, board, shroud])
  return (
    <>
      <Batch items={rails} />
      <Batch items={heads} round metal={0.78} />
    </>
  )
}

// A physical model plate, scaled to its mounting face.
export function Plate({ text, width, height, position, rotation }) {
  const map = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 768
    c.height = 160
    const g = c.getContext('2d')
    g.fillStyle = '#1a2026'
    g.fillRect(0, 0, 768, 160)
    g.fillStyle = '#eef0eb'
    g.font = 'bold 83px Arial'
    g.textAlign = 'center'
    g.fillText(text, 384, 111, 722)
    const t = new T.CanvasTexture(c)
    t.colorSpace = T.SRGBColorSpace
    t.anisotropy = 8
    return t
  }, [text])
  useEffect(() => () => map.dispose(), [map])
  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={[width, height]} />
      <meshStandardMaterial map={map} roughness={0.48} metalness={0.19} />
    </mesh>
  )
}

function Loom({ paths }) {
  return paths.map((path, i) => (
    <mesh key={i} castShadow receiveShadow>
      <tubeGeometry
        args={[new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p))), 30, 0.016, 8, false]}
      />
      <meshStandardMaterial color={i % 3 === 1 ? '#44494e' : '#202327'} roughness={0.66} />
    </mesh>
  ))
}

export function Harness({ rig, selection }) {
  const paths = useMemo(() => {
    const result = [],
      exit = (rig.Case?.depth ?? 4.36) - 3.424
    const layout = boardLayout(rig.Motherboard,rig.GPU)
    if (selection.Motherboard) {
      const [x,py] = layout.at(layout.power)
      for (let i = -5; i <= 5; i++) {
        const y = py + i * 0.034
        result.push([
          [x, y, -0.83],
          [x + 0.03, y, -0.61],
          [x + 0.19, y, -0.53],
          [exit - 0.04, y + 0.01, -0.68],
          [exit, y + 0.01, -0.956],
        ])
      }
    }
    if (selection.GPU) {
      const { length, thickness, connectorCount, wideConnector } = rig.GPU
      const w = wideConnector ? 0.3 : 0.17
      for (let j = 0; j < connectorCount; j++)
        for (let i = -2; i <= 2; i++) {
          const x =
            layout.gpuCenter[0] + (connectorCount === 1 ? length * 0.3 : length * 0.26 + j * (w + 0.05)) + i * 0.031
          const y = layout.gpuCenter[1] + thickness / 2
          result.push([
            [x, y + 0.04, layout.gpuCenter[2]-.1],
            [x, y + 0.245, -0.5],
            [x + 0.08, y + 0.3, -0.17],
            [x + 0.19, y + 0.19, 0.32],
            [x + 0.21, y - 0.22, 0.415],
            [x + 0.35, 1.52, 0.38],
            [x + 0.37, 1.15, 0.17],
          ])
        }
    }
    return result
  }, [rig, selection])
  return <Loom paths={paths} />
}

// PCB artwork uses the same local coordinates as the component placements.
export function pcbSurface(w, h) {
  const canvas = document.createElement('canvas')
  canvas.width = 1536
  canvas.height = 1280
  const g = canvas.getContext('2d')
  g.fillStyle = '#172126'
  g.fillRect(0, 0, 1536, 1280)
  g.translate(768, 640)
  g.scale(1536 / w, -1280 / h)
  g.lineWidth = 0.002
  for (let i = 0; i < 76; i++) {
    const y = 0.64 - i * 0.009,
      offset = Math.floor(i / 8) * 0.014
    g.strokeStyle = i % 4 ? '#38433e' : '#293534'
    g.beginPath()
    g.moveTo(-0.27, y)
    g.lineTo(-0.06 + offset, y)
    g.lineTo(0.145 + offset, y + 0.205)
    g.lineTo(0.58 + i * 0.007, y + 0.205)
    g.stroke()
    g.beginPath()
    g.moveTo(-1.32, -0.56 - i * 0.006)
    g.lineTo(-0.91 + i * 0.009, -0.56 - i * 0.006)
    g.lineTo(-0.81 + i * 0.009, -0.46 - i * 0.006)
    g.lineTo(0.36, -0.46 - i * 0.006)
    g.stroke()
  }
  for (let i = 0; i < 800; i++) {
    const x = (((i * 617) % 797) / 797) * w - w / 2,
      y = (((i * 179) % 769) / 769) * h - h / 2
    g.fillStyle = i % 3 ? '#526058' : '#978668'
    g.fillRect(x, y, 0.007, 0.007)
    g.fillStyle = '#121a20'
    g.fillRect(x + 0.002, y + 0.002, 0.003, 0.003)
  }
  for (const [x, y, a, b] of [
    [-0.54, 0.42, 0.61, 0.61],
    [0.705, 0.42, 0.49, 1.4],
    [0.5, -0.62, 0.76, 0.48],
    [-0.28, -0.32, 1.53, 0.12],
    [-1.08, 0.83, 0.57, 0.93],
  ]) {
    g.fillStyle = '#02060490'
    g.shadowColor = '#000'
    g.shadowBlur = 21
    g.fillRect(x - a / 2, y - b / 2, a, b)
    g.shadowBlur = 0
    g.strokeStyle = '#87928c'
    g.strokeRect(x - a / 2, y - b / 2, a, b)
  }
  g.scale(1, -1)
  g.fillStyle = '#d7ddcf'
  g.font = 'bold .036px monospace'
  for (const [x, y, name] of [
    [-0.84, 0.077, 'LGA  /  CPU'],
    [-1.19, 0.43, 'PCI_E1'],
    [-1.19, 0.763, 'PCI_E2'],
    [0.39, 0.935, 'CHIPSET'],
    [0.98, 0.19, 'ATX_PWR'],
    [-0.8, 1.153, 'M2_1'],
    [-0.02, -0.9, 'CPU_FAN'],
    [-1.29, 1.123, 'HD_AUDIO'],
  ])
    g.fillText(name, x, y)
  for (let i = 0; i < 4; i++) g.fillText(['A1', 'A2', 'B1', 'B2'][i], 0.476 + i * 0.135, 0.39)
  const t = new T.CanvasTexture(canvas)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 8
  return t
}

export function useGrain(brushed = false) {
  const map = useMemo(() => {
    const data = new Uint8Array(512 * 512)
    for (let i = 0; i < data.length; i++) {
      const n = brushed
        ? Math.sin(Math.floor(i / 512) * 137.9) * 0.72 + Math.sin(i * 17.4) * 0.28
        : Math.sin(i * 86.31) * Math.cos(i * i * 0.0021)
      data[i] = Math.round(192 + 60 * n)
    }
    const t = new T.DataTexture(data, 512, 512, T.RedFormat)
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.generateMipmaps = true
    t.minFilter = T.LinearMipmapLinearFilter
    t.magFilter = T.LinearFilter
    t.needsUpdate = true
    return t
  }, [brushed])
  useEffect(() => () => map.dispose(), [map])
  return map
}
