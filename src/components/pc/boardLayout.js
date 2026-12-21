export function boardLayout({ boardW: w = 2.44, boardH: h = 3.05, dimmSlots: n = 4 } = {}, gpu = {}) {
  const mini = w < 2,
    left = -2.112,
    top = 4.28,
    z = -0.928
  const cpu = mini ? [0.81, 0.69] : [1.105, 0.85],
    ram = [mini ? 1.238 : 1.63, 0.854],
    power = [w - 0.118, 0.84]
  const slot = mini ? 1.566 : 1.827,
    drive = mini ? [0.62, 1.264] : [0.94, 1.49]
  const mounts = [0.087, ...(mini ? [] : [1.52]), w - 0.078].flatMap((x) =>
    [0.079, ...(mini ? [] : [1.655]), h - 0.077].map((y) => [x, y]),
  )
  const at = ([x, y], dz = 0) => [left + x, top - y, z + dz]
  const { length = 2.95, depth = 1.15, thickness = 0.56 } = gpu
  return {
    w,
    h,
    n,
    mini,
    cpu,
    ram,
    power,
    slot,
    drive,
    mounts,
    at,
    origin: at([0, 0]),
    gpuCenter: at([length / 2, slot + thickness * 0.3], 0.081 + depth / 2),
  }
}
