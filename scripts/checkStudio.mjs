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
  await p.getByRole('link', { name: '组装与维修', exact: true }).click()
  await p.getByRole('link', { name: '装机实训', exact: true }).click()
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
  await p.locator('[data-category]').first().waitFor()
  assert.equal(await p.locator('[data-category]').count(), 9)
  const expected = {Case:51,Motherboard:41,CPU:40,Memory:32,SSD:47,Cooler:34,GPU:50,PSU:32,HDD:22}
  for (const [key, quantity] of Object.entries(expected)) {
    await category(key)
    await p.locator('.catalog').getByText('PARTS　/　' + key.toUpperCase()).waitFor()
    assert.equal(await p.locator('[data-sku]').count(), quantity)
    assert.equal(await p.locator('[data-sku]').filter({hasText:'示意模型'}).count(), key === 'Case' ? 0 : quantity - (key === 'SSD' ? 5 : key === 'Motherboard' ? 41 : ['Cooler','CPU','GPU'].includes(key) ? 2 : 1))
  }
  await category('Case')
  assert.equal(await p.locator('[data-sku]').filter({hasText:'Blender 建模 · 尺寸估算'}).count(), 45)
  await p.getByLabel('关闭型号库').click()
  await snap('assembly')
  await post('自检通过')
  await click('拆解')
  await snap('spread')
  await category('Motherboard')
  await pick('mb-x870-tomahawk')
  await apply()
  assert.match(await p.locator('.legend').innerText(), /AM5/)
  await click('清空装机')
  await post('自检未通过')
  await category('CPU')
  await pick('cpu-r5-7600')
  await apply()
  assert.match(await p.locator('.legend').innerText(), /机箱/)
  await click('整机')
  for (const type of ['Case','Motherboard','CPU','Memory','SSD','Cooler','GPU','PSU','HDD']) {
    await category(type)
    if (type === 'Motherboard') await pick('mb-x870-tomahawk')
    else if (type === 'CPU') await pick('cpu-r5-7600')
    else await pick(({Case:'case-zol-1948010',Memory:'ram-32-ddr5-6400',SSD:'ssd-sn850x-2t',Cooler:'cool-pa120',GPU:'gpu-rtx4070s-12g',PSU:'psu-750-gold',HDD:'hdd-wd-blue-4t'})[type])
    await apply()
    assert.match(await p.locator('.legend').innerText(), /已就位/)
  }
  await post('自检通过')
  await category('Motherboard')
  await click('拆下主板和板载配件')
  await click('撤销')
  await post('自检通过')
  await p.setViewportSize({ width: 320, height: 1020 })
  await category('Motherboard')
  await pick('mb-a620m-k')
  await snap('assemble-phone')
  await apply()
  await post('自检通过')
  await p.setViewportSize({ width: 1366, height: 850 })
  assert.equal(new URL(p.url()).searchParams.get('studio'), '101')
  await p.reload()
  await p.locator('[data-category="Motherboard"]').getByText('ASUS PRIME A620M-K').waitFor()
  await category('Motherboard')
  await pick('mb-x870-tomahawk')
  await p.locator('.catalog input').fill('missing-model')
  await p.getByText('没有匹配的型号，请更换关键词。').waitFor()
  assert.equal(await p.locator('.catalog .hot').count(), 0)
  await p.locator('.catalog input').fill('')
  assert.equal(await p.getByText('主板精看').count(), 0)
  await p.locator('[data-sku]').first().waitFor()
  assert.equal(await p.locator('[data-sku]').count(), 41)
  await pick('mb-x870-tomahawk')
  await snap('board')
  const canvas = p.locator('.stage canvas')
  const box = await canvas.boundingBox()
  const x = box.x + box.width * 0.62
  const y = box.y + box.height * 0.35
  await p.mouse.move(x, y)
  for (let n = 0; n < 3; n++) await p.mouse.wheel(0, -300)
  await snap('zoom')
  await p.mouse.dblclick(x, y)
  await snap('focus')
  for (const button of ['right', 'left']) {
    await p.mouse.move(x, y)
    await p.mouse.down({ button })
    await p.mouse.move(x - 45, y + 30, { steps: 4 })
    await p.mouse.up({ button })
  }
  await snap('orbit')
  await click('整机')
  await snap('reset')
  await click('返回模块')
  await p.getByRole('link', { name: '装机实训', exact: true }).click()
  await p.locator('[data-category="Motherboard"]').getByText('ASUS PRIME A620M-K').waitFor()
  assert.equal(await p.evaluate(() => localStorage.getItem('lab101-studio-1')), old)
  await p.setViewportSize({ width: 320, height: 1020 })
  await snap('mobile')
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
