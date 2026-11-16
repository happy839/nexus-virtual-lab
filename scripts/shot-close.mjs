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

// 画布中心
const box = { x: 620, y: 430 }

// 近景：滚轮拉近
await page.mouse.move(box.x, box.y)
for (let i = 0; i < 5; i += 1) {
  await page.mouse.wheel(0, -220)
  await page.waitForTimeout(220)
}
await page.waitForTimeout(2500)
await page.screenshot({ path: `${OUT}/10-close.png` })

// 稍微左转，看显卡侧面与内存
await page.mouse.move(box.x, box.y)
await page.mouse.down()
await page.mouse.move(box.x - 150, box.y + 40, { steps: 20 })
await page.mouse.up()
await page.waitForTimeout(2200)
await page.screenshot({ path: `${OUT}/11-close-side.png` })

// 再俯视一点，看显卡背板开孔与内存顶部
await page.mouse.move(box.x, box.y)
await page.mouse.down()
await page.mouse.move(box.x, box.y - 120, { steps: 20 })
await page.mouse.up()
await page.waitForTimeout(2200)
await page.screenshot({ path: `${OUT}/12-close-top.png` })

await browser.close()
console.log('done')
