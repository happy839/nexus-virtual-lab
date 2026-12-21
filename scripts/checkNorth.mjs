import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const p=await browser.newPage({viewport:{width:1560,height:968}})
const errors=[]
p.on('pageerror',e=>{console.log(e.message); errors.push(e.message)})
p.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
const click=t=>p.getByText(t,{exact:true}).first().click({timeout:6500})
const category=t=>p.locator('[data-category="'+t+'"]').click({timeout:5000})
const folder='.codex-qa/x870/'
mkdirSync(folder,{recursive:true})
const snap=async n=>{
 await p.waitForTimeout(1700)
 await p.screenshot({path:folder+n+'.png'})
 console.log(n)
}
const post=async pass=>{
 await click('开机自检')
 console.log(await p.locator('article').innerText())
 assert.equal(await p.locator('article h2').innerText(),pass?'自检通过':'自检未通过')
 await p.getByLabel('关闭自检').click()
}
try{
 if(!process.argv.includes('--intel-only')){
 await p.goto('http://127.0.0.1:5189/?studio=101&kit=north')
 await p.locator('canvas').first().waitFor({timeout:6000})
 await p.waitForTimeout(2200)
 await snap('tower')
 await post(true)
 await click('拆解')
 await snap('layers')
 await click('清空装机')
 await post(false)
 await category('CPU')
 await p.locator('[data-sku]').first().click()
 await p.locator('.catalog .hot').click()
 assert.match(await p.locator('.legend').innerText(),/机箱/)
 await click('整机')
 for(const key of ['Case','Motherboard','CPU','Memory','SSD','Cooler','GPU','PSU','HDD']){
  await category(key)
  const item=p.locator('[data-sku]').first()
  assert.match(await item.innerText(),/Blender/)
  await item.click()
  if(['GPU','CPU','Cooler','HDD','PSU'].includes(key))await snap('north'+key)
  await p.locator('.catalog .hot').click()
  console.log(key,await p.locator('.legend').innerText())
  assert.match(await p.locator('.legend').innerText(),/已就位/)
  await click('整机')
 }
 await post(true)
 await p.setViewportSize({width:360,height:820})
 await snap('towerPhone')
 await click('清空装机')
 await click('载入样机')
 await post(true)
 assert.equal(await p.evaluate(()=>localStorage.getItem('lab101-assembly-2')),null)
 await click('退出预览')
 await p.locator('[data-category=Case] small').first().waitFor({state:'attached'})
 }
 await p.setViewportSize({width:1560,height:968})
 await p.goto('http://127.0.0.1:5189/?studio=101&kit=intel')
 await p.locator('canvas').first().waitFor()
 await p.waitForTimeout(1900)
 await snap('intel')
 await post(true)
 for(const key of ['Cooler','SSD','CPU']){
  await category(key)
  if(key==='SSD')await snap('sataMount')
  await click('单件')
  await snap('intel'+key)
  if(key==='CPU'){
   await p.locator('[data-sku="cpu-r7-7800x3d"]').click()
   await p.locator('.catalog .hot').click()
   assert.match(await p.locator('.legend').innerText(),/插槽|接口|平台|LGA1700/)
  }
  await click('整机')
 }
 await post(true)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
