import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

// Bake fixed furnishings by finish. The shadows and specular highlights still
// respond to lighting, but each material only needs one draw call.
export function furnish(room, box, shadow) {
  const finishes = [[], [], []]
  const metal = 1,
    rubber = 2
  function add(g, x, y, z, hex, finish = 0, rx = 0, ry = 0, rz = 0) {
    if (g.index) g = g.toNonIndexed()
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z)
    const color = new T.Color(hex),
      colors = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    finishes[finish].push(g)
  }
  const cylinder = (x, y, z, r, h, c, f, rz = 0) =>
    add(new T.CylinderGeometry(r, r, h, 20), x, y, z, c, f, 0, 0, rz)
  function cord(points, r, c, f = 0) {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
    add(new T.TubeGeometry(curve, 24, r, 7, false), 0, 0, 0, c, f)
  }
  const dark = '#24272c',
    steel = '#bfc6cd'
  // Turned screwdriver, chrome shank and ribbed overmould.
  cylinder(1.845, 0.821, 3.49, 0.004, 0.159, steel, metal, Math.PI / 2)
  for (const [x, r, l, c] of [
    [2.1, 0.016, 0.018, '#e6ae22'],
    [2.16, 0.018, 0.11, dark],
    [2.22, 0.017, 0.014, '#ebb329'],
  ])
    cylinder(x - 0.182, 0.821, 3.49, r, l, c, rubber, Math.PI / 2)
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    cylinder(
      1.98,
      0.821 + 0.016 * Math.sin(a),
      3.49 + 0.016 * Math.cos(a),
      0.003,
      0.076,
      '#e5b525',
      0,
      Math.PI / 2,
    )
  }
  shadow(1.928, 0.804, 3.49, 0.43, 0.065)
  add(new RoundedBoxGeometry(0.151, 0.009, 0.093, 2, 0.004), 1.726, 0.808, 3.24, steel, metal)
  for (const sign of [-1, 1]) {
    box(1.726, 0.817, 3.24 + 0.045 * sign, 0.15, 0.015, 0.004, steel)
    box(1.726 + 0.073 * sign, 0.817, 3.24, 0.004, 0.015, 0.093, steel)
  }
  for (let i = 0; i < 13; i++) {
    const x = 1.67 + ((i * 17) % 11) * 0.011,
      z = 3.212 + ((i * 13) % 7) * 0.009
    cylinder(x, 0.817, z, 0.003, 0.012, dark, metal, 1.57)
    cylinder(x + 0.006, 0.817, z, 0.005, 0.003, steel, metal, 1.57)
  }
  // Grounding cord suspended over the lip of the desk.
  const blue = '#1b70b6'
  add(new T.TorusGeometry(0.039, 0.007, 10, 42), 0.861, 0.811, 3.444, blue, rubber, 1.57)
  cord(
    [
      [0.843, 0.81, 3.474],
      [0.825, 0.808, 3.537],
      [0.784, 0.806, 3.623],
      [0.763, 0.735, 3.668],
      [0.774, 0.641, 3.641],
      [0.821, 0.706, 3.59],
    ],
    0.0035,
    blue,
  )
  box(0.821, 0.714, 3.59, 0.055, 0.053, 0.032, '#edbb20')
  cylinder(0.821, 0.714, 3.608, 0.011, 0.023, steel, metal)
  shadow(0.861, 0.804, 3.444, 0.13, 0.116)
  shadow(1.25, 0.804, 3.405, 0.49, 0.364)
  // Bench power rails, cable management, stiffeners and hardware bins.
  for (const x of [-1.55, 1.55])
    for (const z of [3.2, 1.25, -0.7, -2.65]) {
      for (const dx of [-0.82, 0.025, 0.12, 0.215, 0.78]) {
        box(x + dx, 0.872, z - 0.332, 0.08, 0.075, 0.009, '#d8d7cf')
        for (const k of [-1, 1]) box(x + dx + k * 0.012, 0.866, z - 0.326, 0.005, 0.016, 0.004, dark)
        box(x + dx, 0.89, z - 0.326, 0.006, 0.01, 0.004, dark)
      }
      for (const d of [-0.85, 0.85]) {
        box(x + d, 0.24, z, 0.033, 0.035, 0.68, '#bcbfc2')
        for (let j = 0; j < 9; j++)
          box(x + d, 0.685 - 0.032 * j, z + 0.366, 0.008, 0.013, 0.002, '#545659')
      }
      cord(
        [
          [x + 0.44, 1.09, z - 0.16],
          [x + 0.52, 0.95, z - 0.22],
          [x + 0.55, 0.822, z - 0.26],
          [x + 0.32, 0.808, z - 0.295],
          [x + 0.215, 0.87, z - 0.322],
        ],
        0.005,
        dark,
      )
      if (x > 0 && z === 3.2) continue
      box(x - 0.722, 0.834, z + 0.21, 0.17, 0.062, 0.135, '#244f8e')
      box(x - 0.722, 0.866, z + 0.21, 0.157, 0.003, 0.122, '#182e51')
      for (let n = 0; n < 5; n++)
        for (let j = 0; j < 15; j++)
          box(x + 0.178 + j * 0.027, 0.833, z + 0.18 + n * 0.024, 0.024, 0.009, 0.02, '#43474b')
    }
  for (const x of [2.28, 3.02])
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 7; i++) {
        const a = x - 0.26 + i * 0.046,
          b = 0.56 + j * 0.42
        cord(
          [
            [a, b, -4.4],
            [a, b - 0.03, -4.33],
            [a + 0.09, b - 0.17 - i * 0.009, -4.32],
            [x + 0.26, b - 0.22, -4.39],
          ],
          0.007,
          j === 1 ? '#e6b746' : '#3171b8',
        )
      }
  // Low teaching cabinet and specimen drawers.
  box(0, 0.435, -4.89, 3.45, 0.87, 0.46, '#c7a079')
  box(0, 0.88, -4.89, 3.5, 0.047, 0.51, '#e7c79f')
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 4; j++) {
      const x = -1.487 + i * 0.425,
        y = 0.146 + j * 0.201
      box(x, y, -4.638, 0.409, 0.187, 0.065, '#81878a')
      box(x, y, -4.6, 0.39, 0.155, 0.021, '#a4aaad')
      box(x, y, -4.583, 0.125, 0.042, 0.022, '#ebe9dd')
    }
  for (const [x, y, z] of [
    [-1.41, 0.906, -4.84],
    [-3.49, 0, -3.51],
    [3.48, 0, -3.8],
  ]) {
    add(new T.CylinderGeometry(0.13, 0.094, 0.23, 26), x, y + 0.115, z, '#dedad1')
    cylinder(x, y + 0.225, z, 0.124, 0.02, '#554537')
    for (let i = 0; i < 23; i++) {
      const a = i * 2.4,
        l = 0.12 + 0.006 * i,
        h = 0.29 + (i % 8) * 0.055
      cord(
        [
          [x, y + 0.2, z],
          [x + l * 0.5 * Math.cos(a), y + h, z + l * 0.5 * Math.sin(a)],
          [x + l * Math.cos(a), y + h - 0.024, z + l * Math.sin(a)],
        ],
        0.003,
        '#536323',
      )
      add(
        new T.SphereGeometry(1, 8, 6).scale(0.054, 0.011, 0.128),
        x + l * Math.cos(a),
        y + h,
        z + l * Math.sin(a),
        ['#708837', '#475c20', '#839e3a'][i % 3],
        0,
        0.38,
        1.57 - a,
        0.32,
      )
    }
    shadow(x, y + 0.003, z, 0.57, 0.46)
  }
  for (const [i, group] of finishes.entries()) {
    const material = new T.MeshStandardMaterial({
      vertexColors: true,
      metalness: i === metal ? 0.84 : 0.05,
      roughness: [0.52, 0.27, 0.79][i],
    })
    const mesh = new T.Mesh(mergeGeometries(group), material)
    mesh.castShadow = mesh.receiveShadow = true
    room.add(mesh)
    group.forEach((g) => g.dispose())
  }
}
