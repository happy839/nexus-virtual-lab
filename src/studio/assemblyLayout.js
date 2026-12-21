import { alternates, showcase, isBlender, isDetailedBoard, isDetailedGPU } from './BlenderParts'
import { boardLayout } from '../components/pc/boardLayout'
import { measured } from './blueprints'
import { designFor } from './boardDesigns'
import { buildRig } from '../components/pc/silhouette'
import { airCoolerMount, pumpFittings, roofMount } from './mountClearance'
import { radiatorSize } from './radiator'
import { boardDepthOffset } from './gpuCable'
import { adjacentPartIssue, coolerVolumes, graphicsBounds, graphicsPlacement, memoryVolumes, radiatorRamOffset } from './assemblyCollision'
import envelopes from './assembly-envelopes.json' with { type: 'json' }

export function assemblyLayout(selection, rig, dimensions) {
  const base = boardLayout(rig.Motherboard, rig.GPU)
  const spec = measured(selection.Motherboard)
  if (dimensions) {
    const offset = Math.min(0, dimensions[2] / 100 - 4.52)
    const depthOffset = boardDepthOffset(selection.Case, dimensions[1])
    const at = base.at
    base.at = (mount, depth = 0) => {
      const [horizontal, height, sideways] = at(mount, depth)
      return [horizontal, height + offset, sideways + depthOffset]
    }
    base.origin = base.at([0, 0])
    base.gpuCenter[1] += offset
    base.gpuCenter[2] += depthOffset
    base.roof = dimensions[2] / 100
    base.end = dimensions[0] / 100 - 2.59
  }
  base.sataSeat = selection.Case === showcase.Case ? [1.48, 3.55, -.82] : [1.27, 1.74, -.81]
  const detailed = isDetailedBoard(selection.Motherboard)
  base.heatSeat = selection.CPU === alternates.CPU ? (detailed ? .099 : .1377)
    : selection.CPU === showcase.CPU ? (spec?.am5 && detailed ? .1045 : .1435)
    : spec ? .129 : .118
  const premiumGPU = isDetailedGPU(selection.GPU)
  if (premiumGPU) base.gpuCenter = base.at([1.68, (spec?.slot ?? base.slot) + .29], .80)
  if (!spec) return { ...base, design: designFor(selection.Motherboard) }
  return {
    ...base,
    ...spec,
    tomahawk: selection.Motherboard === showcase.Motherboard,
    detailed,
    pitch: selection.Motherboard === showcase.Motherboard ? 0.094 : spec.pitch,
    gpuCenter: premiumGPU ? base.gpuCenter : base.at(
      [rig.GPU.length / 2, spec.slot + rig.GPU.thickness * 0.3],
      0.109 + rig.GPU.depth / 2,
    ),
  }
}

export function coolingPlacement(selection, hardware, rig = buildRig(selection, hardware), layout) {
  const cooler = hardware.get(selection.Cooler)
  if (!cooler) return {}
  const chassis = hardware.get(selection.Case)
  const memory = hardware.get(selection.Memory)
  const dimensions = chassis?.compatible.dimensions
  const board = layout ?? assemblyLayout(selection, rig, dimensions)
  const radiator = radiatorSize(cooler.id)
  if (radiator) {
    const roof = roofMount(radiator, dimensions, envelopes.front[chassis?.id])
    const supported = chassis?.compatible.topRadiators
    const issue = chassis && (!roof.fits || (supported && !supported.includes(Math.round(radiator.length * 100))))
      ? '这块冷排与当前机箱的顶部安装空间不匹配。请选择该机箱支持的冷排尺寸。' : ''
    const adjusted = !issue && dimensions && memory ? radiatorRamOffset(roof,
      coolerVolumes(board, cooler, { radiator, roof }), memoryVolumes(board, rig, memory), radiator, dimensions[1]) : roof
    return { radiator, roof: adjusted, pump: pumpFittings(board, rig, memory), issue }
  }
  const sceneLimit = dimensions && (dimensions[1] / 200 - .065 - board.at(board.cpu, board.heatSeat)[2]) * 100
  const declaredLimit = chassis?.compatible.maxCoolerHeight
  const limit = sceneLimit ? Math.min(declaredLimit || Infinity, sceneLimit) : declaredLimit
  const heightIssue = limit && cooler.compatible.height > limit
    ? '散热器超过当前机箱的限高，装配后会碰到侧板。请改用更矮的散热器。' : ''
  if (isBlender(cooler.id)) return { issue: heightIssue }
  const air = airCoolerMount(board, rig, cooler, memory, limit)
  return { air, issue: heightIssue || air.issue }
}

export function assemblyPlacement(selection, hardware, rig = buildRig(selection, hardware), layout) {
  const chassis = hardware.get(selection.Case)
  const board = layout ?? assemblyLayout(selection, rig, chassis?.compatible.dimensions)
  const cooler = hardware.get(selection.Cooler)
  const cooling = coolingPlacement(selection, hardware, rig, board)
  const graphics = graphicsPlacement(selection, chassis, hardware.get(selection.GPU), rig, board)
  const adjacent = selection.Motherboard && adjacentPartIssue(graphics,
    coolerVolumes(board, cooler, cooling), memoryVolumes(board, rig, hardware.get(selection.Memory)), !!cooling.radiator)
  const issue = graphics.issue ? { ...graphics, part: 'GPU' }
    : cooling.issue ? { issue: cooling.issue, code: 'COOLING_CLEARANCE', part: 'Cooler' }
    : adjacent || {}
  return { cooling, graphics, ...issue }
}

export function serviceAccess(selection, hardware) {
  if (!selection.Motherboard) return {}
  const rig = buildRig(selection, hardware)
  const layout = assemblyLayout(selection, rig, hardware.get(selection.Case)?.compatible.dimensions)
  const cooling = coolingPlacement(selection, hardware, rig, layout)
  const [pumpX, pumpY] = layout.at(layout.cpu, layout.heatSeat)
  const result = {}
  const blocksPull = ([targetMin, targetMax], [blockMin, blockMax]) =>
    [0, 1].every((axis) => Math.min(targetMax[axis], blockMax[axis]) -
      Math.max(targetMin[axis], blockMin[axis]) > .018) && blockMax[2] > targetMax[2] - .034
  const cooler = hardware.get(selection.Cooler)
  if (cooler) {
    const coolingVolumes = coolerVolumes(layout, cooler, cooling)
    memoryVolumes(layout, rig, hardware.get(selection.Memory)).forEach((volume, index) => {
      const [min, max] = volume
      const hoseInFront = cooling.radiator && max[0] > pumpX + .24 && min[1] <= pumpY + .21 && max[1] >= pumpY - .19
      if (hoseInFront || coolingVolumes.some((block) => blocksPull(volume, block))) result[`Memory:${index}`] = ['Cooler']
    })
  }
  if (selection.GPU && hardware.get(selection.SSD) && rig.SSD.isM2) {
    const [horizontal, height, depth] = layout.at(layout.drive, .13)
    const drive = [[horizontal - .445, height - .115, depth - .033], [horizontal + .445, height + .115, depth + .06]]
    if (blocksPull(drive, graphicsBounds(hardware.get(selection.GPU), rig.GPU, layout.gpuCenter))) result.SSD = ['GPU']
  }
  return result
}
