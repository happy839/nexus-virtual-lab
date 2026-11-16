import pcLibrary from './hardware/pc-hardware.json'
import { PC_FAULT_CASES, PC_GUIDE_STEPS } from './teachingContent'

// 配件数量随硬件库自动变化，避免手写数字过期
const PC_PART_COUNT = pcLibrary.items.length
const pad2 = (value) => String(value).padStart(2, '0')

export const overview = {
  id: 'overview',
  name: '实验总览',
  code: 'LAB OVERVIEW',
  description: '查看实验室整体运行状态与可用实验资源。',
  camera: {
    position: [13.5, 10.5, 15],
    target: [0, 1.2, 0],
  },
}

export const zones = [
  {
    id: 'compute',
    index: '01',
    name: '组装与维修实训',
    code: 'ASSEMBLY & MAINTENANCE',
    icon: 'Cpu',
    tone: '#f2b45d',
    description: '真实硬件选配、整机组装与故障诊断实训，附集群仿真实战。',
    position: [6.2, 0, 1.4],
    rotation: [0, -0.35, 0],
    camera: {
      position: [11.5, 6.6, 8.6],
      target: [6.2, 1.4, 1.4],
    },
    statistics: [
      { label: '硬件配件', value: `${PC_PART_COUNT} 件` },
      { label: '装机步骤', value: `${pad2(PC_GUIDE_STEPS.length)} 步` },
      { label: '故障案例', value: `${pad2(PC_FAULT_CASES.length)} 关` },
    ],
    station: {
      id: 'compute-cluster',
      name: 'A1 装机实训台',
      code: 'ASSEMBLY STATION',
      status: 'ready',
      statusLabel: '就绪',
      model: 'serverRack',
      position: [6.2, 0, 1.4],
      rotation: [0, -0.35, 0],
      headline: '整机组装与故障诊断',
      summary: '从认识配件到动手装机、开机自检，再挑战五类真实故障排查。',
      hardware: `${PC_PART_COUNT} 件硬件库 · 虚拟装机台`,
      metrics: [
        { label: '配件库', value: String(PC_PART_COUNT) },
        { label: '教学关卡', value: '14' },
        { label: '运行状态', value: '开放' },
      ],
      skill: '硬件维护',
      difficulty: '入门',
      duration: '40 分钟',
      steps: ['认识配件', '动手装机', '开机自检', '排障挑战'],
    },
  },
  {
    id: 'network',
    index: '02',
    name: '网络拓扑',
    code: 'NETWORK TOPOLOGY',
    icon: 'Network',
    tone: '#55d6c2',
    description: '用于路由协议、软件定义网络与故障排查实验。',
    position: [-5.8, 0, 1.8],
    rotation: [0, 0.28, 0],
    camera: {
      position: [-11.2, 6.3, 8.4],
      target: [-5.8, 1.2, 1.8],
    },
    statistics: [
      { label: '活动链路', value: '48' },
      { label: '平均延迟', value: '12 ms' },
      { label: '丢包率', value: '0.02%' },
    ],
    station: {
      id: 'network-sandbox',
      name: 'B2 网络沙盘',
      code: 'NETWORK SANDBOX',
      status: 'ready',
      statusLabel: '就绪',
      model: 'networkCore',
      position: [-5.8, 0, 1.8],
      rotation: [0, 0.28, 0],
      headline: '跨网段路由排障',
      summary: '在可编排拓扑中定位路由环路，验证策略与故障恢复。',
      hardware: 'SDN 控制器 · 12 节点',
      metrics: [
        { label: '活动路由', value: '48' },
        { label: '隔离域', value: '06' },
        { label: '链路状态', value: '稳定' },
      ],
      skill: '网络协议',
      difficulty: '中级',
      duration: '30 分钟',
      steps: ['拓扑扫描', '定位故障', '修正路由', '回归验证'],
    },
  },
  {
    id: 'data',
    index: '03',
    name: '数据工程',
    code: 'DATA ENGINEERING',
    icon: 'Database',
    tone: '#6d9cff',
    description: '构建采集、清洗、处理与可视化的数据流水线。',
    position: [6.1, 0, -4.4],
    rotation: [0, -0.08, 0],
    camera: {
      position: [11.4, 5.8, -0.4],
      target: [6.1, 1.2, -4.4],
    },
    statistics: [
      { label: '实时流', value: '06' },
      { label: '处理吞吐', value: '8.4k/s' },
      { label: '数据质量', value: '98.6%' },
    ],
    station: {
      id: 'data-pipeline',
      name: 'C3 数据工坊',
      code: 'DATA WORKSHOP',
      status: 'ready',
      statusLabel: '就绪',
      model: 'dataWorkbench',
      position: [6.1, 0, -4.4],
      rotation: [0, -0.08, 0],
      headline: '实时数据流水线构建',
      summary: '连接事件源与计算引擎，完成清洗、聚合和可视化输出。',
      hardware: '流处理引擎 · 3 节点',
      metrics: [
        { label: '数据源', value: '06' },
        { label: '吞吐量', value: '8.4k/s' },
        { label: '延迟', value: '96 ms' },
      ],
      skill: '流批一体',
      difficulty: '中级',
      duration: '35 分钟',
      steps: ['接入数据源', '清洗转换', '配置聚合', '发布看板'],
    },
  },
  {
    id: 'security',
    index: '04',
    name: '网络安全',
    code: 'CYBER SECURITY',
    icon: 'ShieldCheck',
    tone: '#ff7a66',
    description: '开展访问控制、威胁检测与应急响应演练。',
    position: [-5.9, 0, -4.5],
    rotation: [0, 0.06, 0],
    camera: {
      position: [-11.5, 6.2, -0.3],
      target: [-5.9, 1.2, -4.5],
    },
    statistics: [
      { label: '安全策略', value: '24' },
      { label: '风险事件', value: '00' },
      { label: '隔离容器', value: '12' },
    ],
    station: {
      id: 'security-range',
      name: 'D4 安全靶场',
      code: 'SECURITY RANGE',
      status: 'ready',
      statusLabel: '就绪',
      model: 'securityBay',
      position: [-5.9, 0, -4.5],
      rotation: [0, 0.06, 0],
      headline: '零信任访问策略加固',
      summary: '基于身份、设备与行为上下文配置最小权限访问策略。',
      hardware: '隔离靶场 · 12 容器',
      metrics: [
        { label: '策略数', value: '24' },
        { label: '风险等级', value: '低' },
        { label: '容器数', value: '12' },
      ],
      skill: '访问控制',
      difficulty: '进阶',
      duration: '40 分钟',
      steps: ['识别资产', '建立基线', '下发策略', '验证闭环'],
    },
  },
]

export const activity = [
  { time: '14:32', label: '计算集群完成自动健康检查' },
  { time: '13:48', label: '网络沙盘快照恢复成功' },
  { time: '11:20', label: '数据工坊完成指标同步' },
]

export const stations = zones.map((zone) => zone.station)

export const initialView = {
  position: overview.camera.position,
  target: overview.camera.target,
  nonce: 0,
}
