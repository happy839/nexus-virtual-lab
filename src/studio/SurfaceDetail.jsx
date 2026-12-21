import { useEffect, useMemo } from 'react'
import * as T from 'three'
import { Batch } from '../components/pc/Detail'
import { grain } from './Material'

// Silk screen and foil use scene lighting, including grazing reflections.
export function Marking({ title, line, accent = '#a8b4bf', position, rotation, width, height, paper = false }) {
  const map = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1024
    canvas.height = 320
    const ctx = canvas.getContext('2d')
    const ink = paper ? '#17191c' : '#e3e5e5'
    ctx.fillStyle = paper ? '#dfdfda' : '#121418'
    ctx.fillRect(0,0,1024,320)
    ctx.fillStyle = accent
    ctx.fillRect(0,0,19,320)
    ctx.fillRect(48,177,924,5)
    ctx.fillStyle = ink
    ctx.font = '700 91px Arial, Microsoft YaHei'
    ctx.fillText(title,45,128,920)
    ctx.font = 'bold 48px monospace'
    ctx.fillText(line,48,263,598)
    // Decorative bars only, no invented serial numbers or certification marks.
    let x = 684
    for (let i = 0; x < 968; i++) {
      const w = 2 + (title.charCodeAt(i % title.length) % 7)
      ctx.fillRect(x,212,w,66)
      x += w + 3
    }
    const texture = new T.CanvasTexture(canvas)
    texture.colorSpace = T.SRGBColorSpace
    texture.anisotropy = 8
    return texture
  }, [title,line,accent,paper])
  useEffect(() => () => map.dispose(), [map])
  return <mesh position={position} rotation={rotation} receiveShadow>
    <planeGeometry args={[width,height]} />
    <meshStandardMaterial map={map} metalness={paper ? 0 : 0.21} roughness={0.66} bumpMap={grain('paper')} bumpScale={0.00012} />
  </mesh>
}

// Approximate solder lands follow the installed board footprint, not a routed netlist.
export function BoardBack({ l }) {
  const { pads, plate } = useMemo(() => {
    const pads = [], plate = []
    const [x,y] = l.cpu
    const add = (u,v,d=0.009) => {
      if (u>0.01 && u<l.w-0.01 && v>0.01 && v<l.h-0.01)
        pads.push([u,-v,-0.004,d,d,0.008,'#b1b4b0'])
    }
    for (let lane=0; lane<l.n; lane++)
      for (let i=0; i<144; i++)
        for (const side of [-1,1])
          add(l.ram[0]+lane*(l.pitch ?? 0.135)+side*(i%2 ? 0.018 : 0.033),l.ram[1]+(i-71.5)*0.0089,0.007)
    for (const side of [-1,1]) {
      for (let i=0;i<12;i++) add(l.power[0]+side*0.021,l.power[1]+(i-5.5)*0.042,0.019)
      for (let i=0;i<82;i++) add(0.29+i*0.01+(i>10?0.025:0),l.slot+side*0.019)
      plate.push([x+side*0.255,-y,-0.014,0.087,0.578,0.026,'#72777a'],
        [x,-y+side*0.245,-0.014,0.43,0.087,0.026,'#72777a'])
      for (const t of [-1,1]) pads.push([x+side*0.255,-y+t*0.245,-0.033,0.061,0.061,0.014,'#27292d'])
    }
    for (let i=0;i<12;i++) for(let j=0;j<10;j++){
      const u=x+(i-5.5)*0.028, v=-y+(j-4.5)*0.035
      plate.push([u,v,-0.004,0.012,0.018,0.008,'#806a51'])
      for (const k of [-1,1]) plate.push([u,v+k*0.009,-0.005,0.012,0.005,0.009,'#b6b4aa'])
    }
    return {pads,plate}
  },[l])
  return <group position={l.at([0,0],l.crop ? -0.001 : -0.0201)}>
    <Batch round items={pads} metal={0.79}/>
    <Batch items={plate} metal={0.62}/>
  </group>
}
