import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import parts from '../src/data/hardware/pc-hardware.json' with { type: 'json' }
import demos from '../src/data/demo-configs.json' with { type: 'json' }

const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width: 1430, height: 900 } })
const url = process.argv[2] || 'http://127.0.0.1:5189/'
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
page.on('response', (response) => {
  if (response.status() >= 400 && /\.glb(\?|$)/.test(response.url())) errors.push(response.url())
})
const out = '.codex-qa/mounts'
mkdirSync(out, { recursive: true })
const index = new Map(parts.items.map((item) => [item.id, item]))
const gaming = demos.pc[1].selection
const north = { Case: 'case-fd-north-xl', Motherboard: 'mb-x870-tomahawk', CPU: 'cpu-r7-7800x3d', Memory: 'ram-32-ddr5-6000',
  Cooler: 'cool-ak400', GPU: 'gpu-rtx4080s-16g', PSU: 'psu-750-gold', HDD: 'hdd-barracuda-2t', SSD: 'ssd-kst-kc3000-2048' }
const compact = { ...north, Case: 'case-fd-pop-mini-air', Motherboard: 'mb-a620m-k', GPU: 'gpu-rtx4060-8g',
  Cooler: 'cool-nhd15', Memory: 'ram-32-ddr5-6400' }
const water = { ...gaming, Case: 'case-fd-meshify-2-compact', Motherboard: 'mb-z790-tuf-ddr5', Cooler: 'cool-aio240' }
const tower = { ...north, GPU: 'gpu-rtx4090-24g', Cooler: 'cool-aio360' }
const narrow = { ...compact, Case: 'case-zol-1389602', Cooler: 'cool-ak400' }
const button = (name) => page.getByRole('button', { name, exact: true })
const category = (type) => page.locator(`[data-category="${type}"]`)
const canvas = page.locator('.stage canvas')
const setBuild = async (selection) => {
  await page.evaluate((value) => localStorage.setItem('lab101-assembly-2', JSON.stringify(value)), selection)
  await page.reload()
  for (const type of ['Case', 'Motherboard', 'GPU', 'Cooler', 'Memory']) {
    await category(type).getByText(index.get(selection[type]).name, { exact: true }).waitFor()
  }
}
const photo = async (name) => {
  await canvas.waitFor()
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(650)
  await canvas.screenshot({ path: `${out}/${name}.png` })
}
const post = async () => {
  await button('开机自检').click()
  await page.getByRole('heading', { name: '自检通过', exact: true }).waitFor()
  await button('关闭自检').click()
}
const selectPart = async (type, id) => {
  await category(type).click()
  await page.locator(`[data-sku="${id}"]`).click()
  await page.locator('.catalog .hot').click()
}

try {
  await page.goto(new URL('?studio=101&module=assembly', url).href)
  for (const [label, selection] of Object.entries({ gaming, compact, water, tower, narrow })) {
    await setBuild(selection)
    await post()
    await category('Cooler').click()
    await photo(`${label}-cooler`)
    await button('关闭型号库').click()
    await category('GPU').click()
    await photo(`${label}-gpu-cables`)
    await button('关闭型号库').click()
  }

  await setBuild(water)
  await selectPart('Cooler', 'cool-aio360')
  await page.getByRole('status').getByText(/顶部/).waitFor()
  assert.equal(await page.getByRole('button', { name: /安装到此处/ }).count(), 0)
  await button('关闭型号库').click()
  await category('Cooler').getByText(index.get('cool-aio240').name, { exact: true }).waitFor()
  await selectPart('Case', 'case-fd-north-xl')
  await page.getByRole('status').getByText('机箱已就位').waitFor()
  await button('关闭型号库').click()
  await selectPart('Cooler', 'cool-aio360')
  await page.getByRole('status').getByText('散热器已就位').waitFor()
  await button('关闭型号库').click()
  await selectPart('Motherboard', 'mb-b760m-a-ddr5')
  await page.getByRole('status').getByText('主板已就位').waitFor()
  await button('关闭型号库').click()
  await selectPart('GPU', 'gpu-rtx4090-24g')
  await page.getByRole('status').getByText('独立显卡已就位').waitFor()
  await button('关闭型号库').click()
  await button('拆解').click()
  await photo('changed-combination-exploded')
  await button('整机').click()
  await page.setViewportSize({ width: 320, height: 800 })
  await photo('changed-combination-narrow')
  await button('返回模块').click()
  await page.getByRole('link', { name: '装机实训' }).click()
  await category('GPU').getByText(index.get('gpu-rtx4090-24g').name, { exact: true }).waitFor()
  await post()
  assert.deepEqual(errors, [])
  console.log('Five case/board/GPU combinations and swap / rejection / reassembly passed')
} finally {
  await browser.close()
}
