import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'

const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const out = '.codex-qa/room101'
mkdirSync(out, { recursive: true })
const errors = []
const url = process.argv[2] || 'http://127.0.0.1:5189/'
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
page.on('pageerror', (e) => errors.push(e.message))
page.setDefaultTimeout(15000)
const click = (text) => page.getByText(text, { exact: true }).click()
const expectText = (text) => page.getByText(text, { exact: false }).first().waitFor()
const shoot = async (name) => {
  await page.waitForTimeout(1550)
  await page.screenshot({ path: out + '/' + name + '.jpg', quality: 94 })
  console.log(name)
}
async function drag(x, y, end) {
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(end, y, { steps: 6 })
  await page.mouse.up()
}
try {
  await page.goto(url)
  await expectText('教室导航')
  await page.waitForTimeout(1800)
  await shoot('101')
  await page.mouse.click(780, 605)
  await expectText('打开压板')
  await page.mouse.click(1030, 400)
  await expectText('压板还没有打开')
  await click('打开压板')
  await shoot('cpu')
  await click('拿起处理器')
  await page.mouse.click(232, 400)
  await expectText('金色三角未对齐')
  await click('旋转 90°')
  await page.waitForTimeout(700)
  await drag(1060, 403, 230)
  await click('锁紧拉杆')
  await click('继续安装内存')
  await page.waitForTimeout(800)
  await page.mouse.click(790, 400)
  await page.mouse.click(460, 400)
  await expectText('请换一条')
  await drag(940, 400, 460)
  await expectText('定位键相反')
  await click('调转 180°')
  await page.mouse.click(460, 400)
  await expectText('先打开 A2')
  await click('打开卡扣')
  await shoot('ram')
  await drag(940, 400, 460)
  await click('按压两端')
  await click('查看成果')
  await shoot('assembly')
  await click('返回教室')
  await click('装机工作台')
  await page.locator('[data-category=Motherboard]').click()
  await page.locator('[data-sku="mb-b760m-a-ddr5"]').waitFor()
  assert.equal(await page.locator('[data-sku]').count(), 41)
  await click('单件')
  await shoot('board')
  await click('返回教室')
  await expectText('教室导航')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
