import assert from 'node:assert/strict'
import test from 'node:test'
import { advance, initial, slotX, slotZ } from '../src/components/lab/memory.js'

const pick = (id) => ({ type: 'pick', id })
const turn = { type: 'turn' }
const press = { type: 'press' }
const drop = (i, z = slotZ) => ({ type: 'drop', x: slotX(i), z })
const unlock = [
  { type: 'clip', side: 1 },
  { type: 'clip', side: 2 },
]
const run = (...actions) => [...unlock, ...actions].reduce(advance, initial)
test('单侧卡扣打开仍不能压入', () => {
  for (const clips of [[], [unlock[0]], [unlock[1]], [unlock[1], unlock[1]]]) {
    const result = [pick(5), turn, ...clips, drop(1), press].reduce(advance, initial)
    assert.equal(result.phase, 'align')
  }
})

test('不能跳过选取、匹配、方向或位置判断', () => {
  for (const actions of [
    [],
    [drop(1)],
    [pick(5)],
    [pick(4), turn, drop(1)],
    [pick(5), drop(1)],
    [pick(5), turn, turn, drop(1)],
    [pick(5), turn, drop(1, slotZ + 0.08)],
    ...[0, 2, 3, 9].map((i) => [pick(5), turn, drop(i)]),
  ])
    assert.notEqual(run(...actions, press).phase, 'done')
})
test('对准后更换、调转或移出必须重新验证', () => {
  const ready = run(pick(5), turn, drop(1))
  assert.equal(ready.phase, 'ready')
  for (const action of [turn, pick(4), drop(0), drop(1, 0)])
    assert.notEqual(advance(advance(ready, action), press).phase, 'done')
})
test('安装完成后重复操作不改变结果，重置允许再次练习', () => {
  const done = run(pick(5), turn, drop(1), press)
  assert.equal(done.phase, 'done')
  for (const action of [press, turn, pick(4), drop(0)]) assert.equal(advance(done, action), done)
  assert.equal(advance(done, { type: 'reset' }), initial)
})
