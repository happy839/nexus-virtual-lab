import { useEffect, useState } from 'react'
import * as THREE from 'three'

/**
 * 产品图贴图加载器。
 * 官方产品图多为纯白/纯灰底，直接贴进深色机箱会出现白块，
 * 这里用「从四边泛洪」的方式抠掉背景，保留产品内部的白色区域。
 */

const textureCache = new Map()
const pendingCache = new Map()

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    // 同源图片不要设置 crossOrigin，否则会触发 CORS 检查并污染 canvas
    if (!url.startsWith('/') && !url.startsWith(location.origin)) {
      img.crossOrigin = 'anonymous'
    }
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`image load failed: ${url}`))
    img.src = url
  })
}

function cutoutBackground(img) {
  const width = img.naturalWidth || img.width
  const height = img.naturalHeight || img.height
  if (!width || !height) return img

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(img, 0, 0, width, height)

  let imageData
  try {
    imageData = ctx.getImageData(0, 0, width, height)
  } catch {
    return canvas
  }

  const { data } = imageData

  // 取四条边的平均色作为背景参考
  let r = 0
  let g = 0
  let b = 0
  let n = 0
  const sample = (x, y) => {
    const i = (y * width + x) * 4
    r += data[i]
    g += data[i + 1]
    b += data[i + 2]
    n += 1
  }
  for (let x = 0; x < width; x += Math.max(1, Math.floor(width / 64))) {
    sample(x, 0)
    sample(x, height - 1)
  }
  for (let y = 0; y < height; y += Math.max(1, Math.floor(height / 64))) {
    sample(0, y)
    sample(width - 1, y)
  }
  r /= n
  g /= n
  b /= n

  const isLight = r > 200 && g > 200 && b > 200
  const tol = isLight ? 30 : 24

  const visited = new Uint8Array(width * height)
  const stack = []

  const tryPush = (x, y) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return
    const p = y * width + x
    if (visited[p]) return
    const i = p * 4
    if (
      Math.abs(data[i] - r) <= tol &&
      Math.abs(data[i + 1] - g) <= tol &&
      Math.abs(data[i + 2] - b) <= tol
    ) {
      visited[p] = 1
      stack.push(p)
    }
  }

  for (let x = 0; x < width; x += 1) {
    tryPush(x, 0)
    tryPush(x, height - 1)
  }
  for (let y = 0; y < height; y += 1) {
    tryPush(0, y)
    tryPush(width - 1, y)
  }

  while (stack.length) {
    const p = stack.pop()
    const i = p * 4
    data[i + 3] = 0
    const x = p % width
    const y = (p - x) / width
    tryPush(x - 1, y)
    tryPush(x + 1, y)
    tryPush(x, y - 1)
    tryPush(x, y + 1)
  }

  // 边缘羽化，避免硬锯齿
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const p = y * width + x
      if (visited[p]) continue
      const i = p * 4
      let transparentNeighbors = 0
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        if (visited[(y + dy) * width + (x + dx)]) transparentNeighbors += 1
      }
      if (transparentNeighbors >= 2) data[i + 3] = Math.min(data[i + 3], 120)
      else if (transparentNeighbors === 1) data[i + 3] = Math.min(data[i + 3], 210)
    }
  }

  ctx.putImageData(imageData, 0, 0)

  // 按不透明像素裁掉四周留白，避免贴图变形
  let minX = width
  let minY = height
  let maxX = 0
  let maxY = 0
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (data[(y * width + x) * 4 + 3] > 16) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
        }
    }
  }

  if (maxX <= minX || maxY <= minY) return canvas

  const pad = 2
  minX = Math.max(0, minX - pad)
  minY = Math.max(0, minY - pad)
  maxX = Math.min(width - 1, maxX + pad)
  maxY = Math.min(height - 1, maxY + pad)

  const trimW = maxX - minX + 1
  const trimH = maxY - minY + 1
  if (trimW < 8 || trimH < 8) return canvas

  const trimmed = document.createElement('canvas')
  trimmed.width = trimW
  trimmed.height = trimH
  trimmed.getContext('2d').drawImage(canvas, minX, minY, trimW, trimH, 0, 0, trimW, trimH)
  return trimmed
}

/** 在给定框内按产品图比例等比缩放 */
export function fitPlane(product, maxWidth, maxHeight) {
  const aspect = product?.aspect || 1
  let width = maxWidth
  let height = maxWidth / aspect
  if (height > maxHeight) {
    height = maxHeight
    width = maxHeight * aspect
  }
  return [Math.max(0.01, width), Math.max(0.01, height)]
}

async function buildTexture(url) {
  const img = await loadImage(url)
  const canvas = cutoutBackground(img)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  texture.needsUpdate = true
  return { texture, aspect: canvas.width / canvas.height }
}

export function getProductTexture(url) {
  if (!url) return Promise.resolve(null)
  if (textureCache.has(url)) return Promise.resolve(textureCache.get(url))
  if (pendingCache.has(url)) return pendingCache.get(url)
  const task = buildTexture(url)
    .then((result) => {
      textureCache.set(url, result)
      pendingCache.delete(url)
      return result
    })
    .catch(() => {
      pendingCache.delete(url)
      return null
    })
  pendingCache.set(url, task)
  return task
}

export function useProductTexture(url) {
  const [state, setState] = useState(() => (url ? textureCache.get(url) ?? null : null))

  useEffect(() => {
    if (!url) {
      setState(null)
      return undefined
    }
    const cached = textureCache.get(url)
    if (cached) {
      setState(cached)
      return undefined
    }
    let alive = true
    getProductTexture(url).then((result) => {
      if (alive) setState(result)
    })
    return () => {
      alive = false
    }
  }, [url])

  return state
}
