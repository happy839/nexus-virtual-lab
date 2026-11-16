/*
 * 型号差异验收截图：同一套方案里逐个替换硬件，确认每换一个型号，
 * 渲染出来的模型确实不同，而不是所有同类型共用同一个壳。
 */
import { chromium } from 'playwright-core'
import fs from 'node:fs'

const OUT = 'shots'
fs.mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'],
})

const page = await browser.newPage({ viewport: { width: 1680, height: 1000 }, deviceScaleFactor: 1 })
page.on('pageerror', (err) => console.log('[pageerror]', err.message.slice(0, 300)))
page.on('console', (msg) => {
  if (msg.type() === 'error') console.log('[console error]', msg.text().slice(0, 300))
})

await page.goto('http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(4500)
await page.getByText('01 · 组装与维修实训', { exact: false }).first().click()
await page.waitForTimeout(2000)
await page.getByRole('button', { name: '进入实训工作台' }).click()
await page.waitForTimeout(3500)
await page.getByText('示例', { exact: true }).first().click()
await page.waitForTimeout(1000)
await page.getByRole('button', { name: '载入示例' }).nth(1).click()
await page.waitForTimeout(7000)

const box = { x: 620, y: 430 }

async function reset() {
  await page.getByRole('button', { name: '重置 3D 视角' }).first().click()
  await page.waitForTimeout(2600)
}

async function zoom(times) {
  await page.mouse.move(box.x, box.y)
  for (let i = 0; i < times; i += 1) {
    await page.mouse.wheel(0, -220)
    await page.waitForTimeout(180)
  }
  await page.waitForTimeout(2200)
}

async function pick(categoryLabel, modelKeyword) {
  await page.getByRole('button', { name: new RegExp(categoryLabel) }).first().click()
  await page.waitForTimeout(800)
  await page.locator('.hardware-card').filter({ hasText: modelKeyword }).first().click()
  await page.waitForTimeout(4200)
}

async function shot(name, zoomTimes = 0) {
  await reset()
  if (zoomTimes) await zoom(zoomTimes)
  await page.screenshot({ path: `${OUT}/${name}.png` })
}

// 基准方案（整机全景）
await shot('30-base')

// 显卡：200mm 双风扇短卡 vs 356mm 三风扇三槽长卡
await pick('独立显卡', 'RTX 3050')
await shot('31-gpu-200mm')
await pick('独立显卡', 'RTX 4090')
await shot('32-gpu-356mm')

// 散热器：下压式 vs 单塔 vs 双塔 vs 240 水冷
await pick('散热器', '原厂下压式')
await shot('33-cooler-lowprofile')
await pick('散热器', 'NH-D15')
await shot('34-cooler-dualtower')
await pick('散热器', 'Frozen Prism 240')
await shot('35-cooler-aio')

// 机箱：紧凑型 vs 全塔
await pick('机箱', 'M2')   // 先马平头哥M2（紧凑型）
await shot('36-case-compact')
await pick('机箱', '先马黑洞X')
await shot('37-case-fulltower')

await browser.close()
console.log('done')
