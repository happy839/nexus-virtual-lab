import { ArrowLeft, ArrowRight, CircuitBoard, Database, Network, ShieldCheck } from 'lucide-react'
import './courseHome.css'

const modules = [
  { id: 'compute', title: '组装与维修', icon: CircuitBoard, description: '从看懂零件、装好整机，到排故和实操考核。' },
  { id: 'network', title: '网络拓扑', icon: Network, description: '识别终端、交换机和端口，理解设备之间如何连通。', experiment: '两台电脑接入同一台交换机', goal: '选择端口并连线，查看链路状态，再验证两台电脑能否通信。' },
  { id: 'data', title: '数据工程', icon: Database, description: '整理原始数据，检查数据质量，得到可解释的统计结果。', experiment: '清洗一份含重复记录的表格', goal: '识别并去除重复记录，按类别汇总并核对结果。' },
  { id: 'security', title: '网络安全', icon: ShieldCheck, description: '阅读离线样例日志，根据证据识别异常。', experiment: '整理一份异常登录事件的时间线', goal: '选出相关记录，按时间排序，并指出支持判断的证据。' },
]

const hardwareLessons = [
  ['identify', '硬件认知', '观察三维模型，完成主板、内存和固态硬盘三项识别任务。'],
  ['assembly', '装机实训', '选配硬件、检查装配位置并执行开机自检。'],
  ['repair', '故障排查', '读报修单，判断原因，更换部件并复测。'],
  ['assessment', '综合考核', '装配与自检 50 分，诊断与维修 50 分。诊断首答计分，可继续修复。'],
]

export default function CourseHome({ section }) {
  const current = modules.find(({ id }) => id === section)
  return <main className="course-home">
    {current && <a href="?" className="course-back"><ArrowLeft size={16} aria-hidden="true" /> 返回首页</a>}
    <p className="course-eyebrow">计算机虚拟实验室</p>
    <h1>{current?.title ?? '选择实验模块'}</h1>
    <p>{current?.description ?? '从下面四个模块选择要学习的内容。'}</p>
    {!current ? (
      <nav className="course-grid" aria-label="实验模块">
        {modules.map(({ id, title, icon: Icon, description }, index) => (
          <a key={id} href={`?section=${id}`} className="course-card" aria-label={title}>
            <div className="course-card-top"><Icon size={23} aria-hidden="true" /><span>0{index + 1}</span></div>
            <strong>{title}</strong>
            <small>{description}</small>
            <div className="course-card-bottom"><span>{id === 'compute' ? '可实训' : '查看实验计划'}</span><ArrowRight size={17} aria-hidden="true" /></div>
          </a>
        ))}
      </nav>
    ) : current.id === 'compute' ? (
      <nav className="course-grid" aria-label="组装与维修实训">
        {hardwareLessons.map(([id, title, description]) => (
          <a key={id} href={`?studio=101&module=${id}`} className="course-card" aria-label={title}>
            <strong>{title}</strong><small>{description}</small>
            <div className="course-card-bottom"><span>进入实训</span><ArrowRight size={17} aria-hidden="true" /></div>
          </a>
        ))}
      </nav>
    ) : (
      <section className="course-plan" aria-labelledby="planned-experiment">
        <p className="course-eyebrow">实验计划</p>
        <h2 id="planned-experiment">{current.experiment}</h2>
        <p>{current.goal}</p>
        <p>这项实验尚未开放操作。</p>
      </section>
    )}
  </main>
}
