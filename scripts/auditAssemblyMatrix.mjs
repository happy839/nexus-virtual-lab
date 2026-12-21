import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const address = process.argv[2] || 'http://127.0.0.1:5189/'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  await page.goto(address)
  const report = await page.evaluate(async () => {
    const [catalog, assembly, collision, silhouette] = await Promise.all([
      '/src/data/hardwareCatalog.js', '/src/studio/assemblyLayout.js', '/src/studio/assemblyCollision.js',
      '/src/components/pc/silhouette.js',
    ].map((moduleUrl) => import(moduleUrl)))
    const { hardwareLibraries, hardwareIndex } = catalog
    const { assemblyLayout, assemblyPlacement, coolingPlacement } = assembly
    const { adjacentPartIssue, graphicsPlacement, coolerVolumes, memoryVolumes, graphicsIntersects } = collision
    const inventory = Object.groupBy(hardwareLibraries.pc, (item) => item.type)
    const scopes = ['Case', 'Motherboard', 'GPU', 'Cooler', 'Memory']
    const catalogCounts = Object.fromEntries(scopes.map((type) => [type, inventory[type].length]))
    const representative = { AM4: 'cpu-r5-5600', AM5: 'cpu-r7-7800x3d', LGA1700: 'cpu-i7-14700k', LGA1851: 'cpu-u5-245k' }
    const profileIndex = Object.fromEntries(scopes.map((type) => [type, new Map(inventory[type]
      .map((item) => [item.id, silhouette.resolveProfile(type, item)]))]))
    const count = { caseBoard: 0, gpuTriples: 0, coolerQuads: 0, combinations: 0, passed: 0, compact: 0, compactPassed: 0, shiftedCooling: 0 }
    const denied = {}
    const examples = {}
    const boundary = {}
    const rerun = []
    const shifted = []
    const fitKey = (placement) => placement.issue?.includes('鳍片') ? 'FINS_DIMM'
      : placement.issue?.includes('前风扇') ? 'FAN_HEIGHT'
      : placement.issue?.includes('冷排') ? 'ROOF_RADIATOR' : 'COOLER_HEIGHT'
    const sample = (code, ids, note, tight) => {
      const samples = examples[code] ??= []
      if (samples.length < 3 || (tight && !samples.some((item) => item.compact))) samples.push({ ids, note, compact: tight })
    }
    for (const chassis of inventory.Case) {
      const dimensions = chassis.compatible.dimensions
      if (!dimensions) throw Error(`Missing model dimensions for ${chassis.id}`)
      const tight = (dimensions[0] <= 430 && dimensions[1] <= 215) || /紧凑|迷你/.test(chassis.compatible.caseSize)
      for (const motherboard of inventory.Motherboard) {
        const { socket, memoryType, memorySlots, formFactor } = motherboard.compatible
        if (!chassis.compatible.formFactor.includes(formFactor)) continue
        const cpu = hardwareIndex.pc.get(representative[socket]) ??
          inventory.CPU.find((part) => part.compatible.socket === socket)
        if (cpu?.compatible.socket !== socket) throw Error(`No matching CPU for ${motherboard.id}`)
        count.caseBoard++
        const psu = chassis.compatible.psuStandard?.includes('ATX') ? 'psu-750-gold' : 'psu-750-sfx'
        const base = { Case: chassis.id, Motherboard: motherboard.id, CPU: cpu.id, PSU: psu }
        const rig = { Case: profileIndex.Case.get(chassis.id), Motherboard: profileIndex.Motherboard.get(motherboard.id),
          GPU: profileIndex.GPU.get(inventory.GPU[0].id) }
        const layout = assemblyLayout(base, rig, dimensions)
        const gpus = inventory.GPU.filter((gpu) => gpu.compatible.length <= chassis.compatible.maxGpuLength).map((gpu) => {
          count.gpuTriples++
          const selection = { ...base, GPU: gpu.id }
          const gpuRig = { ...rig, GPU: profileIndex.GPU.get(gpu.id) }
          const board = assemblyLayout(selection, gpuRig, dimensions)
          const placement = graphicsPlacement(selection, chassis, gpu, gpuRig, board)
          if (placement.issue) sample(placement.code, selection, placement.issue, tight)
          return { gpu, placement }
        })
        const kits = inventory.Memory.filter((kit) => kit.compatible.memoryType === memoryType && kit.compatible.modules <= memorySlots)
        const coolers = inventory.Cooler.filter((cooler) => cooler.compatible.socket.includes(socket))
        for (const memory of kits) {
          const withMemory = { ...rig, Memory: profileIndex.Memory.get(memory.id) }
          const ram = memoryVolumes(layout, withMemory, memory)
          const coolingOptions = coolers.map((cooler) => {
            count.coolerQuads++
            const selection = { ...base, Cooler: cooler.id, Memory: memory.id }
            const coolerRig = { ...withMemory, Cooler: profileIndex.Cooler.get(cooler.id) }
            const placement = coolingPlacement(selection, hardwareIndex.pc, coolerRig, layout)
            const volumes = coolerVolumes(layout, cooler, placement)
            const adjacent = adjacentPartIssue(undefined, volumes, ram, !!placement.radiator)
            const code = placement.issue ? fitKey(placement) : adjacent.code
            if (!code && placement.roof?.sideShift) {
              count.shiftedCooling++
              if (shifted.length < 3 || (tight && !shifted.some((entry) => entry.compact))) shifted.push({
                ids: selection, shiftMm: Math.round(placement.roof.sideShift * 1000) / 10, compact: tight,
              })
            }
            return { cooler, volumes, code, reason: placement.issue || adjacent.issue }
          })
          count.combinations += gpus.length * coolingOptions.length
          if (tight) count.compact += gpus.length * coolingOptions.length
          for (const { gpu, placement } of gpus) {
            if (placement.issue) {
              denied[placement.code] = (denied[placement.code] ?? 0) + coolingOptions.length
              continue
            }
            const dimm = ram.some((stick) => graphicsIntersects(placement, stick))
            for (const option of coolingOptions) {
              const code = option.code || (dimm ? 'GPU_DIMM' : option.volumes.some((volume) => graphicsIntersects(placement, volume)) ? 'GPU_COOLER' : '')
              if (code) {
                denied[code] = (denied[code] ?? 0) + 1
                sample(code, { ...base, GPU: gpu.id, Memory: memory.id, Cooler: option.cooler.id }, option.reason, tight)
              } else {
                count.passed++
                if (tight) {
                  count.compactPassed++
                  const key = chassis.id
                  if (!boundary[key] || placement.frontGap < boundary[key].frontGap) {
                    boundary[key] = {
                      ids: { ...base, GPU: gpu.id, Memory: memory.id, Cooler: option.cooler.id },
                      frontGap: placement.frontGap,
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
    for (const { ids } of Object.values(boundary)) rerun.push({ ids, result: assemblyPlacement(ids, hardwareIndex.pc).issue || '' })
    for (const [code, samples] of Object.entries(examples)) {
      for (const item of samples) {
        item.result = assemblyPlacement(item.ids, hardwareIndex.pc).issue || ''
        if (!item.result) throw Error(`Audit and workbench disagree for ${code} ${JSON.stringify(item.ids)}`)
      }
    }
    return { catalogCounts, count, denied, examples, boundary, rerun, shifted }
  })

  assert.ok(report.count.combinations > 0)
  assert.equal(report.count.passed + Object.values(report.denied).reduce((sum, amount) => sum + amount, 0), report.count.combinations)
  assert.ok(report.rerun.every(({ result }) => result === ''), 'A passing boundary sample was rejected by the workbench.')
  await mkdir('.codex-qa/assembly-matrix', { recursive: true })
  await writeFile('.codex-qa/assembly-matrix/report.json', JSON.stringify(report, null, 2) + '\n')
  console.log(JSON.stringify({ catalog: report.catalogCounts, checks: report.count, denied: report.denied }, null, 2))
} finally {
  await browser.close()
}
