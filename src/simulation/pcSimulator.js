import { radiatorSize } from '../studio/radiator'
import pcLibraryData from '../data/hardware/pc-hardware.json'
import { PC_REQUIRED_TYPES, PC_TASKS } from '../data/simulationConfig'

const hardwareById = new Map(pcLibraryData.items.map((item) => [item.id, item]))

const clamp = (value, min, max) => Math.min(Math.max(value, min), max)
const round = (value, digits = 0) => Number(value.toFixed(digits))

function gradeForScore(score) {
  if (score >= 8500) return 'S'
  if (score >= 7200) return 'A'
  if (score >= 6000) return 'B'
  if (score >= 4500) return 'C'
  return 'D'
}

function getSelectedHardware(selection) {
  return Object.values(selection)
    .map((id) => hardwareById.get(id))
    .filter(Boolean)
}

function validateCompatibility(selection) {
  const errors = []
  const warnings = []
  const cpu = hardwareById.get(selection.CPU)
  const motherboard = hardwareById.get(selection.Motherboard)
  const memory = hardwareById.get(selection.Memory)
  const cooler = hardwareById.get(selection.Cooler)
  const chassis = hardwareById.get(selection.Case)
  const gpu = hardwareById.get(selection.GPU)

  if (cpu && motherboard && cpu.compatible.socket !== motherboard.compatible.socket) {
    errors.push({
      code: 'CPU_SOCKET',
      title: '处理器插槽不匹配',
      message: `${cpu.name} 使用 ${cpu.compatible.socket}，而 ${motherboard.name} 提供 ${motherboard.compatible.socket}。`,
    })
  }

  if (
    cpu &&
    motherboard &&
    !cpu.compatible.memoryType.includes(motherboard.compatible.memoryType)
  ) {
    errors.push({
      code: 'CPU_MEMORY_GEN',
      title: '处理器内存代数不兼容',
      message: `${cpu.name} 仅支持 ${cpu.compatible.memoryType.join('/')}，主板为 ${motherboard.compatible.memoryType}。`,
    })
  }

  if (
    motherboard &&
    memory &&
    motherboard.compatible.memoryType !== memory.compatible.memoryType
  ) {
    errors.push({
      code: 'MEMORY_GEN',
      title: '内存代数不兼容',
      message: `${memory.name} 为 ${memory.compatible.memoryType}，主板仅支持 ${motherboard.compatible.memoryType}。`,
    })
  }

  if (
    motherboard &&
    memory &&
    memory.compatible.modules > motherboard.compatible.memorySlots
  ) {
    errors.push({
      code: 'MEMORY_SLOTS',
      title: '内存插槽数量不足',
      message: `${memory.name} 需要 ${memory.compatible.modules} 个插槽，主板仅有 ${motherboard.compatible.memorySlots} 个。`,
    })
  }

  if (
    cooler &&
    cpu &&
    !cooler.compatible.socket.includes(cpu.compatible.socket)
  ) {
    errors.push({
      code: 'COOLER_SOCKET',
      title: '散热器扣具不兼容',
      message: `${cooler.name} 不支持 ${cpu.compatible.socket} 插槽。`,
    })
  }

  // ---- 机箱尺寸约束：装得下才叫装机 ----
  if (chassis && motherboard) {
    const boardForm = motherboard.compatible.formFactor
    const supported = chassis.compatible.formFactor ?? []
    if (supported.length && !supported.includes(boardForm)) {
      errors.push({
        code: 'CASE_BOARD',
        title: '主板装不进机箱',
        message: `${motherboard.name} 是 ${boardForm} 板型，而 ${chassis.name} 只支持 ${supported.join(' / ')}。`,
      })
    }
  }

  if (chassis && gpu) {
    const length = gpu.compatible.length ?? 0
    const limit = chassis.compatible.maxGpuLength ?? 0
    if (limit && length > limit) {
      errors.push({
        code: 'CASE_GPU_LENGTH',
        title: '显卡长度超出机箱限长',
        message: `${gpu.name} 长 ${length}mm，${chassis.name} 显卡限长 ${limit}mm，超出 ${length - limit}mm。`,
      })
    }
  }

  if (chassis && cooler) {
    const height = cooler.compatible.height ?? 0
    const limit = chassis.compatible.maxCoolerHeight ?? 0
    const radiator = radiatorSize(cooler.id)
    const allowed = chassis.compatible.topRadiators
    if (radiator && allowed && !allowed.includes(Math.round(radiator.length*100))) {
      errors.push({code:'CASE_TOP_RADIATOR',title:'顶部冷排尺寸不匹配',
        message:chassis.name+' 顶部仅支持 '+allowed.join(' / ')+' mm 冷排。'})
    }
    if (!radiator && limit && height > limit) {
      errors.push({
        code: 'CASE_COOLER_HEIGHT',
        title: '散热器高于机箱限高',
        message: `${cooler.name} 高 ${height}mm，${chassis.name} 散热器限高 ${limit}mm。换矮塔风冷或改一体式水冷。`,
      })
    }
  }

  if (
    motherboard &&
    memory &&
    memory.compatible.capacity > motherboard.compatible.maxMemory
  ) {
    warnings.push({
      code: 'MEMORY_CAPACITY_LIMIT',
      title: '内存容量超过主板声明上限',
      message: '该组合在实验规则中仍可继续，但建议检查主板 QVL 与 BIOS 支持。',
    })
  }

  return { errors, warnings }
}

function getPrimaryBottleneck({
  task,
  cpu,
  gpu,
  memory,
  powerDeficit,
  thermalDeficit,
  memoryDeficit,
}) {
  if (powerDeficit > 0) {
    return {
      code: 'PSU',
      title: '电源功率不足',
      severity: 'critical',
    }
  }
  if (thermalDeficit < 0) {
    return {
      code: 'COOLER',
      title: '处理器温度撞墙',
      severity: 'critical',
    }
  }
  if (memoryDeficit > 0) {
    return {
      code: 'Memory',
      title: '内存容量不足',
      severity: 'high',
    }
  }

  const index = task.benchmarkIndex
  const cpuScore = cpu?.benchmark[index] ?? 0
  const gpuScore = gpu?.benchmark[index] ?? 0
  const memoryScore = memory?.benchmark[index] ?? 0
  const taskWeights = task.weights

  const pressures = [
    {
      code: 'CPU',
      title: '处理器计算能力',
      pressure: taskWeights.CPU * (100 - cpuScore),
    },
    {
      code: 'GPU',
      title: '图形与并行算力',
      pressure: taskWeights.GPU * (100 - gpuScore),
    },
    {
      code: 'Memory',
      title: '内存容量与带宽',
      pressure: taskWeights.Memory * (100 - memoryScore),
    },
  ].sort((a, b) => b.pressure - a.pressure)

  return {
    code: pressures[0].code,
    title: pressures[0].title,
    severity: pressures[0].pressure > 22 ? 'medium' : 'low',
  }
}

function createUtilization(hardware, task, context) {
  const index = task.benchmarkIndex
  const taskWeight = task.weights[hardware.type] ?? 0

  if (hardware.compatible.displayOnly) {
    return {
      id: hardware.id,
      name: hardware.name,
      type: hardware.type,
      utilization: null,
      participates: false,
      role: '外设可视化，不参与仿真',
    }
  }

  if (hardware.type === 'Case') {
    return {
      id: hardware.id,
      name: hardware.name,
      type: hardware.type,
      utilization: null,
      participates: false,
      role: '结构件，只做尺寸校验，不参与性能评分',
    }
  }

  if (hardware.type === 'PSU') {
    return {
      id: hardware.id,
      name: hardware.name,
      type: hardware.type,
      utilization: round(
        clamp((context.powerTotal / context.psuCapacity) * 100, 0, 120),
      ),
      participates: true,
      role: '供电负载',
    }
  }

  if (hardware.type === 'Cooler') {
    return {
      id: hardware.id,
      name: hardware.name,
      type: hardware.type,
      utilization: round(
        clamp((context.cpuPower / hardware.compatible.heatCapacity) * 100, 0, 120),
      ),
      participates: true,
      role: '散热负载',
    }
  }

  let utilization =
    16 +
    taskWeight * 78 +
    hardware.benchmark[index] * 0.28 +
    Math.sin(hardware.benchmark[index] * 0.17) * 4

  if (hardware.type === 'Memory' && task.memoryNeed > 0) {
    utilization +=
      clamp(hardware.compatible.capacity / task.memoryNeed - 1, -0.4, 0.4) * 22
  }

  if (hardware.type === 'GPU' && taskWeight < 0.1) {
    utilization = Math.min(utilization, 28)
  }

  return {
    id: hardware.id,
    name: hardware.name,
    type: hardware.type,
    utilization: round(clamp(utilization, 4, 99)),
    participates: true,
    role:
      hardware.type === 'Motherboard'
        ? '平台 I/O 与供电中枢'
        : taskWeight > 0.3
          ? '主要任务负载'
          : '辅助任务负载',
  }
}

export function simulatePC({ selection, taskKey }) {
  const task = PC_TASKS[taskKey] ?? PC_TASKS.office
  const selected = getSelectedHardware(selection)
  const missing = PC_REQUIRED_TYPES.filter((type) => !selection[type])
  const { errors, warnings } = validateCompatibility(selection)

  if (missing.length > 0) {
    errors.push({
      code: 'MISSING_REQUIRED',
      title: '装机清单不完整',
      message: `尚未选择：${missing.join('、')}。`,
    })
  }

  const cpu = hardwareById.get(selection.CPU)
  const motherboard = hardwareById.get(selection.Motherboard)
  const memory = hardwareById.get(selection.Memory)
  const gpu = hardwareById.get(selection.GPU)
  const cooler = hardwareById.get(selection.Cooler)
  const psu = hardwareById.get(selection.PSU)

  const internalHardware = selected.filter(
    (item) => !item.compatible.displayOnly,
  )
  const powerTotal = internalHardware.reduce((sum, item) => sum + item.power, 0)
  const psuCapacity = psu?.compatible.ratedPower ?? 0
  const powerDeficit = psu ? Math.max(0, powerTotal - psuCapacity) : 0
  const powerLoadRatio = psuCapacity > 0 ? powerTotal / psuCapacity : 0
  const powerPenalty = psu
    ? powerDeficit > 0
      ? clamp(0.58 - (powerDeficit / psuCapacity) * 0.28, 0.4, 0.58)
      : powerLoadRatio > 0.9
        ? 0.9
        : 1
    : 0.5

  const coolerCapacity = cooler?.compatible.heatCapacity ?? 0
  const cpuPower = cpu?.power ?? 0
  const thermalDeficit = coolerCapacity - cpuPower
  const thermalPenalty =
    cooler && coolerCapacity >= cpuPower
      ? 1
      : cooler
        ? clamp(0.18 + (coolerCapacity / Math.max(cpuPower, 1)) * 0.62, 0.4, 0.8)
        : 0.45

  const memoryCapacity = memory?.compatible.capacity ?? 0
  const memoryDeficit = Math.max(0, task.memoryNeed - memoryCapacity)
  const memoryPenalty =
    memoryCapacity >= task.memoryNeed
      ? 1
      : clamp(0.58 + memoryCapacity / task.memoryNeed * 0.35, 0.58, 0.93)

  const bottleneck = getPrimaryBottleneck({
    task,
    cpu,
    gpu,
    memory,
    powerDeficit,
    thermalDeficit,
    memoryDeficit,
  })

  if (powerDeficit > 0) {
    warnings.push({
      code: 'POWER_THROTTLE',
      title: '电源降频惩罚已触发',
      message: `总功耗 ${powerTotal}W 超过电源额定 ${psuCapacity}W，仿真将按降频状态计算。`,
    })
  } else if (powerLoadRatio > 0.9) {
    warnings.push({
      code: 'POWER_MARGIN_LOW',
      title: '电源余量低于 10%',
      message: '建议保留至少 20% 的瞬时功耗余量。',
    })
  }

  if (thermalDeficit < 0) {
    warnings.push({
      code: 'THERMAL_THROTTLE',
      title: '散热上限低于 CPU 功耗',
      message: `散热上限 ${coolerCapacity}W，小于 ${cpu?.name ?? 'CPU'} 的 ${cpuPower}W。`,
    })
  }

  if (memoryDeficit > 0) {
    warnings.push({
      code: 'MEMORY_CAPACITY',
      title: '内存容量低于任务需求',
      message: `${task.name} 建议 ${task.memoryNeed}GB，当前仅有 ${memoryCapacity}GB。`,
    })
  }

  const blocking = errors.length > 0
  let rawScore = 0

  if (motherboard && cpu && memory && gpu && psu && cooler) {
    rawScore = selected.reduce((score, item) => {
      const weight = task.weights[item.type] ?? 0
      if (weight === 0) return score
      return score + item.benchmark[task.benchmarkIndex] * weight
    }, 0)
  }

  const combinedPenalty = powerPenalty * thermalPenalty * memoryPenalty
  const score = blocking
    ? 0
    : Math.round(clamp(rawScore * 94 * combinedPenalty, 0, 10000))
  const utilization = selected.map((hardware) =>
    createUtilization(hardware, task, {
      powerTotal,
      psuCapacity,
      cpuPower,
    }),
  )

  const suggestions = []
  if (missing.length > 0) {
    suggestions.push({
      priority: 'high',
      title: '补齐装机清单',
      text: `从硬件库中选择 ${missing.join('、')} 后重新运行仿真。`,
    })
  }
  errors
    .filter((error) => error.code !== 'MISSING_REQUIRED')
    .forEach((error) => {
      suggestions.push({
        priority: 'critical',
        title: error.title,
        text: error.message,
      })
    })
  if (powerDeficit > 0) {
    suggestions.push({
      priority: 'critical',
      title: '提高电源额定功率',
      text: `建议选择额定功率不低于 ${Math.ceil((powerTotal * 1.25) / 50) * 50}W 的电源。`,
    })
  }
  if (thermalDeficit < 0) {
    suggestions.push({
      priority: 'critical',
      title: '升级散热器',
      text: `建议散热上限至少达到 ${Math.ceil((cpuPower * 1.2) / 10) * 10}W。`,
    })
  }
  if (memoryDeficit > 0) {
    suggestions.push({
      priority: 'high',
      title: '增加内存容量',
      text: `当前任务建议 ${task.memoryNeed}GB，至少还需增加 ${memoryDeficit}GB。`,
    })
  }
  if (!blocking && bottleneck.code === 'GPU') {
    suggestions.push({
      priority: task.key === 'game' || task.key === 'render' ? 'high' : 'medium',
      title: '提升图形算力',
      text: `${task.name}对 GPU 更敏感，提高显卡档位通常比升级 CPU 收益更直接。`,
    })
  }
  if (!blocking && bottleneck.code === 'CPU') {
    suggestions.push({
      priority: 'medium',
      title: '提升处理器吞吐',
      text: '当前任务的主要限制来自 CPU，可优先增加核心数、线程数或单核性能。',
    })
  }
  if (!blocking && powerLoadRatio < 0.55) {
    suggestions.push({
      priority: 'low',
      title: '电源存在较多余量',
      text: '当前电源余量充足，后续升级显卡或处理器时无需立即更换电源。',
    })
  }
  if (!blocking && suggestions.length === 0) {
    suggestions.push({
      priority: 'low',
      title: '保持当前平衡',
      text: '当前配置没有触发关键校验，可切换其他任务观察负载重心变化。',
    })
  }

  const diagnosis = blocking
    ? `配置无法组装：${errors.map((error) => error.title).join('；')}。`
    : powerDeficit > 0
      ? `整机综合得分受到电源降频影响。当前 ${powerTotal}W 负载超过 ${psuCapacity}W 额定上限，处理器与显卡无法同时维持峰值。`
      : thermalDeficit < 0
        ? `${cooler?.name ?? '散热器'} 的 ${coolerCapacity}W 散热上限低于 CPU 功耗，长时负载会触发温度撞墙。`
        : memoryDeficit > 0
          ? `${task.name}建议 ${task.memoryNeed}GB 内存，当前容量导致缓存与场景数据频繁换出。`
          : `配置通过兼容性与功耗校验。相对短板为${bottleneck.title}，在当前任务下仍是主要限制项。`

  return {
    mode: 'pc',
    task: {
      key: task.key,
      name: task.name,
      code: task.code,
    },
    status: blocking ? 'error' : warnings.length > 0 ? 'warning' : 'success',
    blocking,
    score,
    grade: blocking ? '—' : gradeForScore(score),
    diagnosis,
    bottleneck,
    errors,
    warnings,
    suggestions,
    power: {
      total: powerTotal,
      capacity: psuCapacity,
      loadPercent: round(clamp(powerLoadRatio * 100, 0, 150)),
      penalty: round(powerPenalty, 2),
      throttled: powerDeficit > 0,
    },
    cooling: {
      capacity: coolerCapacity,
      cpuPower,
      penalty: round(thermalPenalty, 2),
      throttled: thermalDeficit < 0,
    },
    memory: {
      capacity: memoryCapacity,
      required: task.memoryNeed,
      penalty: round(memoryPenalty, 2),
    },
    utilization,
    selectedCount: selected.filter((item) => !item.compatible.displayOnly).length,
    peripheralCount: selected.filter((item) => item.compatible.displayOnly).length,
    scoreSeries: Array.from({ length: 32 }, (_, index) => {
      const ramp = Math.min(1, index / 6)
      const throttlePulse =
        powerDeficit > 0 && index % 6 === 0 ? 0.72 : thermalDeficit < 0 && index % 5 === 0 ? 0.75 : 1
      const jitter = 0.98 + Math.sin(index * 1.37) * 0.018
      return round(score * ramp * throttlePulse * jitter)
    }),
    timestamp: new Date().toISOString(),
  }
}

export function getPcHardwareById(id) {
  return hardwareById.get(id)
}
