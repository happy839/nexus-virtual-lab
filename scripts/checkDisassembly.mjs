import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width: 1370, height: 880 } })
const address = process.argv[2] || 'http://127.0.0.1:5189/'
const out = '.codex-qa/disassembly'
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
const button = (name) => page.getByRole('button', { name, exact: true })
const option = (part) => page.locator(`[data-service-part="${part}"]`)
const canvas = page.locator('.stage canvas')
const status = page.getByRole('status')
const baseline = () => page.evaluate(() => localStorage.getItem('lab101-assembly-2'))

async function unlock(key) {
  if (!['GPU', 'CPU', 'Cooler', 'SSD'].includes(key) && !key.startsWith('Memory:')) return
  await button('操作固定件').click()
  const dialog = page.getByRole('dialog')
  const slider = dialog.getByRole('slider')
  if (key === 'GPU') {
    for (let step = 0; step < 8; step++) await slider.press('ArrowLeft')
    await dialog.getByRole('button', { name: 'PCIe 卡扣', exact: true }).click()
    await slider.press('ArrowRight')
  } else if (key === 'CPU') {
    await slider.press('ArrowRight')
    const plate = dialog.getByRole('button', { name: '插座压板', exact: true })
    if (await plate.count()) {
      await plate.click()
      await slider.press('ArrowRight')
    }
  } else if (key === 'Cooler' || key === 'SSD') {
    const tabs = dialog.locator('.fastener-tabs button')
    for (let index = 0; index < Math.max(1, await tabs.count()); index++) {
      if (await tabs.count()) await tabs.nth(index).click()
      for (let step = 0; step < 8; step++) await slider.press('ArrowLeft')
    }
  } else {
    await slider.press('ArrowRight')
    const bottom = dialog.getByRole('button', { name: '下端卡扣', exact: true })
    if (await bottom.count()) {
      await bottom.click()
      await slider.press('ArrowRight')
    }
  }
  await dialog.getByRole('button', { name: '返回拆装', exact: true }).click()
}

async function sceneCheck({ command, targets }) {
  return page.evaluate(async ({ command, targets }) => {
    const element = document.querySelector('.stage canvas')
    const resource = performance.getEntriesByType('resource').find(({ name }) => name.includes('/@react-three_fiber.js?'))
    if (!resource || !element) throw Error('Cannot inspect the mounted Canvas.')
    const { _roots } = await import(resource.name)
    const { scene, camera, pointer, raycaster } = _roots.get(element).store.getState()
    const group = (key) => scene.getObjectByName(`mounted-${key}`)
    if (command === 'poses') {
      return targets.map((key) => {
        const object = group(key)
        return object ? { visible: object.visible, offset: object.position.toArray() } : null
      })
    }
    const nodes = scene.children.filter((item) => item.name.startsWith('mounted-') && item.visible)
    const rect = element.getBoundingClientRect()
    for (let row = 13; row < 35; row++) {
      for (let col = 8; col < 32; col++) {
        const horizontal = col / 40
        const vertical = row / 40
        const x = rect.left + rect.width * horizontal
        const y = rect.top + rect.height * vertical
        if (document.elementFromPoint(x, y) !== element) continue
        raycaster.setFromCamera(pointer.clone().set(horizontal * 2 - 1, 1 - vertical * 2), camera)
        const hit = raycaster.intersectObjects(nodes, true).find(({ object }) => {
          for (let node = object; node; node = node.parent) if (!node.visible) return false
          return true
        })
        let node = hit?.object
        while (node && !node.name.startsWith('mounted-')) node = node.parent
        if (node?.name === `mounted-${targets[0]}`) return { x, y }
      }
    }
    return null
  }, { command, targets })
}

async function waitPose(key, predicate) {
  let last
  for (let attempt = 0; attempt < 25; attempt++) {
    ;[last] = await sceneCheck({ command: 'poses', targets: [key] })
    if (last && predicate(last)) return
    await page.waitForTimeout(100)
  }
  assert.fail(`${key} did not move to its expected position: ${JSON.stringify(last)}`)
}

try {
  await mkdir(out, { recursive: true })
  await page.goto(new URL('?studio=101&module=assembly', address).href)
  await button('载入样机').click()
  const original = await baseline()
  await button('逐件拆装').click()
  await option('CPU').click()
  assert.equal(await button('拆下所选').isDisabled(), true)
  await status.getByText('请先拆下散热器。').waitFor()
  await option('Motherboard').click()
  assert.equal(await button('拆下所选').isDisabled(), true)
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(500)
  const hit = await sceneCheck({ command: 'click', targets: ['GPU'] })
  assert.ok(hit, 'An exposed GPU face should be selectable through the canvas.')
  await page.mouse.click(hit.x, hit.y)
  assert.equal(await option('GPU').getAttribute('aria-pressed'), 'true')
  await unlock('GPU')
  await button('拆下所选').click()
  await waitPose('GPU', ({ offset }) => offset[0] > 4.9 && offset[2] > 2)
  await waitPose('Motherboard', ({ offset }) => offset.every((value) => Math.abs(value) < .025))
  await canvas.screenshot({ path: `${out}/gpu-removed.png` })

  await option('Memory:0').click()
  await unlock('Memory:0')
  await button('拆下所选').click()
  assert.equal(await option('Memory:1').getAttribute('data-removed'), 'false')
  await waitPose('Memory:0', ({ visible, offset }) => visible && offset[0] > 1)
  await waitPose('Memory:1', ({ visible, offset }) => visible && offset.every((value) => Math.abs(value) < .025))
  await waitPose('GPU', ({ visible }) => !visible)
  await button('装回所选').click()
  await waitPose('Memory:0', ({ offset }) => offset.every((value) => Math.abs(value) < .032))
  await option('PSU').click()
  await page.getByText(/单件操作视图/).waitFor()
  await waitPose('Case', ({ visible }) => !visible)
  await button('拆下所选').click()
  await waitPose('PSU', ({ visible, offset }) => visible && offset[0] > .85 && offset[2] > 1.3)
  await button('全部复位').click()
  assert.equal(await option('GPU').getAttribute('data-removed'), 'false')
  assert.equal(await baseline(), original)
  await page.keyboard.press('Escape')
  await button('逐件拆装').waitFor()
  assert.equal(await button('开机自检').isEnabled(), true)

  await page.setViewportSize({ width: 320, height: 790 })
  await button('逐件拆装').click()
  assert.equal(await page.locator('.service-controls').evaluate((node) => node.scrollWidth <= node.clientWidth), true)
  await option('Cooler').click()
  await unlock('Cooler')
  await button('拆下所选').click()
  await option('CPU').click()
  await unlock('CPU')
  await button('拆下所选').click()
  await option('Cooler').click()
  assert.equal(await button('装回所选').isDisabled(), true)
  await status.getByText('请先装回处理器。').waitFor()
  await waitPose('Cooler', ({ visible, offset }) => visible && offset[0] > 3.7 && offset[2] > 2)
  await page.waitForTimeout(450)
  await page.screenshot({ path: `${out}/narrow-reinsert-blocked.png` })
  await button('退出拆装').click()
  assert.equal(await baseline(), original)
  await button('开机自检').click()
  await page.getByRole('heading', { name: '自检通过', exact: true }).waitFor()
  await button('关闭自检').click()
  await button('逐件拆装').click()
  for (const key of ['GPU', 'Cooler', 'Memory:0', 'Memory:1', 'SSD', 'CPU', 'HDD', 'PSU', 'Motherboard', 'Case']) {
    await option(key).click()
    await unlock(key)
    await button('拆下所选').click()
    assert.equal(await option(key).getAttribute('data-removed'), 'true')
  }
  await option('Motherboard').click()
  assert.equal(await button('装回所选').isDisabled(), true)
  await status.getByText('请先装回机箱。').waitFor()
  await option('Case').click()
  await button('装回所选').click()
  await option('Motherboard').click()
  await button('装回所选').click()
  assert.equal(await option('Motherboard').getAttribute('data-removed'), 'false')
  await button('返回模块').click()
  await page.getByRole('link', { name: '装机实训', exact: true }).click()
  await button('逐件拆装').waitFor()
  assert.equal(await baseline(), original)
  const withWater = { ...JSON.parse(original), Cooler: 'cool-aio240' }
  await page.evaluate((selection) => localStorage.setItem('lab101-assembly-2', JSON.stringify(selection)), withWater)
  await page.reload()
  await button('逐件拆装').click()
  await option('Memory:0').click()
  await status.getByText('请先拆下散热器。').waitFor()
  assert.equal(await button('拆下所选').isDisabled(), true)
  await option('Cooler').click()
  await unlock('Cooler')
  await button('拆下所选').click()
  await option('Memory:0').click()
  assert.equal(await button('操作固定件').isEnabled(), true)
  assert.equal(await button('拆下所选').isDisabled(), true)
  assert.deepEqual(errors, [])
  console.log('Sequential removal, real canvas picking, independent DIMMs, order checks and narrow recovery passed.')
} finally {
  await browser.close()
}
