import assert from 'node:assert/strict'
import test from 'node:test'
import { airCoolerMount, memoryMounts, pumpFittings, roofMount } from '../src/studio/mountClearance.js'
import { graphicsIntersects, graphicsPlacement, overlaps, radiatorRamOffset } from '../src/studio/assemblyCollision.js'
import envelopes from '../src/studio/assembly-envelopes.json' with { type: 'json' }

const makeLayout = (slotX, lanes = 2) => ({
  n: lanes, ramSeats: Array.from({ length: lanes }, (_, index) => [slotX + .105 * index, 0]),
  at: ([horizontal, vertical], depth) => [horizontal, vertical, depth],
  cpu: [0, 0], heatSeat: .129, detailed: true, crop: true,
})
const rig = { Memory: { slots: [1, 3] }, Cooler: { height: 1.38, layout: 'dual-tower', finCount: 36 } }
const cooler = { id: 'cool-pa120' }
const tall = { id: 'ram-tall', name: 'DDR5 Trident', compatible: { speed: 6400 } }

test('two-slot boards use their actual seats, including a one-stick kit', () => {
  const layout = makeLayout(.47)
  assert.deepEqual(memoryMounts(layout, [1]), [[.47, 0, .071]])
  assert.deepEqual(memoryMounts(layout, rig.Memory.slots), [[.47, 0, .071], [.575, 0, .071]])
})

test('front fan lifts only over a nearby occupied DIMM', () => {
  const layout = makeLayout(.47)
  const near = airCoolerMount(layout, rig, cooler, tall, 170)
  assert.equal(near.issue, '')
  assert.equal(near.blocks[0].fanLift, 0)
  assert.ok(near.blocks[1].fanLift > 0)
  assert.equal(airCoolerMount(makeLayout(.64), rig, cooler, tall, 170).blocks[1].fanLift, 0)
  assert.match(airCoolerMount({ ...layout, heatSeat: .072 }, rig, cooler, tall, 138).issue, /限高/)
  assert.match(airCoolerMount(makeLayout(.35), rig, cooler, tall, 170).issue, /鳍片/)
})

test('radiator rail accounts for both end tanks', () => {
  const compact = [424, 210, 475]
  assert.equal(roofMount({ length: 2.4 }, compact).fits, true)
  assert.equal(roofMount({ length: 3.6 }, compact).fits, false)
  assert.equal(roofMount({ length: 3.6 }, [503, 240, 509]).fits, true)
})

test('the AIO hoses leave the front of the pump when the DIMM blocks a side exit', () => {
  const near = pumpFittings(makeLayout(.46), rig, tall)
  assert.equal(near.frontExit, true)
  assert.ok(near.fittings.every(({ start, bend }) => bend[2] > start[2] && bend[0] < .46))
  assert.equal(pumpFittings(makeLayout(.65), rig, tall).frontExit, false)
})

test('a radiator only shifts as far as the open side of the case allows', () => {
  const radiator = { length: 2.4, fanSize: 1.2 }
  const roof = roofMount(radiator, [432, 215, 393], 1.62)
  const fan = [[-.29, 3.35, -.39], [.85, 3.62, .77]]
  const dimm = [[-.21, 2.58, -.82], [-.13, 3.52, -.29]]
  const room = radiatorRamOffset(roof, [fan], [dimm], radiator, 215)
  assert.ok(room.sideShift > 0.05)
  const shifted = fan.map(([horizontal, vertical, depth]) => [horizontal, vertical, depth + room.sideShift])
  assert.equal(overlaps(shifted, dimm), false)
  assert.equal(radiatorRamOffset(roof, [fan], [dimm], radiator, 185), roof)
})

test('the RTX 4080 SUPER backplate grid preserves a clear DIMM space missed by the overall box', () => {
  const id = 'gpu-rtx4080s-16g'
  const center = [-.432, 2.36936, -.128]
  const chassis = { id: 'case-fd-meshify-2-compact', compatible: { dimensions: [424, 210, 475] } }
  const rig = { GPU: { length: 3.36, depth: 1.22, thickness: .635, fanCount: 3, connectorCount: 2 } }
  const gpu = graphicsPlacement({}, chassis, { id }, rig, { gpuCenter: center })
  const ram = [[-.47156, 2.75977, -.857], [-.38956, 4.09377, -.497]]
  assert.equal(gpu.top, envelopes.graphicsTop[id])
  assert.equal(overlaps(gpu.volume, ram), true)
  assert.equal(graphicsIntersects(gpu, ram), false)
  assert.equal(graphicsIntersects(gpu, [[-.5, 2.37, -.22], [-.4, 2.41, -.18]]), true)
})
