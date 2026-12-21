import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const p=await browser.newPage({viewport:{width:1560,height:968}})
const folder='.codex-qa/x870/'
mkdirSync(folder,{recursive:true})
const errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
p.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
const snap=async name=>{
  await p.waitForTimeout(1900)
  await p.screenshot({path:folder+name+'.png'})
  console.log(name)
}
const click=t=>p.getByText(t,{exact:true}).first().click()
const select=k=>p.locator('[data-category="'+k+'"]').click()
try {
  await p.goto('http://127.0.0.1:5189/?studio=101&kit=x870')
  await p.locator('canvas').first().waitFor()
  await p.waitForTimeout(1900)
  await snap('kit')
  for(const type of ['Memory','SSD','Motherboard']){
    await select(type)
    await click('单件')
    await snap(type)
    await click('整机')
  }
  await select('SSD')
  await snap('mount')
  await p.locator('.catalog section button').last().click()
  await p.locator('[data-sku="ssd-kst-kc3000-2048"]').click()
  await p.locator('.catalog .hot').click()
  await p.getByText('固态硬盘已就位').waitFor({timeout:6000})
  await click('整机')
  await click('开机自检')
  await p.getByText('自检未通过').waitFor()
  await p.getByLabel('关闭自检').click()
  await p.setViewportSize({width:340,height:830})
  await snap('narrow')
  assert.equal(await p.evaluate(()=>localStorage.getItem('lab101-assembly-2')),null)
  await click('退出预览')
  await p.locator('[data-category=Case] small').first().waitFor({state:'attached'})
  await p.setViewportSize({width:1440,height:900})
  await snap('return')
  assert.deepEqual(errors,[])
} finally {await browser.close()}
