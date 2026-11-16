import { chromium } from 'playwright-core'
import fs from 'node:fs'

const OUT = 'shots'
fs.mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'],
})

const page = await browser.newPage({ viewport: { width: 1680, height: 1000 }, deviceScaleFactor: 1 })
page.on('pageerror', (err) => console.log('[pageerror]', err.message.slice(0, 400)))
page.on('console', (msg) => {
  if (msg.type() === 'error') console.log('[console error]', msg.text().slice(0, 300))
})

await page.goto('http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(5000)

await page.getByText('01 · 组装与维修实训', { exact: false }).first().click()
await page.waitForTimeout(2500)
await page.getByRole('button', { name: '进入实训工作台' }).click()
await page.waitForTimeout(4000)

// 载入「游戏主机示例」
await page.getByText('示例', { exact: true }).first().click()
await page.waitForTimeout(1200)
await page.screenshot({ path: `${OUT}/04-demo-menu.png` })
await page.getByRole('button', { name: '载入示例' }).nth(1).click()
await page.waitForTimeout(8000)
await page.screenshot({ path: `${OUT}/05-full-build.png` })

// 拆解视图
await page.locator('.hw-real-slider').evaluate((el) => {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
  setter.call(el, '0.9')
  el.dispatchEvent(new Event('input', { bubbles: true }))
})
await page.waitForTimeout(3500)
await page.screenshot({ path: `${OUT}/06-exploded.png` })

await browser.close()
console.log('done')
