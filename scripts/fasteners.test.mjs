import assert from 'node:assert/strict'
import test from 'node:test'
import { m2Travel, serviceItems } from '../src/studio/disassembly.js'
import { fastenerValue, fullyReleased, moveSecuredPart, needsFastening, partFasteners, updateFastener } from '../src/studio/fasteners.js'

const board = 'mb-b760m-a-ddr5'
const items = serviceItems({ Motherboard: board, GPU: 'card', Memory: 'kit' },
  (id) => id && { id, name: id, compatible: id === 'kit' ? { modules: 2 } : {} })
const step = (state, key, id, value, options) => updateFastener(state, key, board, id, value, options)

test('the GPU requires a fully loosened bracket screw and an open PCIe latch', () => {
  const start = {}
  assert.equal(step(start, 'GPU', 'gpuLatch', 1), start)
  const partly = step(start, 'GPU', 'gpuScrew', .55)
  assert.equal(step(partly, 'GPU', 'gpuLatch', 1), partly)
  assert.deepEqual(moveSecuredPart(items, [], 'GPU', partly, board), [])
  const loose = step(partly, 'GPU', 'gpuScrew', 1)
  assert.equal(fullyReleased(loose, 'GPU', board), false)
  assert.deepEqual(moveSecuredPart(items, [], 'GPU', loose, board), [])
  const free = step(loose, 'GPU', 'gpuLatch', 1)
  assert.deepEqual(moveSecuredPart(items, [], 'GPU', free, board), ['GPU'])
  assert.equal(step(free, 'GPU', 'gpuLatch', 0, { detached: true }), free)
  assert.deepEqual(moveSecuredPart(items, ['GPU'], 'GPU', free, board), [])
  assert.equal(needsFastening(free, 'GPU', board), true)
  assert.equal(step(free, 'GPU', 'gpuScrew', 0), free)
  const latched = step(free, 'GPU', 'gpuLatch', 0)
  assert.equal(needsFastening(latched, 'GPU', board), true)
  assert.equal(needsFastening(step(latched, 'GPU', 'gpuScrew', 0), 'GPU', board), false)
})

test('DIMM catches are independent and follow one-sided or two-sided training models', () => {
  assert.equal(partFasteners('Memory:0', board).length, 2)
  assert.deepEqual(partFasteners('Memory:0', 'mb-a620m-k').map(({ id }) => id), ['ramBottom'])
  const partial = step({}, 'Memory:0', 'ramTop', 1)
  assert.equal(fullyReleased(partial, 'Memory:0', board), false)
  const open = step(partial, 'Memory:0', 'ramBottom', 1)
  assert.equal(fullyReleased(open, 'Memory:0', board), true)
  assert.equal(fastenerValue(open, 'Memory:1', 'ramTop'), 0)
  assert.equal(step(open, 'Memory:1', 'ramTop', 1, { obstructed: true }), open)
  assert.deepEqual(moveSecuredPart(items, [], 'Memory:0', open, board), ['Memory:0'])
})

test('CPU socket remains blocked before the lever and load plate are open, and again until refastened', () => {
  const cpu = { key: 'CPU', type: 'CPU', socket: 'LGA1700', access: [] }
  const cooler = { key: 'Cooler', type: 'Cooler', access: [], modelId: 'cool-ak400' }
  const parts = [cpu, cooler]
  const empty = {}
  const openPlate = (state, value) => step(state, 'CPU', 'cpuPlate', value, { part: cpu })
  const lever = (state, value) => step(state, 'CPU', 'cpuLever', value, { part: cpu })
  assert.equal(openPlate(empty, 1), empty)
  const up = lever(empty, 1)
  assert.deepEqual(moveSecuredPart(parts, ['Cooler'], 'CPU', up, board), ['Cooler'])
  const released = openPlate(up, 1)
  assert.deepEqual(moveSecuredPart(parts, [], 'CPU', released, board), [])
  assert.deepEqual(moveSecuredPart(parts, ['Cooler'], 'CPU', released, board), ['Cooler', 'CPU'])
  assert.equal(lever(released, 0), released)
  const screwsOpen = { ...released, Cooler: { coolerLeft: 1, coolerRight: 1 } }
  assert.deepEqual(moveSecuredPart(parts, ['Cooler'], 'Cooler', screwsOpen, board), ['Cooler'])
  const seated = lever(openPlate(screwsOpen, 0), 0)
  assert.deepEqual(moveSecuredPart(parts, ['Cooler'], 'Cooler', seated, board), [])
  assert.equal(partFasteners('CPU', 'mb-a520m', { socket: 'AM4' }).length, 1)
})

test('M.2 needs its mounting screw and tilts around either side before sliding out', () => {
  const drive = { key: 'SSD', type: 'SSD', boardDrive: true, access: [] }
  assert.equal(partFasteners('SSD', board, { boardDrive: false }).length, 0)
  const loose = step({}, 'SSD', 'driveScrew', .5, { part: drive })
  assert.deepEqual(moveSecuredPart([drive], [], 'SSD', loose, board), [])
  const free = step(loose, 'SSD', 'driveScrew', 1, { part: drive })
  assert.deepEqual(moveSecuredPart([drive], [], 'SSD', free, board), ['SSD'])
  for (const side of [1, -1]) {
    const dock = [2.9, 0, 2.2]
    const tilted = m2Travel(.18, dock, side)
    assert.ok(tilted.angle * side > .3)
    assert.equal(Math.abs(tilted.x), 0)
    assert.ok(m2Travel(.4, dock, side).x * side < -.1)
    assert.equal(m2Travel(1, dock, side).x, dock[0])
    assert.equal(Math.abs(m2Travel(0, dock, side).angle), 0)
  }
})
