import clusterLibraryData from '../data/hardware/cluster-hardware.json'
import {
  CLUSTER_ACCELERATOR_TYPES,
  CLUSTER_COMPUTE_TYPES,
  CLUSTER_PRECISION_FIELD,
  CLUSTER_TASKS,
} from '../data/simulationConfig'

const hardwareById = new Map(
  clusterLibraryData.items.map((item) => [item.id, item]),
)

const clamp = (value, min, max) => Math.min(Math.max(value, min), max)
const round = (value, digits = 0) => Number(value.toFixed(digits))

function gradeForRatio(ratio) {
  if (ratio >= 0.9) return 'S'
  if (ratio >= 0.75) return 'A'
  if (ratio >= 0.58) return 'B'
  if (ratio >= 0.4) return 'C'
  return 'D'
}

export function getClusterSelectionEntries(selection) {
  return Object.entries(selection)
    .map(([id, quantity]) => {
      const item = hardwareById.get(id)
      return item ? { item, quantity: Math.max(1, Number(quantity) || 1) } : null
    })
    .filter(Boolean)
}

function determineBottleneck(factors, weightedTaskAdapt) {
  if (factors.pcie < 0.94) {
    return {
      code: 'PCIE',
      title: 'PCIe 通道拥塞',
      severity: factors.pcie < 0.7 ? 'critical' : 'high',
    }
  }
  if (factors.interconnect < 0.94) {
    return {
      code: 'IB',
      title: '跨节点互联带宽不足',
      severity: factors.interconnect < 0.7 ? 'critical' : 'high',
    }
  }
  if (factors.memory < 0.94) {
    return {
      code: 'MEMORY',
      title: '显存容量触发换页',
      severity: factors.memory < 0.7 ? 'critical' : 'high',
    }
  }
  if (factors.power < 0.94) {
    return {
      code: 'POWER',
      title: '机架供电触发降频',
      severity: factors.power < 0.7 ? 'critical' : 'high',
    }
  }
  if (weightedTaskAdapt < 0.72) {
    return {
      code: 'ADAPTATION',
      title: '任务算子适配不足',
      severity: 'medium',
    }
  }
  return {
    code: 'BALANCED',
    title: '集群资源相对均衡',
    severity: 'low',
  }
}

function createHardwarePerformance({
  item,
  quantity,
  task,
  factors,
  combinedPenalty,
  requiredIB,
  availableIB,
  memoryRatio,
  powerLoadRatio,
}) {
  const peakField = CLUSTER_PRECISION_FIELD[task.precision]
  const peak = item[peakField] * quantity
  const taskAdapt = item.task_adapt[task.taskIndex]

  if (CLUSTER_COMPUTE_TYPES.includes(item.type)) {
    const actual = peak * taskAdapt * combinedPenalty
    return {
      id: item.id,
      name: item.name,
      type: item.type,
      subType: item.subType,
      quantity,
      peak: round(peak, 2),
      actual: round(actual, 2),
      utilization: round(clamp(taskAdapt * combinedPenalty * 100, 0, 100), 1),
      taskAdapt,
      role:
        item.type === 'Server CPU'
          ? '主机控制与预处理'
          : '核心异构算力',
      participates: true,
    }
  }

  if (item.type === 'InfiniBand') {
    return {
      id: item.id,
      name: item.name,
      type: item.type,
      subType: item.subType,
      quantity,
      peak: 0,
      actual: 0,
      utilization:
        requiredIB > 0
          ? round(clamp((requiredIB / Math.max(availableIB, 1)) * 100, 0, 100), 1)
          : 0,
      taskAdapt,
      role: '跨节点数据通路',
      participates: true,
    }
  }

  if (item.type === 'HBM / Memory') {
    return {
      id: item.id,
      name: item.name,
      type: item.type,
      subType: item.subType,
      quantity,
      peak: 0,
      actual: 0,
      utilization: round(clamp(memoryRatio * 100, 0, 100), 1),
      taskAdapt,
      role:
        item.subType === 'System RAM' || item.subType === 'CXL Memory'
          ? '系统内存与数据缓存'
          : '加速器显存容量',
      participates: true,
    }
  }

  return {
    id: item.id,
    name: item.name,
    type: item.type,
    subType: item.subType,
    quantity,
    peak: 0,
    actual: 0,
    utilization: round(clamp(powerLoadRatio * 100, 0, 130), 1),
    taskAdapt,
    role: '机架供电',
    participates: true,
  }
}

export function simulateCluster({ selection, taskKey, nodes = 1 }) {
  const task = CLUSTER_TASKS[taskKey] ?? CLUSTER_TASKS.cnn
  const entries = getClusterSelectionEntries(selection)
  const nodeCount = clamp(Number(nodes) || 1, 1, 16)
  const errors = []
  const warnings = []
  const suggestions = []

  const serverCpus = entries.filter(({ item }) => item.type === 'Server CPU')
  const accelerators = entries.filter(({ item }) =>
    CLUSTER_ACCELERATOR_TYPES.includes(item.type),
  )
  const psus = entries.filter(({ item }) => item.type === 'Rack PSU')
  const interconnects = entries.filter(
    ({ item }) => item.type === 'InfiniBand',
  )
  const memoryEntries = entries.filter(
    ({ item }) => item.type === 'HBM / Memory',
  )

  if (serverCpus.length === 0) {
    errors.push({
      code: 'MISSING_CPU',
      title: '缺少服务器 CPU',
      message: '集群需要一个服务器 CPU 提供任务调度与 PCIe 根端口。',
    })
  }
  if (accelerators.length === 0) {
    errors.push({
      code: 'MISSING_ACCELERATOR',
      title: '缺少异构加速器',
      message: '至少选择一块训练 GPU、FPGA 或 NPU。',
    })
  }
  if (psus.length === 0) {
    errors.push({
      code: 'MISSING_PSU',
      title: '缺少机架电源',
      message: '请选择机架电源，以计算功耗和降频惩罚。',
    })
  }
  if (nodeCount > 1 && interconnects.length === 0) {
    warnings.push({
      code: 'MISSING_IB',
      title: '多节点未配置高速互联',
      message: '跨节点任务将按极端带宽短缺模型运行，等待时间会显著增加。',
    })
  }
  if (memoryEntries.length === 0) {
    warnings.push({
      code: 'NO_MEMORY',
      title: '未增加显存或系统内存',
      message: '仿真仅使用加速卡自带显存，若低于任务需求将触发换页。',
    })
  }

  const availablePcieLanes =
    serverCpus.reduce(
      (sum, { item, quantity }) => sum + item.pcie_lane * quantity,
      0,
    ) || 1
  const pcieDemand = [...accelerators, ...interconnects].reduce(
    (sum, { item, quantity }) => sum + item.pcie_lane * quantity,
    0,
  )
  const pcieDeficit = Math.max(0, pcieDemand - availablePcieLanes)
  const pciePenalty =
    pcieDeficit === 0
      ? 1
      : clamp(
          1 - (pcieDeficit / Math.max(availablePcieLanes, 1)) * 0.72,
          0.38,
          0.94,
        )

  const availableIB = interconnects.reduce(
    (sum, { item, quantity }) => sum + item.mem_bw * quantity,
    0,
  )
  const requiredIB =
    nodeCount > 1 ? task.interconnectGBps * (nodeCount - 1) : 0
  const ibPenalty =
    requiredIB === 0
      ? 1
      : availableIB === 0
        ? 0.35
        : clamp(Math.pow(availableIB / requiredIB, 0.72), 0.35, 1)

  const acceleratorMemory = accelerators.reduce(
    (sum, { item, quantity }) => sum + item.mem_cap * quantity,
    0,
  )
  const hbmExpansion = memoryEntries
    .filter(({ item }) => !['System RAM', 'CXL Memory'].includes(item.subType))
    .reduce((sum, { item, quantity }) => sum + item.mem_cap * quantity, 0)
  const availableMemory = acceleratorMemory + hbmExpansion
  const requiredMemory = task.requiredMemoryPerNode * nodeCount
  const memoryRatio = availableMemory / Math.max(requiredMemory, 1)
  const memoryPenalty =
    memoryRatio >= 1
      ? 1
      : clamp(0.22 + memoryRatio * 0.68, 0.22, 0.92)

  const totalPower = entries
    .filter(({ item }) => item.type !== 'Rack PSU')
    .reduce((sum, { item, quantity }) => sum + item.power * quantity, 0)
  const psuCapacity = psus.reduce(
    (sum, { item, quantity }) => sum + item.power * quantity,
    0,
  )
  const powerDeficit = Math.max(0, totalPower - psuCapacity)
  const powerLoadRatio = psuCapacity > 0 ? totalPower / psuCapacity : 0
  const powerPenalty =
    psuCapacity === 0
      ? 0.4
      : powerDeficit > 0
        ? clamp(0.56 - (powerDeficit / psuCapacity) * 0.3, 0.32, 0.56)
        : powerLoadRatio > 0.9
          ? 0.88
          : 1

  if (pcieDeficit > 0) {
    warnings.push({
      code: 'PCIE_DEFICIT',
      title: 'PCIe 通道不足',
      message: `加速卡与网卡需要 ${pcieDemand} Lane，服务器 CPU 仅提供 ${availablePcieLanes} Lane。`,
    })
  }
  if (requiredIB > 0 && availableIB < requiredIB) {
    warnings.push({
      code: 'IB_DEFICIT',
      title: '跨节点互联带宽不足',
      message: `任务需要约 ${round(requiredIB, 1)}GB/s，当前互联仅 ${round(availableIB, 1)}GB/s。`,
    })
  }
  if (memoryRatio < 1) {
    warnings.push({
      code: 'MEMORY_DEFICIT',
      title: '加速器显存不足',
      message: `任务需要 ${requiredMemory}GB 显存，当前可用 ${availableMemory}GB，触发换页惩罚。`,
    })
  }
  if (powerDeficit > 0) {
    warnings.push({
      code: 'POWER_DEFICIT',
      title: '机架供电不足',
      message: `硬件总功耗 ${totalPower}W，机架电源合计 ${psuCapacity}W，触发降频。`,
    })
  }

  const precisionField = CLUSTER_PRECISION_FIELD[task.precision]
  const theoreticalPeak = entries
    .filter(({ item }) => CLUSTER_COMPUTE_TYPES.includes(item.type))
    .reduce(
      (sum, { item, quantity }) => sum + item[precisionField] * quantity,
      0,
    )
  const computeEntries = entries.filter(({ item }) =>
    CLUSTER_COMPUTE_TYPES.includes(item.type),
  )
  const weightedTaskAdapt =
    theoreticalPeak > 0
      ? computeEntries.reduce(
          (sum, { item, quantity }) =>
            sum +
            item[precisionField] *
              quantity *
              item.task_adapt[task.taskIndex],
          0,
        ) / theoreticalPeak
      : 0

  const factors = {
    pcie: round(pciePenalty, 3),
    interconnect: round(ibPenalty, 3),
    memory: round(memoryPenalty, 3),
    power: round(powerPenalty, 3),
  }
  const combinedPenalty =
    pciePenalty * ibPenalty * memoryPenalty * powerPenalty
  const actualThroughput = theoreticalPeak * weightedTaskAdapt * combinedPenalty
  const overallRatio =
    theoreticalPeak > 0 ? actualThroughput / theoreticalPeak : 0
  const bottleneck = determineBottleneck(factors, weightedTaskAdapt)
  const blocking = errors.length > 0

  if (pcieDeficit > 0) {
    suggestions.push({
      priority: 'high',
      title: '调整 PCIe 配比',
      text: `当前还缺 ${pcieDeficit} Lane。可增加服务器 CPU、减少加速卡数量，或使用 PCIe Switch 方案。`,
    })
  }
  if (requiredIB > 0 && availableIB < requiredIB) {
    suggestions.push({
      priority: 'high',
      title: '提高互联带宽',
      text: `至少需要 ${round(requiredIB, 1)}GB/s。可增加 NDR400 网卡数量或选择双端口型号。`,
    })
  }
  if (memoryRatio < 1) {
    suggestions.push({
      priority: 'critical',
      title: '扩大显存池',
      text: `还需约 ${Math.ceil(requiredMemory - availableMemory)}GB 显存。优先增加 HBM 或大显存加速卡。`,
    })
  }
  if (powerDeficit > 0) {
    suggestions.push({
      priority: 'critical',
      title: '扩充机架供电',
      text: `至少还需增加 ${Math.ceil(powerDeficit * 1.2)}W 额定容量，并保留双路冗余。`,
    })
  }
  if (
    weightedTaskAdapt < 0.72 &&
    factors.pcie >= 0.94 &&
    factors.memory >= 0.94
  ) {
    suggestions.push({
      priority: 'medium',
      title: '提高任务算子适配',
      text: `${task.name}更偏好专用算子。可增加任务适配系数更高的加速卡，或用 FPGA 承担固定算子。`,
    })
  }
  if (suggestions.length === 0) {
    suggestions.push({
      priority: 'low',
      title: '配置较为均衡',
      text: '当前硬件比例能够支撑任务运行，可切换任务观察不同算子与带宽需求。',
    })
  }
  if (blocking) {
    suggestions.unshift({
      priority: 'critical',
      title: '补齐集群核心硬件',
      text: errors.map((error) => error.message).join(' '),
    })
  }

  const performanceSeries = Array.from({ length: 40 }, (_, index) => {
    const ramp = Math.min(1, index / 7)
    const memoryStall =
      memoryRatio < 0.8 && index % 7 === 2 ? 0.55 + memoryRatio * 0.2 : 1
    const networkStall =
      requiredIB > 0 && availableIB < requiredIB && index % 9 === 4
        ? 0.62 + ibPenalty * 0.24
        : 1
    const jitter = 0.975 + Math.sin(index * 1.11 + task.taskIndex) * 0.025
    return {
      index,
      value: round(
        clamp(overallRatio * 100 * ramp * memoryStall * networkStall * jitter, 0, 100),
        1,
      ),
    }
  })

  const hardwarePerformance = entries.map(({ item, quantity }) =>
    createHardwarePerformance({
      item,
      quantity,
      task,
      factors,
      combinedPenalty,
      requiredIB,
      availableIB,
      memoryRatio,
      powerLoadRatio,
    }),
  )

  const diagnosis = blocking
    ? `集群配置不完整：${errors.map((error) => error.title).join('；')}。`
    : bottleneck.code === 'PCIE'
      ? `加速卡与网卡的 PCIe 需求超过 CPU 根端口能力 ${pcieDeficit} Lane，数据入卡前已形成结构瓶颈。`
      : bottleneck.code === 'IB'
        ? `跨 ${nodeCount} 节点运行时，互联带宽仅达到任务需求的 ${round((availableIB / requiredIB) * 100)}%，算力单元出现数据等待。`
        : bottleneck.code === 'MEMORY'
          ? `任务需要 ${requiredMemory}GB 显存，当前可用 ${availableMemory}GB，内存换页导致加速器利用率显著下降。`
          : bottleneck.code === 'POWER'
            ? `硬件总功耗 ${totalPower}W 超过机架电源能力 ${psuCapacity}W，全部加速单元进入降频。`
            : `当前 PCIe、互联、显存与供电均未形成严重短缺，主要损失来自${task.name}下的算子适配差异。`

  return {
    mode: 'cluster',
    task: {
      key: task.key,
      name: task.name,
      code: task.code,
      precision: task.precisionLabel,
    },
    nodes: nodeCount,
    status: blocking ? 'error' : warnings.length > 0 ? 'warning' : 'success',
    blocking,
    grade: blocking ? '—' : gradeForRatio(overallRatio),
    theoreticalPeak: round(theoreticalPeak, 2),
    actualThroughput: round(actualThroughput, 2),
    utilizationPercent: round(clamp(overallRatio * 100, 0, 100), 1),
    weightedTaskAdapt: round(weightedTaskAdapt, 3),
    factors,
    bottleneck,
    diagnosis,
    errors,
    warnings,
    suggestions,
    pcie: {
      available: availablePcieLanes,
      demand: pcieDemand,
      deficit: pcieDeficit,
      penalty: round(pciePenalty, 2),
    },
    interconnect: {
      available: round(availableIB, 1),
      required: round(requiredIB, 1),
      penalty: round(ibPenalty, 2),
      active: nodeCount > 1,
    },
    memory: {
      available: availableMemory,
      required: requiredMemory,
      ratio: round(memoryRatio, 2),
      penalty: round(memoryPenalty, 2),
    },
    power: {
      total: totalPower,
      capacity: psuCapacity,
      deficit: powerDeficit,
      loadPercent: round(clamp(powerLoadRatio * 100, 0, 160)),
      penalty: round(powerPenalty, 2),
    },
    hardwarePerformance,
    performanceSeries,
    selectedHardwareCount: entries.reduce((sum, entry) => sum + entry.quantity, 0),
    timestamp: new Date().toISOString(),
  }
}
