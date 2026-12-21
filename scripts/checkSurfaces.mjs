import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const p = await b.newPage({ viewport: { width: 1366, height: 850 } })
const errors = []
p.on('pageerror', (e) => {console.error(e.message); errors.push(e.message)})
p.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
const click = (t) => p.getByText(t, { exact: true }).first().click()
const folder = '.codex-qa/curated'
mkdirSync(folder, { recursive: true })
async function snap(n) {
  await p.waitForTimeout(1850)
  await p.screenshot({ path: folder + '/' + n + '.jpg', quality: 94 })
  console.log(n)
}
const old = JSON.stringify({ Motherboard: 'mb-z790-tuf-ddr5', GPU: 'gpu-rtx3050-6g' })
try {
  await p.goto(process.argv[2] || 'http://127.0.0.1:5189/')
  await p.evaluate((value) => localStorage.setItem('lab101-studio-1', value), old)
  await click('装机工作台')
  const category = (type) => p.locator('[data-category="' + type + '"]').click()
  const apply = async () => {
    await p.locator('.catalog .hot').click()
    await p.waitForFunction(() => !document.querySelector('.legend').textContent.includes('预览'), null, {timeout:3000})
  }
  const pick = (id) => p.locator('[data-sku="' + id + '"]').click()
  const post = async (expected) => {
    await click('开机自检')
    assert.equal(await p.locator('article h2').innerText(), expected)
    await p.getByLabel('关闭自检').click()
  }

  const inspect = async (type, ids) => {
    await category(type)
    for (const id of ids) {
      await pick(id)
      await snap(id)
    }
  }
  await inspect('Case',['case-fd-north','case-fd-north-xl','case-fd-pop-mini-air','case-fd-pop-air','case-fd-pop-xl-air','case-fd-meshify-2-compact'])
  await apply()
  assert.match(await p.locator('.legend').innerText(), /已就位/)
  await inspect('Cooler',['cool-aio360'])
  await apply()
  assert.match(await p.locator('.legend').innerText(), /顶部仅支持/)
  await inspect('GPU',['gpu-rtx4070s-12g'])
  await inspect('PSU',['psu-750-gold'])
  await inspect('HDD',['hdd-wd-blue-4t'])
  await inspect('CPU',['cpu-i5-14600kf'])
  await inspect('Memory',['ram-32-ddr5-6400'])
  await inspect('SSD',['ssd-kst-nv3-1000','ssd-kst-kc3000-2048'])
  await apply()
  await post('自检通过')
  await snap('new-build')
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
