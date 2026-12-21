import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width: 1360, height: 900 } })
const url = process.argv[2] || 'http://127.0.0.1:5189/'
const out = '.codex-qa/socket-fasteners'
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
const button = (name) => page.getByRole('button', { name, exact: true })
const dialog = page.getByRole('dialog')
const slider = dialog.getByRole('slider')
const activePart = (key) => page.locator(`[data-service-part="${key}"]`)
const choose = (key) => activePart(key).click()
const tab = (label) => dialog.getByRole('button', { name: label, exact: true }).click()
const open = () => button('操作固定件').click()
const back = () => tab('返回拆装')
const removal = () => button('拆下所选')
const install = () => button('装回所选')
const stored = () => page.evaluate(() => localStorage.getItem('lab101-assembly-2'))
const wheelValue = async () => Number(await slider.getAttribute('aria-valuenow'))

async function gesture(points, steps = 8) {
  const bounds = await slider.boundingBox()
  assert.ok(bounds)
  const coordinate = ([horizontal, vertical]) => [
    bounds.x + horizontal * bounds.width / 240, bounds.y + vertical * bounds.height / 150,
  ]
  await page.mouse.move(...coordinate(points[0]))
  await page.mouse.down()
  for (const point of points.slice(1)) await page.mouse.move(...coordinate(point), { steps })
  await page.mouse.up()
}
async function turn(fraction) {
  const steps = 32
  const points = Array.from({ length: steps + 1 }, (_, index) => {
    const angle = 2 * Math.PI * fraction * index / steps
    return [120 + 42 * Math.cos(angle), 75 + 42 * Math.sin(angle)]
  })
  await gesture(points, 1)
}
const raiseLever = () => gesture([[183, 110], [208, 110], [208, 55]])
const lowerLever = () => gesture([[205, 61], [205, 110], [182, 110]])
const raisePlate = () => gesture([[115, 101], [115, 38]])
const lowerPlate = () => gesture([[115, 37], [115, 101]])
async function refit() {
  await install().click()
  await page.getByText(/已就位 · 待固定/).waitFor()
  assert.equal(await button('完成拆装').isDisabled(), true)
}
async function seed(config) {
  await page.evaluate((selection) => localStorage.setItem('lab101-assembly-2', JSON.stringify(selection)), config)
  await page.reload()
  await button('逐件拆装').click()
}

try {
  await mkdir(out, { recursive: true })
  await page.goto(new URL('?studio=101&module=assembly', url).href)
  await button('载入样机').click()
  const original = await stored()
  const build = JSON.parse(original)
  await button('逐件拆装').click()
  await choose('CPU')
  assert.equal(await button('操作固定件').isDisabled(), true)
  await choose('Cooler')
  await open()
  await turn(-1)
  assert.equal(await wheelValue(), 100)
  await back()
  assert.equal(await removal().isDisabled(), true)
  await open()
  await tab('右侧固定螺丝')
  await turn(-1)
  await back()
  await removal().click()

  await choose('CPU')
  await page.locator('[data-fastener-marker="cpuLever"]').click()
  await tab('插座压板')
  await raisePlate()
  assert.equal(await wheelValue(), 0)
  await tab('插座拉杆')
  await gesture([[183, 110], [183, 52]])
  assert.equal(await wheelValue(), 0)
  await raiseLever()
  assert.equal(await wheelValue(), 100)
  await back()
  assert.equal(await removal().isDisabled(), true)
  await open()
  await tab('插座压板')
  await raisePlate()
  assert.equal(await wheelValue(), 100)
  await dialog.screenshot({ path: `${out}/socket-open.png` })
  await back()
  await removal().click()
  await page.waitForTimeout(470)
  await refit()
  await choose('Cooler')
  assert.equal(await install().isDisabled(), true)
  await page.getByRole('status').getByText(/先固定处理器/).waitFor()
  await choose('CPU')
  await open()
  await lowerLever()
  assert.equal(await wheelValue(), 100)
  await tab('插座压板')
  await lowerPlate()
  assert.equal(await wheelValue(), 0)
  await tab('插座拉杆')
  await gesture([[205, 61], [205, 110]])
  assert.equal(await wheelValue(), 100)
  await lowerLever()
  assert.equal(await wheelValue(), 0)
  await back()
  await choose('Cooler')
  await refit()
  await open()
  await turn(1)
  await back()
  assert.equal(await button('完成拆装').isDisabled(), true)
  await open()
  await tab('右侧固定螺丝')
  await turn(1)
  await back()
  await button('完成拆装').click()
  assert.equal(await stored(), original)

  const driveBuild = { ...build }
  delete driveBuild.GPU
  await seed(driveBuild)
  await choose('SSD')
  await open()
  await turn(-.5)
  assert.ok((await wheelValue()) > 40 && (await wheelValue()) < 60)
  await page.keyboard.press('Escape')
  assert.equal(await removal().isDisabled(), true)
  await open()
  await turn(-.5)
  assert.equal(await wheelValue(), 100)
  await back()
  await removal().click()
  let driveInFrame = false
  for (let attempt = 0; attempt < 65; attempt++) {
    driveInFrame = await page.evaluate(async () => {
      const resource = performance.getEntriesByType('resource').find(({ name }) => name.includes('/@react-three_fiber.js?'))
      const { _roots } = await import(resource.name)
      const canvas = document.querySelector('.stage canvas')
      const { scene, camera, controls } = _roots.get(canvas).store.getState()
      const group = scene.getObjectByName('mounted-SSD')
      if (!group || group.position.z <= 1.8 || group.position.x <= 3.2 || Math.abs(group.children[0].rotation.y) <= .4) return false
      const connector = group.children[0].getWorldPosition(camera.position.clone())
      const screen = connector.clone().project(camera)
      return controls.target.x > 2.65 && camera.position.distanceTo(connector) < 3.1 &&
        Math.abs(screen.x) < .7 && Math.abs(screen.y) < .7
    })
    if (driveInFrame) break
    await page.waitForTimeout(100)
  }
  assert.equal(driveInFrame, true, 'The detached M.2 drive should be tilted and centered after docking.')
  await page.locator('.stage canvas').screenshot({ path: `${out}/m2-detached.png` })
  await refit()
  await open()
  await turn(1)
  await back()
  assert.equal(await button('完成拆装').isEnabled(), true)

  await page.setViewportSize({ width: 320, height: 790 })
  const waterBuild = { ...build, Case: 'case-fd-north-xl', Cooler: 'cool-aio240' }
  await seed(waterBuild)
  await choose('Cooler')
  await open()
  const aio = ['冷头左上螺丝', '冷头右上螺丝', '冷头左下螺丝', '冷头右下螺丝', '冷排左端螺丝', '冷排右端螺丝']
  for (const label of aio.slice(0, -1)) {
    await tab(label)
    await turn(-1)
    assert.equal(await wheelValue(), 100)
  }
  await back()
  assert.equal(await removal().isDisabled(), true)
  await open()
  await tab(aio.at(-1))
  assert.equal(await dialog.locator('.fastener-tab-state[data-open="true"]').count(), 5)
  await dialog.screenshot({ path: `${out}/radiator-narrow.png` })
  await turn(-1)
  await back()
  await removal().click()
  await refit()
  await open()
  for (const label of aio) {
    await tab(label)
    await turn(1)
  }
  await back()
  await button('完成拆装').click()

  const am4 = { ...driveBuild, Motherboard: 'mb-a520m', CPU: 'cpu-r5-5600', Memory: 'ram-16-ddr4-3200' }
  delete am4.Cooler
  await seed(am4)
  await choose('CPU')
  await open()
  assert.equal(await dialog.getByRole('button', { name: '插座压板', exact: true }).count(), 0)
  await raiseLever()
  assert.equal(await wheelValue(), 100)
  await back()
  assert.equal(await removal().isEnabled(), true)
  await button('全部复位').click()
  assert.equal(await removal().isDisabled(), true)
  assert.deepEqual(errors, [])
  console.log('CPU lever and plate, air and water cooler screws, M.2 tilt and refastening passed with real mouse gestures.')
} finally {
  await browser.close()
}
