import { chromium } from 'playwright-core'

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
})
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  userAgent:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
})

const keyword = process.argv[2] || 'NZXT Kraken 360'
const url = `https://detail.zol.com.cn/index.php?c=SearchList&keyword=${encodeURIComponent(keyword)}`
console.log('search:', url)

await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 })
await page.waitForTimeout(2500)

const info = await page.evaluate(() => {
  const links = Array.from(document.querySelectorAll('a'))
    .map((a) => a.href)
    .filter((h) => /detail\.zol\.com\.cn\/[a-z_]+\/?(index\.html)?$/.test(h) || /detail\.zol\.com\.cn\/[a-z_]+\/index\.html/.test(h))
  const imgs = Array.from(document.querySelectorAll('img'))
    .map((i) => i.src)
    .filter((s) => s.includes('zol-img.com.cn'))
  return { title: document.title, links: [...new Set(links)].slice(0, 6), imgs: [...new Set(imgs)].slice(0, 8) }
})
console.log(JSON.stringify(info, null, 1))

await browser.close()
