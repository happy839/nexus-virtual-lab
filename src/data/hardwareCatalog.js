import pcLibrary from './hardware/pc-hardware.json'
import clusterLibrary from './hardware/cluster-hardware.json'

export const hardwareLibraries = {
  pc: pcLibrary.items,
  cluster: clusterLibrary.items,
}

export const hardwareIndex = {
  pc: new Map(pcLibrary.items.map((item) => [item.id, item])),
  cluster: new Map(clusterLibrary.items.map((item) => [item.id, item])),
}

export const pcCategories = [
  { type: 'CPU', label: '处理器', code: 'CPU', group: '核心硬件', required: true },
  { type: 'Motherboard', label: '主板', code: 'MAINBOARD', group: '核心硬件', required: true },
  { type: 'Memory', label: '内存', code: 'MEMORY', group: '核心硬件', required: true },
  { type: 'GPU', label: '独立显卡', code: 'GRAPHICS', group: '核心硬件', required: true },
  { type: 'SSD', label: '固态硬盘', code: 'SSD', group: '存储与供电', required: true },
  { type: 'HDD', label: '机械硬盘', code: 'HDD', group: '存储与供电', required: true },
  { type: 'PSU', label: '电源', code: 'PSU', group: '存储与供电', required: true },
  { type: 'Case', label: '机箱', code: 'CHASSIS', group: '机箱与散热', required: true },
  { type: 'Cooler', label: '散热器', code: 'COOLING', group: '机箱与散热', required: true },
  { type: 'Monitor', label: '显示器', code: 'DISPLAY', group: '可选外设', required: false },
  { type: 'Keyboard', label: '键盘', code: 'KEYBOARD', group: '可选外设', required: false },
  { type: 'Mouse', label: '鼠标', code: 'MOUSE', group: '可选外设', required: false },
  { type: 'Speaker', label: '音箱', code: 'AUDIO', group: '可选外设', required: false },
]

export const clusterCategories = [
  { type: 'Server CPU', label: '服务器 CPU', code: 'SERVER CPU', required: true },
  { type: 'Training GPU', label: '训练 GPU', code: 'GPU', required: false },
  { type: 'FPGA', label: 'FPGA', code: 'FPGA', required: false },
  { type: 'NPU', label: 'NPU', code: 'NPU', required: false },
  { type: 'InfiniBand', label: 'InfiniBand', code: 'INTERCONNECT', required: false },
  { type: 'HBM / Memory', label: 'HBM / 内存', code: 'MEMORY', required: false },
  { type: 'Rack PSU', label: '机架电源', code: 'RACK PSU', required: true },
]

export const categoriesByMode = {
  pc: pcCategories,
  cluster: clusterCategories,
}

export function getCategory(mode, type) {
  return categoriesByMode[mode].find((category) => category.type === type)
}

export function countUniqueSelection(mode, selection) {
  if (mode === 'pc') return Object.keys(selection).length
  return Object.keys(selection).length
}
