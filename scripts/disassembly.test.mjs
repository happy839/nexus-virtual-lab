import test from 'node:test'
import assert from 'node:assert/strict'
import { moveServicePart, serviceBlockers, serviceItems } from '../src/studio/disassembly.js'

const installed = {
  Case: 'case', Motherboard: 'board', CPU: 'cpu', Cooler: 'fan',
  GPU: 'graphics', Memory: 'kit', SSD: 'nvme', PSU: 'power', HDD: 'disk',
}
const lookup = (id) => id && ({
  name: id, compatible: id === 'kit' ? { modules: 2 } : id === 'nvme' ? { interface: 'M.2 NVMe' } : {},
})
const items = serviceItems(installed, lookup)
const byKey = (key) => items.find((item) => item.key === key)

test('the two memory sticks can be removed and refitted independently', () => {
  const blank = []
  const first = moveServicePart(items, blank, 'Memory:0')
  assert.deepEqual(first, ['Memory:0'])
  assert.deepEqual(blank, [])
  const both = moveServicePart(items, first, 'Memory:1')
  assert.deepEqual(both, ['Memory:0', 'Memory:1'])
  assert.deepEqual(moveServicePart(items, both, 'Memory:0'), ['Memory:1'])
  assert.equal(moveServicePart(items, blank, 'invalid'), blank)
})

test('blockers protect the CPU, motherboard and case without removing other parts', () => {
  const blank = []
  assert.deepEqual(serviceBlockers(items, blank, byKey('CPU')).map((item) => item.key), ['Cooler'])
  assert.equal(moveServicePart(items, blank, 'CPU'), blank)
  const lifted = ['GPU', 'Cooler', 'Memory:0', 'Memory:1', 'CPU']
  assert.deepEqual(serviceBlockers(items, lifted, byKey('Motherboard')).map((item) => item.key), ['SSD'])
  assert.equal(moveServicePart(items, lifted, 'Motherboard'), lifted)
  const allExceptCase = items.filter((item) => item.key !== 'Case').map((item) => item.key)
  const all = moveServicePart(items, allExceptCase, 'Case')
  assert.equal(all.length, items.length)
  assert.equal(moveServicePart(items, all, 'Motherboard'), all)
  assert.equal(moveServicePart(items, allExceptCase, 'CPU'), allExceptCase)
  const boardRestored = moveServicePart(items, allExceptCase, 'Motherboard')
  assert.ok(!boardRestored.includes('Motherboard'))
  assert.ok(!moveServicePart(items, boardRestored, 'CPU').includes('CPU'))
})

test('SATA storage can stay in the chassis while the motherboard is removed', () => {
  const sataItems = serviceItems({ Case: 'case', Motherboard: 'board', SSD: 'sata' }, lookup)
  const board = sataItems.find((item) => item.key === 'Motherboard')
  assert.deepEqual(serviceBlockers(sataItems, [], board), [])
  assert.equal(sataItems.find((item) => item.key === 'SSD').benchView, true)
})

test('a part blocking the extraction path must be removed in either direction', () => {
  const obstructed = serviceItems(installed, lookup, { 'Memory:0': ['Cooler'] })
  const target = obstructed.find((item) => item.key === 'Memory:0')
  for (const removed of [[], ['Memory:0']]) {
    assert.deepEqual(serviceBlockers(obstructed, removed, target).map(({ key, action }) => [key, action]), [
      ['Cooler', '拆下'],
    ])
    assert.equal(moveServicePart(obstructed, removed, target.key), removed)
  }
  assert.deepEqual(moveServicePart(obstructed, ['Cooler'], target.key), ['Cooler', 'Memory:0'])
  assert.deepEqual(moveServicePart(obstructed, ['Cooler', 'Memory:0'], target.key), ['Cooler'])
})
