import { useEffect, useRef, useState } from 'react'
import { Check, ChevronRight, X } from 'lucide-react'
import { hardwareIndex } from '../data/hardwareCatalog'
import { simulatePC } from '../simulation/pcSimulator'
import { showcase } from './BlenderParts'

export const faults = [
  {
    title: '清灰后开机黑屏', part: 'Memory',
    symptom: '清灰后无法完成自检，DRAM 指示灯常亮。检查样机，四个内存槽都空着，桌上只剩一套 DDR4。',
    question: '这块 X870 主板应该装哪套内存？',
    options: ['两条 16 GB DDR4', '两条 16 GB DDR5', '各装一条 DDR4 和 DDR5'],
    correct: 1,
    hint: '先看主板的内存代数。容量相同，内存条的缺口位置也可能不同。',
    reason: '主板使用 DDR5，DDR4 的防呆缺口和电气规格都不同。诊断灯只能提示检查方向，空槽才是本题的关键证据。',
    goal: '装入兼容的 DDR5 内存，总容量至少 32 GB。',
  },
  {
    title: '找不到系统盘', part: 'SSD',
    symptom: '送修后开机进入固件界面。设备列表只剩一块存放素材的机械硬盘，原来的 M.2 系统盘已被拆走。',
    question: '第一步应该怎样恢复原来的存储配置？',
    options: ['格式化素材盘', '把素材盘设为第一启动项', '补装兼容的 M.2 NVMe 固态硬盘'],
    correct: 2,
    hint: '素材盘上没有操作系统。先找出固件列表里少了哪块设备。',
    reason: '调整启动顺序无法恢复缺失的硬盘。素材盘需要保留，补装新盘后还要恢复系统和启动项。',
    goal: '补装 M.2 NVMe 固态硬盘。只验证硬件配置，系统恢复另行完成。',
  },
  {
    title: '进入游戏后掉帧', part: 'Memory', initial: 'ram-16-ddr5-5600',
    symptom: '游戏启动正常，进入大场景后频繁卡顿。监测显示内存已占满，磁盘换页活动明显增加。',
    question: '哪项数据最能验证容量不足的判断？',
    options: ['已装内存容量与任务需求', '内存标称频率与主板频率上限', 'SSD 顺序读取速度'],
    correct: 0,
    hint: '换页意味着部分数据需要在内存和磁盘之间移动。哪个指标决定能同时容纳多少数据？',
    reason: '这台样机装有 16 GB，当前模拟任务需要 32 GB。提高频率仍会留下容量缺口。',
    goal: '把内存升级到满足当前游戏任务需求的容量。',
  },
  {
    title: '满载时反复重启', part: 'PSU', initial: 'psu-400-bronze',
    symptom: '桌面待机稳定，处理器与显卡同时满载时重启。单独压测时温度正常，故障出现在更换电源之后。',
    question: '应该先比较哪两项数据？',
    options: ['电源认证等级与风扇转速', '整机预计功耗与电源额定功率', '显卡长度与机箱限长'],
    correct: 1,
    hint: '单独压测能通过，同时满载才重启。两项负载会共同消耗哪一种资源？',
    reason: '这台样机的预计负载超过了电源额定值。效率认证不能说明电源可提供的总功率。',
    goal: '只更换电源，让模拟满载功耗占额定功率的比例不超过 90%。',
  },
  {
    title: '运行几分钟后降频', part: 'Cooler', initial: 'cool-stock-95',
    symptom: '冷机启动正常，持续负载后处理器频率下降，冷却后恢复。模拟监测显示风扇在转，供电余量充足。',
    question: '怎样判断当前散热器能否应付这项负载？',
    options: ['比较机箱宽度和风扇直径', '确认风扇能转就够了', '比较模拟散热上限与处理器功耗'],
    correct: 2,
    hint: '留意性能随运行时间和冷却过程的变化。风扇转动时也可能带不走全部热量。',
    reason: '风扇转动只能说明它在运行。样机的模拟散热上限为 95 W，处理器功耗为 120 W。',
    goal: '选用支持 AM5、能装入机箱且模拟散热上限至少 120 W 的散热器。',
  },
]

export function faultKit(fault) {
  const kit = { ...showcase }
  if (fault.initial) kit[fault.part] = fault.initial
  else delete kit[fault.part]
  return kit
}

export function checkRepair(fault, selection) {
  const result = simulatePC({ selection, taskKey: 'game' })
  const installed = hardwareIndex.pc.get(selection[fault.part])
  const otherChanges = Object.keys(showcase).filter(key => key !== fault.part && selection[key] !== showcase[key])
  let issue = ''
  if (otherChanges.length) issue = '其他部件也发生了变化。请撤销额外改动或重试，只处理本题的故障部件。'
  else if (!installed) issue = '故障部件仍然缺失。'
  else if (fault.part === 'SSD' && !/NVMe|PCIe/i.test(installed.compatible.interface)) issue = '这块硬盘不符合原系统盘的 NVMe 接口要求。'
  else if (result.blocking) issue = result.errors[0].message
  else if (result.warnings.length) issue = result.warnings[0].message
  const { power, cooling, memory } = result
  const reading = {
    PSU: `预计功耗 ${power.total} W　额定功率 ${power.capacity} W`,
    Cooler: `处理器功耗 ${cooling.cpuPower} W　散热上限 ${cooling.capacity} W`,
    Memory: `已装 ${memory.capacity} GB　任务需求 ${memory.required} GB`,
    SSD: installed ? installed.name + ' · ' + installed.compatible.interface : '未检测到固态硬盘',
  }
  return { issue, reading: reading[fault.part] }
}

export default function Troubleshooting({ fault, solved, completed, result, start, answer, close, exit, assessment, finish, requestSubmit }) {
  const dialog = useRef(null)
  const [choice, pick] = useState(null)
  useEffect(() => {
    const node = dialog.current
    node.showModal()
    return () => node.close()
  }, [])
  const passed = result && !result.issue && solved
  const next = faults.find(item => item !== fault && !completed.includes(item))
  return (
    <dialog ref={dialog} className="repair" aria-labelledby="repair-title" onCancel={close}>
      <button className="repair-close" aria-label="关闭排查面板" onClick={close}><X size={18}/></button>
      <small>{assessment ? '综合考核 / 02 排故 · 首答计分，可纠正' : `故障排查　·　已完成 ${completed.length} / ${faults.length}`}</small>
      <h2 id="repair-title">{fault?.title ?? '选择报修单'}</h2>
      {!fault ? <>
        <p>根据现象判断原因，再去工作台修复并复测。练习使用独立样机，退出后可继续原来的装机。</p>
        {faults.map(item => (
          <button className="repair-option" key={item.title} onClick={() => start(item)}>
            {item.title}
            {completed.includes(item) ? <Check aria-label="已完成" size={17}/> : <ChevronRight size={17}/>}
          </button>
        ))}
      </> : <>
        {result ? <>
          <strong className={passed ? 'repair-ok' : ''}>{passed ? '修复通过' : '仍需处理'}</strong>
          <p>{result.reading}</p>
          <p>{result.issue || fault.reason}</p>
        </> : <>
          <p>{fault.symptom}</p>
          <strong>{fault.question}</strong>
          {fault.options.map((option, i) => (
            <button key={option} className="repair-option" aria-pressed={solved ? i === fault.correct : i === choice}
              disabled={solved} onClick={() => { pick(i); answer(i === fault.correct, i) }}>
              {option}{solved && i === fault.correct && <Check size={17}/>}
            </button>
          ))}
          <p role="status">{solved ? fault.reason : choice !== null ? '再想想。' + fault.hint : '选择一项判断，答对后动手修复。'}</p>
        </>}
        {solved && !passed && <p className="repair-goal">{fault.goal} 完成后点「复测」。</p>}
        <div className="repair-actions">
          {assessment && !passed ? <button onClick={requestSubmit}>交卷</button> : !assessment && <button onClick={exit}>返回报修单</button>}
          {passed ? <button className="hot" onClick={() => assessment ? finish() : next ? start(next) : exit()}>{assessment ? '查看成绩' : next ? '下一题' : '查看完成情况'}</button>
            : <button className="hot" onClick={close}>{solved ? '去修复' : '查看样机'}</button>}
        </div>
      </>}
    </dialog>
  )
}
