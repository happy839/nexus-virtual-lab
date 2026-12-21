import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

const entries = [
  ['ssd-sn850x-2t','sn850x2','WD Black SN850X 2TB'],
  ['ssd-990evo-2t','evo9902','Samsung 990 EVO 2TB'],
  ['ssd-kst-nv3-1000','nv3k1','Kingston NV3 1TB'],
]
const folder = '.codex-qa/nvme/'
mkdirSync(folder,{ recursive: true })
const hashes = new Set()
for (const [, asset] of entries) {
  const file = readFileSync('public/models/x870/' + asset + '.glb')
  const scene = JSON.parse(file.toString('utf8',20,20 + file.readUInt32LE(12)))
  const mesh = scene.meshes.find(m => /substrate|PCB/.test(m.name))
  const positions = mesh.primitives.map(p => scene.accessors[p.attributes.POSITION])
  assert.equal(Math.round(Math.max(...positions.map(p=>p.max[0]))*1000),40)
  assert.equal(Math.round(Math.min(...positions.map(p=>p.min[0]))*1000),-40)
  assert.equal(Math.round(Math.max(...positions.map(p=>p.max[2]))*1000),11)
  hashes.add(createHash('sha256').update(file).digest('hex'))
}
assert.equal(hashes.size, entries.length)
const b = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const p = await b.newPage({viewport:{width:1300,height:840}})
const errors = []
p.on('pageerror', e => errors.push(e.message))
p.on('response', r => { if (r.status() >= 400) errors.push(r.url()) })
const click = text => p.getByText(text,{exact:true}).first().click({timeout:9000})
const category = p.locator('[data-category=SSD]')
const snap = async name => {
  await p.waitForTimeout(2350)
  await p.screenshot({path:folder+name+'.png'})
  console.log(name)
}
try {
  for (const [id,asset,name] of entries) {
    const response = p.waitForResponse(r => r.url().endsWith('/'+asset+'.glb') && r.ok())
    const board = p.waitForResponse(r => r.url().endsWith('/board.glb') && r.ok())
    await p.goto('http://127.0.0.1:5189/?studio=101&kit='+id)
    await response
    await board
    await p.waitForTimeout(6100)
    await category.click()
    assert.equal(await category.locator('small').innerText(),name)
    await snap(asset+'-mount')
    await click('单件')
    await snap(asset)
    await click('整机')
    await category.click()
    await p.locator('.catalog section button').last().click()
    await p.locator('[data-sku="'+id+'"]').click()
    await p.locator('.catalog .hot').click()
    await p.getByText('固态硬盘已就位').waitFor({timeout:8000})
    await click('整机')
    const box=await p.locator('.stage canvas').boundingBox()
    await p.mouse.move(box.x+box.width*.48,box.y+box.height*.47)
    await p.mouse.wheel(0,-210)
    await p.mouse.down()
    await p.mouse.move(box.x+box.width*.42,box.y+box.height*.49,{steps:5})
    await p.mouse.up()
  }
  await p.setViewportSize({width:360,height:830})
  await snap('narrow')
  assert.equal(await p.evaluate(()=>localStorage.getItem('lab101-assembly-2')),null)
  await click('退出预览')
  await p.waitForFunction(()=>!new URL(location.href).searchParams.has('kit'))
  assert.deepEqual(errors,[])
}finally{await b.close()}
