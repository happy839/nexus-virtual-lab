import envelopes from './assembly-envelopes.json' with { type: 'json' }

const airGap = 0.028

export function memoryShape(item) {
  const high = item.compatible.speed >= 6000
  const plain = /value|普条|裸条|crucial|^英睿达|^三星/i.test(item.name) && !/RGB|灯/i.test(item.name)
  const tall = /Trident|RGB|炫光/i.test(item.name)
  const body = plain ? 0.302 : tall ? 0.489 : high ? 0.426 : 0.348
  const measured = envelopes.bounds[item.id]
  return { high, plain, body, height: measured ? measured[1][2] : body + (plain ? 0 : 0.012),
    halfWidth: measured ? measured[1][0] : plain ? .023 : .041 }
}

export function memoryMounts(layout, slots) {
  const lanes = layout.n === 2 ? slots.slice(0, 2).map((_, index) => index) : slots.filter((index) => index < layout.n)
  const depth = layout.detailed && layout.crop ? .071 : .091
  return lanes.map((lane) => layout.at(
    layout.ramSeats?.[lane] ?? [layout.ram[0] + (layout.pitch ?? .135) * lane, layout.ram[1]],
    depth,
  ))
}

export function airCoolerMount(layout, rig, cooler, memory, maxHeightMm) {
  const { height, layout: profile, finCount } = rig.Cooler
  const id = cooler.id
  const low = profile === 'lowprofile' || id === 'cool-se9-xt'
  const passive = id.includes('passive')
  const dual = !low && !passive && (profile === 'dual-tower' || id.includes('ak620')) && !/r4000|6pipe/.test(id)
  const depth = dual ? .329 : low ? .787 : .558
  const span = low ? .817 : Math.min(1.095, height * .695)
  const fanSize = low ? .85 : Math.min(span, height - .184)
  const top = low ? height - fanSize * .16 : height - .042
  const bottom = low ? .087 : Math.min(.381, height * .25)
  const center = layout.at(layout.cpu, layout.heatSeat)
  const ram = memory && memoryShape(memory)
  const sticks = ram ? memoryMounts(layout, rig.Memory.slots).map(([horizontal, vertical, side]) => ({
    x: horizontal - center[0], y: vertical - center[1], z: side - center[2] + ram.height,
    halfX: ram.halfWidth,
  })) : []
  function highestStick(left, right, halfSpan) {
    return Math.max(-Infinity, ...sticks
      .filter((stick) => stick.x + stick.halfX > left - airGap && stick.x - stick.halfX < right + airGap &&
        Math.abs(stick.y) < .667 + halfSpan + airGap)
      .map((stick) => stick.z))
  }
  let issue = ''
  const blocks = (dual ? [-.272, .216] : [0]).map((offset) => {
    const fanX = low ? 0 : offset + depth / 2 + .009
    const fanClearance = low ? -Infinity : highestStick(fanX - .006 * fanSize, fanX + .153 * fanSize, fanSize / 2)
    const fanLift = passive || low ? 0 : Math.max(0, fanClearance + airGap - (top - fanSize))
    if (highestStick(offset - depth / 2, offset + depth / 2, span / 2) > bottom - airGap) {
      issue = '此工作台模型的散热鳍片与已装内存重叠。请改用较窄散热器或较矮内存。'
    } else if (maxHeightMm && fanLift > 0 && (top + fanLift) * 100 > maxHeightMm) {
      issue = '让开内存后，前风扇会超过这个机箱的散热器限高。请改用较矮内存或其他散热器。'
    }
    return { offset, fanX, fanLift }
  })
  return { center, blocks, passive, low, depth, span, fanSize, top, bottom, finCount, issue }
}

export function roofMount(radiator, dimensions, front = Infinity) {
  const [depth = 442, , roof = 454] = dimensions ?? []
  const right = Math.min(depth / 100 - 2.18 - .57, front - .08)
  const left = -1.91
  const length = radiator.length + .26
  const center = [right - length / 2, roof / 100 - .245, .19]
  return { center, right, length, fits: right - length >= left }
}

export function pumpFittings(layout, rig, memory) {
  const center = layout.at(layout.cpu, layout.heatSeat)
  const nearest = memory ? Math.min(...memoryMounts(layout, rig.Memory.slots)
    .map(([horizontal]) => horizontal - center[0] - memoryShape(memory).halfWidth)) : Infinity
  const frontExit = nearest < .48
  return {
    frontExit,
    fittings: [-.096, .096].map((offset) => ({
      offset,
      socket: frontExit ? [.24, offset, .437] : [.285, offset, .284],
      size: frontExit ? [.105, .103, .12] : [.137, .099, .099],
      start: frontExit ? [.24, offset, .50] : [.349, offset, .284],
      bend: frontExit ? [.315, offset, .61] : [.415, offset, .51],
    })),
  }
}
