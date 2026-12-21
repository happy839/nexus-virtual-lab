import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const home = process.argv[2] || 'http://127.0.0.1:5189/'
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
const link = (name) => page.getByRole('link', { name, exact: true })
const heading = (name) => page.getByRole('heading', { name, exact: true, level: 1 })
const moduleNames = ['组装与维修', '网络拓扑', '数据工程', '网络安全']

try {
  await page.goto(home)
  assert.deepEqual(await page.getByRole('navigation', { name: '实验模块' }).getByRole('link').evaluateAll(
    (links) => links.map((item) => item.getAttribute('aria-label')),
  ), moduleNames)
  assert.equal(await link('装机实训').count(), 0)
  await link('组装与维修').press('Enter')
  await heading('组装与维修').waitFor()
  for (const name of ['硬件认知', '装机实训', '故障排查', '综合考核']) await link(name).waitFor()
  await link('故障排查').click()
  await page.getByRole('dialog', { name: '选择报修单' }).waitFor()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: '返回模块' }).click()
  await heading('组装与维修').waitFor()
  await link('返回首页').click()
  await heading('选择实验模块').waitFor()

  await page.setViewportSize({ width: 320, height: 760 })
  for (const name of moduleNames.slice(1)) {
    await link(name).click()
    await heading(name).waitFor()
    await page.reload()
    await heading(name).waitFor()
    await page.getByText('这项实验尚未开放操作。').waitFor()
    assert.equal(await page.locator('canvas').count(), 0)
    assert.equal(await page.locator('.course-home').evaluate((main) => main.clientWidth >= main.scrollWidth), true)
    await link('返回首页').click()
  }
  await link('数据工程').click()
  await page.goBack()
  await heading('选择实验模块').waitFor()
  assert.equal(await page.locator('.course-home').evaluate((main) => main.clientWidth >= main.scrollWidth), true)
  await page.goto(new URL('?classroom=1', home).href)
  await heading('选择实验模块').waitFor()
  assert.equal(await page.locator('.classroom').count(), 0)
  assert.deepEqual(errors, [])
  console.log('Four module routes passed on desktop and narrow viewport')
} finally {
  await browser.close()
}
