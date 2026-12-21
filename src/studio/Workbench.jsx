import { showcase, boardKit, intelKit, isBlender, isEstimatedCase, nvmeAssets, boardAssets } from './BlenderParts'
import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  Box,
  Cpu,
  MemoryStick,
  HardDrive,
  CircuitBoard,
  Fan,
  Zap,
  Layers,
  RotateCcw,
  Power,
  Eye,
  Check,
  Plus,
  X,
  Undo2,
  Search,
} from 'lucide-react'
import Rig from './Rig'
import ObservationGuide from './ObservationGuide'
import Troubleshooting, { faultKit, checkRepair, faults } from './Troubleshooting'
import { pcCategories, hardwareIndex, hardwareLibraries } from '../data/hardwareCatalog'
import demos from '../data/demo-configs.json'
import remainingBoardRefs from './remaining-board-reference.json'
import { imageFor } from '../data/hardwareImages'
import { simulatePC } from '../simulation/pcSimulator'
import { assemblyPlacement, serviceAccess } from './assemblyLayout'
import { serviceBlockers, serviceItems } from './disassembly'
import { fullyReleased, moveSecuredPart, needsFastening, partFasteners, serviceFixBlockers, updateFastener } from './fasteners'
import FastenerDetail from './FastenerDetail'
import './workshop.css'

const icons = {
  Case: Box,
  Motherboard: CircuitBoard,
  CPU: Cpu,
  Memory: MemoryStick,
  SSD: HardDrive,
  Cooler: Fan,
  GPU: Layers,
  PSU: Zap,
  HDD: HardDrive,
}
const names = Object.fromEntries(pcCategories.map((c) => [c.type, c.label]))
const reference = Object.fromEntries(Object.keys(icons).map((k) => [k, demos.pc[1].selection[k]]))
const byId = (id) => hardwareIndex.pc.get(id)
const saved = 'lab101-assembly-2'
const assessmentFault = faults.find((item) => item.part === 'Memory' && !item.initial)
const assemblyTasks = [
  ['SSD', '安装 M.2 NVMe 固态硬盘', 20],
  ['PSU', '安装额定功率至少 750 W 的电源', 20],
]
function startExam() {
  return { phase: 'assembly', checks: [], assembly: {}, post: false, diagnosis: null, repaired: false, memory: null }
}
function assessmentKit() {
  const kit = { ...showcase }
  for (const [part] of assemblyTasks) delete kit[part]
  return kit
}
function assemblyChecks(selection, simulation) {
  const storage = byId(selection.SSD)
  return [!!storage && /M\.2/i.test(storage.compatible.interface) && /NVMe|PCIe/i.test(storage.compatible.interface),
    !!selection.PSU && simulation.power.capacity >= 750]
}
function AssessmentConfirmation({ action, cancel, confirm }) {
  const dialog = useRef(null)
  const submitting = action === 'submit'
  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])
  return <dialog ref={dialog} className="repair" aria-labelledby="assessment-confirm-title"
    onCancel={(event) => { event.preventDefault(); cancel() }}>
    <h2 id="assessment-confirm-title">{submitting ? '现在交卷？' : '退出本次考核？'}</h2>
    <p>{submitting ? '按当前已完成的操作计分。交卷后不能修改这次作答。' : '本次作答将放弃，原来的自由装机配置会保留。'}</p>
    <div className="repair-actions">
      <button autoFocus onClick={cancel}>继续考核</button>
      <button className="hot" onClick={confirm}>{submitting ? '确认交卷' : '确认退出'}</button>
    </div>
  </dialog>
}
const boardIds = ['mb-b760m-a-ddr5', 'mb-a620m-k', 'mb-x870-tomahawk']
const modelLabel = (id) => isEstimatedCase(id) ? 'Blender 建模 · 尺寸估算' : isBlender(id) ? 'Blender 建模' : boardIds.includes(id) ? '实物图建模' : '示意模型'
const catalog = Object.fromEntries(Object.keys(icons).map((key) => [
  key, hardwareLibraries.pc.filter((item) => item.type === key)
    .sort((a,b) => Number(b.id === showcase[key]) - Number(a.id === showcase[key]) ||
      Number(isBlender(b.id)) - Number(isBlender(a.id)) ||
      Number(boardIds.includes(b.id)) - Number(boardIds.includes(a.id))),
]))
const count = Object.values(catalog).reduce((sum, items) => sum + items.length, 0)
function previewKit() {
  const kit = new URLSearchParams(location.search).get('kit')
  if (kit === 'intel') return intelKit
  if (kit === 'north') return showcase
  if (kit === 'x870') return boardKit
  if (Object.hasOwn(boardAssets, kit)) {
    const memory = byId(kit)?.compatible.memoryType === 'DDR4' ? 'ram-32-ddr4-3600' : boardKit.Memory
    return { ...boardKit, Motherboard: kit, Memory: memory }
  }
  if (Object.hasOwn(nvmeAssets, kit)) return { ...boardKit, SSD: kit }
  return null
}
const preview = () => !!previewKit()
function boot() {
  if (preview()) return previewKit()
  try {
    const value = JSON.parse(localStorage.getItem(saved))
    if (value && typeof value === 'object') {
      return Object.fromEntries(
        Object.entries(value).filter(
          ([type, id]) => Object.hasOwn(catalog, type) && byId(id)?.type === type,
        ),
      )
    }
  } catch {}
  return reference
}
export default function Workbench({ leave, mode, leaveLabel }) {
  const assessment = mode === 'assessment'
  const identify = mode === 'identify'
  const [exam, setExam] = useState(startExam)
  const [confirmAction, setConfirmAction] = useState(null)
  const [guideOpen, setGuideOpen] = useState(identify)
  const [service, setService] = useState(null)
  const [activeFastener, setActiveFastener] = useState(null)
  const [observations, setObservations] = useState({})
  const [observationIndex, setObservationIndex] = useState(0)
  const assemblyPhase = assessment && exam.phase === 'assembly'
  const [practice, setPractice] = useState(null)
  const [panel, setPanel] = useState(mode === 'repair')
  const [completed, setCompleted] = useState([])
  const fault = practice?.fault
  const [solo, isolate] = useState(false)
  const [selection, set] = useState(assessment ? assessmentKit : identify ? () => showcase : boot),
    [prev, history] = useState([]),
    [type, select] = useState(mode === 'identify' ? 'Motherboard' : ''),
    [pending, choose] = useState(null),
    [query, search] = useState(''),
    [spread, explode] = useState(false),
    [reset, reframe] = useState(0),
    [message, tell] = useState(''),
    [report, show] = useState(null),
    [powered, power] = useState(false)
  const total = Object.keys(selection).length
  const canDisassemble = !identify && !assessment && !fault
  const serviceParts = service || canDisassemble
    ? serviceItems(selection, byId, service ? serviceAccess(selection, hardwareIndex.pc) : undefined) : []
  const serviceTarget = serviceParts.find((item) => item.key === service?.selected)
  const specs = partFasteners(service?.selected, selection.Motherboard, serviceTarget)
  const detached = service?.removed.includes(service.selected)
  const seating = service?.settling.includes(service.selected)
  const unlocked = fullyReleased(service?.locks, service?.selected, selection.Motherboard, serviceTarget)
  const pendingLocks = serviceParts.filter((item) => service && !service.removed.includes(item.key) &&
    needsFastening(service.locks, item.key, selection.Motherboard, item))
  const canFinishService = service && !service.removed.length && !pendingLocks.length && !service.settling.length
  const serviceLabel = (item) => item.type === 'Memory' ? `内存第 ${item.index + 1} 条` : names[item.type]
  const blockers = service ? serviceBlockers(serviceParts, service.removed, serviceTarget) : []
  const fixBlockers = service ? serviceFixBlockers(serviceParts, service.removed, service.selected, service.locks, selection.Motherboard) : []
  const steps = ['装回', '拆下'].flatMap((action) => {
    const parts = blockers.filter((item) => item.action === action)
    return parts.length ? [action + parts.map(serviceLabel).join('、')] : []
  })
  const serviceHint = steps.length
    ? `请先${steps.join('，再')}。`
    : fixBlockers.length ? '请先固定处理器的插座，再装回散热器。'
    : seating ? '零件正在返回安装位，到位后才能操作固定件。'
    : specs.length && !unlocked ? (pendingLocks.some((item) => item.key === service.selected)
      ? '固定件尚未全部到位。可继续松开拆卸，也可把零件重新固定。'
      : '先操作固定件，全部解锁后才能拆下。')
    : detached ? '可以装回这一件，也可以继续选其他零件。'
    : specs.length ? '固定件已解锁。拆下零件，或把固定件重新锁好。'
    : '点击模型或左侧列表选择零件。拆装不会修改已保存的配置。'
  useEffect(() => {
    if (!service) return
    function onEscape(event) {
      if (event.key === 'Escape' && !activeFastener) setService(null)
    }
    window.addEventListener('keydown', onEscape)
    return () => window.removeEventListener('keydown', onEscape)
  }, [!!service, activeFastener])
  const editable = !identify && (!assessment || (assemblyPhase ? assemblyTasks.some(([part]) => part === type) : type === assessmentFault.part))
  function beginDisassembly() {
    if (!serviceParts.length) return
    view('')
    power(false)
    setService({ selected: serviceParts[0].key, removed: [], locks: {}, settling: [], refitted: [], docked: [], version: 0 })
  }
  function leaveDisassembly() {
    setActiveFastener(null)
    setService(null)
    view('')
  }
  function chooseServicePart(key) {
    setService((current) => current && current.selected !== key ? { ...current, selected: key } : current)
  }
  function operateServicePart() {
    setService((current) => {
      if (!current || current.settling.includes(current.selected)) return current
      const next = moveSecuredPart(serviceParts, current.removed, current.selected, current.locks, selection.Motherboard)
      if (next === current.removed) return current
      const target = serviceParts.find((item) => item.key === current.selected)
      const reinstall = current.removed.includes(current.selected) && partFasteners(current.selected, selection.Motherboard, target).length > 0
      return { ...current, removed: next,
        docked: current.docked.filter((key) => key !== current.selected),
        settling: reinstall ? [...current.settling, current.selected] : current.settling,
        refitted: reinstall ? [...current.refitted, current.selected] : current.refitted.filter((key) => key !== current.selected),
      }
    })
  }
  function confirmSeated(key) {
    setService((current) => current?.settling.includes(key)
      ? { ...current, settling: current.settling.filter((item) => item !== key) } : current)
  }
  function confirmDocked(key) {
    setService((current) => current?.removed.includes(key) && !current.docked.includes(key)
      ? { ...current, docked: [...current.docked, key] } : current)
  }
  function changeFastener(id, next) {
    setService((current) => {
      if (!current) return current
      const target = serviceParts.find((item) => item.key === current.selected)
      const locks = updateFastener(current.locks, current.selected, selection.Motherboard, id, next, {
        part: target,
        detached: current.removed.includes(current.selected),
        obstructed: current.settling.includes(current.selected) || serviceBlockers(serviceParts, current.removed, target).length > 0,
      })
      return locks === current.locks ? current : { ...current, locks }
    })
  }
  function submitAssessment() {
    setExam((old) => ({ ...old, phase: 'done', ...(assemblyPhase ? {
      checks: assemblyChecks(selection, simulatePC({ selection, taskKey: 'game' })),
      assembly: { SSD: selection.SSD, PSU: selection.PSU },
    } : { memory: selection.Memory }) }))
  }
  function restartAssessment() {
    setPractice(null)
    setPanel(false)
    history([])
    change(assessmentKit(), true, false)
    setExam(startExam())
  }
  function beginAssessmentRepair() {
    setExam((old) => ({ ...old, phase: 'repair', assembly: { SSD: selection.SSD, PSU: selection.PSU } }))
    startFault(assessmentFault)
  }
  function locateInstallation() {
    isolate(false)
    tell('')
    reframe((value) => value + 1)
  }
  function view(k) {
    isolate(false)
    select(k)
    choose(null)
    search('')
    tell('')
    explode(false)
    show(null)
    reframe((v) => v + 1)
  }
  function startFault(item) {
    setPractice({
      fault: item, solved: false,
      original: practice?.original ?? { selection, prev, powered },
    })
    change(faultKit(item), true, false)
    history([])
    setPanel(true)
  }
  function exitFault(list = false) {
    change(practice.original.selection, true, false)
    history(practice.original.prev)
    power(practice.original.powered)
    setPractice(null)
    setPanel(list)
  }
  function change(next, undo = false, persist = !preview() && !fault) {
    if (!undo) history((old) => [...old.slice(-19), selection])
    set(next)
    if (assessment) setExam((old) => old.phase === 'assembly' ? { ...old, post: false } : { ...old, repaired: false })
    view('')
    power(false)
    try {
      if (persist && !assessment) localStorage.setItem(saved, JSON.stringify(next))
    } catch {
      tell('无法保存，本次装机只在当前页面有效。')
    }
  }
  function install() {
    if (!pending) return
    if (fault && !practice.solved) {
      setPanel(true)
      return
    }
    if (!editable) {
      tell('这不是当前考核允许更换的部件。')
      return
    }
    if (type !== 'Case' && !selection.Case && !(preview() && !previewKit().Case && Object.hasOwn(boardKit,type))) {
      tell('请先选择机箱。')
      return
    }
    if (
      (['CPU', 'Memory', 'GPU', 'Cooler'].includes(type) ||
        (type === 'SSD' && /M\.2|NVMe|PCIe/i.test(pending.compatible.interface))) &&
      !selection.Motherboard
    ) {
      tell('请先安装主板。')
      return
    }
    if (type === 'Cooler' && !selection.CPU) {
      tell('请先安装处理器。')
      return
    }
    const next = { ...selection, [type]: pending.id }
    const conflict = simulatePC({ selection: next, taskKey: 'game' }).errors.find(
      (e) => e.code !== 'MISSING_REQUIRED',
    )
    if (conflict) {
      tell(conflict.message)
      return
    }
    const clearance = assemblyPlacement(next, hardwareIndex.pc)
    if (clearance.issue) {
      tell(clearance.issue)
      return
    }
    change(next)
    view(type)
    tell(names[type] + '已就位')
  }
  function test() {
    if (assessment && pending) {
      tell('当前型号还在预览，请先安装或关闭型号库再自检。')
      return
    }
    if (fault) {
      if (!practice.solved) {
        setPanel(true)
        return
      }
      if (pending) {
        tell('当前型号还在预览，请先安装或关闭型号库再复测。')
        return
      }
      const result = checkRepair(fault, selection)
      const clearance = assemblyPlacement(selection, hardwareIndex.pc)
      if (!result.issue && clearance.issue) result.issue = clearance.issue
      if (assessment) setExam((old) => ({ ...old, repaired: !result.issue }))
      view('')
      power(!result.issue)
      if (!result.issue && !completed.includes(fault)) setCompleted([...completed, fault])
      setPanel(result)
      return
    }
    const r = simulatePC({ selection, taskKey: 'game' })
    const clearance = assemblyPlacement(selection, hardwareIndex.pc)
    if (clearance.issue) {
      r.errors = [...r.errors, { code: 'MODEL_CLEARANCE', message: clearance.issue }]
      r.blocking = true
    }
    view('')
    show(r)
    power(!r.blocking)
    if (assemblyPhase) {
      const checks = assemblyChecks(selection, r)
      setExam((old) => ({ ...old, checks, post: checks.every(Boolean) && !r.blocking && !r.warnings.length }))
    }
  }
  const active = byId(selection[type])
  const clearanceIssue = assemblyPlacement(pending ? { ...selection, [type]: pending.id } : selection, hardwareIndex.pc).issue
  const previewBlocked = !!(pending && clearanceIssue)
  const matches = (catalog[type] || []).filter((item) =>
    (item.name + item.spec).toLowerCase().includes(query.trim().toLowerCase()),
  )
  if (assessment && exam.phase === 'done') {
    const scores = [
      ...assemblyTasks.map(([part, label, points], index) => [label, exam.checks[index] ? points : 0, points, byId(exam.assembly[part])?.name ?? '未安装']),
      ['装机任务自检', exam.post ? 10 : 0, 10, exam.post ? '模拟自检通过' : '无有效通过记录'],
      ['故障诊断首次作答', exam.diagnosis === assessmentFault.correct ? 20 : 0, 20, assessmentFault.options[exam.diagnosis] ?? '未作答'],
      ['更换故障部件并复测', exam.repaired ? 30 : 0, 30, `${byId(exam.memory)?.name ?? '未安装内存'} · ${exam.repaired ? '模拟复测通过' : '无有效通过记录'}`],
    ]
    const grade = `${scores.reduce((sum, [, score]) => sum + score, 0)} / 100 分`
    const record = ['计算机装机与维修实训 · 综合考核记录', `总分 ${grade}`,
      ...scores.map(([label, score, max, evidence]) => `${label}  ${score} / ${max} 分\n  ${evidence}`),
      '设备与测量结果均来自本地教学模拟。'].join('\r\n')
    return <main className="course-home">
      <p>综合考核</p><h1>考核成绩</h1>
      <p role="status">{grade}</p>
      <ul className="assessment-scores">{scores.map(([label, score, max, evidence]) => <li key={label}><span>{label}<small>{evidence}</small></span><strong>{score} / {max} 分</strong></li>)}</ul>
      <p>成绩仅在本次页面显示。需要留存时，可以下载一份本地记录。</p>
      <div className="assessment-actions"><a download="装机与维修实训记录.txt" href={`data:text/plain;charset=utf-8,${encodeURIComponent('\uFEFF' + record)}`}>下载记录</a><button onClick={restartAssessment}>重新考核</button><button onClick={leave}>{leaveLabel}</button></div>
    </main>
  }
  return (
    <div className={!assessment && preview() ? 'forge x870' : 'forge'} data-practice={fault ? 'repair' : undefined}
      data-assessment={assessment || undefined} data-service={service ? 'active' : undefined}>
      <header>
        <button onClick={() => assessment ? setConfirmAction('leave') : leave()}>
          <ArrowLeft size={17} />
          {leaveLabel}
        </button>
        <b>{assessment ? '综合考核' : identify ? '硬件认知' : '装机工作台'}</b>
        <div />
        {mode === 'identify' && <button onClick={() => setGuideOpen(true)}>观察任务</button>}
        {!service && !identify && (!assessment || fault) && <button onClick={() => setPanel(true)}>{fault ? '当前报修单' : '故障排查'}</button>}
        {fault && !assessment && <button onClick={() => exitFault()}>退出练习</button>}
        {assessment && <button onClick={() => setConfirmAction('submit')}>交卷</button>}
        {!service && !assessment && !fault && preview() && <button onClick={()=>{
          const url = new URL(location.href)
          url.searchParams.delete('kit')
          window.history.replaceState(window.history.state,'',url)
          history([])
          change(boot(),true,false)
        }}>退出预览</button>}
        {!service && !identify && <button className="hot" onClick={test}>
          <Power size={16} />
          {fault ? '复测' : '开机自检'}
        </button>}
      </header>
      <aside>
        <section>
          <small>{service ? '逐件拆装' : `硬件库 · ${count} 款`}</small>
          <h2>
            {service ? '零件列表' : identify ? '观察样机' : fault ? '排查练习' : preview() ? '样机预览' : '整机装配'}
            <em>{service ? `${service.removed.length} / ${serviceParts.length}` : `${total} / 9`}</em>
          </h2>
          <progress max={9} value={total} />
        </section>
        <nav aria-label={service ? '可拆装零件' : '硬件分类'}>
          {service ? serviceParts.map((item) => {
            const Icon = icons[item.type]
            const removed = service.removed.includes(item.key)
            return <button key={item.key} data-service-part={item.key} data-removed={removed}
              aria-pressed={item.key === service.selected} onClick={() => chooseServicePart(item.key)}>
              <Icon size={18} aria-hidden="true" />
              <span>{serviceLabel(item)}<small>{removed ? '已拆下' : pendingLocks.includes(item) ? '待固定' : '已就位'}</small></span>
            </button>
          }) : Object.entries(icons).map(([k, Icon]) => (
            <button key={k} data-category={k} aria-pressed={type === k} onClick={() => view(type === k ? '' : k)}>
              <Icon size={19} />
              <span>
                {names[k]} <b className="quantity">{catalog[k].length}</b>
                <small title={byId(selection[k])?.name}>{byId(selection[k])?.name || '选择型号'}</small>
              </span>
              {selection[k] ? <Check size={15} /> : <Plus size={16} />}
            </button>
          ))}
        </nav>
        {!service && !identify && !assessment && <footer>
          {fault ? <button onClick={() => startFault(fault)}>重新排查</button> : <>
          <button onClick={() => change({})} disabled={!total}>
            清空装机
          </button>
          <button
            onClick={() => {
              change(previewKit() || reference)
            }}
          >
            载入样机
          </button>
          </>}
        </footer>}
      </aside>
      <main>
        {assemblyPhase && <div className="assessment-task">01 装机 · 安装 M.2 NVMe 固态硬盘和 ≥750 W 电源，再执行自检。退出或刷新将结束本次作答。</div>}
        <div className="stage">
          <Rig
            selection={selection}
            showSeat={!identify && !service}
            solo={solo}
            run={powered && !pending && !spread && !type && !service}
            focus={type}
            service={service && { ...service, bench: serviceTarget?.benchView, target: serviceTarget }}
            selectService={chooseServicePart}
            openFastener={!detached && !blockers.length && !seating ? setActiveFastener : null}
            confirmSeated={confirmSeated}
            confirmDocked={confirmDocked}
            {...{ spread, reset, pending, install }}
          />
        </div>
        {service ? <div className="views service-tools">
          <button onClick={leaveDisassembly}>退出拆装</button>
          <button onClick={() => reframe((value) => value + 1)}>恢复视角</button>
          <button disabled={!service.removed.length && !pendingLocks.length} onClick={() => setService((current) => ({
            ...current, removed: [], locks: {}, settling: [], refitted: [], docked: [], version: current.version + 1,
          }))}>全部复位</button>
        </div> : <div className="views">
          <button aria-pressed={!type && !spread} onClick={() => view('')}>
            <RotateCcw size={15} />
            整机
          </button>
          <button
            aria-pressed={spread}
            onClick={() => {
              view('')
              explode(!spread)
            }}
          >
            <Layers size={15} />
            拆解
          </button>
          {canDisassemble && <button disabled={!serviceParts.length} onClick={beginDisassembly}>
            逐件拆装
          </button>}
          <button
            disabled={previewBlocked || !type || (!pending && !active)}
            aria-pressed={solo}
            onClick={() => isolate(!solo)}
          >
            <Eye size={15} />
            {previewBlocked ? '仅单件预览' : solo ? '装机位' : '单件'}
          </button>
          <button
            disabled={!prev.length}
            onClick={() => {
              change(prev.at(-1), true)
              history(prev.slice(0, -1))
            }}
          >
            <Undo2 size={15} />
            撤销
          </button>
        </div>}
        {!total && !type && (
          <button className="empty hot" onClick={() => view('Case')}>
            选择第一件硬件　→
          </button>
        )}
        {service && serviceTarget ? <div className="service-controls">
          <div className="service-heading">
            <strong>{serviceLabel(serviceTarget)}</strong>
            <span aria-live="polite">{detached ? '已拆下' : seating ? '正在装回'
              : pendingLocks.includes(serviceTarget) ? (service.refitted.includes(service.selected) ? '已就位 · 待固定' : '已就位 · 固定件松开')
                : specs.length ? '已就位 · 已固定' : '已就位'}
              {' · '}已拆 {service.removed.length} / {serviceParts.length}</span>
            <button className="hot" disabled={!!blockers.length || !!fixBlockers.length || !unlocked || seating} onClick={operateServicePart}>
              {detached ? '装回所选' : '拆下所选'}
            </button>
          </div>
          <div className="service-fasteners">
            {specs.length > 0 && !detached && <button disabled={!!blockers.length || seating} onClick={() => setActiveFastener(specs[0].id)}>
              操作固定件
            </button>}
            <button disabled={!canFinishService} onClick={leaveDisassembly}>完成拆装</button>
          </div>
          <p className="service-model">{serviceTarget.model}</p>
          {serviceTarget.benchView && <p className="service-bench">单件操作视图 · 机箱及其他部件暂时隐藏</p>}
          <p role="status">{serviceHint}</p>
        </div> : <div className="legend" role="status">
          {message || clearanceIssue ||
            (pending
              ? (solo || identify ? '预览 · ' : '待安装 · ') + pending.name + ' · ' + (assessment && !solo ? '点击场景中的安装点' : modelLabel(pending.id))
              : solo && type
                ? (pending || active)?.name || '选择硬件'
                : type
                  ? names[type] + ' · 局部检查，自动隐藏遮挡件'
                  : fault
                    ? fault.title + ' · ' + (practice.solved ? fault.goal : '打开当前报修单，回答诊断问题')
                  : spread
                    ? '分层拆解 · 拖动查看各层位置'
                    : '滚轮定点缩放 · 双击聚焦 · 左键旋转 · 右键平移')}
        </div>}
        {report && (
          <article>
            <button aria-label="关闭自检" onClick={() => show(null)}>
              <X size={16} />
            </button>
            <small>POST　 /　模拟结果</small>
            <h2>{assemblyPhase ? exam.post ? '装机自检通过' : '装机任务未通过' : report.blocking ? '自检未通过' : '自检通过'}</h2>
            <p>{report.diagnosis}</p>
            {[...report.errors, ...report.warnings].map((e) => (
              <p key={e.code}>{e.message}</p>
            ))}
            <p>
              预计功耗　{report.power.total} W　/　{report.power.capacity} W
            </p>
            {assemblyPhase && <>
              <p>{assemblyTasks.map(([, label], index) => `${label}：${exam.checks[index] ? '已完成' : '未完成'}`).join('；')}</p>
              {exam.post && <button className="hot" onClick={beginAssessmentRepair}>进入排故考核</button>}
            </>}
          </article>
        )}
      </main>
      {serviceTarget && activeFastener && specs.some(({ id }) => id === activeFastener) && (
        <FastenerDetail target={serviceTarget} partName={serviceLabel(serviceTarget)} specs={specs}
          active={activeFastener} state={service.locks} blockers={blockers} detached={detached}
          pick={setActiveFastener} change={changeFastener} close={() => setActiveFastener(null)} />
      )}
      {type && (
        <aside className="catalog">
          <section>
            <button aria-label="关闭型号库" onClick={() => view('')}>
              <X size={16} />
            </button>
            <small>PARTS　/　{type.toUpperCase()}</small>
            <h2>{names[type]} · {matches.length} 款</h2>
            {active && editable && (!fault || practice.solved) && (
              <button
                onClick={() => {
                  const next = { ...selection }
                  delete next[type]
                  if (type === 'CPU') delete next.Cooler
                  if (type === 'Motherboard') {
                    for (const k of ['CPU', 'Cooler', 'GPU', 'Memory']) delete next[k]
                    if (/M\.2|NVMe|PCIe/i.test(byId(next.SSD)?.compatible.interface)) delete next.SSD
                  }
                  change(type === 'Case' ? {} : next)
                  view(type)
                }}
              >
                {type === 'Case'
                  ? '拆下机箱和全部配件'
                  : type === 'Motherboard'
                    ? '拆下主板和板载配件'
                    : type === 'CPU'
                      ? '拆下处理器和散热器'
                      : '拆下当前' + names[type]}
              </button>
            )}
            <label>
              <Search size={15} />
              <input
                placeholder="搜索型号或规格"
                value={query}
                onChange={(e) => {
                  search(e.target.value)
                  choose(null)
                  tell('')
                  isolate(false)
                }}
              />
            </label>
          </section>
          <nav key={type + query}>
            {!matches.length && <p>没有匹配的型号，请更换关键词。</p>}
            {matches.map((i) => (
                <button
                  key={i.id}
                  data-sku={i.id}
                  aria-pressed={(pending || active)?.id === i.id}
                  onClick={() => {
                    choose(i)
                    tell('')
                    isolate(true)
                  }}
                >
                  {Object.hasOwn(remainingBoardRefs,i.id)
                    ? <img src={'/hardware/board-refs/'+i.id+'.jpg'} alt="" />
                    : imageFor(i.id) && <img src={imageFor(i.id)} alt="" />}
                  <span>
                    {i.name}
                    <small>
                      {modelLabel(i.id)} ·
                      {i.spec}
                    </small>
                  </span>
                  {i === active && <Check size={15} />}
                </button>
              ))}
          </nav>
          {pending && !identify && (
            <section>
              <small>{pending.name}</small>
              <button className="hot" onClick={assessment ? locateInstallation : install}>
                {assessment ? '定位安装点' : `${active ? '更换' : '安装'}${names[type]}`}
              </button>
            </section>
          )}
        </aside>
      )}
      {panel && <Troubleshooting
        key={fault?.title ?? 'list'}
        fault={fault} solved={practice?.solved} completed={completed}
        result={panel === true ? null : panel} start={startFault}
        assessment={assessment} finish={submitAssessment} requestSubmit={() => setConfirmAction('submit')}
        answer={(correct, choice) => {
          if (assessment) setExam((old) => ({ ...old, diagnosis: old.diagnosis ?? choice }))
          if (correct) setPractice({ ...practice, solved: true })
        }}
        close={() => setPanel(false)} exit={() => exitFault(true)}
      />}
      {confirmAction && <AssessmentConfirmation action={confirmAction} cancel={() => setConfirmAction(null)} confirm={() => {
        setConfirmAction(null)
        if (confirmAction === 'submit') submitAssessment()
        else leave()
      }} />}
      {guideOpen && <ObservationGuide close={() => setGuideOpen(false)} inspect={(part) => { view(part); setGuideOpen(false) }}
        index={observationIndex} setIndex={setObservationIndex} answers={observations}
        respond={(part, choice) => setObservations((old) => ({ ...old, [part]: choice }))} />}
    </div>
  )
}
