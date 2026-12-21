import { furnish } from './furnish'
import * as T from 'three'

// All dimensions are in metres. Use the same footprints for movement and rendering.
export const benches = [3.2, 1.25, -0.7, -2.65].flatMap((z) => [1.55, -1.55].map((x) => ({ x, z })))
export function walkable(x, z) {
  return (
    Math.abs(x) < 3.84 &&
    Math.abs(z) < 4.85 &&
    z > -4.25 &&
    !benches.some((b) => Math.abs(x - b.x) < 1.1 && Math.abs(z - b.z) < 0.63)
  )
}

function paint(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 8
  return t
}

export function buildRoom() {
  let seed = 45
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const room = new T.Group(),
    boxes = [],
    lights = []
  const white = '#edeae3',
    steel = '#b4b8bd',
    black = '#252933',
    oak = '#d8b086',
    navy = '#224e81'
  function box(x, y, z, w, h, d, color = white, lit = false) {
    ;(lit ? lights : boxes).push([x, y, z, w, h, d, color])
  }
  function sheet(map, x, y, z, w, h, rx = 0, ry = 0, unlit = false) {
    const Mat = unlit ? T.MeshBasicMaterial : T.MeshStandardMaterial
    const m = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new Mat({ map, transparent: unlit, toneMapped: !unlit }),
    )
    m.position.set(x, y, z)
    m.rotation.set(rx, ry, 0)
    m.receiveShadow = !unlit
    room.add(m)
    return m
  }
  const flat = -Math.PI / 2
  const wood = paint(1024, 512, (c, w, h) => {
    c.fillStyle = '#e2be97'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 5200; i++) {
      c.fillStyle = i % 2 ? '#69390a0b' : '#fff7d51a'
      c.fillRect(random() * 1400 - 400, random() * h, random() * 420, 1)
    }
  })
  const mat = paint(1536, 640, (c, w, h) => {
    c.fillStyle = '#546980'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 180000; i++) {
      c.fillStyle = i % 2 ? '#ffffff13' : '#030c2118'
      c.fillRect(random() * w, random() * h, 1, 1)
    }
    c.strokeStyle = '#b5c2cd'
    c.lineWidth = 2
    c.strokeRect(10, 10, w - 20, h - 20)
    for (let i = 0; i < 140; i++) c.fillRect(65 + 10 * i, 612, 1, i % 5 ? 7 : 14)
    c.fillStyle = '#c2d2df'
    c.font = 'bold 19px Arial'
    c.fillText('ESD   /   STATIC CONTROL', 32, 49)
  })
  // Soft contact shadows at desktop scale, independent of sun shadow texel size.
  const contact = paint(1024, 512, (c) => {
    c.filter = 'blur(22px)'
    c.fillStyle = '#0e1421ad'
    c.fillRect(83, 79, 858, 354)
    c.filter = 'blur(5px)'
    c.fillStyle = '#13161b70'
    c.fillRect(106, 100, 812, 312)
  })
  function ground(x, z, w, d, y = 0.804, angle = 0) {
    const m = sheet(contact, x, y, z, w * 1.27, d * 1.63, flat, 0, true)
    m.rotateZ(angle)
    m.material.depthWrite = false
    m.material.opacity = 0.58
    return m
  }
  const shade = paint(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, '#19161cac')
    g.addColorStop(0.58, '#19161c55')
    g.addColorStop(1, '#19161c00')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
  function shadow(x, y, z, w, d) {
    const m = sheet(shade, x, y, z, w, d, flat, 0, true)
    m.material.depthWrite = false
    return m
  }
  const label = (text, bg = navy) =>
    paint(512, 200, (c) => {
      c.fillStyle = bg
      c.fillRect(0, 0, 512, 200)
      c.fillStyle = '#bebfba'
      for (const x of [23, 489])
        for (const y of [22, 178]) {
          c.beginPath()
          c.arc(x, y, 6, 0, Math.PI * 2)
          c.fill()
        }
      c.fillStyle = 'white'
      c.font = 'bold 136px Arial'
      c.textAlign = 'center'
      c.fillText(text, 256, 151)
    })
  const floor = paint(512, 512, (c, w, h) => {
    c.fillStyle = '#c1bfba'
    c.fillRect(0, 0, w, h)
    c.strokeStyle = '#aaa7a2'
    c.lineWidth = 3
    c.strokeRect(0, 0, w, h)
    for (let i = 0; i < 46000; i++) {
      c.fillStyle = i % 2 ? '#ffffff18' : '#2820200d'
      c.fillRect(random() * w, random() * h, 2, 2)
    }
  })
  floor.wrapS = floor.wrapT = T.RepeatWrapping
  floor.repeat.set(10, 12)
  const tile = sheet(floor, 0, 0, 0, 8.4, 10.4, flat)
  tile.material.roughness = 0.43
  tile.material.bumpMap = floor
  tile.material.bumpScale = 0.002

  for (const s of [-1, 1]) {
    box(0, 1.65, 5.2 * s, 8.5, 3.3, 0.1)
    box(0, 0.065, 5.14 * s, 8.4, 0.13, 0.035, steel)
    box(4.15 * s, 0.065, 0, 0.04, 0.13, 10.4, steel)
  }
  box(4.22, 1.65, 0, 0.1, 3.3, 10.4)
  box(-4.22, 0.4, 0, 0.1, 0.8, 10.4)
  box(-4.22, 3.14, 0, 0.1, 0.32, 10.4)
  box(-4.12, 0.8, 0, 0.26, 0.05, 10.4)
  for (let i = -5; i <= 5; i++) {
    box(-4.17, 1.9, i, 0.105, 2.2, 0.07, '#62686b')
    box(-4.12, 1.9, i, 0.02, 2.2, 0.035, steel)
    box(-4.04, 2.74, i + 0.25, 0.006, 0.54, 0.007, steel)
  }
  box(-4.16, 2.36, 0, 0.09, 0.045, 10.4, steel)
  for (let i = 0; i < 14; i++) box(-4.05, 2.98 - i * 0.035, 0, 0.065, 0.014, 10.4, '#ded6c9')
  box(0, 3.35, 0, 8.5, 0.12, 10.4, steel)
  for (let i = -5; i <= 5; i++)
    for (let j = -6; j <= 6; j++) box(0.8 * i, 3.29, 0.8 * j, 0.793, 0.04, 0.793, '#f2eee7')
  for (const x of [-2.4, 0, 2.4])
    for (const z of [-4, -1.6, 0.8, 3.2]) {
      box(x, 3.26, z, 1.48, 0.04, 0.32, steel)
      box(x, 3.234, z, 1.42, 0.015, 0.27, '#fffdf5', true)
    }
  // Air returns, timber door and observation pane on the right wall.
  for (const x of [-3.2, 3.2])
    for (const z of [-2.4, 2.4]) {
      box(x, 3.25, z, 1.4, 0.034, 0.31, steel)
      for (let j = -4; j <= 4; j++) box(x, 3.231, z + j * 0.029, 1.34, 0.009, 0.017, '#535356')
    }
  box(4.12, 1.19, -3.24, 0.11, 2.38, 1.26, '#966d48')
  box(4.05, 1.16, -3.24, 0.04, 2.32, 1.16, oak)
  box(4.02, 1.61, -3.24, 0.03, 0.85, 0.59, '#6b7477')
  box(4, 1.61, -3.24, 0.02, 0.79, 0.53, '#a7b5c0')
  box(3.97, 1, -2.93, 0.12, 0.04, 0.21, steel)
  for (let i = 0; i < 3; i++) {
    const z = -1.64 + i * 1.29
    box(4.12, 1.83, z, 0.045, 1.22, 0.9, '#746f68')
    const poster = paint(480, 660, (c) => {
      c.fillStyle = '#faf9f1'
      c.fillRect(0, 0, 480, 660)
      c.fillStyle = ['#21476e', '#2a676d', '#455267'][i]
      c.fillRect(0, 0, 480, 104)
      c.fillStyle = 'white'
      c.font = 'bold 39px Microsoft YaHei'
      c.fillText(['主板结构', '内存通道', '硬件接口'][i], 35, 67)
      c.fillStyle = '#263643'
      c.font = 'bold 25px Microsoft YaHei'
      if (i === 0) {
        c.fillStyle = '#203039'
        c.fillRect(63, 151, 354, 322)
        c.fillStyle = '#abb1b4'
        c.fillRect(103, 188, 114, 109)
        c.fillRect(92, 343, 188, 19)
        c.fillRect(92, 401, 188, 19)
        for (let k = 0; k < 4; k++) {
          c.fillStyle = k % 2 ? '#e8b65b' : '#697c88'
          c.fillRect(289 + k * 25, 181, 13, 141)
        }
        c.fillStyle = 'white'
        c.fillText('CPU', 129, 253)
        c.fillText('DIMM', 301, 369)
        c.fillText('PCIe', 149, 394)
        c.fillStyle = '#263643'
        c.fillText('01   处理器插座', 61, 541)
        c.fillText('02   内存与扩展插槽', 61, 596)
      } else if (i === 1) {
        for (let j = 0; j < 4; j++) {
          c.fillStyle = j % 2 ? '#b87015' : '#7f9093'
          c.fillText(['A1', 'A2', 'B1', 'B2'][j], 45, 190 + j * 95)
          c.fillRect(115, 159 + j * 95, 306, 38)
          c.fillStyle = '#faf9f1'
          c.fillRect(129, 175 + j * 95, 276, 5)
        }
        c.fillStyle = '#273f41'
        c.fillText('本工位双条示例   A2 + B2', 43, 602)
      } else {
        for (let j = 0; j < 3; j++) {
          const y = 179 + j * 157
          c.fillText(['ATX  24 PIN', 'CPU  8 PIN', 'PCIe  6 PIN'][j], 54, y)
          for (let n = 0; n < [24, 8, 6][j]; n++) {
            const x = 54 + Math.floor(n / 2) * 30
            c.fillStyle = '#465260'
            c.fillRect(x, y + 23 + (n % 2) * 30, 27, 27)
            c.fillStyle = '#faf9f1'
            c.fillRect(x + 7, y + 30 + (n % 2) * 30, 13, 13)
          }
          c.fillStyle = '#273f41'
        }
      }
    })
    sheet(poster, 4.09, 1.83, z, 0.88, 1.2, 0, -Math.PI / 2)
  }
  // Front teaching wall, supply cupboard, network racks.
  box(0, 1.79, -5.09, 3.36, 1.47, 0.08, '#747479')
  const board = paint(1536, 640, (c) => {
    c.fillStyle = '#fafaf7'
    c.fillRect(0, 0, 1536, 640)
    c.fillStyle = '#273c59'
    c.font = 'bold 64px Microsoft YaHei'
    c.fillText('计算机组装与维护', 110, 134)
    c.strokeStyle = '#305983'
    c.lineWidth = 6
    c.font = '42px Arial'
    for (const [x, y, t] of [
      [122, 310, 'CPU'],
      [610, 310, 'RAM'],
      [1098, 310, 'SSD'],
      [610, 474, 'PCIe'],
    ]) {
      c.strokeRect(x, y, 270, 100)
      c.fillText(t, x + 78, y + 65)
    }
    for (const [x, y, w, h] of [
      [392, 360, 218, 5],
      [880, 360, 218, 5],
      [745, 410, 5, 64],
      [122, 193, 1246, 4],
    ])
      c.fillRect(x, y, w, h)
  })
  sheet(board, 0, 1.79, -5.045, 3.3, 1.41)
  box(0, 1.05, -5, 3.34, 0.035, 0.16, steel)
  for (let i = 0; i < 3; i++)
    box(-1.28 + i * 0.16, 1.084, -4.977, 0.131, 0.029, 0.025, [navy, black, '#ad3c36'][i])
  box(0, 2.78, -5, 3.58, 0.105, 0.14)
  for (const x of [-3.45, -2.47]) {
    box(x, 1.07, -4.9, 0.95, 2.14, 0.47, oak)
    box(x, 1.45, -4.65, 0.82, 1.17, 0.04, '#65574c')
    for (let j = 0; j < 3; j++) {
      box(x, 0.89 + j * 0.37, -4.6, 0.84, 0.027, 0.18, oak)
      if ((j === 0 && x < -3) || (j === 2 && x > -3)) {
        for (const dx of [-0.19, 0.19]) {
          const a = x + dx,
            b = 1.032 + j * 0.37
          box(a, b, -4.57, 0.347, 0.23, 0.21, '#cdcac3')
          box(a - 0.058, b, -4.455, 0.17, 0.14, 0.021, '#142635')
          for (let k = 0; k < 4; k++)
            box(a + 0.068 + k * 0.022, b - 0.042, -4.452, 0.01, 0.012, 0.012, navy)
          box(a + 0.106, b + 0.041, -4.45, 0.069, 0.063, 0.02, '#656462')
        }
      } else
        for (let k = 0; k < 8; k++) {
          const a = x - 0.33 + k * 0.09,
            h = 0.222 + random() * 0.091
          box(
            a,
            0.908 + j * 0.37 + h / 2,
            -4.59,
            0.081,
            h,
            0.16,
            [navy, '#526375', white, '#65625c', steel][(j * 3 + k) % 5],
          )
          box(a, 0.982 + j * 0.37, -4.507, 0.045, 0.065, 0.008, white)
          box(a, 1.024 + j * 0.37, -4.503, 0.025, 0.01, 0.008, black)
        }
    }
    box(x, 1.47, -4.46, 0.026, 1.22, 0.04, oak)
    box(x, 1.34, -4.43, 0.015, 0.16, 0.027, steel)
    box(x, 0.52, -4.642, 0.023, 0.21, 0.04, black)
  }
  for (const x of [2.28, 3.02]) {
    box(x, 1.08, -4.79, 0.72, 2.16, 0.68, black)
    for (let j = 0; j < 19; j++) {
      box(x, 0.13 + j * 0.105, -4.44, 0.61, 0.093, 0.04, j % 4 === 0 ? steel : '#414650')
      for (let k = 0; k < 12; k++)
        box(x - 0.26 + k * 0.047, 0.14 + j * 0.105, -4.41, 0.029, 0.022, 0.02, j % 4 === 0 ? navy : black)
      box(x + 0.27, 0.14 + j * 0.105, -4.41, 0.012, 0.012, 0.02, '#b7fe86', true)
    }
    shadow(x, 0.002, -4.65, 1.5, 1.4)
  }
  box(2.7, 1.12, 5.09, 1.23, 2.25, 0.09, '#957251')
  box(2.7, 1.09, 5.03, 1.14, 2.18, 0.05, oak)
  box(2.7, 1.62, 4.99, 0.7, 0.56, 0.02, '#75828b')
  box(2.28, 0.98, 4.94, 0.2, 0.035, 0.09, steel)
  const screen = paint(512, 320, (c) => {
    const g = c.createLinearGradient(0, 0, 200, 320)
    g.addColorStop(0, '#485160')
    g.addColorStop(1, '#10141c')
    c.fillStyle = g
    c.fillRect(0, 0, 512, 320)
  })
  benches.forEach(({ x, z }, i) => {
    shadow(x, 0.001, z, 3, 1.75)
    box(x, 0.765, z, 1.9, 0.05, 0.86, oak)
    sheet(wood, x, 0.765, z + 0.431, 1.898, 0.049)
    const top = sheet(wood, x, 0.791, z, 1.9, 0.86, flat)
    top.material.roughness = 0.46
    top.material.bumpMap = wood
    top.material.bumpScale = 0.002
    box(x, 0.797, z + 0.08, 1.52, 0.01, 0.63, '#526b83')
    sheet(mat, x, 0.8024, z + 0.08, 1.516, 0.626, flat)
    box(x, 0.872, z - 0.38, 1.83, 0.16, 0.09)
    box(x, 0.952, z - 0.38, 1.83, 0.01, 0.095, steel)
    for (const dx of [-0.85, 0.85])
      for (const dz of [-0.34, 0.34]) {
        box(x + dx, 0.39, z + dz, 0.05, 0.73, 0.05)
        box(x + dx, 0.025, z + dz, 0.055, 0.05, 0.055, black)
        shadow(x + dx, 0.002, z + dz, 0.23, 0.23)
      }
    box(x, 0.45, z - 0.33, 1.7, 0.08, 0.04, steel)
    box(x + 0.34, 0.49, z + 0.27, 0.38, 0.04, 0.33, oak)
    sheet(wood, x + 0.34, 0.511, z + 0.27, 0.378, 0.329, flat)
    for (const dx of [0.19, 0.49])
      for (const dz of [0.14, 0.4]) box(x + dx, 0.24, z + dz, 0.028, 0.48, 0.028, steel)
    box(x + 0.44, 0.817, z - 0.12, 0.26, 0.025, 0.19, black)
    box(x + 0.44, 1.01, z - 0.18, 0.05, 0.41, 0.045, black)
    box(x + 0.44, 1.158, z - 0.12, 0.555, 0.327, 0.042, black)
    sheet(screen, x + 0.44, 1.16, z - 0.098, 0.537, 0.301)
    shadow(x + 0.44, 0.804, z - 0.12, 0.62, 0.35)
    box(x - 0.8, 0.862, z - 0.215, 0.195, 0.112, 0.032, navy)
    sheet(label('A' + (i + 1)), x - 0.8, 0.862, z - 0.197, 0.187, 0.098)
    const caseShadow = ground(x - 0.36, z - (i ? 0.145 : 0.121), 0.47, 0.232, 0.804, i ? 0 : -0.315)
    if (!i) caseShadow.name = 'bench-shadow'
    ground(x + 0.44, z - 0.12, 0.272, 0.193)
    shadow(x + 0.34, 0.003, z + 0.27, 0.82, 0.69)
    if (i) ground(x + 0.37, z + 0.23, 0.46, 0.15)
    else {
      ground(1.25, 3.405, 0.346, 0.28)
      ground(1.726, 3.24, 0.157, 0.099)
    }
    if (i) {
      box(x - 0.36, 1.054, z - 0.145, 0.46, 0.5, 0.23, black)
      box(x - 0.36, 1.06, z - 0.028, 0.424, 0.449, 0.01, '#414751')
      box(x - 0.36, 0.887, z - 0.006, 0.424, 0.107, 0.04, black)
      for (let j = 0; j < 6; j++) box(x - 0.5, 0.97 + j * 0.019, z - 0.014, 0.115, 0.01, 0.018, steel)
      box(x + 0.37, 0.816, z + 0.23, 0.45, 0.026, 0.14, black)
    }
    if (!i) {
      shadow(1.708, 0.804, z + 0.214, 0.29, 0.212).name = 'bench-shadow'
    }
    if (i)
      for (const dx of [0.12, 0.19]) {
        box(x + dx, 0.807, z + 0.216, 0.036, 0.009, 0.14, '#175b49')
        for (let j = 0; j < 8; j++) box(x + dx, 0.814, z + 0.16 + j * 0.016, 0.021, 0.007, 0.012, black)
        box(x + dx + 0.017, 0.813, z + 0.216, 0.003, 0.002, 0.137, '#dfb853')
      }
    if (!i) return
    box(x + 0.49, 0.818, z + 0.21, 0.19, 0.012, 0.012, steel)
    box(x + 0.626, 0.818, z + 0.21, 0.12, 0.032, 0.033, '#eaa323')
    for (let j = 0; j < 4; j++) box(x + 0.59 + 0.022 * j, 0.818, z + 0.21, 0.012, 0.034, 0.035, black)
  })
  furnish(room, box, shadow)
  // Batch repeat furniture and small components into two draw calls.
  for (const batch of [boxes, lights]) {
    const material =
      batch === boxes ? new T.MeshStandardMaterial() : new T.MeshBasicMaterial({ toneMapped: false })
    // Soft bounce from the window wall and occlusion at room boundaries.
    if (batch === boxes)
      material.onBeforeCompile = (shader) => {
        shader.vertexShader =
          'varying vec3 labPos;\n' +
          shader.vertexShader.replace(
            '#include <project_vertex>',
            '#include <project_vertex>\n labPos=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;',
          )
        shader.fragmentShader =
          'varying vec3 labPos;\n' +
          shader.fragmentShader.replace(
            '#include <opaque_fragment>',
            `
        float shade=mix(.58,1.,smoothstep(.0,.38,labPos.y));
        shade*=mix(.76,1.,smoothstep(0.,.42,3.3-labPos.y));
        shade*=mix(1.17,.84,smoothstep(-4.,3.,labPos.x));
        float corner=abs(labPos.z)>5.1?4.22-abs(labPos.x):5.22-abs(labPos.z);
        shade*=mix(.68,1.,smoothstep(0.,.65,corner));
        outgoingLight*=shade;
        #include <opaque_fragment>`,
          )
      }
    const mesh = new T.InstancedMesh(new T.BoxGeometry(), material, batch.length)
    batch.forEach(([x, y, z, w, h, d, color], i) => {
      mesh.setMatrixAt(i, new T.Matrix4().makeScale(w, h, d).setPosition(x, y, z))
      mesh.setColorAt(i, new T.Color(color))
    })
    mesh.castShadow = mesh.receiveShadow = batch === boxes
    room.add(mesh)
  }
  return room
}
