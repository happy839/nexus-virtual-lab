import { useEffect, useRef } from 'react'

const tasks = [
  { part: 'Motherboard', name: '主板插槽', instruction: '转动主板，找出处理器插座旁成排的长插槽。', question: '这些长插槽通常安装什么？', choices: ['内存条', '机箱电源', '机械硬盘'], correct: 0, evidence: '内存条装在 DIMM 插槽里。留意槽内的定位键和端部卡扣。' },
  { part: 'Memory', name: '内存定位缺口', instruction: '选一条内存，用单件视图放大金手指边缘。', question: '定位缺口无法与插槽对齐时，要怎么处理？', choices: ['加大压力', '调高频率', '停止按压，核对方向和规格'], correct: 2, evidence: '缺口与插槽定位键要匹配。代际规格不对时，转向也无法解决。' },
  { part: 'SSD', name: '固态硬盘接口', instruction: '分别预览板状 M.2 和带外壳的 SATA 固态硬盘，对照型号规格。', question: '确认可以装到指定的 M.2 位置前，应核对什么？', choices: ['外壳颜色', '硬盘长度和主板插槽支持的协议', '型号里有没有数字'], correct: 1, evidence: '核对尺寸和协议。仅有 M.2 外形还不足以确认是 NVMe。' },
]

export default function ObservationGuide({ close, inspect, answers, respond, index, setIndex }) {
  const dialog = useRef(null)
  const task = tasks[index]
  const choice = answers[task.part]
  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])
  return <dialog ref={dialog} className="repair" aria-labelledby="observation-title" onCancel={(event) => { event.preventDefault(); close() }}>
    <small>硬件认知 · {tasks.filter((item) => answers[item.part] === item.correct).length} / {tasks.length} 已完成</small>
    <h2 id="observation-title">{task.name}</h2>
    <div className="observation-tabs" aria-label="观察任务">
      {tasks.map((item, position) => <button key={item.part} aria-pressed={index === position} onClick={() => setIndex(position)}>{item.name}</button>)}
    </div>
    <p>{task.instruction}</p>
    <strong>{task.question}</strong>
    {task.choices.map((label, position) => <button className="repair-option" key={label} aria-pressed={choice === position} onClick={() => respond(task.part, position)}>{label}</button>)}
    {choice !== undefined && <p role="status">{choice === task.correct ? '正确。' + task.evidence : '再观察一次，也可以切回模型核对。'}</p>}
    <div className="repair-actions"><button onClick={close}>关闭</button><button className="hot" onClick={() => inspect(task.part)}>去观察</button></div>
  </dialog>
}
