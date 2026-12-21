import { useMemo, useEffect } from 'react'
import * as T from 'three'
const surfaces = new Map()
export function grain(finish = 'brushed') {
  if (surfaces.has(finish)) return surfaces.get(finish)
  const n = 512,
    buf = new Uint8Array(n * n * 4)
  let seed = 3
  const noise = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let y = 0; y < n; y++) {
    const line = noise() * (finish === 'brushed' ? 56 : 8)
    for (let x = 0; x < n; x++) {
      const value = finish === 'walnut'
        ? 141 + noise()*35 + 36*Math.sin(x*0.42+Math.sin(y/69)*1.4+Math.sin(x/54+y/123)*3)
        : 104 + noise() * 89 + line
      buf.set([value, value, value, 255], (y * n + x) * 4)
    }
  }
  const alloy = new T.DataTexture(buf, n, n)
  alloy.wrapS = alloy.wrapT = T.RepeatWrapping
  alloy.generateMipmaps = true
  alloy.magFilter = T.LinearFilter
  alloy.minFilter = T.LinearMipmapLinearFilter
  alloy.anisotropy = 4
  alloy.needsUpdate = true
  surfaces.set(finish, alloy)
  return alloy
}
export function Engraving({ item }) {
  const texture = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 640
    c.height = 680
    const g = c.getContext('2d')
    g.fillStyle = '#262727'
    g.textAlign = 'center'
    g.font = '600 67px Arial'
    g.fillText(item.name.split(' ')[0].toUpperCase(), 320, 210)
    g.font = 'bold 46px Arial'
    g.fillText(item.name.slice(item.name.indexOf(' ') + 1), 320, 281, 577)
    g.font = '32px monospace'
    g.fillText(item.compatible.socket + '   /   ' + item.power + ' W', 320, 358)
    g.font = '26px monospace'
    g.fillText('LAB 101    •    SAMPLE', 320, 415)
    for (let i = 0; i < 190; i++)
      if (Math.sin(i * 661) > 0.03) g.fillRect(476 + (i % 14) * 8, 490 + Math.floor(i / 14) * 8, 8, 8)
    const map = new T.CanvasTexture(c)
    map.anisotropy = 8
    map.colorSpace = T.SRGBColorSpace
    return map
  }, [item])
  useEffect(() => () => texture.dispose(), [texture])
  return (
    <mesh position={[0, 0, 0.048]}>
      <planeGeometry args={[0.304, 0.343]} />
      <meshBasicMaterial map={texture} transparent opacity={0.73} depthWrite={false} />
    </mesh>
  )
}
