import { chromium } from 'playwright-core'

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
})
const page = await browser.newPage({ viewport: { width: 900, height: 700 } })
page.on('console', (m) => console.log('[c]', m.text().slice(0, 200)))
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded' })

const result = await page.evaluate(async () => {
  const url = '/hardware/gpu-rtx4070s-12g.jpg'
  const img = new Image()
  await new Promise((res, rej) => {
    img.onload = res
    img.onerror = () => rej(new Error('load fail'))
    img.src = url
  })

  const c = document.createElement('canvas')
  c.width = img.naturalWidth
  c.height = img.naturalHeight
  const ctx = c.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(img, 0, 0)

  let readable = true
  let data = null
  try {
    data = ctx.getImageData(0, 0, c.width, c.height).data
  } catch (e) {
    readable = false
  }

  if (!readable) return { readable, w: c.width, h: c.height }

  const px = (x, y) => {
    const i = (y * c.width + x) * 4
    return [data[i], data[i + 1], data[i + 2], data[i + 3]]
  }

  // 统计纯白像素占比
  let white = 0
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] > 235 && data[i + 1] > 235 && data[i + 2] > 235) white += 1
  }

  return {
    readable,
    w: c.width,
    h: c.height,
    tl: px(0, 0),
    tr: px(c.width - 1, 0),
    bl: px(0, c.height - 1),
    br: px(c.width - 1, c.height - 1),
    whiteRatio: +(white / (data.length / 4)).toFixed(3),
  }
})

console.log('CANVAS', JSON.stringify(result, null, 1))
await browser.close()
