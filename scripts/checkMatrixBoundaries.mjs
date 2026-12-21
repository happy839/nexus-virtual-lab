import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import hardware from '../src/data/hardware/pc-hardware.json' with { type: 'json' }

const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width: 1370, height: 880 } })
const address = process.argv[2] || 'http://127.0.0.1:5189/'
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
const storage = 'lab101-assembly-2'
const out = '.codex-qa/assembly-matrix'
const index = new Map(hardware.items.map((item) => [item.id, item]))
const common = { Case: 'case-fd-meshify-2-compact', CPU: 'cpu-i7-14700k', Motherboard: 'mb-b760m-a-ddr5',
  GPU: 'gpu-rtx4070s-12g', Cooler: 'cool-pa120', Memory: 'ram-32-ddr5-6400', PSU: 'psu-750-gold',
  SSD: 'ssd-kst-kc3000-2048', HDD: 'hdd-barracuda-2t' }
const compact = { ...common, Case: 'case-zol-1389602', CPU: 'cpu-r7-7800x3d', Motherboard: 'mb-a620m-k',
  GPU: 'gpu-rtx4060-8g', Cooler: 'cool-aio240', Memory: 'ram-16-ddr5-5600' }
const button = (name) => page.getByRole('button', { name, exact: true })
const category = (type) => page.locator(`[data-category="${type}"]`)
const status = page.getByRole('status')
const modelButton = () => page.locator('.catalog .hot')
const saved = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), storage)

async function seed(selection) {
  await page.evaluate(([key, next]) => localStorage.setItem(key, JSON.stringify(next)), [storage, selection])
  await page.reload()
  await category('GPU').getByText(index.get(selection.GPU).name, { exact: true }).waitFor()
}

async function choose(type, id) {
  await category(type).click()
  await page.locator(`[data-sku="${id}"]`).click()
}

async function rejected(reason, selection) {
  await status.getByText(reason).waitFor()
  assert.equal(await button('仅单件预览').isDisabled(), true)
  assert.equal(await page.getByRole('button', { name: /安装到此处/ }).count(), 0)
  await modelButton().click()
  await status.getByText(reason).waitFor()
  assert.deepEqual(await saved(), selection)
  await button('关闭型号库').click()
}

async function accepted(type, id) {
  await choose(type, id)
  await modelButton().click()
  await status.getByText(/已就位/).waitFor()
  assert.equal((await saved())[type], id)
  await button('关闭型号库').click()
}

async function capture(name) {
  const canvas = page.locator('.stage canvas')
  await canvas.waitFor()
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(700)
  await canvas.screenshot({ path: `${out}/${name}.png` })
}

try {
  await mkdir(out, { recursive: true })
  await page.goto(new URL('?studio=101&module=assembly', address).href)

  await seed(common)
  await choose('GPU', 'gpu-rx7900xtx-24g')
  await rejected(/前置风扇/, common)
  await accepted('GPU', 'gpu-rtx4090d-24g')
  await category('GPU').click()
  await capture('meshify-4090d-front-gap')
  await button('关闭型号库').click()
  await accepted('Case', 'case-fd-pop-air')
  await accepted('GPU', 'gpu-rx7900xtx-24g')

  await seed(compact)
  await choose('Memory', 'ram-32-ddr5-7200')
  await rejected(/冷排的风扇会碰到内存/, compact)
  await accepted('Case', 'case-fd-pop-mini-air')
  await accepted('Memory', 'ram-32-ddr5-7200')
  const shifted = await page.evaluate(async (key) => {
    const { assemblyPlacement } = await import('/src/studio/assemblyLayout.js')
    const { hardwareIndex } = await import('/src/data/hardwareCatalog.js')
    return assemblyPlacement(JSON.parse(localStorage.getItem(key)), hardwareIndex.pc).cooling.roof.sideShift
  }, storage)
  assert.ok(shifted > .04 && shifted < .09, 'The accepted DIMM setup should actually move the radiator')
  await category('Cooler').click()
  await capture('pop-mini-radiator-tall-dimm')
  await button('关闭型号库').click()
  const afterShift = await saved()
  await choose('GPU', 'gpu-rtx4080s-16g')
  await rejected(/电源仓盖板/, afterShift)

  const lowCase = { ...compact, Case: 'case-zol-1980881', PSU: 'psu-750-sfx', Cooler: 'cool-stock-95' }
  await seed(lowCase)
  await choose('Cooler', 'cool-nhd15')
  await rejected(/侧板|限高/, lowCase)

  const measuredBack = { ...common, CPU: 'cpu-r5-5600', Motherboard: 'mb-a520m',
    Memory: 'ram-16-ddr4-3200', Cooler: 'cool-stock-95' }
  await seed(measuredBack)
  await accepted('GPU', 'gpu-rtx4080s-16g')
  await button('拆解').click()
  await button('整机').click()
  await page.setViewportSize({ width: 320, height: 800 })
  await page.reload()
  await category('GPU').getByText(index.get('gpu-rtx4080s-16g').name, { exact: true }).waitFor()
  await button('开机自检').click()
  await page.getByRole('heading', { name: '自检通过', exact: true }).waitFor()
  await button('关闭自检').click()
  await capture('meshify-4080s-no-false-dimm-collision')
  await button('返回模块').click()
  await page.getByRole('link', { name: '装机实训', exact: true }).click()
  await category('GPU').getByText(index.get('gpu-rtx4080s-16g').name, { exact: true }).waitFor()
  assert.deepEqual(errors, [])
  console.log('Verified long GPU, shroud, tall memory, tower height, measured backplate and re-entry scenarios.')
} finally {
  await browser.close()
}
