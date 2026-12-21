export const socket = { x: 1.25 - 0.54 * 0.11, z: 3.405 - 0.42 * 0.11 }
export const startCpu = { phase: 'closed', angle: 3, message: '先解锁金属拉杆，抬起插座压板。' }
export function cpuStep(state, action) {
  const { phase, angle } = state
  if (action.type === 'reset') return startCpu
  if (phase === 'locked') return state
  const hint = (message) => ({ ...state, message })
  if (phase === 'closed')
    return action.type === 'open'
      ? { ...state, phase: 'open', message: '拿起右侧处理器，对照芯片与插座上的金色三角。' }
      : hint('压板还没有打开，请先解锁。')
  if (phase === 'placed')
    return action.type === 'lock'
      ? { ...state, phase: 'locked', message: '处理器已固定。继续安装内存。' }
      : hint('已放入插座，合上压板后锁紧拉杆。')
  if (action.type === 'pick')
    return { ...state, phase: 'held', message: '旋转处理器，使金色三角同向，再放入插座。' }
  if (phase !== 'held') return hint('请先拿起右侧的处理器。')
  if (action.type === 'rotate')
    return { ...state, angle: (angle + 1) % 4, message: '对照两个金色三角，点击插座或拖入处理器。' }
  if (action.type === 'drop') {
    if (!(Math.abs(action.x - socket.x) < 0.031 && Math.abs(action.z - socket.z) < 0.031))
      return hint('位置不对。请对准主板左侧的方形插座。')
    if (angle !== 0) return hint('金色三角未对齐，不能压入。旋转后再试。')
    return { ...state, phase: 'placed', message: '已对齐并放入。请合上压板，锁紧拉杆。' }
  }
  return state
}
