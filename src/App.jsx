import Workbench from './studio/Workbench'
import CourseHome from './studio/CourseHome'
import {acceptsDrop,needsTarget} from './components/pc/ProjectMount'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Cable,
  Check,
  CheckCircle2,
  ChevronRight,
  CircuitBoard,
  Clock3,
  Box,
  Cpu,
  Database,
  Download,
  ExternalLink,
  Eye,
  Fan,
  Gauge,
  GitCompareArrows,
  GraduationCap,
  HardDrive,
  Home,
  ImageDown,
  Info,
  Keyboard,
  Layers3,
  Lightbulb,
  Link2,
  ListChecks,
  MemoryStick,
  Minus,
  Monitor,
  Mouse,
  Network,
  PanelRight,
  Play,
  Plus,
  RotateCcw,
  Save,
  Search,
  Server,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Volume2,
  Wrench,
  X,
  Zap,
} from 'lucide-react'
import HardwareLabScene from './components/HardwareLabScene'
import LabScene from './components/LabScene'
import PerformanceChart from './components/PerformanceChart'
import demoConfigs from './data/demo-configs.json'
import { imageFor } from './data/hardwareImages'
import QRCode from 'qrcode'
import { activity, overview, zones } from './data/labConfig'
import {
  categoriesByMode,
  clusterCategories,
  hardwareIndex,
  hardwareLibraries,
  pcCategories,
} from './data/hardwareCatalog'
import {
  CLUSTER_PRECISION_FIELD,
  CLUSTER_TASKS,
  PC_REQUIRED_TYPES,
  PC_TASKS,
} from './data/simulationConfig'
import { PC_FAULT_CASES, PC_GUIDE_STEPS } from './data/teachingContent'
import {
  VIDEO_GROUPS,
  VIDEO_TUTORIALS,
  formatVideoDuration,
  formatVideoViews,
  videoEmbedUrl,
  videoForStep,
  videoGroupHours,
  videoPageUrl,
  videoTotalHours,
} from './data/videoTutorials'
import { simulateCluster } from './simulation/clusterSimulator'
import { simulatePC } from './simulation/pcSimulator'

const STORAGE_KEY = 'nexus-hardware-configs-v1'

const iconMap = {
  CPU: Cpu,
  Motherboard: CircuitBoard,
  Memory: MemoryStick,
  GPU: Gauge,
  SSD: HardDrive,
  HDD: Database,
  PSU: Zap,
  Case: Box,
  Cooler: Fan,
  Monitor,
  Keyboard,
  Mouse,
  Speaker: Volume2,
  'Server CPU': Cpu,
  'Training GPU': Gauge,
  FPGA: CircuitBoard,
  NPU: Sparkles,
  InfiniBand: Cable,
  'HBM / Memory': MemoryStick,
  'Rack PSU': Zap,
}

const toneMap = {
  CPU: '#f2b45d',
  Motherboard: '#55d6c2',
  Memory: '#7ba7ff',
  GPU: '#b7db78',
  SSD: '#61d0ff',
  HDD: '#8294a2',
  PSU: '#f08a5d',
  Cooler: '#8fe4da',
  Monitor: '#55d6c2',
  Keyboard: '#8294a2',
  Mouse: '#8294a2',
  Speaker: '#c9a8ff',
  'Server CPU': '#f2b45d',
  'Training GPU': '#b7db78',
  FPGA: '#55d6c2',
  NPU: '#ff9d72',
  InfiniBand: '#61d0ff',
  'HBM / Memory': '#7ba7ff',
  'Rack PSU': '#f08a5d',
}

const modeMeta = {
  pc: {
    name: '台式机组装',
    short: 'PC ASSEMBLY',
    code: 'TAB / 01',
    description: 'ATX 核心硬件与外设自由选配',
  },
  cluster: {
    name: '异构算力集群',
    short: 'HETEROGENEOUS CLUSTER',
    code: 'TAB / 02',
    description: 'A1 机架与异构硬件协同仿真',
  },
}

const priorityMeta = {
  critical: { label: '阻断', tone: '#ff7a66' },
  high: { label: '高优先', tone: '#f2b45d' },
  medium: { label: '建议', tone: '#6d9cff' },
  low: { label: '可选', tone: '#55d6c2' },
}

const errorTypeMap = {
  CPU_SOCKET: ['CPU', 'Motherboard'],
  CPU_MEMORY_GEN: ['CPU', 'Motherboard'],
  MEMORY_GEN: ['Memory', 'Motherboard'],
  MEMORY_SLOTS: ['Memory', 'Motherboard'],
  COOLER_SOCKET: ['Cooler', 'CPU'],
  CASE_BOARD: ['Motherboard', 'Case'],
  CASE_GPU_LENGTH: ['GPU', 'Case'],
  CASE_COOLER_HEIGHT: ['Cooler', 'Case'],
}

function readSavedConfigs() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max)
}

function formatPower(value) {
  return `${Math.round(value)} W`
}

// 中关村在线参数检索：按型号名跳转到搜索结果页
const ZOL_SEARCH_ENDPOINT =
  'https://detail.zol.com.cn/index.php?c=SearchList&keyword='

function zolUrl(name) {
  return `${ZOL_SEARCH_ENDPOINT}${encodeURIComponent(name)}`
}

function formatPrice(value) {
  if (typeof value !== 'number' || value <= 0) return null
  return `¥${value.toLocaleString('zh-CN')}`
}

function selectedCount(mode, selection) {
  if (mode === 'pc') return Object.keys(selection).length
  return Object.values(selection).reduce(
    (sum, quantity) => sum + (Number(quantity) || 0),
    0,
  )
}

function selectedHardware(mode, selection) {
  if (mode === 'pc') {
    return Object.values(selection)
      .map((id) => hardwareIndex.pc.get(id))
      .filter(Boolean)
  }
  return Object.entries(selection)
    .map(([id, quantity]) => {
      const item = hardwareIndex.cluster.get(id)
      return item ? { ...item, quantity } : null
    })
    .filter(Boolean)
}

function encodeBuildParam(config) {
  const compact = { v: 1, m: config.mode, t: config.taskKey, s: config.selection }
  if (config.mode === 'cluster' && config.nodes) compact.n = config.nodes
  const json = JSON.stringify(compact)
  const base64 = btoa(unescape(encodeURIComponent(json)))
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function decodeBuildParam(param) {
  try {
    const base64 = param.replace(/-/g, '+').replace(/_/g, '/')
    const json = decodeURIComponent(escape(atob(base64)))
    const data = JSON.parse(json)
    if (!data || data.v !== 1 || (data.m !== 'pc' && data.m !== 'cluster')) {
      return null
    }
    if (!data.s || typeof data.s !== 'object' || Array.isArray(data.s)) {
      return null
    }
    const index = hardwareIndex[data.m]
    const validTypes = new Set(categoriesByMode[data.m].map((c) => c.type))
    const selection = {}
    Object.entries(data.s).forEach(([key, value]) => {
      if (data.m === 'pc') {
        // PC 结构：{ 硬件类型: 硬件 id }
        if (
          validTypes.has(key) &&
          typeof value === 'string' &&
          index.has(value)
        ) {
          selection[key] = value
        }
      } else if (
        typeof key === 'string' &&
        index.has(key) &&
        Number.isFinite(Number(value)) &&
        Number(value) > 0
      ) {
        selection[key] = Math.min(16, Math.floor(Number(value)))
      }
    })
    if (Object.keys(selection).length === 0) return null
    return {
      name: '分享方案',
      mode: data.m,
      taskKey: data.t,
      nodes:
        data.m === 'cluster' && Number.isFinite(Number(data.n))
          ? Math.min(16, Math.max(1, Math.floor(Number(data.n))))
          : undefined,
      selection,
    }
  } catch {
    return null
  }
}

function buildShareUrl(config) {
  return `${window.location.origin}${window.location.pathname}?build=${encodeBuildParam(config)}`
}

function readSharedBuildFromUrl() {
  const param = new URLSearchParams(window.location.search).get('build')
  if (!param) return null
  const parsed = decodeBuildParam(param)
  if (parsed) {
    window.history.replaceState(null, '', window.location.pathname)
  }
  return parsed
}

function StatusChip({ tone = 'teal', children }) {
  return (
    <span className="hw-status-chip" style={{ '--chip-tone': tone }}>
      <i aria-hidden="true" />
      {children}
    </span>
  )
}

function IconButton({ label, children, className = '', ...props }) {
  return (
    <button
      type="button"
      className={`hw-icon-button ${className}`}
      aria-label={label}
      title={label}
      {...props}
    >
      {children}
    </button>
  )
}

function HardwareCard({
  item,
  mode,
  task,
  quantity,
  onAdd,
  onHover,
  onDragStart,
  onDragEnd,
}) {
  const Icon = iconMap[item.type] ?? Layers3
  const selected = quantity > 0
  const tone = toneMap[item.type] ?? '#55d6c2'
  const benchmarkIndex = task.benchmarkIndex ?? 0
  const benchmark = mode === 'pc' ? item.benchmark?.[benchmarkIndex] : null
  const precisionField =
    mode === 'cluster' ? CLUSTER_PRECISION_FIELD[task.precision] : null
  const peak = precisionField ? item[precisionField] : 0
  const price = formatPrice(item.price)

  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      className={`hardware-card ${selected ? 'is-selected' : ''}`}
      draggable
      onDragStart={(event) => onDragStart(event, item)}
      onDragEnd={onDragEnd}
      onClick={() => onAdd(item)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onAdd(item)
        }
      }}
      onMouseEnter={() => onHover(item)}
      onMouseLeave={() => onHover(null)}
      title={item.desc}
      style={{ '--item-tone': tone }}
    >
      <span className="hardware-card-icon">
        {mode === 'pc' && imageFor(item.id) ? (
          <img
            className="hardware-card-thumb"
            src={imageFor(item.id)}
            alt={`${item.name} 产品图`}
            loading="lazy"
          />
        ) : (
          <Icon size={16} strokeWidth={1.8} />
        )}
      </span>
      <span className="hardware-card-main">
        <span className="hardware-card-name">{item.name}</span>
        <span className="hardware-card-spec">{item.spec}</span>
        <span className="hardware-card-meta">
          <span>{item.power > 0 ? formatPower(item.power) : '不耗电'}</span>
          {mode === 'pc' && benchmark > 0 && (
            <span>
              <i style={{ width: `${clamp(benchmark, 0, 100)}%` }} />
              {benchmark} PTS
            </span>
          )}
          {mode === 'cluster' && (
            <span>{peak > 0 ? `${peak} TF` : item.subType}</span>
          )}
          {price && <span className="hardware-card-price">{price}</span>}
          <a
            className="hardware-card-zol"
            href={zolUrl(item.name)}
            target="_blank"
            rel="noreferrer"
            title="在中关村在线查看该型号的详细参数"
            onClick={(event) => event.stopPropagation()}
            onMouseDown={(event) => event.stopPropagation()}
          >
            参数↗
          </a>
        </span>
      </span>
      {selected ? (
        <span className="hardware-card-selected">
          {mode === 'cluster' ? `×${quantity}` : <Check size={13} />}
        </span>
      ) : (
        <Plus className="hardware-card-add" size={14} />
      )}
    </div>
  )
}

function CategoryNav({ mode, activeType, selection, onSelect, highlightType }) {
  const categories = categoriesByMode[mode]
  const groups = categories.reduce((result, category) => {
    const group = category.group ?? '硬件分类'
    result[group] ??= []
    result[group].push(category)
    return result
  }, {})

  return (
    <nav className="category-groups" aria-label="硬件分类">
      {Object.entries(groups).map(([group, items]) => (
        <div className="category-group" key={group}>
          <span className="category-group-label">{group}</span>
          <div className="category-grid">
            {items.map((category) => {
              const Icon = iconMap[category.type] ?? Layers3
              const isSelected = activeType === category.type
              const count =
                mode === 'pc'
                  ? selection[category.type]
                    ? 1
                    : 0
                  : selectedHardware('cluster', selection)
                      .filter((item) => item.type === category.type)
                      .reduce((sum, item) => sum + item.quantity, 0)

              return (
                <button
                  type="button"
                  key={category.type}
                  className={`category-button ${isSelected ? 'is-active' : ''} ${
                    highlightType === category.type ? 'is-highlight' : ''
                  }`}
                  onClick={() => onSelect(category.type)}
                  aria-pressed={isSelected}
                >
                  <Icon size={16} strokeWidth={1.7} />
                  <span>
                    <strong>{category.label}</strong>
                    <small>{category.code}</small>
                  </span>
                  {category.required && (
                    <i className="required-dot" aria-label="必需" />
                  )}
                  {count > 0 && (
                    <span className="category-count">
                      {mode === 'cluster' && count > 1 ? `×${count}` : '✓'}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </nav>
  )
}

function TaskSwitch({ mode, taskKey, onChange }) {
  const tasks = mode === 'pc' ? PC_TASKS : CLUSTER_TASKS
  return (
    <div className="task-switch" role="tablist" aria-label="测试任务">
      {Object.values(tasks).map((item) => (
        <button
          type="button"
          key={item.key}
          className={item.key === taskKey ? 'is-active' : ''}
          onClick={() => onChange(item.key)}
          role="tab"
          aria-selected={item.key === taskKey}
        >
          <span>{item.name}</span>
          <small>{item.code}</small>
        </button>
      ))}
    </div>
  )
}

function ModeTabs({ mode, onChange }) {
  return (
    <div className="mode-tabs" role="tablist" aria-label="实验室模式">
      <button
        type="button"
        className={mode === 'pc' ? 'is-active' : ''}
        role="tab"
        aria-selected={mode === 'pc'}
        onClick={() => onChange('pc')}
      >
        <Monitor size={17} />
        <span>
          <strong>台式机组装</strong>
          <small>PC BUILD</small>
        </span>
      </button>
      <button
        type="button"
        className={mode === 'cluster' ? 'is-active' : ''}
        role="tab"
        aria-selected={mode === 'cluster'}
        onClick={() => onChange('cluster')}
      >
        <Server size={17} />
        <span>
          <strong>异构算力集群</strong>
          <small>CLUSTER</small>
        </span>
      </button>
    </div>
  )
}

function InspectorTabs({ active, onChange, report }) {
  const tabs = [
    { id: 'selection', label: '已选硬件清单', code: 'BUILD', icon: ListChecks },
    { id: 'report', label: '仿真性能报告', code: 'RESULT', icon: Activity },
    { id: 'suggestions', label: '瓶颈优化建议', code: 'OPTIMIZE', icon: Sparkles },
  ]

  return (
    <div className="inspector-tabs" role="tablist" aria-label="Inspector 面板">
      {tabs.map((tab) => {
        const Icon = tab.icon
        return (
          <button
            type="button"
            key={tab.id}
            role="tab"
            aria-selected={active === tab.id}
            className={active === tab.id ? 'is-active' : ''}
            onClick={() => onChange(tab.id)}
          >
            <Icon size={15} />
            <span>{tab.label}</span>
            {tab.id === 'suggestions' && report?.suggestions?.length > 0 && (
              <i>{report.suggestions.length}</i>
            )}
          </button>
        )
      })}
    </div>
  )
}

function HardwareDescription({ item, dragType }) {
  if (!item && !dragType) return null
  return (
    <div className="hardware-description" aria-live="polite">
      <span>{dragType ? '拖拽安装' : item.type}</span>
      <strong>{dragType ?? item.name}</strong>
      <p>
        {dragType
          ? needsTarget(dragType)?'把零件拖到对应的高亮框内再松开。':'拖入视口即可添加。'
          : item.desc}
      </p>
      {!dragType && formatPrice(item.price) && (
        <span className="hardware-description-price">
          参考价 {formatPrice(item.price)}
        </span>
      )}
    </div>
  )
}

function BuildProgress({ mode, selection }) {
  const categories = categoriesByMode[mode]
  const clusterEntries = selectedHardware('cluster', selection)
  const required =
    mode === 'pc'
      ? PC_REQUIRED_TYPES
      : ['Server CPU', 'Training GPU', 'FPGA', 'NPU', 'Rack PSU']
  const statuses = categories
    .filter((category) => required.includes(category.type))
    .map((category) => {
      const complete =
        mode === 'pc'
          ? Boolean(selection[category.type])
          : clusterEntries.some((item) => item.type === category.type)
      return { ...category, complete }
    })
  const ready =
    mode === 'pc'
      ? PC_REQUIRED_TYPES.every((type) => Boolean(selection[type]))
      : clusterEntries.some((item) => item.type === 'Server CPU') &&
        clusterEntries.some((item) =>
          ['Training GPU', 'FPGA', 'NPU'].includes(item.type),
        ) &&
        clusterEntries.some((item) => item.type === 'Rack PSU')

  return (
    <div className="build-progress">
      <div className="build-progress-heading">
        <span>ASSEMBLY / {mode === 'pc' ? 'ATX' : 'A1 RACK'}</span>
        <StatusChip tone={ready ? 'teal' : 'amber'}>
          {ready ? '可运行' : '待配置'}
        </StatusChip>
      </div>
      <div className="build-progress-track">
        {statuses.map((category) => (
          <span
            key={category.type}
            className={category.complete ? 'is-complete' : ''}
            title={`${category.label}${category.complete ? ' 已安装' : ' 未选择'}`}
          >
            <i />
            {category.label}
          </span>
        ))}
      </div>
    </div>
  )
}

function SimulationButton({ isSimulating, progress, onRun, mode }) {
  return (
    <button
      type="button"
      className={`simulation-button ${isSimulating ? 'is-running' : ''}`}
      onClick={onRun}
      disabled={isSimulating}
    >
      <span className="simulation-button-icon">
        {isSimulating ? (
          <Activity size={18} />
        ) : (
          <Play size={17} fill="currentColor" />
        )}
      </span>
      <span>
        <strong>
          {isSimulating
            ? `仿真运行中 ${progress}%`
            : mode === 'pc'
              ? '运行整机仿真'
              : '运行集群仿真'}
        </strong>
        <small>
          {isSimulating ? 'CALCULATING PERFORMANCE' : 'RUN PERFORMANCE MODEL'}
        </small>
      </span>
    </button>
  )
}

function SelectionRow({
  category,
  item,
  mode,
  quantity,
  issue,
  onRemove,
  onIncrement,
  onDecrement,
  onBrowse,
}) {
  const Icon = (category && iconMap[category.type]) || Layers3
  const tone = toneMap[category?.type] ?? '#55d6c2'

  if (!item) {
    return (
      <button type="button" className="selection-row is-empty" onClick={onBrowse}>
        <span className="selection-row-icon">
          <Icon size={16} />
        </span>
        <span>
          <strong>{category.label}</strong>
          <small>未选择 · 点击打开硬件库</small>
        </span>
        <Plus size={15} />
      </button>
    )
  }

  return (
    <div
      className={`selection-row ${issue ? 'has-issue' : ''}`}
      style={{ '--row-tone': tone }}
    >
      <span className="selection-row-icon">
        <Icon size={16} />
      </span>
      <span className="selection-row-copy">
        <strong>{item.name}</strong>
        <small>{item.spec}</small>
        {(formatPrice(item.price) || item.name) && (
          <span className="selection-row-meta">
            {formatPrice(item.price) && <b>{formatPrice(item.price)}</b>}
            <a
              href={zolUrl(item.name)}
              target="_blank"
              rel="noreferrer"
              title="在中关村在线查看该型号的详细参数"
            >
              中关村参数 ↗
            </a>
          </span>
        )}
        {issue && (
          <em>
            <AlertTriangle size={11} />
            兼容性冲突
          </em>
        )}
      </span>
      {mode === 'cluster' && (
        <span className="quantity-control">
          <button
            type="button"
            aria-label={`减少 ${item.name} 数量`}
            onClick={() => onDecrement(item)}
          >
            <Minus size={12} />
          </button>
          <strong>{quantity}</strong>
          <button
            type="button"
            aria-label={`增加 ${item.name} 数量`}
            onClick={() => onIncrement(item)}
          >
            <Plus size={12} />
          </button>
        </span>
      )}
      <button
        type="button"
        className="selection-remove"
        onClick={() => onRemove(item, category)}
        aria-label={`移除 ${item.name}`}
      >
        <X size={14} />
      </button>
    </div>
  )
}

function SelectionPanel({
  mode,
  selection,
  clusterNodes,
  setClusterNodes,
  livePcErrors,
  onBrowseCategory,
  onRemove,
  onIncrement,
  onDecrement,
  onClear,
}) {
  if (mode === 'pc') {
    const issueTypes = new Set(
      livePcErrors.flatMap((error) => errorTypeMap[error.code] ?? []),
    )
    const internalCategories = pcCategories.filter(
      (category) => category.required,
    )
    const peripheralCategories = pcCategories.filter(
      (category) => !category.required,
    )
    const internalCount = internalCategories.filter(
      (category) => selection[category.type],
    ).length
    const internalItems = selectedHardware('pc', selection).filter(
      (item) => !item.compatible.displayOnly,
    )
    const totalPower = internalItems.reduce((sum, item) => sum + item.power, 0)

    return (
      <div className="inspector-scroll">
        <div className="inspector-summary">
          <div>
            <span>必选硬件</span>
            <strong>
              {internalCount}
              <small> / {internalCategories.length}</small>
            </strong>
          </div>
          <div>
            <span>整机功耗</span>
            <strong>
              {totalPower}
              <small> W</small>
            </strong>
          </div>
          <button type="button" onClick={onClear} aria-label="清空当前装机">
            <Trash2 size={15} />
          </button>
        </div>

        <section className="selection-section">
          <div className="section-title">
            <h3>核心硬件</h3>
            <span>{internalCategories.length} COMPONENTS</span>
          </div>
          <div className="selection-list">
            {internalCategories.map((category) => (
              <SelectionRow
                key={category.type}
                category={category}
                item={
                  selection[category.type]
                    ? hardwareIndex.pc.get(selection[category.type])
                    : null
                }
                mode={mode}
                issue={issueTypes.has(category.type)}
                onRemove={onRemove}
                onBrowse={() => onBrowseCategory(category.type)}
              />
            ))}
          </div>
        </section>

        <section className="selection-section">
          <div className="section-title">
            <h3>可选外设</h3>
            <span>DISPLAY ONLY</span>
          </div>
          <p className="section-note">外设只参与 3D 展示，不进入性能计算。</p>
          <div className="selection-list compact">
            {peripheralCategories.map((category) => (
              <SelectionRow
                key={category.type}
                category={category}
                item={
                  selection[category.type]
                    ? hardwareIndex.pc.get(selection[category.type])
                    : null
                }
                mode={mode}
                onRemove={onRemove}
                onBrowse={() => onBrowseCategory(category.type)}
              />
            ))}
          </div>
        </section>
      </div>
    )
  }

  const entries = selectedHardware('cluster', selection)
  const grouped = clusterCategories
    .map((category) => ({
      category,
      items: entries.filter((item) => item.type === category.type),
    }))
    .filter((entry) => entry.items.length > 0)
  const hasCpu = entries.some((item) => item.type === 'Server CPU')
  const hasAccelerator = entries.some((item) =>
    ['Training GPU', 'FPGA', 'NPU'].includes(item.type),
  )
  const hasPsu = entries.some((item) => item.type === 'Rack PSU')
  const missing = [
    !hasCpu && '服务器 CPU',
    !hasAccelerator && '异构加速器',
    !hasPsu && '机架电源',
  ].filter(Boolean)
  const totalPower = entries
    .filter((item) => item.type !== 'Rack PSU')
    .reduce((sum, item) => sum + item.power * item.quantity, 0)

  return (
    <div className="inspector-scroll">
      <div className="node-control">
        <span>
          <strong>目标节点数</strong>
          <small>多节点会启用 IB 互联惩罚</small>
        </span>
        <div>
          <button
            type="button"
            aria-label="减少节点数量"
            onClick={() => setClusterNodes((value) => clamp(value - 1, 1, 16))}
          >
            <Minus size={14} />
          </button>
          <strong>{clusterNodes}</strong>
          <button
            type="button"
            aria-label="增加节点数量"
            onClick={() => setClusterNodes((value) => clamp(value + 1, 1, 16))}
          >
            <Plus size={14} />
          </button>
        </div>
      </div>

      <div className="inspector-summary">
        <div>
          <span>硬件总单元</span>
          <strong>{entries.reduce((sum, item) => sum + item.quantity, 0)}</strong>
        </div>
        <div>
          <span>节点功耗</span>
          <strong>
            {totalPower}
            <small> W</small>
          </strong>
        </div>
        <button type="button" onClick={onClear} aria-label="清空当前集群配置">
          <Trash2 size={15} />
        </button>
      </div>

      {missing.length > 0 && (
        <div className="missing-notice">
          <AlertTriangle size={15} />
          <span>缺少：{missing.join('、')}</span>
        </div>
      )}

      <section className="selection-section">
        <div className="section-title">
          <h3>集群硬件清单</h3>
          <span>{grouped.length} TYPES</span>
        </div>
        <div className="selection-list">
          {grouped.length === 0 && (
            <button
              type="button"
              className="empty-list-button"
              onClick={() => onBrowseCategory('Server CPU')}
            >
              <Plus size={15} />
              从左侧硬件库开始选择
            </button>
          )}
          {grouped.map(({ category, items }) => (
            <div key={category.type} className="selection-group">
              <span className="selection-group-label">
                {category.label}
                <small>{items.length} SKU</small>
              </span>
              {items.map((item) => (
                <SelectionRow
                  key={item.id}
                  category={category}
                  item={item}
                  mode={mode}
                  quantity={item.quantity}
                  onRemove={onRemove}
                  onIncrement={onIncrement}
                  onDecrement={onDecrement}
                  onBrowse={() => onBrowseCategory(category.type)}
                />
              ))}
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

function FactorBars({ report }) {
  if (!report || report.mode !== 'cluster') return null
  const factors = [
    ['PCIe', report.factors.pcie, '#6d9cff'],
    ['IB 互联', report.factors.interconnect, '#55d6c2'],
    ['显存', report.factors.memory, '#b7db78'],
    ['功耗', report.factors.power, '#f2b45d'],
  ]
  return (
    <div className="factor-list">
      {factors.map(([label, factor, tone]) => (
        <div key={label} className="factor-row">
          <span>{label}</span>
          <div
            className="factor-track"
            role="progressbar"
            aria-label={`${label}发挥系数`}
            aria-valuemin="0"
            aria-valuemax="100"
            aria-valuenow={Math.round(factor * 100)}
          >
            <i
              style={{
                width: `${clamp(factor * 100, 0, 100)}%`,
                background: tone,
              }}
            />
          </div>
          <strong>{Math.round(factor * 100)}%</strong>
        </div>
      ))}
    </div>
  )
}

function UtilizationList({ report }) {
  const items =
    report.mode === 'pc' ? report.utilization : report.hardwarePerformance

  return (
    <div className="utilization-list">
      {items.map((item, index) => {
        const utilization = item.utilization
        const tone =
          utilization === null
            ? '#68767a'
            : utilization < 45
              ? '#ff7a66'
              : utilization < 70
                ? '#f2b45d'
                : '#55d6c2'
        const Icon = iconMap[item.type] ?? Layers3
        return (
          <div className="utilization-row" key={`${item.id}-${index}`}>
            <span className="utilization-row-icon">
              <Icon size={14} />
            </span>
            <span className="utilization-copy">
              <strong>
                {item.name}
                {item.quantity > 1 && <em>×{item.quantity}</em>}
              </strong>
              <small>{item.role}</small>
            </span>
            <div className="utilization-meter">
              <i
                style={{
                  width: `${
                    utilization === null ? 0 : clamp(utilization, 0, 100)
                  }%`,
                  background: tone,
                }}
              />
            </div>
            <span className="utilization-value" style={{ color: tone }}>
              {utilization === null ? '—' : `${Math.round(utilization)}%`}
            </span>
          </div>
        )
      })}
    </div>
  )
}

function ReportPanel({
  mode,
  task,
  report,
  isSimulating,
  simulationProgress,
  onRun,
}) {
  if (!report && !isSimulating) {
    return (
      <div className="inspector-empty">
        <span className="empty-icon">
          <Activity size={22} />
        </span>
        <h3>等待仿真</h3>
        <p>完成硬件选择后运行性能模型，报告将在这里生成。</p>
        <button type="button" className="empty-action" onClick={onRun}>
          <Play size={15} fill="currentColor" />
          运行仿真
        </button>
      </div>
    )
  }

  if (isSimulating) {
    return (
      <div className="simulation-live">
        <div className="simulation-orbit">
          <span />
          <Activity size={28} />
        </div>
        <span className="eyebrow">PERFORMANCE MODEL / RUNNING</span>
        <h2>正在计算硬件发挥率</h2>
        <div
          className="simulation-progress"
          role="progressbar"
          aria-label="仿真进度"
          aria-valuemin="0"
          aria-valuemax="100"
          aria-valuenow={simulationProgress}
        >
          <i style={{ width: `${simulationProgress}%` }} />
        </div>
        <div className="simulation-stages">
          {['读取硬件配置', '执行约束校验', '计算任务发挥率', '生成诊断报告'].map(
            (stage, index) => (
              <span
                key={stage}
                className={
                  simulationProgress >= (index + 1) * 25 ? 'is-complete' : ''
                }
              >
                {simulationProgress >= (index + 1) * 25 ? (
                  <Check size={12} />
                ) : (
                  index + 1
                )}
                {stage}
              </span>
            ),
          )}
        </div>
      </div>
    )
  }

  const isPc = mode === 'pc'
  const chartValues = isPc ? report.scoreSeries : report.performanceSeries

  return (
    <div className="inspector-scroll report-panel">
      <div className={`report-status status-${report.status}`}>
        <span>
          {report.status === 'success' ? (
            <CheckCircle2 size={17} />
          ) : (
            <AlertTriangle size={17} />
          )}
          {report.status === 'error'
            ? '配置无法运行'
            : report.status === 'warning'
              ? '已生成带惩罚项的报告'
              : '仿真完成'}
        </span>
        <small>
          {task.name} · {task.precisionLabel ?? 'PC MODEL'}
        </small>
      </div>

      <div className="score-hero">
        <div>
          <span>{isPc ? '整机综合跑分' : '仿真实测吞吐'}</span>
          <strong>
            {isPc
              ? report.score.toLocaleString()
              : report.actualThroughput.toFixed(2)}
            <small>{isPc ? 'PTS' : 'TFLOPS'}</small>
          </strong>
        </div>
        <span className="grade-badge">{report.grade}</span>
      </div>

      {!isPc && (
        <div className="peak-comparison">
          <div>
            <span>理论峰值</span>
            <strong>{report.theoreticalPeak.toFixed(2)} TF</strong>
          </div>
          <ChevronRight size={15} />
          <div>
            <span>整体发挥率</span>
            <strong>{report.utilizationPercent.toFixed(1)}%</strong>
          </div>
        </div>
      )}

      <div className="report-fact-grid">
        {isPc ? (
          <>
            <div>
              <span>总功耗</span>
              <strong>{report.power.total} W</strong>
              <small>电源 {report.power.capacity} W</small>
            </div>
            <div>
              <span>散热余量</span>
              <strong>
                {report.cooling.capacity - report.cooling.cpuPower} W
              </strong>
              <small>
                {report.cooling.throttled ? '温度撞墙' : '散热充足'}
              </small>
            </div>
            <div>
              <span>内存容量</span>
              <strong>{report.memory.capacity} GB</strong>
              <small>任务需要 {report.memory.required} GB</small>
            </div>
          </>
        ) : (
          <>
            <div>
              <span>PCIe 通道</span>
              <strong>
                {report.pcie.demand} / {report.pcie.available}
              </strong>
              <small>
                {report.pcie.deficit > 0
                  ? `缺口 ${report.pcie.deficit} Lane`
                  : '通道充足'}
              </small>
            </div>
            <div>
              <span>IB 带宽</span>
              <strong>{report.interconnect.available} GB/s</strong>
              <small>
                {report.interconnect.active
                  ? `需求 ${report.interconnect.required} GB/s`
                  : '单节点模式'}
              </small>
            </div>
            <div>
              <span>显存池</span>
              <strong>{report.memory.available} GB</strong>
              <small>需求 {report.memory.required} GB</small>
            </div>
          </>
        )}
      </div>

      {!isPc && <FactorBars report={report} />}

      <PerformanceChart
        values={chartValues}
        label={isPc ? '跑分稳定度' : '性能时序发挥率'}
        maxValue={isPc ? Math.max(report.score, 1) : 100}
        unit={isPc ? ' PTS' : '%'}
        color={report.status === 'error' ? '#ff7a66' : '#55d6c2'}
      />

      <section className="report-section">
        <div className="section-title">
          <h3>硬件发挥率</h3>
          <span>{isPc ? 'UTILIZATION' : 'PER HARDWARE'}</span>
        </div>
        <UtilizationList report={report} />
      </section>

      <div className="diagnosis-preview">
        <span>自动诊断</span>
        <p>{report.diagnosis}</p>
      </div>
    </div>
  )
}

function SuggestionPanel({ mode, report }) {
  if (!report) {
    return (
      <div className="inspector-empty">
        <span className="empty-icon">
          <Sparkles size={22} />
        </span>
        <h3>暂无优化建议</h3>
        <p>运行仿真后，系统会根据短板自动生成配套建议。</p>
      </div>
    )
  }

  const issues = [...report.errors, ...report.warnings]

  return (
    <div className="inspector-scroll suggestion-panel">
      <div className={`diagnosis-card diagnosis-${report.status}`}>
        <span>
          <AlertTriangle size={16} />
          自动瓶颈诊断
        </span>
        <h3>{report.bottleneck.title}</h3>
        <p>{report.diagnosis}</p>
      </div>

      <div className="formula-strip">
        <span>{mode === 'pc' ? 'PC 综合模型' : '集群发挥模型'}</span>
        <code>
          {mode === 'pc'
            ? 'E = Base × Power × Thermal × Memory'
            : 'R = TaskAdapt × PCIe × IB × Memory × Power'}
        </code>
      </div>

      {issues.length > 0 && (
        <section className="suggestion-section">
          <div className="section-title">
            <h3>校验结果</h3>
            <span>{issues.length} ITEMS</span>
          </div>
          <div className="issue-list">
            {issues.map((issue) => (
              <div className="issue-row" key={issue.code}>
                <AlertTriangle size={14} />
                <span>
                  <strong>{issue.title}</strong>
                  <small>{issue.message}</small>
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="suggestion-section">
        <div className="section-title">
          <h3>优化方案</h3>
          <span>{report.suggestions.length} ACTIONS</span>
        </div>
        <div className="recommendation-list">
          {report.suggestions.map((suggestion, index) => {
            const meta = priorityMeta[suggestion.priority] ?? priorityMeta.low
            return (
              <div
                className="recommendation-row"
                key={`${suggestion.title}-${index}`}
                style={{ '--recommend-tone': meta.tone }}
              >
                <span className="recommendation-index">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span>
                  <em>{meta.label}</em>
                  <strong>{suggestion.title}</strong>
                  <small>{suggestion.text}</small>
                </span>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}

function ModalShell({ title, description, onClose, children, wide = false }) {
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div
        className={`modal-shell ${wide ? 'is-wide' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="modal-header">
          <div>
            <span>NEXUS / CONFIGURATION</span>
            <h2>{title}</h2>
            {description && <p>{description}</p>}
          </div>
          <IconButton label="关闭" onClick={onClose}>
            <X size={17} />
          </IconButton>
        </header>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  )
}

function TeachingModal({ onClose, onStartGuide, onStartChallenge, onOpenVideos }) {
  return (
    <ModalShell
      title="教学模式"
      description="面向零基础同学的三种玩法：先看懂、再学会装、最后学会修。"
      onClose={onClose}
      wide
    >
      <div className="teaching-grid">
        <article className="teaching-card">
          <span className="demo-index">GUIDED / 01</span>
          <div className="teaching-card-icon">
            <GraduationCap size={22} />
          </div>
          <h3>跟我装 · 零基础装机引导</h3>
          <p>
            跟着真实装机顺序一步一步来，每一步都告诉你这个配件是干嘛的、怎么选不出错。装完一键开机自检。
          </p>
          <div className="teaching-card-meta">
            <span>{PC_GUIDE_STEPS.length} 个步骤</span>
            <span>约 10 分钟</span>
          </div>
          <button type="button" className="teaching-start" onClick={onStartGuide}>
            开始引导
            <ArrowRight size={14} />
          </button>
        </article>

        <article className="teaching-card">
          <span className="demo-index">TROUBLESHOOT / 02</span>
          <div className="teaching-card-icon">
            <Wrench size={22} />
          </div>
          <h3>排障挑战 · 故障诊断实战</h3>
          <p>
            {PC_FAULT_CASES.length} 个真实故障场景：看症状、查配置、找病因。修电脑老师的看家本事。
          </p>
          <div className="teaching-case-list">
            {PC_FAULT_CASES.map((faultCase, index) => (
              <button
                type="button"
                key={faultCase.id}
                onClick={() => onStartChallenge(index)}
              >
                <span>
                  {faultCase.title}
                  <small>{'★'.repeat(faultCase.difficulty)}</small>
                </span>
                <ArrowRight size={13} />
              </button>
            ))}
          </div>
        </article>
        <article className="teaching-card">
          <span className="demo-index">VIDEO / 03</span>
          <div className="teaching-card-icon is-video">
            <Play size={22} fill="currentColor" />
          </div>
          <h3>视频教程 · 装机与装系统</h3>
          <p>
            {VIDEO_TUTORIALS.length} 段 B
            站精选视频，分三条线：整机安装（三维动画 / 零基础实拍 / 双平台）、分步专题、系统安装（做启动盘到装完开荒）。
          </p>
          <div className="teaching-card-meta">
            <span>{VIDEO_TUTORIALS.length} 段视频</span>
            <span>共约 {videoTotalHours()} 小时</span>
          </div>
          <div className="teaching-video-tags">
            {['整机安装', '分步专题', '系统安装', 'BIOS', 'Win11'].map((tag) => (
              <span key={tag}>{tag}</span>
            ))}
          </div>
          <button type="button" className="teaching-start" onClick={onOpenVideos}>
            看视频教程
            <Play size={13} fill="currentColor" />
          </button>
        </article>
      </div>
    </ModalShell>
  )
}

function VideoTutorialModal({ initialStepId, onClose }) {
  const [activeId, setActiveId] = useState(
    () => (videoForStep(initialStepId) ?? VIDEO_TUTORIALS[0]).id,
  )
  const [playing, setPlaying] = useState(false)
  const active =
    VIDEO_TUTORIALS.find((video) => video.id === activeId) ?? VIDEO_TUTORIALS[0]
  const focusStep =
    initialStepId !== null && initialStepId !== undefined
      ? PC_GUIDE_STEPS.find((step) => step.id === initialStepId)
      : null

  const selectVideo = (id) => {
    setActiveId(id)
    setPlaying(false)
  }

  return (
    <ModalShell
      title="装机视频教程"
      description={
        focusStep
          ? `已定位到「${focusStep.title}」对应的视频，也可以切换成其他 ${VIDEO_TUTORIALS.length} 段。`
          : `${VIDEO_TUTORIALS.length} 段精选视频，共约 ${videoTotalHours()} 小时。视频来自 B 站，版权归原作者所有。`
      }
      onClose={onClose}
      wide
    >
      <div className="video-layout">
        <aside className="video-list">
          {VIDEO_GROUPS.map((group) => {
            const videos = VIDEO_TUTORIALS.filter(
              (video) => video.group === group.id,
            )
            if (!videos.length) return null
            return (
              <section key={group.id}>
                <header>
                  <strong>
                    {group.label}
                    <em>
                      {videos.length} 段 · {videoGroupHours(group.id)} 小时
                    </em>
                  </strong>
                  <small>{group.hint}</small>
                </header>
                {videos.map((video) => (
                  <button
                    type="button"
                    key={video.id}
                    className={`video-list-item ${
                      video.id === active.id ? 'is-active' : ''
                    }`}
                    onClick={() => selectVideo(video.id)}
                  >
                    <span className="video-list-thumb">
                      <img src={video.cover} alt="" loading="lazy" />
                      <i>
                        <Play size={10} fill="currentColor" />
                      </i>
                      {(video.page ?? 1) > 1 && (
                        <b>P{video.page}</b>
                      )}
                    </span>
                    <span className="video-list-copy">
                      <strong>{video.title}</strong>
                      <small>
                        {video.up} · {formatVideoDuration(video.duration)}
                      </small>
                    </span>
                  </button>
                ))}
              </section>
            )
          })}
        </aside>

        <div className="video-stage">
          <div className="video-player">
            {playing ? (
              <iframe
                key={active.bvid}
                src={videoEmbedUrl(active)}
                title={active.title}
                allow="autoplay; fullscreen; picture-in-picture"
                allowFullScreen
                frameBorder="0"
                scrolling="no"
              />
            ) : (
              <button
                type="button"
                className="video-cover"
                onClick={() => setPlaying(true)}
                aria-label={`播放：${active.title}`}
              >
                <img src={active.cover} alt={active.title} />
                <span className="video-cover-play">
                  <Play size={24} fill="currentColor" />
                </span>
                <span className="video-cover-time">
                  {(active.page ?? 1) > 1 && `P${active.page} · `}
                  {formatVideoDuration(active.duration)}
                </span>
              </button>
            )}
          </div>

          <div className="video-meta">
            <h3>{active.title}</h3>
            <div className="video-chips">
              <span>{active.up}</span>
              <span>{formatVideoDuration(active.duration)}</span>
              <span>{formatVideoViews(active.views)} 播放</span>
              {(active.page ?? 1) > 1 && <span>第 {active.page} 分P</span>}
              {active.parts > 1 && <span>共 {active.parts} 分P</span>}
              <span className="is-tag">{active.tag}</span>
              {active.level && <span className="is-level">{active.level}</span>}
            </div>
            <p>{active.summary}</p>
            <ul>
              {active.keyPoints.map((point) => (
                <li key={point}>
                  <Check size={11} />
                  {point}
                </li>
              ))}
            </ul>
            <div className="video-actions">
              <a href={videoPageUrl(active)} target="_blank" rel="noreferrer">
                在 B 站打开原视频
                <ExternalLink size={12} />
              </a>
              <small>
                {playing
                  ? '播放器加载不出来时（校园网 / 离线环境常见），用左边的链接去 B 站看'
                  : '点击封面开始播放'}
              </small>
            </div>
          </div>
        </div>
      </div>
    </ModalShell>
  )
}

function DemoModal({ mode, onClose, onLoad }) {
  const demos = demoConfigs[mode] ?? []
  return (
    <ModalShell
      title="示例自选方案"
      description="示例仅用于演示，载入后可继续自由替换任何硬件。"
      onClose={onClose}
      wide
    >
      <div className="demo-grid">
        {demos.map((demo, index) => {
          const hardware = selectedHardware(mode, demo.selection)
          const demoTask =
            mode === 'pc'
              ? PC_TASKS[demo.taskKey]
              : CLUSTER_TASKS[demo.taskKey]
          return (
            <article className="demo-card" key={demo.id}>
              <span className="demo-index">
                DEMO / {String(index + 1).padStart(2, '0')}
              </span>
              <h3>{demo.name}</h3>
              <p>{demo.description}</p>
              <div className="demo-stats">
                <span>
                  <strong>{hardware.length}</strong>
                  SKU
                </span>
                <span>
                  <strong>{demoTask.name}</strong>
                  测试任务
                </span>
                {mode === 'cluster' && (
                  <span>
                    <strong>{demo.nodes}</strong>
                    节点
                  </span>
                )}
              </div>
              <button type="button" onClick={() => onLoad(demo)}>
                载入示例
                <ArrowRight size={15} />
              </button>
            </article>
          )
        })}
      </div>
    </ModalShell>
  )
}

const SHARE_CARD_WIDTH = 1080
const SHARE_CARD_HEIGHT = 620

function pathRoundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + width, y, x + width, y + height, radius)
  ctx.arcTo(x + width, y + height, x, y + height, radius)
  ctx.arcTo(x, y + height, x, y, radius)
  ctx.arcTo(x, y, x + width, y, radius)
  ctx.closePath()
}

function drawShareCard(ctx, { name, mode, entries, report, task, power, nodes, url, qrImage }) {
  const W = SHARE_CARD_WIDTH
  const H = SHARE_CARD_HEIGHT
  const isPc = mode === 'pc'
  const text = '#edf2ef'
  const soft = '#a3b1b2'
  const dim = '#6e7d80'
  const teal = '#55d6c2'
  const font = (size, weight = '400') =>
    `${weight} ${size}px "Microsoft YaHei", "PingFang SC", sans-serif`

  const background = ctx.createLinearGradient(0, 0, W, H)
  background.addColorStop(0, '#070a0d')
  background.addColorStop(1, '#111722')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, W, H)

  const glow = ctx.createRadialGradient(W * 0.9, 40, 0, W * 0.9, 40, 560)
  glow.addColorStop(0, 'rgba(85, 214, 194, 0.12)')
  glow.addColorStop(1, 'rgba(85, 214, 194, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, H)

  ctx.fillStyle = teal
  ctx.fillRect(0, 0, W, 5)

  ctx.font = font(17, '600')
  ctx.fillStyle = dim
  ctx.fillText('NEXUS · 虚拟硬件实训室', 64, 70)

  const now = new Date()
  const dateLabel = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`
  ctx.font = font(15)
  ctx.fillText(dateLabel, W - 64 - ctx.measureText(dateLabel).width, 70)

  ctx.font = font(36, '700')
  ctx.fillStyle = text
  ctx.fillText(name, 64, 128)

  ctx.font = font(15)
  ctx.fillStyle = teal
  const modeLabel = isPc ? '台式机组装' : `异构集群 × ${nodes} 节点`
  ctx.fillText(modeLabel, 64 + ctx.measureText(name).width + 40, 128)

  ctx.strokeStyle = 'rgba(156, 184, 190, 0.16)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(64, 156)
  ctx.lineTo(W - 64, 156)
  ctx.stroke()

  const visibleEntries = entries.slice(0, 9)
  const hiddenCount = entries.length - visibleEntries.length
  let cursorY = 204
  visibleEntries.forEach((item) => {
    ctx.font = font(15)
    ctx.fillStyle = dim
    ctx.fillText(item.type, 64, cursorY)
    ctx.font = font(19, '600')
    ctx.fillStyle = text
    ctx.fillText(item.name, 200, cursorY)
    if (!isPc && item.quantity > 1) {
      ctx.font = font(15)
      ctx.fillStyle = teal
      ctx.fillText(`×${item.quantity}`, 470, cursorY)
    }
    cursorY += 42
  })
  if (hiddenCount > 0) {
    ctx.font = font(15)
    ctx.fillStyle = dim
    ctx.fillText(`……另有 ${hiddenCount} 件配件`, 200, cursorY)
  }

  const panelX = 620
  const panelY = 190
  const panelW = W - 64 - panelX
  const panelH = 320
  ctx.fillStyle = 'rgba(18, 26, 31, 0.92)'
  pathRoundRect(ctx, panelX, panelY, panelW, panelH, 14)
  ctx.fill()
  ctx.strokeStyle = 'rgba(85, 214, 194, 0.28)'
  ctx.stroke()

  ctx.font = font(15)
  ctx.fillStyle = dim
  ctx.fillText(isPc ? '整机综合跑分' : '仿真实测吞吐', panelX + 26, panelY + 44)

  if (report) {
    ctx.font = font(54, '700')
    ctx.fillStyle = teal
    const scoreLabel = isPc
      ? report.score.toLocaleString()
      : report.actualThroughput.toFixed(2)
    const scoreWidth = ctx.measureText(scoreLabel).width
    ctx.fillText(scoreLabel, panelX + 26, panelY + 104)
    ctx.font = font(16, '600')
    ctx.fillStyle = soft
    const unitLabel = isPc ? ' PTS' : ' TFLOPS'
    ctx.fillText(unitLabel, panelX + 30 + scoreWidth, panelY + 104)

    const badgeWidth = 86
    ctx.fillStyle = 'rgba(85, 214, 194, 0.14)'
    pathRoundRect(ctx, panelX + panelW - 26 - badgeWidth, panelY + 26, badgeWidth, 30, 15)
    ctx.fill()
    ctx.font = font(15, '700')
    ctx.fillStyle = teal
    const gradeWidth = ctx.measureText(report.grade).width
    ctx.fillText(
      report.grade,
      panelX + panelW - 26 - badgeWidth / 2 - gradeWidth / 2,
      panelY + 46,
    )
  } else {
    ctx.font = font(30, '700')
    ctx.fillStyle = dim
    ctx.fillText('尚未运行仿真', panelX + 26, panelY + 104)
    ctx.font = font(14)
    ctx.fillText('打开链接可自行运行', panelX + 26, panelY + 136)
  }

  const metricRows = [
    { label: '测试任务', value: task.name },
    { label: isPc ? '整机功耗' : '集群功耗', value: `${power} W` },
    ...(isPc ? [] : [{ label: '节点规模', value: `${nodes} 节点` }]),
  ]
  let metricY = report ? panelY + 168 : panelY + 186
  metricRows.forEach((row) => {
    ctx.font = font(14)
    ctx.fillStyle = dim
    ctx.fillText(row.label, panelX + 26, metricY)
    ctx.font = font(16, '600')
    ctx.fillStyle = text
    const valueWidth = ctx.measureText(row.value).width
    ctx.fillText(row.value, panelX + panelW - 26 - valueWidth, metricY)
    metricY += 40
  })

  const footerY = H - 96
  ctx.font = font(16, '600')
  ctx.fillStyle = soft
  ctx.fillText('扫码或在浏览器打开链接，复现这台机器', 64, footerY)
  ctx.font = font(13)
  ctx.fillStyle = dim
  ctx.fillText(url, 64, footerY + 30)

  const qrSize = 116
  const qrX = W - 64 - qrSize
  const qrY = H - 48 - qrSize
  ctx.fillStyle = '#edf2ef'
  pathRoundRect(ctx, qrX - 8, qrY - 8, qrSize + 16, qrSize + 16, 12)
  ctx.fill()
  if (qrImage) {
    ctx.drawImage(qrImage, qrX, qrY, qrSize, qrSize)
  }
}

function ShareModal({ mode, task, report, selection, clusterNodes, onClose }) {
  const isPc = mode === 'pc'
  const defaultName = isPc ? '我的装机方案' : '我的集群方案'
  const [name, setName] = useState(defaultName)
  const [copied, setCopied] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const copyTimerRef = useRef(null)

  const entries = useMemo(() => {
    const list = selectedHardware(mode, selection).filter(
      (item) => !item.compatible?.displayOnly,
    )
    if (!isPc) return list
    const byType = new Map(list.map((item) => [item.type, item]))
    return pcCategories.map((category) => byType.get(category.type)).filter(Boolean)
  }, [mode, selection, isPc])

  const power = useMemo(
    () => entries.reduce((sum, item) => sum + item.power * (isPc ? 1 : item.quantity), 0) * (isPc ? 1 : Math.max(1, clusterNodes)),
    [entries, isPc, clusterNodes],
  )

  const config = useMemo(
    () => ({
      name: name.trim() || defaultName,
      mode,
      taskKey: task.key,
      nodes: isPc ? undefined : clusterNodes,
      selection,
    }),
    [name, defaultName, mode, task.key, clusterNodes, selection],
  )

  const url = useMemo(() => buildShareUrl(config), [config])

  useEffect(() => () => {
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
  }, [])

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      const textarea = document.createElement('textarea')
      textarea.value = url
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
    }
    setCopied(true)
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
    copyTimerRef.current = setTimeout(() => setCopied(false), 2200)
  }

  const downloadCard = async () => {
    if (downloading) return
    setDownloading(true)
    try {
      const qrDataUrl = await QRCode.toDataURL(url, {
        margin: 1,
        width: 232,
        color: { dark: '#0b0f13', light: '#edf2ef' },
      })
      const qrImage = await new Promise((resolve, reject) => {
        const image = new Image()
        image.onload = () => resolve(image)
        image.onerror = reject
        image.src = qrDataUrl
      })
      const canvas = document.createElement('canvas')
      canvas.width = SHARE_CARD_WIDTH
      canvas.height = SHARE_CARD_HEIGHT
      const ctx = canvas.getContext('2d')
      drawShareCard(ctx, {
        name: config.name,
        mode,
        entries,
        report,
        task,
        power,
        nodes: Math.max(1, clusterNodes),
        url,
        qrImage,
      })
      const blob = await new Promise((resolve) =>
        canvas.toBlob(resolve, 'image/png'),
      )
      if (!blob) throw new Error('canvas export failed')
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = `${config.name}.png`
      link.click()
      URL.revokeObjectURL(link.href)
    } catch (error) {
      console.error(error)
    } finally {
      setDownloading(false)
    }
  }

  const visibleEntries = entries.slice(0, 9)
  const hiddenCount = entries.length - visibleEntries.length

  return (
    <ModalShell
      title="分享当前方案"
      description="生成分享卡片或链接，老师同学打开即可复现这台机器。"
      onClose={onClose}
      wide
    >
      <div className="share-layout">
        <div className="share-card">
          <header>
            <span>NEXUS · 虚拟硬件实训室</span>
            <span>{isPc ? '台式机组装' : `异构集群 × ${Math.max(1, clusterNodes)} 节点`}</span>
          </header>
          <h3>{name.trim() || defaultName}</h3>
          <ul>
            {visibleEntries.map((item) => (
              <li key={item.id}>
                <span>{item.type}</span>
                <strong>
                  {item.name}
                  {!isPc && item.quantity > 1 && ` ×${item.quantity}`}
                </strong>
              </li>
            ))}
            {hiddenCount > 0 && (
              <li className="share-more">……另有 {hiddenCount} 件配件</li>
            )}
            {entries.length === 0 && (
              <li className="share-more">还没有选择任何硬件</li>
            )}
          </ul>
          <footer>
            <div>
              <span>{isPc ? '整机综合跑分' : '仿真实测吞吐'}</span>
              <strong>
                {report
                  ? isPc
                    ? report.score.toLocaleString()
                    : report.actualThroughput.toFixed(2)
                  : '—'}
                <small>{isPc ? ' PTS' : ' TFLOPS'}</small>
              </strong>
            </div>
            <div>
              <span>评级</span>
              <strong>{report?.grade ?? '—'}</strong>
            </div>
            <div>
              <span>{isPc ? '整机功耗' : '集群功耗'}</span>
              <strong>
                {power}
                <small> W</small>
              </strong>
            </div>
          </footer>
        </div>

        <div className="share-side">
          <label className="field-label" htmlFor="share-config-name">
            方案名称
          </label>
          <input
            id="share-config-name"
            className="share-name-input"
            value={name}
            maxLength={20}
            onChange={(event) => setName(event.target.value)}
            placeholder={defaultName}
          />
          <div className="share-link-box">
            <span>SHARE LINK</span>
            <p>{url}</p>
          </div>
          <button
            type="button"
            className="share-action is-primary"
            onClick={downloadCard}
            disabled={downloading || entries.length === 0}
          >
            <ImageDown size={15} />
            {downloading ? '正在生成图片…' : '下载分享卡片 (PNG)'}
          </button>
          <button
            type="button"
            className="share-action"
            onClick={copyLink}
            disabled={entries.length === 0}
          >
            {copied ? <Check size={15} /> : <Link2 size={15} />}
            {copied ? '已复制到剪贴板' : '复制链接'}
          </button>
          <p className="share-tip">
            <Info size={13} />
            打开链接的同学会直接进入工作台并载入这套配置，可继续修改或运行仿真。
          </p>
        </div>
      </div>
    </ModalShell>
  )
}

function SaveModal({ mode, name, setName, onSave, onClose }) {
  return (
    <ModalShell
      title="保存当前方案"
      description="方案保存在本机浏览器中，可用于后续对比。"
      onClose={onClose}
    >
      <label className="field-label" htmlFor="save-config-name">
        方案名称
      </label>
      <input
        id="save-config-name"
        className="text-field"
        value={name}
        onChange={(event) => setName(event.target.value)}
        placeholder={
          mode === 'pc' ? '例如：办公静音主机' : '例如：四节点训练集群'
        }
        autoFocus
      />
      <div className="modal-actions">
        <button type="button" className="secondary-button" onClick={onClose}>
          取消
        </button>
        <button type="button" className="primary-button" onClick={onSave}>
          <Save size={15} />
          保存方案
        </button>
      </div>
    </ModalShell>
  )
}

function CompareModal({
  mode,
  savedConfigs,
  selectedIds,
  setSelectedIds,
  compareRows,
  onDelete,
  onLoad,
  onClose,
}) {
  const available = savedConfigs.filter((config) => config.mode === mode)

  if (available.length === 0) {
    return (
      <ModalShell
        title="方案横向对比"
        description="先保存至少两套方案，再进行横向比较。"
        onClose={onClose}
        wide
      >
        <div className="inspector-empty modal-empty">
          <span className="empty-icon">
            <GitCompareArrows size={22} />
          </span>
          <h3>还没有已保存方案</h3>
          <p>在顶部工具栏点击“保存”，即可建立自己的配置库。</p>
        </div>
      </ModalShell>
    )
  }

  return (
    <ModalShell
      title="方案横向对比"
      description="最多同时比较 4 套同模式配置，报告按各自任务重新计算。"
      onClose={onClose}
      wide
    >
      <div className="compare-picker">
        {available.map((config) => {
          const checked = selectedIds.includes(config.id)
          return (
            <label
              key={config.id}
              className={`compare-option ${checked ? 'is-selected' : ''}`}
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => {
                  setSelectedIds((current) => {
                    if (current.includes(config.id)) {
                      return current.filter((id) => id !== config.id)
                    }
                    return current.length >= 4
                      ? current
                      : [...current, config.id]
                  })
                }}
              />
              <span>
                <strong>{config.name}</strong>
                <small>
                  {config.mode === 'pc'
                    ? PC_TASKS[config.taskKey]?.name
                    : CLUSTER_TASKS[config.taskKey]?.name}
                </small>
              </span>
              <Check size={14} />
            </label>
          )
        })}
      </div>

      {compareRows.length === 0 ? (
        <div className="compare-placeholder">选择上方方案以生成对比结果。</div>
      ) : (
        <div className="compare-table-wrap">
          <table className="compare-table">
            <thead>
              <tr>
                <th>方案</th>
                {compareRows.map((row) => (
                  <th key={row.config.id}>{row.config.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th>状态</th>
                {compareRows.map((row) => (
                  <td key={row.config.id}>
                    <StatusChip
                      tone={row.report.status === 'error' ? 'coral' : 'teal'}
                    >
                      {row.report.status === 'error' ? '不可运行' : '可用'}
                    </StatusChip>
                  </td>
                ))}
              </tr>
              <tr>
                <th>{mode === 'pc' ? '综合跑分' : '实测吞吐'}</th>
                {compareRows.map((row) => (
                  <td key={row.config.id} className="compare-value">
                    {mode === 'pc'
                      ? row.report.score.toLocaleString()
                      : `${row.report.actualThroughput.toFixed(2)} TF`}
                  </td>
                ))}
              </tr>
              <tr>
                <th>{mode === 'pc' ? '电源负载' : '整体发挥率'}</th>
                {compareRows.map((row) => (
                  <td key={row.config.id}>
                    {mode === 'pc'
                      ? `${row.report.power.loadPercent}%`
                      : `${row.report.utilizationPercent}%`}
                  </td>
                ))}
              </tr>
              <tr>
                <th>主要瓶颈</th>
                {compareRows.map((row) => (
                  <td key={row.config.id}>{row.report.bottleneck.title}</td>
                ))}
              </tr>
              <tr>
                <th>操作</th>
                {compareRows.map((row) => (
                  <td key={row.config.id}>
                    <div className="compare-actions">
                      <button type="button" onClick={() => onLoad(row.config)}>
                        载入
                      </button>
                      <button
                        type="button"
                        className="danger"
                        onClick={() => onDelete(row.config.id)}
                      >
                        删除
                      </button>
                    </div>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </ModalShell>
  )
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;')
}

function buildReportHtml({ mode, task, report, selection }) {
  const hardware =
    mode === 'pc'
      ? selectedHardware('pc', selection)
      : selectedHardware('cluster', selection)
  const performance =
    mode === 'pc' ? report.utilization : report.hardwarePerformance
  const utilizationRows = performance
    .map(
      (item) => `
        <tr>
          <td>${escapeHtml(item.name)}</td>
          <td>${escapeHtml(item.type)}</td>
          <td>${item.quantity ? `×${item.quantity}` : '1'}</td>
          <td>${item.utilization === null ? '仅展示' : `${item.utilization}%`}</td>
          <td>${escapeHtml(item.role)}</td>
        </tr>`,
    )
    .join('')
  const issueRows = [...report.errors, ...report.warnings]
    .map(
      (issue) => `
        <div class="issue">
          <strong>${escapeHtml(issue.title)}</strong>
          <p>${escapeHtml(issue.message)}</p>
        </div>`,
    )
    .join('')
  const suggestionRows = report.suggestions
    .map(
      (suggestion) => `
        <li>
          <strong>${escapeHtml(suggestion.title)}</strong>
          <p>${escapeHtml(suggestion.text)}</p>
        </li>`,
    )
    .join('')
  const primaryMetric =
    mode === 'pc'
      ? `${report.score.toLocaleString()} PTS`
      : `${report.actualThroughput.toFixed(2)} TFLOPS`
  const secondaryMetric =
    mode === 'pc'
      ? `${report.power.total}W / ${report.power.capacity}W`
      : `${report.utilizationPercent}%`

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <title>NEXUS ${escapeHtml(modeMeta[mode].name)} 仿真报告</title>
  <style>
    :root { color-scheme: light; font-family: "Microsoft YaHei", sans-serif; }
    body { max-width: 980px; margin: 40px auto; padding: 0 28px; color: #162126; }
    header { padding-bottom: 24px; border-bottom: 2px solid #16383a; }
    h1 { margin: 8px 0; font-size: 30px; }
    h2 { margin-top: 34px; font-size: 18px; }
    p { line-height: 1.7; color: #516066; }
    .brand { color: #2b8178; font-weight: 700; letter-spacing: .14em; }
    .meta { display: flex; gap: 20px; color: #65747a; font-size: 13px; }
    .hero { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin: 26px 0; }
    .card { padding: 20px; background: #f3f7f6; border-left: 4px solid #55bfb2; }
    .card span { color: #65747a; font-size: 12px; }
    .card strong { display: block; margin-top: 8px; font-size: 25px; }
    .diagnosis { padding: 18px; background: #fff8e9; border-left: 4px solid #d99f46; }
    .issue { margin: 10px 0; padding: 12px; background: #fff3f0; }
    .issue p, li p { margin: 4px 0 0; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { padding: 10px 8px; text-align: left; border-bottom: 1px solid #dfe7e7; }
    th { background: #edf3f2; }
    ol { padding-left: 22px; }
    footer { margin-top: 40px; padding-top: 16px; border-top: 1px solid #dfe7e7; color: #778489; font-size: 12px; }
  </style>
</head>
<body>
  <header>
    <span class="brand">NEXUS VIRTUAL LAB</span>
    <h1>${escapeHtml(modeMeta[mode].name)} · 仿真性能报告</h1>
    <div class="meta">
      <span>任务：${escapeHtml(task.name)}</span>
      <span>生成时间：${escapeHtml(new Date(report.timestamp).toLocaleString('zh-CN'))}</span>
      <span>硬件条目：${hardware.length}</span>
    </div>
  </header>
  <section class="hero">
    <div class="card"><span>${mode === 'pc' ? '整机综合跑分' : '仿真实测吞吐'}</span><strong>${primaryMetric}</strong></div>
    <div class="card"><span>${mode === 'pc' ? '功耗 / 电源' : '整体发挥率'}</span><strong>${secondaryMetric}</strong></div>
  </section>
  <h2>自动诊断</h2>
  <div class="diagnosis"><p>${escapeHtml(report.diagnosis)}</p></div>
  <h2>校验结果</h2>
  ${issueRows || '<p>没有触发阻断或警告项。</p>'}
  <h2>硬件发挥率</h2>
  <table>
    <thead><tr><th>硬件</th><th>类型</th><th>数量</th><th>发挥率</th><th>角色</th></tr></thead>
    <tbody>${utilizationRows}</tbody>
  </table>
  <h2>优化方案</h2>
  <ol>${suggestionRows}</ol>
  <footer>
    NEXUS VIRTUAL LAB · 仿真结果由教学模型计算，仅用于课程实验与方案比较。
  </footer>
</body>
</html>`
}

function CirclePulse() {
  return <span className="circle-pulse" aria-hidden="true" />
}

function HardwareWorkbench({ onExitWorkbench, initialConfig, onSharedBuildConsumed }) {
  const [mode, setMode] = useState('pc')
  const [activeCategories, setActiveCategories] = useState({
    pc: 'CPU',
    cluster: 'Server CPU',
  })
  const [pcSelection, setPcSelection] = useState({})
  const [clusterSelection, setClusterSelection] = useState({})
  const [pcTaskKey, setPcTaskKey] = useState('office')
  const [clusterTaskKey, setClusterTaskKey] = useState('cnn')
  const [clusterNodes, setClusterNodes] = useState(1)
  const [search, setSearch] = useState('')
  const [inspectorTab, setInspectorTab] = useState('selection')
  const [reports, setReports] = useState({ pc: null, cluster: null })
  const [isSimulating, setIsSimulating] = useState(false)
  const [simulationProgress, setSimulationProgress] = useState(0)
  const [hoveredHardware, setHoveredHardware] = useState(null)
  const mountMarker=useRef(null)
  const draggedItem=useRef(null)
  const [dragType, setDragType] = useState(null)
  const [invalidType, setInvalidType] = useState(null)
  const [notice, setNotice] = useState('')
  const [sceneResetKey, setSceneResetKey] = useState(0)
  const [modal, setModal] = useState(null)
  const [savedConfigs, setSavedConfigs] = useState(readSavedConfigs)
  const [saveName, setSaveName] = useState('')
  const [compareIds, setCompareIds] = useState([])
  const [guideStepIndex, setGuideStepIndex] = useState(null)
  const [challenge, setChallenge] = useState(null)
  const [videoStep, setVideoStep] = useState(null)
  const feedbackTimerRef = useRef(null)

  const isTeaching = guideStepIndex !== null || challenge !== null
  const guideStep =
    guideStepIndex !== null ? PC_GUIDE_STEPS[guideStepIndex] : null
  const guideVideo = guideStep ? videoForStep(guideStep.id) : null
  const openVideo = (stepId = null) => {
    setVideoStep(stepId)
    setModal('video')
  }
  const challengeCase = challenge ? PC_FAULT_CASES[challenge.caseIndex] : null

  const selection = mode === 'pc' ? pcSelection : clusterSelection
  const setSelection = mode === 'pc' ? setPcSelection : setClusterSelection
  const taskKey = mode === 'pc' ? pcTaskKey : clusterTaskKey
  const tasks = mode === 'pc' ? PC_TASKS : CLUSTER_TASKS
  const task = tasks[taskKey]
  const report = reports[mode]
  const activeCategory = activeCategories[mode]
  const activeCategoryMeta = categoriesByMode[mode].find(
    (category) => category.type === activeCategory,
  )
  const libraryItems = hardwareLibraries[mode]
  const visibleItems = useMemo(() => {
    const query = search.trim().toLowerCase()
    return libraryItems.filter((item) => {
      if (item.type !== activeCategory) return false
      if (!query) return true
      return `${item.name} ${item.spec} ${item.desc}`
        .toLowerCase()
        .includes(query)
    })
  }, [activeCategory, libraryItems, search])

  const livePcResult = useMemo(
    () => simulatePC({ selection: pcSelection, taskKey: pcTaskKey }),
    [pcSelection, pcTaskKey],
  )

  const compareRows = useMemo(() => {
    return compareIds
      .map((id) => savedConfigs.find((config) => config.id === id))
      .filter(Boolean)
      .map((config) => ({
        config,
        report:
          config.mode === 'pc'
            ? simulatePC({
                selection: config.selection,
                taskKey: config.taskKey,
              })
            : simulateCluster({
                selection: config.selection,
                taskKey: config.taskKey,
                nodes: config.nodes ?? 1,
              }),
      }))
  }, [compareIds, savedConfigs])

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(savedConfigs))
  }, [savedConfigs])

  useEffect(() => {
    if (!isSimulating) return undefined

    let animationFrame = 0
    const startedAt = performance.now()
    const tick = (time) => {
      const progress = Math.min(1, (time - startedAt) / 1350)
      setSimulationProgress(Math.round(progress * 100))
      if (progress < 1) {
        animationFrame = requestAnimationFrame(tick)
      } else {
        setIsSimulating(false)
      }
    }
    animationFrame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(animationFrame)
  }, [isSimulating])

  useEffect(
    () => () => {
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current)
    },
    [],
  )

  const showNotice = (message) => {
    setNotice(message)
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current)
    feedbackTimerRef.current = setTimeout(() => setNotice(''), 2600)
  }

  const startGuide = () => {
    setModal(null)
    setChallenge(null)
    if (mode !== 'pc') switchMode('pc')
    setPcSelection({})
    setReports((current) => ({ ...current, pc: null }))
    setInspectorTab('selection')
    setGuideStepIndex(0)
    showNotice('跟我装开始：跟着步骤装出第一台电脑')
  }

  const finishGuide = () => {
    setGuideStepIndex(null)
    runSimulation()
    showNotice('装机完成！看看你的第一份跑分报告')
  }

  const startChallenge = (caseIndex) => {
    setModal(null)
    setGuideStepIndex(null)
    const faultCase = PC_FAULT_CASES[caseIndex]
    if (!faultCase) return
    if (mode !== 'pc') switchMode('pc')
    setPcSelection({ ...faultCase.selection })
    setPcTaskKey(faultCase.taskKey)
    setReports((current) => ({ ...current, pc: null }))
    setInspectorTab('selection')
    setChallenge({
      caseIndex,
      phase: 'inspect',
      wrongOptions: [],
      scores: [],
      collapsed: false,
    })
    showNotice(`排障挑战：${faultCase.title}`)
  }

  const answerChallenge = (optionIndex) => {
    if (!challenge || challenge.phase !== 'inspect') return
    const faultCase = PC_FAULT_CASES[challenge.caseIndex]
    if (optionIndex === faultCase.answer) {
      const stars =
        challenge.wrongOptions.length === 0
          ? 3
          : challenge.wrongOptions.length === 1
            ? 2
            : 1
      setChallenge({
        ...challenge,
        phase: 'result',
        chosen: optionIndex,
        stars,
        scores: [...challenge.scores, stars],
      })
      showNotice(stars === 3 ? '一次答对，漂亮！' : '答对了！')
    } else {
      setChallenge({
        ...challenge,
        wrongOptions: [...challenge.wrongOptions, optionIndex],
      })
      showNotice('不对哦，再看看症状和硬件规格')
    }
  }

  const nextChallenge = () => {
    if (!challenge) return
    const nextIndex = challenge.caseIndex + 1
    if (nextIndex >= PC_FAULT_CASES.length) {
      setChallenge({ ...challenge, phase: 'summary' })
      return
    }
    startChallenge(nextIndex)
  }

  const exitTeaching = () => {
    setGuideStepIndex(null)
    setChallenge(null)
    showNotice('已退出教学模式')
  }

  useEffect(() => {
    if (guideStepIndex === null) return
    const step = PC_GUIDE_STEPS[guideStepIndex]
    if (step?.check?.(pcSelection)) {
      showNotice(`✓ ${step.title}完成`)
      setGuideStepIndex((index) => Math.min(index + 1, PC_GUIDE_STEPS.length - 1))
    }
  }, [pcSelection, guideStepIndex])

  useEffect(() => {
    if (guideStepIndex === null) return
    const step = PC_GUIDE_STEPS[guideStepIndex]
    if (step?.category) {
      setActiveCategories((current) => ({ ...current, pc: step.category }))
    }
  }, [guideStepIndex])

  const switchMode = (nextMode) => {
    if (nextMode === mode) return
    if (nextMode !== 'pc' && isTeaching) {
      setGuideStepIndex(null)
      setChallenge(null)
      showNotice('已退出教学模式')
    }
    setMode(nextMode)
    setInspectorTab('selection')
    setHoveredHardware(null)
    setSearch('')
    setSceneResetKey((value) => value + 1)
  }

  const selectCategory = (type) => {
    setActiveCategories((current) => ({ ...current, [mode]: type }))
    setSearch('')
    setInspectorTab('selection')
  }

  const addHardware = (item) => {
    if (!item) return
    if (challenge && mode === 'pc') {
      showNotice('排障挑战中配置已锁定，先完成诊断')
      return
    }
    setHoveredHardware(null)

    if (mode === 'pc') {
      const next = { ...pcSelection, [item.type]: item.id }
      setPcSelection(next)
      const validation = simulatePC({ selection: next, taskKey: pcTaskKey })
      const error = validation.errors.find(
        (entry) => entry.code !== 'MISSING_REQUIRED',
      )
      if (error) {
        setInvalidType(item.type)
        showNotice(`${item.name}：${error.title}`)
        if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current)
        feedbackTimerRef.current = setTimeout(() => setInvalidType(null), 2200)
      } else {
        setInvalidType(null)
        showNotice(`${item.name} 已安装`)
      }
    } else {
      setClusterSelection((current) => ({
        ...current,
        [item.id]: (current[item.id] ?? 0) + 1,
      }))
      setInvalidType(null)
      showNotice(`${item.name} 已加入机架`)
    }
    setInspectorTab('selection')
  }

  const removeHardware = (item, category) => {
    if (challenge && mode === 'pc') {
      showNotice('排障挑战中配置已锁定，先完成诊断')
      return
    }
    if (mode === 'pc') {
      setPcSelection((current) => {
        const next = { ...current }
        delete next[category.type]
        return next
      })
    } else {
      setClusterSelection((current) => {
        const next = { ...current }
        delete next[item.id]
        return next
      })
    }
    setReports((current) => ({ ...current, [mode]: null }))
    showNotice(`${item.name} 已移除`)
  }

  const incrementHardware = (item) => {
    setClusterSelection((current) => ({
      ...current,
      [item.id]: (current[item.id] ?? 0) + 1,
    }))
    setReports((current) => ({ ...current, cluster: null }))
  }

  const decrementHardware = (item) => {
    setClusterSelection((current) => {
      const quantity = current[item.id] ?? 0
      if (quantity <= 1) {
        const next = { ...current }
        delete next[item.id]
        return next
      }
      return { ...current, [item.id]: quantity - 1 }
    })
    setReports((current) => ({ ...current, cluster: null }))
  }

  const clearSelection = () => {
    if (challenge && mode === 'pc') {
      showNotice('排障挑战中配置已锁定，先完成诊断')
      return
    }
    setSelection({})
    setReports((current) => ({ ...current, [mode]: null }))
    setInspectorTab('selection')
    showNotice('当前方案已清空')
  }

  const changeTask = (nextTask) => {
    if (mode === 'pc') setPcTaskKey(nextTask)
    else setClusterTaskKey(nextTask)
    setReports((current) => ({ ...current, [mode]: null }))
    setInspectorTab('selection')
  }

  const changeNodes = (updater) => {
    setClusterNodes(updater)
    setReports((current) => ({ ...current, cluster: null }))
  }

  const runSimulation = () => {
    if (isSimulating) return
    if (challenge) {
      showNotice('排障挑战中仿真已锁定，先完成诊断')
      return
    }
    const result =
      mode === 'pc'
        ? simulatePC({ selection: pcSelection, taskKey: pcTaskKey })
        : simulateCluster({
            selection: clusterSelection,
            taskKey: clusterTaskKey,
            nodes: clusterNodes,
          })
    setReports((current) => ({ ...current, [mode]: result }))
    setSimulationProgress(0)
    setIsSimulating(true)
    setInspectorTab('report')
    showNotice('性能模型已启动')
  }

  const handleDragStart = (event, item) => {
    event.dataTransfer.effectAllowed = 'copy'
    event.dataTransfer.setData('application/x-nexus-hardware', item.id)
    draggedItem.current=item
    setDragType(item.type)
    setHoveredHardware(item)
  }

  const handleDragEnd = () => {
    setDragType(null)
    setInvalidType(null)
  }

  const handleDrop = (event) => {
    event.preventDefault()
    const id = event.dataTransfer.getData('application/x-nexus-hardware')
    const item = hardwareIndex[mode].get(id)
    setDragType(null)
    if (!item)return
    if(mode==="pc"&&!acceptsDrop(mountMarker.current,item.type,event.clientX,event.clientY)){
      showNotice("未对准安装位，请拖到高亮框内。")
      return
    }
    addHardware(item)
  }

  const loadConfig = (config, configMode = mode) => {
    setMode(configMode)
    setActiveCategories((current) => ({
      ...current,
      [configMode]: configMode === 'pc' ? 'CPU' : 'Server CPU',
    }))
    if (configMode === 'pc') {
      setPcSelection({ ...config.selection })
      setPcTaskKey(config.taskKey ?? 'office')
    } else {
      setClusterSelection({ ...config.selection })
      setClusterTaskKey(config.taskKey ?? 'cnn')
      setClusterNodes(config.nodes ?? 1)
    }
    setReports((current) => ({ ...current, [configMode]: null }))
    setInspectorTab('selection')
    setSceneResetKey((value) => value + 1)
    setModal(null)
    showNotice(`已载入 ${config.name ?? '示例方案'}`)
  }

  useEffect(() => {
    if (!initialConfig) return
    loadConfig(initialConfig, initialConfig.mode)
    setInspectorTab('selection')
    onSharedBuildConsumed?.()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const saveCurrentConfig = () => {
    const defaultName =
      mode === 'pc'
        ? `PC 方案 ${savedConfigs.filter((item) => item.mode === 'pc').length + 1}`
        : `集群方案 ${
            savedConfigs.filter((item) => item.mode === 'cluster').length + 1
          }`
    const config = {
      id:
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}`,
      name: saveName.trim() || defaultName,
      mode,
      taskKey,
      nodes: mode === 'cluster' ? clusterNodes : undefined,
      selection: mode === 'pc' ? { ...pcSelection } : { ...clusterSelection },
      createdAt: new Date().toISOString(),
    }
    setSavedConfigs((current) => [config, ...current])
    setSaveName('')
    setModal(null)
    showNotice(`已保存「${config.name}」`)
  }

  const deleteSavedConfig = (id) => {
    setSavedConfigs((current) => current.filter((config) => config.id !== id))
    setCompareIds((current) => current.filter((configId) => configId !== id))
    showNotice('已删除保存方案')
  }

  const openCompare = () => {
    const available = savedConfigs
      .filter((config) => config.mode === mode)
      .slice(0, 4)
      .map((config) => config.id)
    setCompareIds(available)
    setModal('compare')
  }

  const exportReport = () => {
    if (!report) return
    const html = buildReportHtml({ mode, task, report, selection })
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `NEXUS-${mode}-${task.key}-${new Date()
      .toISOString()
      .slice(0, 10)}.html`
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(url)
    showNotice('仿真报告已导出')
  }

  const currentCount = selectedCount(mode, selection)
  const modeSavedConfigs = savedConfigs.filter(
    (config) => config.mode === mode,
  )

  return (
    <div className="hw-app">
      <aside className="hw-library">
        <div className="hw-brand">
          <span className="hw-brand-mark">
            <Layers3 size={21} strokeWidth={1.7} />
          </span>
          <span>
            <strong>NEXUS</strong>
            <small>VIRTUAL LAB</small>
          </span>
        </div>

        <div className="library-heading">
          <div>
            <span>{modeMeta[mode].code}</span>
            <h1>{modeMeta[mode].name}</h1>
            <p>{modeMeta[mode].description}</p>
          </div>
          <StatusChip tone="teal">{libraryItems.length} SKU</StatusChip>
        </div>

        <CategoryNav
          mode={mode}
          activeType={activeCategory}
          selection={selection}
          onSelect={selectCategory}
          highlightType={mode === 'pc' ? (guideStep?.category ?? null) : null}
        />

        <section className="hardware-browser">
          <div className="hardware-browser-heading">
            <div>
              <span>HARDWARE LIBRARY</span>
              <h2>{activeCategoryMeta?.label}</h2>
            </div>
            <span>{visibleItems.length} 个型号</span>
          </div>
          <label className="hardware-search">
            <Search size={14} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="搜索型号或规格"
              aria-label="搜索硬件型号或规格"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="清除搜索"
              >
                <X size={13} />
              </button>
            )}
          </label>
          <div className="hardware-card-list">
            {visibleItems.map((item) => (
              <HardwareCard
                key={item.id}
                item={item}
                mode={mode}
                task={task}
                quantity={
                  mode === 'pc'
                    ? selection[item.type] === item.id
                      ? 1
                      : 0
                    : selection[item.id] ?? 0
                }
                onAdd={addHardware}
                onHover={setHoveredHardware}
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
              />
            ))}
            {visibleItems.length === 0 && (
              <div className="library-empty">
                <Search size={18} />
                <span>没有匹配型号</span>
                <button type="button" onClick={() => setSearch('')}>
                  清除筛选
                </button>
              </div>
            )}
          </div>
        </section>

        <div className="library-footer">
          <span>
            <CirclePulse />
            HARDWARE CATALOG ONLINE
          </span>
          <span>LIB / {mode.toUpperCase()} / 1.0</span>
        </div>
      </aside>

      <main className="hw-main">
        <header className="hw-topbar">
          <ModeTabs mode={mode} onChange={switchMode} />
          <div className="topbar-divider" />
          <TaskSwitch mode={mode} taskKey={taskKey} onChange={changeTask} />
          {mode === 'cluster' && (
            <div className="node-stepper topbar-node-stepper">
              <button
                type="button"
                aria-label="减少节点数量"
                onClick={() => changeNodes((value) => clamp(value - 1, 1, 16))}
              >
                <Minus size={13} />
              </button>
              <span>
                <strong>{clusterNodes}</strong>
                <small>NODES</small>
              </span>
              <button
                type="button"
                aria-label="增加节点数量"
                onClick={() => changeNodes((value) => clamp(value + 1, 1, 16))}
              >
                <Plus size={13} />
              </button>
            </div>
          )}
          <div className="topbar-actions">
            {mode === 'pc' && (
              <button
                type="button"
                className="topbar-button"
                onClick={() => setModal('teaching')}
                aria-label="打开教学模式"
              >
                <GraduationCap size={15} />
                <span>教学</span>
              </button>
            )}
            {mode === 'pc' && (
              <button
                type="button"
                className="topbar-button is-video"
                onClick={() => openVideo(null)}
                aria-label="打开视频教程"
              >
                <Play size={14} fill="currentColor" />
                <span>视频</span>
              </button>
            )}
            <button
              type="button"
              className="topbar-button"
              onClick={() => onExitWorkbench?.()}
              aria-label="回到实验室主界面"
            >
              <Home size={15} />
              <span>首页</span>
            </button>
            <button
              type="button"
              className="topbar-button"
              onClick={() => setModal('demo')}
              aria-label="打开示例方案"
            >
              <BookOpen size={15} />
              <span>示例</span>
            </button>
            <button
              type="button"
              className="topbar-button"
              onClick={() => {
                setSaveName('')
                setModal('save')
              }}
              aria-label="保存当前方案"
            >
              <Save size={15} />
              <span>保存</span>
            </button>
            <button
              type="button"
              className="topbar-button"
              onClick={openCompare}
              aria-label="对比已保存方案"
            >
              <GitCompareArrows size={15} />
              <span>对比</span>
              {modeSavedConfigs.length > 0 && <i>{modeSavedConfigs.length}</i>}
            </button>
            <button
              type="button"
              className="topbar-button"
              onClick={() => setModal('share')}
              disabled={Object.keys(selection).length === 0}
              aria-label="分享当前方案"
            >
              <Share2 size={15} />
              <span>分享</span>
            </button>
            <button
              type="button"
              className="topbar-button"
              onClick={exportReport}
              disabled={!report}
              aria-label="导出仿真报告"
            >
              <Download size={15} />
              <span>导出</span>
            </button>
          </div>
        </header>

        <div
          className={`hw-viewport ${dragType ? 'is-dragging' : ''}`}
          onDragOver={(event) => {
            event.preventDefault()
            event.dataTransfer.dropEffect = 'copy'
          }}
          onDrop={handleDrop}
        >
          <HardwareLabScene
            targetItem={mode==="pc" && needsTarget(dragType)?draggedItem.current:null}
            marker={mountMarker}
            key={`${mode}-${sceneResetKey}`}
            mode={mode}
            pcSelection={pcSelection}
            clusterSelection={clusterSelection}
            dragType={dragType}
            invalidType={invalidType}
            simulating={isSimulating}
            report={report}
          />

          <div className="viewport-header">
            <div>
              <span className="viewport-code">
                {mode === 'pc' ? 'ATX / WORKBENCH' : 'A1 / RACK CABINET'}
              </span>
              <strong>
                {mode === 'pc' ? '自由装机视口' : '异构算力机架'}
              </strong>
            </div>
            <div className="viewport-header-actions">
              <StatusChip tone={invalidType ? 'coral' : 'teal'}>
                {invalidType ? '兼容性冲突' : '场景在线'}
              </StatusChip>
              <IconButton
                label="重置 3D 视角"
                onClick={() => setSceneResetKey((value) => value + 1)}
              >
                <RotateCcw size={15} />
              </IconButton>
            </div>
          </div>

          <HardwareDescription item={hoveredHardware} dragType={dragType} />

          {guideStep && (
            <div className="guide-card">
              <header>
                <span>
                  跟我装 · 第 {guideStepIndex + 1} / {PC_GUIDE_STEPS.length} 步
                </span>
                <button
                  type="button"
                  onClick={exitTeaching}
                  aria-label="退出教学模式"
                >
                  <X size={13} />
                </button>
              </header>
              <h3>{guideStep.title}</h3>
              <p className="guide-why">{guideStep.why}</p>
              <p className="guide-tip">
                <Lightbulb size={12} />
                {guideStep.tip}
              </p>
              {guideVideo && (
                <button
                  type="button"
                  className="guide-video"
                  onClick={() => openVideo(guideStep.id)}
                >
                  <span className="guide-video-icon">
                    <Play size={9} fill="currentColor" />
                  </span>
                  <span className="guide-video-copy">
                    <strong>看视频：{guideVideo.tag}</strong>
                    <small>
                      {guideVideo.up} · {formatVideoDuration(guideVideo.duration)}
                    </small>
                  </span>
                  <ChevronRight size={12} />
                </button>
              )}
              {guideStep.id === 'power-on' ? (
                <button type="button" className="guide-cta" onClick={finishGuide}>
                  开机自检
                  <Play size={13} fill="currentColor" />
                </button>
              ) : (
                <div
                  className="guide-progress"
                  role="progressbar"
                  aria-valuenow={guideStepIndex}
                  aria-valuemax={PC_GUIDE_STEPS.length}
                >
                  <i
                    style={{
                      width: `${(guideStepIndex / PC_GUIDE_STEPS.length) * 100}%`,
                    }}
                  />
                </div>
              )}
            </div>
          )}

          {challengeCase && challenge.phase !== 'summary' && !challenge.collapsed && (
            <div className="challenge-card">
              <header>
                <span>
                  排障挑战 · 故障 {challenge.caseIndex + 1}/
                  {PC_FAULT_CASES.length} · {'★'.repeat(challengeCase.difficulty)}
                </span>
                <div>
                  <button
                    type="button"
                    onClick={() => setChallenge({ ...challenge, collapsed: true })}
                    aria-label="收起卡片查看配置"
                  >
                    收起
                  </button>
                  <button type="button" onClick={exitTeaching} aria-label="退出挑战">
                    <X size={13} />
                  </button>
                </div>
              </header>
              <h3>{challengeCase.title}</h3>
              <p className="challenge-symptom">{challengeCase.symptom}</p>
              {challenge.phase === 'inspect' ? (
                <>
                  <p className="challenge-hint">
                    <Lightbulb size={12} />
                    {challengeCase.hint}（仿真与配置已锁定，防止剧透）
                  </p>
                  <div className="challenge-options">
                    {challengeCase.options.map((option, index) => (
                      <button
                        type="button"
                        key={option}
                        className={
                          challenge.wrongOptions.includes(index) ? 'is-wrong' : ''
                        }
                        disabled={challenge.wrongOptions.includes(index)}
                        onClick={() => answerChallenge(index)}
                      >
                        <i>{'ABCD'[index]}</i>
                        {option}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <div className="challenge-result">
                    <CheckCircle2 size={14} />
                    诊断正确 · {'★'.repeat(challenge.stars)}
                    {'☆'.repeat(3 - challenge.stars)}
                  </div>
                  <p className="challenge-explanation">
                    {challengeCase.explanation}
                  </p>
                  <button type="button" className="guide-cta" onClick={nextChallenge}>
                    {challenge.caseIndex + 1 >= PC_FAULT_CASES.length
                      ? '查看总成绩'
                      : '下一个故障'}
                    <ArrowRight size={13} />
                  </button>
                </>
              )}
            </div>
          )}

          {challengeCase && challenge.phase !== 'summary' && challenge.collapsed && (
            <button
              type="button"
              className="challenge-pill"
              onClick={() => setChallenge({ ...challenge, collapsed: false })}
            >
              <Wrench size={13} />
              排障挑战中 · {challengeCase.title} · 点击展开
            </button>
          )}

          {challenge?.phase === 'summary' && (
            <div className="challenge-card">
              <header>
                <span>排障挑战 · 全部完成</span>
                <button type="button" onClick={exitTeaching} aria-label="退出挑战">
                  <X size={13} />
                </button>
              </header>
              <h3>挑战结束</h3>
              <div className="challenge-summary">
                <strong>
                  {challenge.scores.reduce((sum, stars) => sum + stars, 0)}
                </strong>
                <span>/ {PC_FAULT_CASES.length * 3} 星</span>
              </div>
              <div className="challenge-score-list">
                {PC_FAULT_CASES.map((faultCase, index) => (
                  <span key={faultCase.id}>
                    {faultCase.title}
                    <i>
                      {(challenge.scores[index] ?? 0) > 0
                        ? '★'.repeat(challenge.scores[index])
                        : '—'}
                    </i>
                  </span>
                ))}
              </div>
              <button type="button" className="guide-cta" onClick={exitTeaching}>
                结束挑战
                <Check size={13} />
              </button>
            </div>
          )}

          {mode==="pc"&&needsTarget(dragType)?<div className="mount-marker" ref={mountMarker}/>:dragType && (
            <div className="drop-indicator">
              <Plus size={16} />
              释放以安装 {dragType}
            </div>
          )}

          {!currentCount && !dragType && (
            <div className="scene-empty-hint">
              <span>
                <PanelRight size={17} />
              </span>
              <div>
                <strong>从硬件库拖入 3D 视口</strong>
                <p>也可以点击硬件卡片直接选择</p>
              </div>
            </div>
          )}

          <div className="viewport-bottom">
            <BuildProgress mode={mode} selection={selection} />
            <SimulationButton
              isSimulating={isSimulating}
              progress={simulationProgress}
              onRun={runSimulation}
              mode={mode}
            />
          </div>

          <div className="task-context">
            <span>{task.code}</span>
            <p>{task.description}</p>
          </div>

          <div
            className={`hw-notice ${notice ? 'is-visible' : ''}`}
            aria-live="polite"
          >
            <Check size={14} />
            {notice}
          </div>
        </div>
      </main>

      <aside className="hw-inspector">
        <header className="inspector-header">
          <div className="inspector-title">
            <span className="inspector-kicker">
              <PanelRight size={14} />
              INSPECTOR / {modeMeta[mode].short}
            </span>
            <h2>{mode === 'pc' ? '整机装配台' : '集群配置台'}</h2>
          </div>
          <div className="inspector-status">
            <StatusChip
              tone={
                report?.status === 'error'
                  ? 'coral'
                  : report
                    ? 'teal'
                    : 'amber'
              }
            >
              {report?.status === 'error'
                ? '校验失败'
                : report
                  ? '报告就绪'
                  : '待仿真'}
            </StatusChip>
            <span>{currentCount} 项</span>
          </div>
        </header>

        <InspectorTabs
          active={inspectorTab}
          onChange={setInspectorTab}
          report={report}
        />

        <div className="inspector-content">
          {inspectorTab === 'selection' && (
            <SelectionPanel
              mode={mode}
              selection={selection}
              clusterNodes={clusterNodes}
              setClusterNodes={changeNodes}
              livePcErrors={challenge ? [] : livePcResult.errors}
              onBrowseCategory={selectCategory}
              onRemove={removeHardware}
              onIncrement={incrementHardware}
              onDecrement={decrementHardware}
              onClear={clearSelection}
            />
          )}
          {inspectorTab === 'report' && (
            <ReportPanel
              mode={mode}
              task={task}
              report={report}
              isSimulating={isSimulating}
              simulationProgress={simulationProgress}
              onRun={runSimulation}
            />
          )}
          {inspectorTab === 'suggestions' && (
            <SuggestionPanel mode={mode} report={report} />
          )}
        </div>

        <footer className="inspector-footer">
          <div>
            <span>
              <Clock3 size={12} />
              {report
                ? new Date(report.timestamp).toLocaleTimeString('zh-CN')
                : '--:--:--'}
            </span>
            <span>
              <Info size={12} />
              {mode === 'pc' ? PC_REQUIRED_TYPES.length + ' REQUIRED' : `${clusterNodes} NODES`}
            </span>
          </div>
          <button
            type="button"
            className="footer-run-button"
            onClick={runSimulation}
            disabled={isSimulating || Boolean(challenge)}
          >
            {isSimulating ? '计算中' : '执行仿真'}
            <ArrowRight size={14} />
          </button>
        </footer>
      </aside>

      {modal === 'teaching' && (
        <TeachingModal
          onClose={() => setModal(null)}
          onStartGuide={startGuide}
          onStartChallenge={startChallenge}
          onOpenVideos={() => openVideo(null)}
        />
      )}
      {modal === 'video' && (
        <VideoTutorialModal
          initialStepId={videoStep}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'demo' && (
        <DemoModal
          mode={mode}
          onClose={() => setModal(null)}
          onLoad={(demo) => loadConfig(demo, mode)}
        />
      )}
      {modal === 'save' && (
        <SaveModal
          mode={mode}
          name={saveName}
          setName={setSaveName}
          onSave={saveCurrentConfig}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'share' && (
        <ShareModal
          mode={mode}
          task={task}
          report={report}
          selection={selection}
          clusterNodes={clusterNodes}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'compare' && (
        <CompareModal
          mode={mode}
          savedConfigs={savedConfigs}
          selectedIds={compareIds}
          setSelectedIds={setCompareIds}
          compareRows={compareRows}
          onDelete={deleteSavedConfig}
          onLoad={(config) => loadConfig(config, config.mode)}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  )
}

const zoneIconMap = {
  Cpu,
  Network,
  Database,
  ShieldCheck,
}

function LabView({ onEnterCompute }) {
  const [selectedId, setSelectedId] = useState('overview')
  const [hoveredStationId, setHoveredStationId] = useState(null)
  const [videoOpen, setVideoOpen] = useState(false)

  const selectedZone = zones.find((zone) => zone.id === selectedId) ?? null

  const cameraView = useMemo(() => {
    const camera = selectedZone ? selectedZone.camera : overview.camera
    return {
      position: camera.position,
      target: camera.target,
      nonce: selectedId,
    }
  }, [selectedZone, selectedId])

  const handleSelectStation = (stationId) => {
    const zone = zones.find((item) => item.station.id === stationId)
    if (zone) setSelectedId(zone.id)
  }

  return (
    <div className="lab-shell">
      <aside className="lab-sidebar">
        <div className="lab-brand">
          <span className="lab-brand-icon">
            <Layers3 size={17} />
          </span>
          <div>
            <strong>NEXUS</strong>
            <small>VIRTUAL LAB</small>
          </div>
        </div>

        <span className="lab-nav-kicker">LAB / 01</span>

        <nav className="lab-nav" aria-label="实验室分区">
          <button
            type="button"
            className={`lab-nav-item ${selectedId === 'overview' ? 'is-active' : ''}`}
            onClick={() => setSelectedId('overview')}
          >
            <Eye size={15} />
            <span className="lab-nav-text">
              <strong>实验总览</strong>
              <small>{overview.code}</small>
            </span>
          </button>
          {zones.map((zone) => {
            const ZoneIcon = zoneIconMap[zone.icon] ?? Cpu
            return (
              <button
                key={zone.id}
                type="button"
                className={`lab-nav-item ${selectedId === zone.id ? 'is-active' : ''}`}
                style={
                  selectedId === zone.id ? { '--zone-tone': zone.tone } : undefined
                }
                onClick={() => setSelectedId(zone.id)}
              >
                <span className="lab-nav-index">{zone.index}</span>
                <ZoneIcon size={15} />
                <span className="lab-nav-text">
                  <strong>{zone.name}</strong>
                  <small>{zone.code}</small>
                </span>
              </button>
            )
          })}
        </nav>

        <button
          type="button"
          className="lab-nav-item is-video"
          onClick={() => setVideoOpen(true)}
          aria-label="打开视频教程"
        >
          <Play size={15} fill="currentColor" />
          <span className="lab-nav-text">
            <strong>视频教程</strong>
            <small>{VIDEO_TUTORIALS.length} 段 · 装机与装系统</small>
          </span>
        </button>

        <footer className="lab-sidebar-footer">
          <span>
            <CirclePulse />
            环境在线
          </span>
          <small>WEBGL 2 · LOCAL</small>
          <small>FRAME 0.1.0</small>
        </footer>
      </aside>

      <main className="lab-main">
        <header className="lab-topbar">
          <div className="lab-breadcrumb">
            <span>NEXUS / LAB</span>
            <ChevronRight size={13} />
            <strong>{selectedZone ? selectedZone.name : overview.name}</strong>
          </div>
          <StatusChip tone="teal">场景在线</StatusChip>
        </header>
        <LabScene
          zones={zones}
          selectedStationId={selectedZone?.station.id ?? null}
          hoveredStationId={hoveredStationId}
          cameraView={cameraView}
          onHoverStation={setHoveredStationId}
          onSelectStation={handleSelectStation}
          activeSession={null}
        />
      </main>

      <aside className="lab-inspector">
        {selectedZone ? (
          <>
            <div className="lab-inspector-header">
              <span className="lab-kicker">
                <PanelRight size={14} />
                INSPECTOR
              </span>
              <h2>{selectedZone.station.name}</h2>
            </div>
            <div className="lab-inspector-content">
              <div className="lab-station-status">
                <StatusChip tone="teal">{selectedZone.station.statusLabel}</StatusChip>
                <span>{selectedZone.station.code}</span>
              </div>
              <h3 className="lab-station-headline">
                {selectedZone.station.headline}
              </h3>
              <p className="lab-station-summary">{selectedZone.station.summary}</p>

              <div className="lab-metrics">
                {selectedZone.station.metrics.map((metric) => (
                  <div key={metric.label}>
                    <strong>{metric.value}</strong>
                    <small>{metric.label}</small>
                  </div>
                ))}
              </div>

              <dl className="lab-meta">
                <div>
                  <dt>硬件配置</dt>
                  <dd>{selectedZone.station.hardware}</dd>
                </div>
                <div>
                  <dt>核心技能</dt>
                  <dd>{selectedZone.station.skill}</dd>
                </div>
                <div>
                  <dt>难度</dt>
                  <dd>{selectedZone.station.difficulty}</dd>
                </div>
                <div>
                  <dt>参考时长</dt>
                  <dd>{selectedZone.station.duration}</dd>
                </div>
              </dl>

              <ol className="lab-steps">
                {selectedZone.station.steps.map((step, index) => (
                  <li key={step}>
                    <i>{String(index + 1).padStart(2, '0')}</i>
                    {step}
                  </li>
                ))}
              </ol>

              {selectedZone.id === 'compute' ? (
                <button
                  type="button"
                  className="lab-enter-button"
                  onClick={onEnterCompute}
                >
                  进入实训工作台
                  <ArrowRight size={14} />
                </button>
              ) : (
                <button type="button" className="lab-enter-button" disabled>
                  实验模块建设中
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="lab-inspector-header">
              <span className="lab-kicker">
                <PanelRight size={14} />
                INSPECTOR
              </span>
              <h2>实验总览</h2>
            </div>
            <div className="lab-inspector-content">
              <p className="lab-overview-desc">{overview.description}</p>

              <div className="lab-zone-cards">
                {zones.map((zone) => (
                  <button
                    key={zone.id}
                    type="button"
                    className="lab-zone-card"
                    style={{ '--zone-tone': zone.tone }}
                    onClick={() => setSelectedId(zone.id)}
                  >
                    <header>
                      <strong>
                        {zone.index} · {zone.name}
                      </strong>
                      <StatusChip tone="teal">{zone.station.statusLabel}</StatusChip>
                    </header>
                    <p>{zone.description}</p>
                    <div className="lab-zone-stats">
                      {zone.statistics.map((statistic) => (
                        <span key={statistic.label}>
                          <strong>{statistic.value}</strong>
                          <small>{statistic.label}</small>
                        </span>
                      ))}
                    </div>
                  </button>
                ))}
              </div>

              <div className="lab-activity">
                <h3>最近动态</h3>
                <ul>
                  {activity.map((item) => (
                    <li key={`${item.time}-${item.label}`}>
                      <span>{item.time}</span>
                      {item.label}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </>
        )}
      </aside>

      {videoOpen && (
        <VideoTutorialModal
          initialStepId={null}
          onClose={() => setVideoOpen(false)}
        />
      )}
    </div>
  )
}

export default function App() {
  const [sharedBuild, setSharedBuild] = useState(readSharedBuildFromUrl)
  const params = new URLSearchParams(location.search)
  const [view, setView] = useState(() => {
    if (sharedBuild) return 'workbench'
    return params.has('studio') ? 'studio' : params.has('legacy') ? 'lab' : 'home'
  })
  function leaveStudio() {
    const url = new URL(location.href)
    for (const key of ['studio', 'kit', 'module', 'classroom', 'legacy']) url.searchParams.delete(key)
    url.searchParams.set('section', 'compute')
    window.history.replaceState(window.history.state, '', url)
    setView('home')
  }

  if (view === 'home') return <CourseHome section={params.get('section')} />
  if (view === 'studio') return <Workbench mode={params.get('module')} leaveLabel="返回模块" leave={leaveStudio} />
  if (view === 'workbench') {
    return (
      <HardwareWorkbench
        initialConfig={sharedBuild ?? undefined}
        onSharedBuildConsumed={() => setSharedBuild(null)}
        onExitWorkbench={() => setView(params.has('legacy') ? 'lab' : 'home')}
      />
    )
  }

  return <LabView onEnterCompute={() => setView('workbench')} />
}
