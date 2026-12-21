import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'

const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width: 1450, height: 960 } })
const url = process.argv[2] || 'http://127.0.0.1:5189/'
const out = '.codex-qa/cable'
const errors = []
mkdirSync(out, { recursive: true })
page.on('pageerror', (error) => errors.push(error.message))
page.on('response', (response) => {
  if (/\.glb(\?|$)/.test(response.url()) && !response.ok()) errors.push(response.url())
})
const button = (name) => page.getByRole('button', { name, exact: true })
const canvas = page.locator('.stage canvas')
const photo = async (name) => {
  await canvas.waitFor()
  await page.waitForTimeout(1250)
  await canvas.screenshot({ path: `${out}/${name}.png` })
}

try {
  await page.goto(new URL('?studio=101', url).href)
  await button('载入样机').click()
  await page.locator('[data-category="GPU"]').getByText(/RTX 4070 SUPER/).waitFor()
  await photo('4070-full')
  await page.locator('[data-category="GPU"]').click()
  await photo('4070-focus')
  const stage = await canvas.boundingBox()
  await page.mouse.move(stage.x + stage.width / 2, stage.y + stage.height / 2)
  await page.mouse.down()
  await page.mouse.move(stage.x + stage.width / 2 + 95, stage.y + stage.height / 2 + 30, { steps: 10 })
  await page.mouse.up()
  await photo('4070-oblique')
  await button('拆解').click()
  await photo('exploded')
  await button('整机').click()
  await page.setViewportSize({ width: 320, height: 790 })
  await photo('narrow-reassembled')

  await page.setViewportSize({ width: 1450, height: 960 })
  await page.goto(new URL('?studio=101&kit=north', url).href)
  await page.locator('[data-category="GPU"]').getByText(/RTX 4080 SUPER/).waitFor()
  await photo('north-xl-4080')
  await button('退出预览').click()
  await page.locator('[data-category="GPU"]').getByText(/RTX 4070 SUPER/).waitFor()
  await button('开机自检').click()
  await page.getByRole('heading', { name: '自检通过' }).waitFor()
  assert.deepEqual(errors, [])
  console.log('GPU cable browser interaction checks passed')
} finally {
  await browser.close()
}
