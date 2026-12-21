import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

const reference = JSON.parse(readFileSync('src/studio/remaining-board-reference.json','utf8'))
const library = JSON.parse(readFileSync('src/data/hardware/pc-hardware.json','utf8'))

const variant = process.argv.includes('--remaining') ? 'remaining' : process.argv.includes('--amd') ? 'amd' : process.argv.includes('--lga1700') ? 'lga1700' : process.argv.includes('--latest') ? 'latest' : process.argv.includes('--am5') ? 'am5' : 'original'
const batch = variant === 'remaining'
  ? Object.entries(reference)
      .map(([sku,board]) => [sku,board.asset,board.ddr4 ? 'DDR4' : 'DDR5'])
  : variant === 'amd' ? [
  ['mb-b650-atx','aorusB650EliteAX'],
  ['mb-b650e','rogB650EE'],
  ['mb-b550-atx','tufB550Plus','DDR4'],
] : variant === 'lga1700' ? [
  ['mb-z790-tuf-ddr5','tufZ790PlusWifi'],
  ['mb-b760-atx','primeB760Plus'],
  ['mb-b660-atx','primeB660PlusD4','DDR4'],
  ['mb-b760m-ds3h-ddr4','gigabyteB760MDS3HD4','DDR4'],
  ['mb-z890-atx','rogZ890A'],
] : variant === 'latest' ? [
  ['mb-x870','primeX870P'],
  ['mb-x870e','rogX870EE'],
  ['mb-h810m','gigabyteH810MK'],
] : variant === 'am5' ? [
  ['mb-x670e-strix','rogX670EA'],
  ['mb-b650m','tufB650M'],
  ['mb-b650e-master','aorusB650EMaster'],
] : [
  ['mb-b760m-a-ddr5','proB760'],
  ['mb-a620m-k','primeA620'],
  ['mb-h610m-ddr5','primeH610'],
]
const requestedSkus = process.argv.filter(arg => arg.startsWith('mb-'))
const variants = requestedSkus.length ? batch.filter(([sku]) => requestedSkus.includes(sku)) : batch
assert.ok(variants.length, 'No board matches the requested review')
const digests = new Set()
for (const [sku,asset,memoryType='DDR5'] of variants) {
  const file = readFileSync('public/models/x870/'+asset+'.glb')
  const gltf = JSON.parse(file.toString('utf8',20,20+file.readUInt32LE(12)))
  const socket = gltf.meshes.some(mesh => mesh.name.startsWith('Processor socket and retention hardware'))
  assert.ok(socket,asset+' CPU socket')
  if (variant !== 'remaining') continue
  const digest = createHash('sha256').update(file).digest('hex')
  assert.ok(!digests.has(digest),asset+' unique asset')
  digests.add(digest)
  const spec = reference[sku]
  const item = library.items.find(i=>i.id===sku)
  assert.equal(item.compatible.memorySlots,spec.dimm.length,sku+' DIMM count')
  assert.equal(item.compatible.memoryType,memoryType,sku+' DIMM type')
  for (const group of ['Plated standoff rings',memoryType+' keyed sockets','Expansion slots','M2 ports and standoff threads','Rear connector housings']) {
    assert.ok(gltf.meshes.some(mesh=>mesh.name.startsWith(group)),asset+' '+group)
  }
  const pcb = gltf.meshes.find(mesh=>mesh.name.startsWith('Fibreglass and copper layers'))
  const bounds = gltf.accessors[pcb.primitives[0].attributes.POSITION]
  const dimensions = [bounds.max[0]-bounds.min[0],bounds.max[2]-bounds.min[2]]
  for (const [i,value] of dimensions.entries()) {
    assert.ok(Math.abs(value-spec.size[i]/10)<.0005,asset+' PCB dimensions')
  }
  const photo = gltf.materials.find(m=>m.name.startsWith('Silkscreen '))
  assert.ok(photo?.pbrMetallicRoughness?.baseColorTexture,asset+' diffuse map')
  assert.ok(gltf.materials.some(m=>m.name==='Contact' && m.pbrMetallicRoughness.metallicFactor>.5),asset+' metal contacts')
}
const browser=await chromium.launch({ channel:'chrome', args:['--enable-unsafe-swiftshader'] })
let page
const folder=variant === 'original' ? '.codex-qa/boards/' : '.codex-qa/'+variant+'-boards/'
mkdirSync(folder,{recursive:true})
const errors=[]
const click = text => page.getByText(text,{exact:true}).first().click({timeout:9000})
const pick = type => page.locator('[data-category="'+type+'"]').click()
const snap = async name => {
  await page.waitForTimeout(2200)
  await page.screenshot({path:folder+name+'.png'})
  console.log(name)
}
try {
  for(const [index,[id,file,memoryType='DDR5']] of variants.entries()){
    page=await browser.newPage({viewport:{width:1300,height:840}})
    page.setDefaultTimeout(14000)
    page.on('pageerror',error=>{errors.push(error.message); console.error(id,error.message)})
    page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
    await Promise.all([
      page.waitForResponse(r=>r.url().endsWith('/'+file+'.glb') && r.ok()),
      page.goto('http://127.0.0.1:5189/?studio=101&kit='+id),
    ])
    assert.match(await page.locator('[data-category="Memory"] small').innerText(),new RegExp(memoryType))
    await page.waitForTimeout(5300)
    await snap(file+'-mounted')
    await pick('Motherboard')
    const row=page.locator('[data-sku="'+id+'"]')
    assert.match(await row.innerText(),/Blender 建模/)
    await click('单件')
    await snap(file)
    const canvas=await page.locator('.stage canvas').boundingBox()
    await page.mouse.move(canvas.x+canvas.width*.51,canvas.y+canvas.height*.48)
    await page.mouse.wheel(0,-260)
    await page.mouse.down()
    await page.mouse.move(canvas.x+canvas.width*.43,canvas.y+canvas.height*.49,{steps:7})
    await page.mouse.up()
    await click('整机')
    if (memoryType === 'DDR4') {
      await pick('Memory')
      await page.locator('[data-sku="ram-32-ddr5-6000"]').click()
      await page.locator('.catalog .hot').click()
      assert.match(await page.locator('.legend').innerText(),/DDR4|DDR5/)
      assert.match(await page.locator('[data-category="Memory"] small').innerText(),/DDR4/)
      await click('整机')
    }
    await pick('SSD')
    await page.locator('.catalog section button').last().click()
    await page.locator('[data-sku="ssd-kst-kc3000-2048"]').click()
    await page.locator('.catalog .hot').click()
    await page.getByText('固态硬盘已就位').waitFor()
    await click('整机')
    if(index===variants.length-1){
      await page.setViewportSize({width:360,height:815})
      await snap(file+'-narrow')
    }
    await click('退出预览')
    assert.equal(await page.evaluate(()=>localStorage.getItem('lab101-assembly-2')),null)
    assert.equal(new URL(page.url()).searchParams.has('kit'),false)
    assert.deepEqual(errors,[])
    await page.close()
  }
} catch(error){
  if(page && !page.isClosed()) await page.screenshot({path:folder+'failure.png'}).catch(()=>{})
  throw error
} finally {
  await browser.close()
}
