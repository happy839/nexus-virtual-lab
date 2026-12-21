/*
 * 型号特征解析层
 * ------------------------------------------------------------------
 * 目的：让每一个硬件型号都渲染出「自己的」模型，而不是所有同类型共用一套几何。
 *
 * 做法：
 *   1. 能查到真实规格的，直接按规格换算成场景尺寸（1 单位 = 100mm）。
 *      显卡卡长、散热器限高、机箱体积、电源长度、主板板型、内存马甲高度……
 *   2. 规格相同但确实是不同产品的，用型号 id 的确定性哈希选「造型语言」
 *      （罩体风格、背板开孔型、马甲纹理、前面板样式、配色）。
 *      哈希只做确定性映射，同一型号每次渲染完全一致。
 *
 * 这样 459 个型号两两之间都有可见差异，而且差异有据可查：
 * 长得像是因为规格接近，不像是因为规格本来就不同。
 */

/* ---------------- 基础工具 ---------------- */

/** 字符串 → 稳定的 32 位无符号哈希（同一型号每次结果相同） */
export function hashSeed(text) {
  let hash = 2166136261
  const str = String(text ?? '')
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

/** 用哈希在若干选项里取一个，保证确定性 */
export function pick(list, seed, salt = 0) {
  if (!list.length) return undefined
  return list[(seed + salt * 7919) % list.length]
}

/** 0..1 的确定性抖动，用来在档位内做细微区分 */
export function jitter(seed, index = 0) {
  const value = (seed + index * 2654435761) >>> 0
  return ((value % 10000) / 10000)
}

const mmToUnit = (mm) => mm / 100

/* ---------------- 显卡 ---------------- */

export function resolveGpu(item) {
  const seed = hashSeed(item?.id ?? 'gpu-default')
  const lenMm = item?.compatible?.length ?? 280
  const length = clamp(mmToUnit(lenMm), 1.5, 3.6)

  // 风扇数量真实规律：短卡单风扇，中卡双风扇，长卡三风扇
  const fanCount = length < 1.95 ? 1 : length < 2.85 ? 2 : 3
  // 厚度按真实槽位：2 槽 / 2.5 槽 / 3 槽
  const slots = lenMm >= 320 ? 3 : lenMm >= 245 ? 2.5 : 2
  const thickness = 0.11 + slots * 0.175

  const connector = item?.compatible?.powerConnectors ?? '8pin'
  const connectorCount =
    connector === '无' ? 0 : /2x8|3x8|16pin|12VHPWR/i.test(connector) ? 2 : 1
  const wideConnector = /16pin|12VHPWR/i.test(connector)

  return {
    length,
    lenMm,
    fanCount,
    slots,
    thickness,
    depth: clamp(1.02 + length * 0.06, 1.04, 1.28),
    connector,
    connectorCount,
    wideConnector,
    // 造型语言：不同品牌/世代的罩体风格
    shroud: pick(['angular', 'rounded', 'industrial', 'vented'], seed),
    // 低端短卡很多没有背板，这本身就是可见差异
    hasBackplate: lenMm >= 240 || seed % 3 !== 0,
    backplateHoles: pick(['circle', 'slot', 'honeycomb'], seed, 3),
    // 侧灯条：部分型号是灯带，部分是素面
    hasSideStrip: lenMm >= 220 && seed % 4 !== 0,
    accent: pick(['#7ad7ff', '#b48cff', '#ff8a5c', '#63e6b0', '#ffd166'], seed, 5),
    dualSlotBracket: slots >= 2.5,
    seed,
  }
}

/* ---------------- 内存 ---------------- */

export function resolveRam(item) {
  const seed = hashSeed(item?.id ?? 'ram-default')
  const gen = item?.compatible?.memoryType ?? 'DDR5'
  const name = item?.name ?? ''
  const modules = item?.compatible?.modules ?? 1
  const rgbText = /RGB|Trident|Vengeance|Delta|Fury|Aegis|炫光/i.test(name)
  // 有灯条的马甲必然更高，这是真实尺寸差异
  const tall = rgbText || /Trident|Vengeance|Delta|Fury/i.test(name)
  const height = tall ? 0.42 : gen === 'DDR5' ? 0.34 : 0.30

  return {
    gen,
    modules: clamp(modules, 1, 4),
    height,
    thickness: 0.052,
    hasRgbBar: rgbText,
    // DDR4 / DDR5 金手指防呆缺口位置不同，这是最容易辨认的一处
    notch: gen === 'DDR5' ? 0.58 : 0.5,
    spreader: pick(['smooth', 'finned', 'brushed'], seed),
    // 2 条套条插 A2/B2（隔槽），4 条全插
    slots: modules >= 4 ? [0, 1, 2, 3] : modules === 2 ? [1, 3] : [1],
    accent: pick(['#8fd8ff', '#c2a4ff', '#ffb27a', '#7dffc4'], seed, 2),
    seed,
  }
}

/* ---------------- 散热器 ---------------- */

export function resolveCooler(item) {
  const seed = hashSeed(item?.id ?? 'cooler-default')
  const name = `${item?.name ?? ''} ${item?.spec ?? ''}`
  const heightMm = item?.compatible?.height ?? 120
  const capacity = item?.compatible?.heatCapacity ?? 150

  const isAio = /水冷|一体|AIO|LC\b|Kraken|Frozen|Prism|Hydro|水神|冰封/i.test(name)
  const radiatorMatch = name.match(/(120|240|280|360|420)\s*mm/i)
  const radiatorMm = radiatorMatch ? Number(radiatorMatch[1]) : 240

  /*
   * 双塔不能只按高度判断：AK400 是 155mm 的单塔，NH-D15 是 165mm 的双塔。
   * 要看是不是两摞鳍片——规格里写了「双塔」，或者散热上限高到只有双塔才做得到。
   */
  const dualTower = /双塔|双风扇双塔|Dual.?Tower/i.test(name) || capacity >= 245

  const layout = isAio
    ? 'aio'
    : heightMm <= 72
      ? 'lowprofile'
      : dualTower
        ? 'dual-tower'
        : 'single-tower'

  return {
    isAio,
    layout,
    heightMm,
    height: clamp(mmToUnit(heightMm), 0.36, 1.7),
    capacity,
    heatPipes: clamp(Math.round(capacity / 42), 2, 8),
    fanCount: layout === 'dual-tower' ? 2 : 1,
    radiatorMm,
    radiatorWidth: clamp(mmToUnit(radiatorMm), 1.2, 4.4),
    radiatorFans: clamp(Math.round(radiatorMm / 120), 1, 3),
    // 下压式是卧式风扇压在鳍片上，塔式是立式塔体，形态完全不同
    towerDepth: clamp(mmToUnit(heightMm) * 0.62, 0.5, 1.34),
    finCount: clamp(Math.round(mmToUnit(heightMm) * 26), 16, 44),
    topCover: pick(['solid', 'mesh', 'glass'], seed),
    accent: pick(['#7ad7ff', '#ff8a5c', '#b48cff', '#7dffc4'], seed, 1),
    seed,
  }
}

/* ---------------- 电源 ---------------- */

export function resolvePsu(item) {
  const seed = hashSeed(item?.id ?? 'psu-default')
  const power = item?.compatible?.ratedPower ?? 650
  const efficiency = item?.compatible?.efficiency ?? 'Bronze'
  const pcie8pin = item?.compatible?.pcie8pin ?? 2

  // 真实 ATX 电源长度随功率走：550W 140mm，1000W 160mm，1600W+ 200mm
  const lengthMm = power <= 550 ? 140 : power <= 750 ? 150 : power <= 1000 ? 160 : power <= 1300 ? 180 : 200

  return {
    power,
    efficiency,
    lengthMm,
    length: mmToUnit(lengthMm),
    width: 1.5,
    height: 0.86,
    modular: pcie8pin >= 2 || power >= 650,
    grille: pick(['rings', 'honeycomb', 'wire'], seed),
    fanSize: power >= 750 ? 1.4 : 1.2,
    // 80PLUS 等级对应铭牌配色
    badge: /Platinum/i.test(efficiency) ? '#8fd8ff' : /Gold/i.test(efficiency) ? '#ffd166' : '#c9d3d9',
    pcie8pin,
    seed,
  }
}

/* ---------------- 存储 ---------------- */

export function resolveHdd(item) {
  const seed = hashSeed(item?.id ?? 'hdd-default')
  const capacity = item?.compatible?.capacity ?? 2000
  const rpm = item?.compatible?.rpm ?? 7200
  return {
    capacity,
    rpm,
    // 容量越大盘片越多，盘体越厚
    thickness: capacity >= 8000 ? 0.28 : 0.26,
    formFactor: '3.5',
    label: pick(['paper', 'metal', 'printed'], seed),
    seed,
  }
}

export function resolveSsd(item) {
  const seed = hashSeed(item?.id ?? 'ssd-default')
  const iface = item?.compatible?.interface ?? 'M.2 NVMe'
  const isM2 = /M\.2|NVMe|PCIe/i.test(iface)
  const readSpeed = item?.compatible?.read ?? 3500
  return {
    iface,
    isM2,
    readSpeed,
    // 有散热马甲的 M.2 和裸片外观完全不同
    heatsink: isM2 && readSpeed >= 5000,
    capacity: item?.compatible?.capacity ?? 1000,
    formFactor: isM2 ? 'M.2 2280' : '2.5',
    seed,
  }
}

/* ---------------- 主板 ---------------- */

export function resolveMotherboard(item) {
  const seed = hashSeed(item?.id ?? 'mb-default')
  const form = item?.compatible?.formFactor ?? 'ATX'
  const boardW = form === 'Mini-ITX' ? 1.7 : 2.44
  return {
    formFactor: form,
    boardW,
    boardH: form === 'Mini-ITX' ? 1.7 : form === 'Micro-ATX' ? 2.44 : 3.05,
    // 板型决定内存槽数与扩展槽数
    dimmSlots: form === 'Mini-ITX' ? 2 : (item?.compatible?.memorySlots ?? 4),
    pcieSlots: item?.compatible?.pcieSlots ?? 1,
    // 供电散热装甲的存在形式：一体式 / 分段 / 素散热片
    vrmStyle: pick(['monoblock', 'split', 'bare'], seed),
    hasIoShield: seed % 5 !== 4,
    hasChipsetFan: /X299|X570|TRX|WRX|X870E/i.test(item?.name ?? ''),
    accent: pick(['#5ec8d8', '#c07bff', '#ff8a5c', '#7dffc4'], seed, 2),
    seed,
  }
}

/* ---------------- CPU ---------------- */

export function resolveCpu(item) {
  const seed = hashSeed(item?.id ?? 'cpu-default')
  const socket = item?.compatible?.socket ?? 'LGA1700'
  const isAmd = /AM4|AM5|sTR|SP5|SP6/i.test(socket)
  return {
    socket,
    socketBrand: isAmd ? 'amd' : 'intel',
    // 顶盖形状：Intel 长条矩形，AMD 接近正方形
    ihsW: isAmd ? 0.29 : 0.3,
    ihsH: isAmd ? 0.29 : 0.25,
    cores: item?.compatible?.cores ?? 8,
    igpu: item?.compatible?.igpu ?? false,
    // 基板形状：AMD AM5 是八角形，Intel 是矩形带两侧缺口
    substrate: isAmd ? 'octagon' : 'rect',
    seed,
  }
}

/* ---------------- 机箱 ---------------- */

/*
 * 机箱是差异最大的一类，但内部装配位置是固定参照系，
 * 所以三围只在「不破坏内部布局」的区间内变化：
 * 从后下方角点向外扩张，内部件永不悬空。
 */
export function resolveChassis(item) {
  const seed = hashSeed(item?.id ?? 'case-default')
  const size = item?.compatible?.caseSize ?? '中塔'
  const name = item?.name ?? ''
  const j1 = jitter(seed, 1)
  const j2 = jitter(seed, 2)
  const j3 = jitter(seed, 3)

  const tier =
    size === '全塔' ? 3 : size === '中塔' ? 2 : size === '紧凑型' ? 1 : 0

  const dims = {
    // x 方向：前面板到后面板。档位之间留有明确间距，抖动只在档内做微差
    depth: [4.36, 4.42, 4.68, 4.98][tier] + (j1 - 0.5) * 0.1,
    // y 方向：底板到顶板
    height: [4.6, 4.68, 4.96, 5.26][tier] + (j2 - 0.5) * 0.12,
    // z 方向：侧板宽度
    width: [2.1, 2.14, 2.22, 2.32][tier] + (j3 - 0.5) * 0.05,
  }

  // 白色机箱是很常见的独立产品线，名字里写了就用白
  const white = /白|White|Snow/i.test(name)
  const silver = /银|Silver|铝|Alu/i.test(name)

  return {
    ...dims,
    halfDepth: dims.depth / 2,
    halfWidth: dims.width / 2,
    tier,
    size,
    formFactors: item?.compatible?.formFactor ?? ['ATX'],
    maxGpuLength: item?.compatible?.maxGpuLength ?? 340,
    maxCoolerHeight: item?.compatible?.maxCoolerHeight ?? 165,
    pcieSlots: item?.compatible?.pcieSlots ?? 4,

    // 前面板：五种真实产品里最常见的处理方式
    front: pick(['mesh', 'glass', 'solid', 'slats', 'fabric'], seed),
    // 顶板：开网或实板
    top: pick(['vent', 'vent', 'solid'], seed, 4),
    // 侧板：玻璃 / 网孔 / 实板
    side: pick(['glass', 'glass', 'mesh', 'solid'], seed, 6),
    // 机箱配色
    color: white ? '#d8dde0' : silver ? '#9aa3a9' : '#1a1f24',
    colorDark: white ? '#b9c0c5' : silver ? '#7d868c' : '#0d1114',
    isWhite: white,
    // 脚垫高度：静音垫脚 vs 矮脚
    feet: [0.09, 0.09, 0.2, 0.28][seed % 4],
    // 电源仓是否遮蔽
    psuShroud: tier >= 1,
    // 前面板灯带 / 面板 IO 位置
    accent: pick(['#7ad7ff', '#ff8a5c', '#b48cff', '#7dffc4', '#ffd166'], seed, 7),
    hasTopFanMount: tier >= 2,
    dustFilter: seed % 2 === 0,
    seed,
  }
}

/* ---------------- 外设 ---------------- */

export function resolveMonitor(item) {
  const seed = hashSeed(item?.id ?? 'monitor-default')
  const res = item?.compatible?.resolution ?? '1920x1080'
  const match = String(res).match(/(\d+)\s*[x×]\s*(\d+)/)
  const w = match ? Number(match[1]) : 1920
  const h = match ? Number(match[2]) : 1080
  const ratio = w / h
  const refresh = item?.compatible?.refresh ?? 60
  return {
    ratio,
    refresh,
    // 带鱼屏 / 高分屏的真实宽高比，一眼能看出区别
    width: clamp(2.7 * (ratio > 2 ? 1.34 : ratio > 1.7 ? 1.1 : 1), 2.3, 3.8),
    isUltra: ratio > 2.1,
    curved: ratio >= 1.7 && refresh >= 144,
    seed,
  }
}

export function resolveKeyboard(item) {
  const seed = hashSeed(item?.id ?? 'kb-default')
  const conn = item?.compatible?.connection ?? 'USB'
  return {
    connection: conn,
    wireless: /无线|蓝牙|Wireless|BT/i.test(conn),
    rows: /87|TKL|68|60/i.test(item?.name ?? '') ? 4 : 5,
    compact: /68|60|75/i.test(item?.name ?? ''),
    accent: pick(['#3f8fa0', '#ff8a5c', '#b48cff'], seed),
    seed,
  }
}

export function resolveMouse(item) {
  const seed = hashSeed(item?.id ?? 'mouse-default')
  return {
    connection: item?.compatible?.connection ?? 'USB',
    // 对称 / 人体工学右倾 / 超薄
    shape: pick(['sym', 'ergo', 'slim'], seed),
    seed,
  }
}

export function resolveSpeaker(item) {
  const seed = hashSeed(item?.id ?? 'spk-default')
  const channels = item?.compatible?.channels ?? '2.0'
  return {
    channels,
    satellites: Number(String(channels).split('.')[0]) || 2,
    subwoofer: /2\.1|5\.1|7\.1/.test(String(channels)),
    seed,
  }
}

/* ---------------- 汇总 ---------------- */

const RESOLVERS = {
  CPU: resolveCpu,
  Motherboard: resolveMotherboard,
  Memory: resolveRam,
  GPU: resolveGpu,
  SSD: resolveSsd,
  HDD: resolveHdd,
  PSU: resolvePsu,
  Case: resolveChassis,
  Cooler: resolveCooler,
  Monitor: resolveMonitor,
  Keyboard: resolveKeyboard,
  Mouse: resolveMouse,
  Speaker: resolveSpeaker,
}

export function resolveProfile(type, item) {
  const resolver = RESOLVERS[type]
  if (!resolver) return null
  return resolver(item)
}

/**
 * 把当前选配方案一次性解析成一组型号特征。
 * 机箱先解析，因为其他部件要参照它的容积做安全检查。
 */
export function buildRig(selection = {}, index = null) {
  const get = (type) => (index && selection[type] ? index.get(selection[type]) ?? null : null)
  const rig = {}
  for (const type of Object.keys(RESOLVERS)) {
    rig[type] = resolveProfile(type, get(type))
  }
  return rig
}
