import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { fastenerGate, fastenerStateLabel, fastenerValue } from './fasteners'

const limit = (value) => Math.max(0, Math.min(1, value))
const fullTurn = Math.PI * 2

function Screw({ travel }) {
  return <>
    <defs>
      <radialGradient id="screw-metal" cx=".32" cy=".24" r=".8">
        <stop stopColor="#eef2f3" />
        <stop offset=".43" stopColor="#9faeb7" />
        <stop offset=".78" stopColor="#66727e" />
        <stop offset="1" stopColor="#292e35" />
      </radialGradient>
    </defs>
    <rect x="23" y="27" width="194" height="96" rx="13" fill="#3a3e46" stroke="#696b73" />
    <circle cx="120" cy="75" r="39" fill="#23262c" stroke="#777982" strokeWidth="2" />
    <circle cx="120" cy="75" r="53" fill="none" stroke="#ffbc70" strokeDasharray="4 6" opacity=".55" />
    <path d={travel < .99 ? 'M 107 20 A 57 57 0 0 0 63 82 M 55 74 L63 82 L69 72'
      : 'M 63 82 A 57 57 0 0 1 107 20 M 96 17 L108 20 L101 29'}
      fill="none" stroke="#ffbc70" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    <g transform={`translate(120 75) scale(${1 + travel * .095}) rotate(${-travel * 365})`}>
      <circle cx="2" cy={travel * 5 + 3} r="33" fill="#08090c" opacity=".55" />
      <circle r="33" fill="url(#screw-metal)" stroke="#d2d9df" strokeWidth="1.3" />
      <path d="M-5-21 H5 V-5 H21 V5 H5 V21 H-5 V5 H-21 V-5 H-5 Z" fill="#202831" stroke="#55616c" strokeWidth="2" />
      <circle cx="0" cy="-28" r="2.3" fill="#ffe4bd" />
    </g>
  </>
}

function Latch({ travel, memory }) {
  return <>
    <defs>
      <linearGradient id="lever-material" x1="0" x2="1" y1="0" y2="1">
        <stop stopColor="#b1bdc5" />
        <stop offset="1" stopColor="#555e69" />
      </linearGradient>
    </defs>
    <rect x="17" y="22" width="206" height="109" rx="12" fill="#232f33" stroke="#526063" />
    {Array.from({ length: 9 }, (_, index) => <path key={index}
      d={`M24 ${28 + index * 10} h${12 + index * 2} l12 11 h19`} fill="none" stroke="#b4a06d" opacity=".22" />)}
    <rect x={memory ? 36 : 27} y="84" width={memory ? 72 : 88} height="21" rx="4" fill="#73808b" />
    <rect x={memory ? 41 : 32} y="90" width={memory ? 64 : 80} height="8" rx="2" fill="#12151a" />
    <rect x="103" y="94" width="22" height="18" rx="4" fill="#4b535e" />
    <path d="M122 44 Q157 47 177 72 M167 67 L177 72 L173 61"
      fill="none" stroke="#ffbc70" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    <g transform={`rotate(${travel * 61} 115 100)`}>
      <path d="M104 102 L105 55 L98 49 L98 35 H127 L132 45 L126 55 L124 104 Z"
        fill="url(#lever-material)" stroke="#c9d3d9" strokeWidth="1.3" />
      <path d="M105 41 H124 M106 46 H126 M111 55 V92" stroke="#626e77" strokeWidth="3" strokeLinecap="round" />
      <circle cx="115" cy="100" r="5" fill="#414c54" stroke="#a8b2b8" strokeWidth="1.2" />
    </g>
  </>
}

function Socket({ lever, plate, hasPlate, operating, hookClear }) {
  const lift = 1 - plate * .79
  const bow = lever * -73
  return <>
    <defs>
      <linearGradient id="socket-steel" x1="0" x2="0" y1="0" y2="1">
        <stop stopColor="#c7d1d8" /><stop offset=".45" stopColor="#7f8a95" /><stop offset="1" stopColor="#494f5c" />
      </linearGradient>
      <pattern id="socket-contacts" width="5" height="5" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="2" r=".75" fill="#cdae6c" />
      </pattern>
    </defs>
    <rect x="19" y="24" width="202" height="102" rx="10" fill="#26353a" stroke="#5c686e" />
    <rect x="68" y="43" width="88" height="69" rx="4" fill="#555e65" stroke="#9da8b1" />
    <rect x="78" y="51" width="68" height="52" rx="2" fill="#242a2e" />
    <rect x="79" y="52" width="66" height="50" fill="url(#socket-contacts)" />
    <path d="M85 97 h9 l-9-9z" fill="#ffbc70" />
    {hasPlate && <g transform={`translate(0 ${48 * (1 - lift)}) scale(1 ${lift})`}>
      <path d="M67 42 H158 V113 H67 Z M83 57 V97 H142 V57 Z" fillRule="evenodd" fill="url(#socket-steel)"
        stroke={operating === 'plate' ? '#ffbc70' : '#c9d2d9'} strokeWidth="1.8" />
    </g>}
    <rect x="163" y="51" width="15" height="16" rx="3" fill="#4e5963" />
    <path d="M173 113 h12 v-10" fill="none" stroke="#7b838f" strokeWidth="4" />
    <g transform={`rotate(${bow} 169 59)`}>
      <path d={`M169 59 V106 Q169 114 179 114 H${hookClear ? 195 : 187}`} fill="none" stroke={operating === 'lever' ? '#ffbc70' : '#aab8c2'}
        strokeWidth="5" strokeLinecap="round" />
      <circle cx="169" cy="59" r="3.8" fill="#262a2e" />
    </g>
    {operating === 'plate' && <path d="M53 99 V67 M47 74 L53 67 L59 74" fill="none" stroke="#ffbc70" strokeWidth="2.6" />}
    {operating === 'lever' && <path d="M193 111 h11 m-5-5 l5 5 l-5 5 M205 97 V78 m-5 5 l5-5 l5 5"
      fill="none" stroke="#ffbc70" strokeWidth="2" strokeLinecap="round" />}
  </>
}

export default function FastenerDetail({ target, partName, specs, active, state, blockers, detached, pick, change, close }) {
  const dialog = useRef(null)
  const gesture = useRef(null)
  const [transient, setTransient] = useState(null)
  const [hookClear, setHookClear] = useState(false)
  const spec = specs.find(({ id }) => id === active)
  const value = fastenerValue(state, target.key, spec.id)
  const wheel = spec.kind === 'screw'
  const lever = spec.kind === 'lever'
  const plate = spec.kind === 'plate'
  const gate = fastenerGate(state, target.key, spec.id)
  const reason = detached ? '请先装回零件，再操作固定件。'
    : blockers.length ? '请先移开挡住操作位置的零件。' : gate
  const locked = !!reason
  const shown = transient ?? value

  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])

  function point(event) {
    const bounds = event.currentTarget.getBoundingClientRect()
    return [(event.clientX - bounds.left) * 240 / bounds.width, (event.clientY - bounds.top) * 150 / bounds.height]
  }
  function down(event) {
    if (locked || event.button !== 0 || gesture.current) return
    const [horizontal, vertical] = point(event)
    if (wheel && Math.hypot(horizontal - 120, vertical - 75) < 14) return
    event.preventDefault()
    event.currentTarget.focus()
    event.currentTarget.setPointerCapture(event.pointerId)
    gesture.current = { id: event.pointerId, startX: horizontal, startY: vertical,
      angle: Math.atan2(vertical - 75, horizontal - 120), value, initial: value, cleared: false, caught: false }
  }
  function move(event) {
    const held = gesture.current
    if (!held || held.id !== event.pointerId) return
    const [horizontal, vertical] = point(event)
    if (wheel) {
      if (Math.hypot(horizontal - 120, vertical - 75) < 14) return
      const angle = Math.atan2(vertical - 75, horizontal - 120)
      const delta = Math.atan2(Math.sin(angle - held.angle), Math.cos(angle - held.angle))
      held.angle = angle
      if (Math.abs(delta) > Math.PI / 2) return
      held.value = limit(held.value - delta / fullTurn)
    } else if (lever) {
      const sideways = horizontal - held.startX
      const upright = vertical - held.startY
      if (!held.initial) {
        if (sideways >= 18 && Math.abs(upright) <= 20) held.cleared = true
        held.value = held.cleared ? limit(-upright / 48) : 0
      } else {
        if (upright >= 40) held.cleared = true
        held.caught = held.cleared && upright >= 34 && sideways <= -17
        held.value = Math.max(held.caught ? 0 : .06, 1 - limit(upright / 46))
      }
      setHookClear(held.cleared && !held.caught)
    } else if (plate) {
      held.value = limit(held.initial + (held.startY - vertical) / 58)
    } else {
      held.value = limit(held.initial + (horizontal - held.startX) / 61)
    }
    setTransient(held.value)
  }
  function finish(event, commit) {
    const held = gesture.current
    if (!held || held.id !== event.pointerId) return
    gesture.current = null
    setTransient(null)
    setHookClear(false)
    if (commit) change(spec.id, wheel ? (held.value > .985 ? 1 : held.value < .015 ? 0 : held.value)
      : lever ? (held.initial ? Number(!held.caught) : Number(held.value >= .83))
      : Number(held.value >= .5))
  }
  function keyDown(event) {
    if (locked || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return
    event.preventDefault()
    if (wheel) change(spec.id, limit(value + (event.key === 'ArrowLeft' ? .125 : -.125)))
    else change(spec.id, Number(event.key === 'ArrowRight'))
  }
  return <dialog ref={dialog} className="repair fastener-detail" aria-labelledby="fastener-title"
    onCancel={(event) => { event.preventDefault(); close() }}>
    <button className="repair-close" aria-label="关闭固定件特写" onClick={close}><X size={18} /></button>
    <small>{partName} · 固定件操作</small>
    <h2 id="fastener-title">{spec.label}</h2>
    {specs.length > 1 && <div className="fastener-tabs" aria-label="选择固定件">
      {specs.map((item) => {
        const position = fastenerValue(state, target.key, item.id)
        const label = fastenerStateLabel(item, position)
        return <button key={item.id} aria-label={item.label} aria-pressed={item.id === spec.id}
          title={label} onClick={() => { gesture.current = null; setTransient(null); setHookClear(false); pick(item.id) }}>
          <span className="fastener-tab-state" data-open={position === 1} aria-hidden="true">
            {position === 1 ? '✓' : position > 0 ? '◐' : '○'}
          </span>{item.label}
        </button>
      })}
    </div>}
    <div className="fastener-grip" data-kind={spec.kind} data-fastener={spec.id}
      role="slider" tabIndex={0} aria-label={`操作${spec.label}`} aria-valuemin={0} aria-valuemax={100}
      aria-valuenow={Math.round(shown * 100)} aria-valuetext={fastenerStateLabel(spec, value)}
      aria-disabled={locked} aria-describedby="fastener-help" onKeyDown={keyDown}
      onPointerDown={down} onPointerMove={move} onPointerUp={(event) => finish(event, true)}
      onPointerCancel={(event) => finish(event, false)} onLostPointerCapture={(event) => finish(event, false)}>
      <svg viewBox="0 0 240 150" aria-hidden="true">
        {wheel ? <Screw travel={shown} /> : (lever || plate)
          ? <Socket lever={lever ? shown : fastenerValue(state, target.key, 'cpuLever')}
            plate={plate ? shown : fastenerValue(state, target.key, 'cpuPlate')}
            hasPlate={specs.some(({ id }) => id === 'cpuPlate')} operating={spec.kind} hookClear={hookClear} />
          : <Latch travel={shown} memory={target.type === 'Memory'} />}
      </svg>
    </div>
    <p id="fastener-help">{wheel ? '按住螺丝边缘，逆时针绕一圈松开，顺时针转回拧紧。也可用左右方向键转动。'
      : lever ? '先向右拨离卡钩，再向上抬起。锁回时先向下压，再向左拨回卡钩。也可用左右方向键。'
      : plate ? '按住压板向上拖开，装回处理器后向下推合。也可用左右方向键。'
      : '按住卡扣往右拖开，向左推回闭合。也可用左右方向键。'}</p>
    <p role="status">{lever && hookClear ? (value ? '拉杆已压下，向左拨回卡钩。' : '已拨离卡钩，向上抬起拉杆。')
      : fastenerStateLabel(spec, value)}{wheel ? ` · 松开进度 ${Math.round(shown * 100)}%` : ''}</p>
    {reason && <p className="fastener-order">{reason}</p>}
    <div className="repair-actions"><button className="hot" onClick={close}>返回拆装</button></div>
  </dialog>
}
