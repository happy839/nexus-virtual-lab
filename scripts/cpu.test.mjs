import test from 'node:test'
import assert from 'node:assert/strict'
import { cpuStep, startCpu, socket } from '../src/components/lab/cpu.js'
const run = (...steps) =>
  steps.reduce((s, a) => cpuStep(s, typeof a === 'string' ? { type: a } : a), startCpu)
const drop = { type: 'drop', ...socket }
test('压板关闭、未拿起、落点偏移、方向错误均不能安装', () => {
  assert.equal(run('pick', drop, 'lock').phase, 'closed')
  assert.equal(run('open', drop).phase, 'open')
  for (const direction of [[], ['rotate', 'rotate'], ['rotate', 'rotate', 'rotate']]) {
    assert.equal(run('open', 'pick', ...direction, drop, 'lock').phase, 'held')
  }
  for (const x of [undefined, NaN, socket.x + 0.04]) {
    assert.equal(run('open', 'pick', 'rotate', { ...drop, x }, 'lock').phase, 'held')
  }
})
test('放入后才可锁定，重复操作不改变结果', () => {
  const installed = run('open', 'pick', 'rotate', drop)
  assert.equal(installed.phase, 'placed')
  const done = cpuStep(installed, { type: 'lock' })
  assert.equal(done.phase, 'locked')
  assert.equal(cpuStep(done, { type: 'pick' }), done)
  assert.equal(cpuStep(done, { type: 'reset' }), startCpu)
})
