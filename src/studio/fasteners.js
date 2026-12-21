import { moveServicePart } from './disassembly.js'

const clamp = (value) => Math.max(0, Math.min(1, value))

export const fastenerSpecs = {
  gpuScrew: { id: 'gpuScrew', label: '挡板螺丝', kind: 'screw' },
  gpuLatch: { id: 'gpuLatch', label: 'PCIe 卡扣', kind: 'latch' },
  ramTop: { id: 'ramTop', label: '上端卡扣', kind: 'latch' },
  ramBottom: { id: 'ramBottom', label: '下端卡扣', kind: 'latch' },
  cpuLever: { id: 'cpuLever', label: '插座拉杆', kind: 'lever' },
  cpuPlate: { id: 'cpuPlate', label: '插座压板', kind: 'plate' },
  coolerLeft: { id: 'coolerLeft', label: '左侧固定螺丝', kind: 'screw' },
  coolerRight: { id: 'coolerRight', label: '右侧固定螺丝', kind: 'screw' },
  pumpTopLeft: { id: 'pumpTopLeft', label: '冷头左上螺丝', kind: 'screw' },
  pumpTopRight: { id: 'pumpTopRight', label: '冷头右上螺丝', kind: 'screw' },
  pumpBottomLeft: { id: 'pumpBottomLeft', label: '冷头左下螺丝', kind: 'screw' },
  pumpBottomRight: { id: 'pumpBottomRight', label: '冷头右下螺丝', kind: 'screw' },
  radiatorLeft: { id: 'radiatorLeft', label: '冷排左端螺丝', kind: 'screw' },
  radiatorRight: { id: 'radiatorRight', label: '冷排右端螺丝', kind: 'screw' },
  driveScrew: { id: 'driveScrew', label: 'M.2 尾部螺丝', kind: 'screw' },
}

export function partFasteners(key, boardId, part) {
  const select = (...keys) => keys.map((id) => fastenerSpecs[id])
  if (key === 'GPU') return select('gpuScrew', 'gpuLatch')
  if (key === 'CPU') return part?.socket === 'AM4' ? select('cpuLever') : select('cpuLever', 'cpuPlate')
  if (key === 'Cooler') return /^cool-aio\d/.test(part?.modelId ?? '')
    ? select('pumpTopLeft', 'pumpTopRight', 'pumpBottomLeft', 'pumpBottomRight', 'radiatorLeft', 'radiatorRight')
    : select('coolerLeft', 'coolerRight')
  if (key === 'SSD') return part?.boardDrive ? select('driveScrew') : []
  if (!key?.startsWith('Memory:')) return []
  const twoEnded = boardId === 'mb-b760m-a-ddr5' || boardId === 'mb-x870-tomahawk'
  return twoEnded ? [fastenerSpecs.ramTop, fastenerSpecs.ramBottom] : [fastenerSpecs.ramBottom]
}

export const fastenerValue = (state, key, id) => state?.[key]?.[id] ?? 0
export const fullyReleased = (state, key, boardId, part) =>
  partFasteners(key, boardId, part).every(({ id }) => fastenerValue(state, key, id) === 1)
export const needsFastening = (state, key, boardId, part) =>
  partFasteners(key, boardId, part).some(({ id }) => fastenerValue(state, key, id) > 0)

export function serviceFixBlockers(items, removed, key, state, boardId) {
  if (key !== 'Cooler' || !removed.includes(key) || removed.includes('CPU')) return []
  const processor = items.find((item) => item.key === 'CPU')
  return processor && needsFastening(state, 'CPU', boardId, processor) ? [processor] : []
}
export function moveSecuredPart(items, removed, key, state, boardId) {
  const part = items.find((item) => item.key === key)
  if (!fullyReleased(state, key, boardId, part) || serviceFixBlockers(items, removed, key, state, boardId).length) return removed
  return moveServicePart(items, removed, key)
}

export function fastenerGate(state, key, id) {
  if (id === 'gpuLatch' && fastenerValue(state, key, 'gpuScrew') < 1) return '请先把挡板螺丝转到完全松开。'
  if (id === 'gpuScrew' && fastenerValue(state, key, 'gpuLatch') > 0) return '需要拧紧时，请先闭合 PCIe 卡扣。'
  if (id === 'cpuPlate' && fastenerValue(state, key, 'cpuLever') < 1) return '请先拨开拉杆卡钩，再把拉杆完全抬起。'
  if (id === 'cpuLever' && fastenerValue(state, key, 'cpuPlate') > 0) return '先合上压板，再压下拉杆并扣回卡钩。'
  return ''
}

export function updateFastener(state, key, boardId, id, proposed, { part, detached = false, obstructed = false } = {}) {
  const spec = partFasteners(key, boardId, part).find((entry) => entry.id === id)
  if (!spec || detached || obstructed || !Number.isFinite(proposed) || fastenerGate(state, key, id)) return state
  const old = fastenerValue(state, key, id)
  const next = spec.kind === 'screw' ? clamp(proposed) : Number(proposed >= .5)
  return next === old ? state : { ...state, [key]: { ...state[key], [id]: next } }
}

export function fastenerStateLabel(spec, value) {
  if (spec.kind === 'screw') return value === 1 ? '已松开' : value === 0 ? '已拧紧' : '转动中'
  if (spec.kind === 'lever') return value ? '已抬起' : '已扣住'
  return value ? '已打开' : '已闭合'
}
