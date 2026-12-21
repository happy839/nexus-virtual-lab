import envelopes from './assembly-envelopes.json' with { type: 'json' }
import { cablePort, gpuCableClearance, gpuSocket } from './gpuCable.js'
import { memoryMounts, memoryShape } from './mountClearance.js'

const tolerance = .009
const add = (point, offset) => point.map((coordinate, index) => coordinate + offset[index])
const translate = ([min, max], origin) => [add(min, origin), add(max, origin)]

export function graphicsBounds(gpu, shape, center) {
  const { depth, length, thickness, fanCount } = shape
  const fan = Math.min(length / fanCount - .017, depth - .12)
  const minY = -thickness * .29 - fan * .166 - .018
  const connector = shape.connectorCount ? .09 : .04
  const bounds = envelopes.bounds[gpu.id] ?? [
    [-length / 2, minY, -depth / 2],
    [length / 2, thickness * .3 + .078, depth / 2 + connector],
  ]
  return translate(bounds, center)
}

export function graphicsPlacement(selection, chassis, gpu, rig, board) {
  if (!gpu || !board || !chassis?.compatible.dimensions) return {}
  const [, width] = chassis.compatible.dimensions
  const volume = graphicsBounds(gpu, rig.GPU, board.gpuCenter)
  const [[, bottom], [nose, , side]] = volume
  const front = envelopes.front[chassis.id] ?? Infinity
  const floor = cablePort(chassis.id).y
  let code = ''
  let issue = ''
  if (nose > front - .022) {
    code = 'GPU_FRONT'
    issue = '这张显卡在当前机箱模型里会顶到前置风扇。请选更短的显卡或更深的机箱。'
  } else if (bottom < floor + .019) {
    code = 'GPU_FLOOR'
    issue = '这张显卡下方靠到电源仓盖板。请选较薄的显卡，或更换主板与机箱搭配。'
  } else if (side > width / 200 - .045) {
    code = 'GPU_SIDE'
    issue = '显卡侧边超出当前机箱内侧空间。请选较窄的显卡或更宽的机箱。'
  } else if (selection.PSU && rig.GPU.connectorCount && !gpuCableClearance(
    chassis.id, width, add(gpuSocket(gpu.id, rig.GPU.depth), board.gpuCenter),
  ).fits) {
    code = 'GPU_CABLE'
    issue = '显卡供电插头在这套模型里没有足够的弯线空间。请换用更宽的机箱或较窄的显卡。'
  }
  return { volume, code, issue, top: envelopes.graphicsTop?.[gpu.id], center: board.gpuCenter, frontGap: front - nose, floorGap: bottom - floor }
}

export function memoryVolumes(layout, rig, memory) {
  if (!memory) return []
  const profile = memoryShape(memory)
  const bounds = envelopes.bounds[memory.id] ?? [
    [-profile.halfWidth, -.667, 0],
    [profile.halfWidth, .667, profile.height],
  ]
  return memoryMounts(layout, rig.Memory.slots).map((seat) => translate(bounds, seat))
}

export function coolerVolumes(layout, cooler, cooling) {
  if (!cooler) return []
  const measured = envelopes.bounds[cooler.id]
  if (measured) return [translate(measured, layout.at(layout.cpu, layout.heatSeat))]
  const { air, radiator, roof } = cooling
  if (radiator) {
    const { count, fanSize } = radiator
    const fanWidth = fanSize - .03
    const metal = translate([
      [-roof.length / 2, -.125, -fanSize / 2],
      [roof.length / 2, .131, fanSize / 2],
    ], roof.center)
    const fans = Array.from({ length: count }, (_, index) => {
      const center = (index + .5) * fanSize - roof.length / 2 + .075
      return translate([
        [center - fanWidth / 2, -.132 - .163 * fanWidth, -fanWidth / 2],
        [center + fanWidth / 2, -.132 + .006 * fanWidth, fanWidth / 2],
      ], roof.center)
    })
    return [metal, ...fans]
  }
  if (!air) return []
  return air.blocks.flatMap(({ offset, fanX, fanLift }) => {
    const { depth, span, bottom, top, fanSize, center } = air
    const fins = translate([[offset - depth / 2, -span / 2, bottom], [offset + depth / 2, span / 2, top + .05]], center)
    if (air.passive) return [fins]
    if (air.low) return [fins, translate([
      [-fanSize / 2, -fanSize / 2, top + .016],
      [fanSize / 2, fanSize / 2, top + .018 + .163 * fanSize],
    ], center)]
    const fan = translate([
      [fanX - .006 * fanSize, -fanSize / 2, top - fanSize + fanLift],
      [fanX + .153 * fanSize, fanSize / 2, top + fanLift],
    ], center)
    return [fins, fan]
  })
}

export function overlaps([leftMin, leftMax], [rightMin, rightMax]) {
  return leftMin.every((edge, axis) => Math.min(leftMax[axis], rightMax[axis]) - Math.max(edge, rightMin[axis]) > tolerance)
}

export function radiatorRamOffset(roof, volumes, ram, radiator, widthMm) {
  if (!widthMm || !roof.fits) return roof
  let shift = 0
  for (const volume of volumes) {
    for (const stick of ram) {
      const inPath = [0, 1].every((axis) =>
        Math.min(volume[1][axis], stick[1][axis]) - Math.max(volume[0][axis], stick[0][axis]) > tolerance)
      if (inPath) shift = Math.max(shift, stick[1][2] - volume[0][2] + .019)
    }
  }
  const innerSide = widthMm / 200 - .076
  if (!shift || roof.center[2] + radiator.fanSize / 2 + shift > innerSide) return roof
  return { ...roof, center: add(roof.center, [0, 0, shift]), sideShift: shift }
}

export function graphicsIntersects(graphics, volume) {
  if (!graphics?.volume || !overlaps(graphics.volume, volume)) return false
  const grid = graphics.top
  if (!grid || volume[0][1] < graphics.center[1] + .065) return true
  const [offsetX, offsetY, offsetZ] = graphics.center
  const [originX, originZ] = grid.origin
  const minX = Math.max(0, Math.floor((volume[0][0] - offsetX - originX + tolerance) / grid.step[0]))
  const maxX = Math.min(grid.columns - 1, Math.floor((volume[1][0] - offsetX - originX - tolerance) / grid.step[0]))
  const minZ = Math.max(0, Math.floor((volume[0][2] - offsetZ - originZ + tolerance) / grid.step[1]))
  const maxZ = Math.min(grid.rows - 1, Math.floor((volume[1][2] - offsetZ - originZ - tolerance) / grid.step[1]))
  for (let row = minZ; row <= maxZ; row++) {
    for (let col = minX; col <= maxX; col++) {
      const top = grid.top[row * grid.columns + col]
      if (top !== null && top + offsetY > volume[0][1] + tolerance) return true
    }
  }
  return false
}

export function adjacentPartIssue(graphics, cooling, ram, water = false) {
  if (ram.some((stick) => cooling.some((volume) => overlaps(volume, stick)))) {
    return { part: 'Cooler', code: water ? 'RADIATOR_DIMM' : 'COOLER_DIMM',
      issue: water ? '顶部冷排的风扇会碰到内存上沿。请换较矮内存、较小的冷排或更高的机箱。'
        : '散热器与内存的装配空间重叠。请用较矮内存或更窄的散热器。' }
  }
  if (graphics && ram.some((stick) => graphicsIntersects(graphics, stick))) {
    return { part: 'GPU', code: 'GPU_DIMM', issue: '显卡背板与已装内存的模型空间重叠。请更换较薄的显卡或主板。' }
  }
  if (graphics && cooling.some((volume) => graphicsIntersects(graphics, volume))) {
    return { part: 'Cooler', code: 'GPU_COOLER', issue: '散热器与显卡背板的模型空间重叠。请更换较窄的散热器或较薄的显卡。' }
  }
  return {}
}
