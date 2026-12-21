export const slotX = (i) => 1.25 + 0.11 * (0.5 + i * 0.135)
export const slotZ = 3.405 - 0.11 * 0.42
export const slots = ['A1', 'A2', 'B1', 'B2']
export const initial = {
  held: null,
  clips: 0,
  flipped: false,
  phase: 'pick',
  message: '选择一条与主板匹配的内存。可点击或拖动。',
}

export function advance(state, action) {
  if (action.type === 'reset') return initial
  if (state.phase === 'done') return state
  if (action.type === 'clip') {
    if (![1, 2].includes(action.side) || state.phase === 'ready') return state
    const clips = state.clips | action.side
    return {
      ...state,
      clips,
      message: clips === 3 ? '卡扣已打开，请将内存对准 A2。' : '另一端的卡扣也需要打开。',
    }
  }
  if (action.type === 'pick')
    return {
      ...initial,
      clips: state.clips,
      held: action.id,
      phase: 'align',
      message: '已拿起 DDR' + action.id + '。对照金色缺口，选择 A2 槽。',
    }
  if (state.held === null) return { ...state, message: '请先拿起右侧的一条内存。' }
  if (action.type === 'turn')
    return { ...state, phase: 'align', flipped: !state.flipped, message: '已调转方向，请重新对准槽位。' }
  if (action.type === 'press' && state.phase === 'ready')
    return { ...state, phase: 'done', clips: 0, message: '安装完成 · DDR5 已就位，A2 两端卡扣已合拢。' }
  if (action.type !== 'drop') return state
  const reject = (message) => ({ ...state, phase: 'align', message })
  const index = slots.findIndex((_, i) => Math.abs(action.x - slotX(i)) < 0.0073)
  if (!Number.isFinite(action.z) || index < 0 || Math.abs(action.z - slotZ) > 0.074)
    return reject('没有对准内存槽。请在 A2 的两端卡扣之间放下。')
  if (state.held !== 5) return reject('这块主板使用 DDR5。请换一条匹配的内存。')
  if (index !== 1) return reject('当前是 ' + slots[index] + '。本练习指定从左数第二个槽 A2。')
  if (!state.flipped) return reject('缺口和定位键相反。调转 180° 后重新放入。')
  if (state.clips !== 3) return reject('先打开 A2 两端的卡扣，再将内存放入。')
  return { ...state, phase: 'ready', message: '缺口已对齐。请同时按压两端，合上卡扣。' }
}
