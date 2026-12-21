import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { Group, Raycaster, Texture, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { boardCableRoute, boardTrayPort, cablePort, gpuCableRoute, gpuSocket, wireRadius } from '../src/studio/gpuCable.js'
import casePlan from '../blender/x870/all_cases_plan.json' with { type: 'json' }
import hardware from '../src/data/hardware/pc-hardware.json' with { type: 'json' }

const source = readFileSync(new URL('../src/studio/BlenderParts.jsx', import.meta.url), 'utf8')
const assetBlock = source.match(/export const caseAssets = \{([^}]+)\}/)[1]
const assets = Array.from(assetBlock.matchAll(/'([^']+)': '([^']+)'/g), ([, id, file]) => [id, file])

test('every catalog case has a real opening with solid deck around it', async () => {
  assert.equal(assets.length, 51)
  const loader = new GLTFLoader()
  loader.register(() => ({ name: 'geometry-only', loadTexture: () => Promise.resolve(new Texture()) }))
  for (const [id, file] of assets) {
    const model = readFileSync(new URL(`../public/models/x870/${file}.glb`, import.meta.url))
    const gltf = await loader.parseAsync(model.buffer.slice(model.byteOffset, model.byteOffset + model.byteLength), '')
    const root = new Group()
    root.rotation.x = Math.PI / 2
    root.scale.setScalar(10)
    root.add(gltf.scene)
    root.updateMatrixWorld(true)
    const port = cablePort(id)
    const hit = (offsetX, offsetZ) => new Raycaster(
      new Vector3(port.x + offsetX, port.y + 0.035, port.z + offsetZ), new Vector3(0, -1, 0), 0, 0.075,
    ).intersectObject(root, true)
    for (const offsetX of [-0.14, 0, 0.14]) {
      for (const offsetZ of [-0.065, 0, 0.065]) assert.equal(hit(offsetX, offsetZ).length, 0, id)
    }
    assert.ok(hit(0, port.halfZ + 0.012).length, `${id} collar`)
    assert.ok(hit(-port.halfX - 0.09, 0).length, `${id} deck`)
    const [, width, height] = hardware.items.find((item) => item.id === id).compatible.dimensions
    const tray = boardTrayPort(id, height, width)
    const trayHit = (offsetX, y) => new Raycaster(
      new Vector3(tray.x + offsetX, y, tray.z + .03), new Vector3(0, 0, -1), 0, id === 'case-fd-north-xl' ? .085 : .057,
    ).intersectObject(root, true)
    for (const fraction of [.10, .34, .51, .73, .90]) {
      const candidate = tray.lower + fraction * (tray.upper - tray.lower)
      for (const offsetX of [-.065, 0, .065]) {
        const hits = trayHit(offsetX, candidate)
        assert.equal(hits.length, 0, `${id} board cable passage ${hits.map((hit) => [hit.object.name, hit.object.material.name, ...hit.point.toArray()])}`)
      }
    }
    assert.ok(trayHit(-tray.halfX - .05, (tray.lower + tray.upper) / 2).length, `${id} motherboard tray`)
    root.traverse((object) => {
      if (object.isMesh) object.geometry.dispose()
    })
  }
})

test('board wires enter one clear slot, or omit the bundle when the board covers it', () => {
  for (const [id] of assets) {
    const [, width, height] = hardware.items.find((item) => item.id === id).compatible.dimensions
    const tray = boardTrayPort(id, height, width)
    const route = boardCableRoute(id, height, width, [.23, tray.upper + .20, -.755], .36)
    assert.ok(route, id)
    for (const wire of route.wires) {
      for (const point of wire.getPoints(70)) {
        if (Math.abs(point.z - tray.z) > .065) continue
        assert.ok(Math.abs(point.x - tray.x) + wireRadius < tray.halfX, id)
        assert.ok(point.y + wireRadius < tray.upper && point.y - wireRadius > tray.lower, id)
      }
    }
    assert.equal(boardCableRoute(id, height, width, [.52, 2.6, -.755], .59), null)
  }
})

test('the bundle stays inside the slot while crossing the panel and inside the display side', () => {
  for (const caseSpec of casePlan.items) {
    const port = cablePort(caseSpec.sku)
    const y = (caseSpec.shroud ?? 124) / 100
    assert.equal(port.y, y, caseSpec.sku)
    for (const wideConnector of [true, false]) {
      const route = gpuCableRoute(caseSpec.sku, caseSpec.W, [-0.7, y + 0.65, 0.49],
        { wideConnector, connectorCount: 2 })
      assert.ok(route, caseSpec.sku)
      for (const wire of route.wires) {
        const points = wire.getPoints(120)
        assert.ok(points.some((point) => point.y < y - 0.03))
        for (const point of points) {
          assert.ok(point.z + wireRadius < caseSpec.W / 200, caseSpec.sku)
          if (Math.abs(point.y - y) < 0.05) {
            assert.ok(Math.abs(point.x - port.x) + wireRadius < port.halfX - 0.025, caseSpec.sku)
            assert.ok(Math.abs(point.z - port.z) + wireRadius < port.halfZ - 0.025, caseSpec.sku)
          }
        }
      }
    }
  }
  assert.equal(gpuCableRoute('case-fd-north-xl', 208, [0, 1.4, 0.79], { wideConnector: true, connectorCount: 2 }), null)
  assert.equal(gpuCableRoute('case-fd-north-xl', 208, [0, 2.2, 1.2], { wideConnector: true, connectorCount: 2 }), null)
  assert.notDeepEqual(gpuSocket('gpu-rtx4080s-16g', 1.18), gpuSocket('gpu-rtx4090-24g', 1.18))
})
