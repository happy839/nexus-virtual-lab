import { useMemo, useEffect } from 'react'
import * as T from 'three'
import { Blower, Solid } from './Hardware'
import { Batch } from '../components/pc/Detail'

// Dimensions are in mm in the catalog. The open side faces +Z, front faces +X.
function Screen({ width, height, folded }) {
  const map = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 128
    c.height = 222
    const g = c.getContext('2d')
    g.fillStyle = 'white'
    g.fillRect(0,0,128,222)
    g.globalCompositeOperation = 'destination-out'
    for(let row=0;row<=4;row++) for(let col=-1;col<=2;col++){
      g.beginPath()
      for(let k=0;k<6;k++){
        const angle = Math.PI*(k+0.5)/3
        g.lineTo(col*64+(row%2)*32+29*Math.cos(angle),row*55.5+29*Math.sin(angle))
      }
      g.closePath()
      g.fill()
    }
    const texture = new T.CanvasTexture(c)
    texture.wrapS=texture.wrapT=T.RepeatWrapping
    texture.repeat.set(width/0.098,height/0.17)
    texture.anisotropy=8
    return texture
  },[width,height])
  useEffect(()=>()=>map.dispose(),[map])
  const shape = useMemo(()=>{
    const panel = new T.PlaneGeometry(width,height,folded?3:1,folded?5:1)
    if(folded){
      const p = panel.attributes.position
      for(const [i,d] of [[5,0.06],[10,0.091],[13,0.09],[18,0.05]]) p.setZ(i,d)
      panel.computeVertexNormals()
    }
    return panel
  },[width,height,folded])
  useEffect(()=>()=>shape.dispose(),[shape])
  return <mesh geometry={shape} receiveShadow>
    <meshStandardMaterial map={map} color="#32343a" side={T.DoubleSide} alphaTest={0.27}
      metalness={0.48} roughness={0.52} flatShading/>
  </mesh>
}

export default function Tower({ spec, run }) {
  const [d,w,h] = spec.dimensions.map(n=>n/100)
  const right = d-2.18, mid = right-d/2, side = w/2
  const wood = spec.front==='walnut', pop = spec.front==='pop'
  const lift = pop ? 0.86 : 0.17
  const size = spec.fanSize/100
  const screws = [-2.13,right-0.27].flatMap(x=>[0.15,1.07,h-0.11].map(y=>
    [x,y,side,0.048,0.048,0.022,'#a3a2a0']))
  return <group>
    <Solid p={[mid,h/2,-1.02]} d={[d-0.11,h-0.18,0.062]} />
    <Solid p={[mid,h-0.052,0]} d={[d,0.104,w]} />
    <Solid p={[mid,0.115,0]} d={[d,0.085,w]} />
    <Solid p={[-2.15,h/2,0]} d={[0.06,h-0.18,w]} />
    <Solid p={[mid-0.18,1.102,0]} d={[d-0.36,0.063,w]} c="#303339" />
    {[-2.13,right-0.27].map(x=><group key={x}>
      <Solid p={[x,h/2,side-0.04]} d={[0.093,h-0.11,0.068]}/>
      {[-1,1].map(a=><Solid key={a} p={[x+0.08,0.05,a*(side-0.24)]} d={[0.26,0.1,0.24]} c="#101115"/>)}
    </group>)}
    <Batch round items={screws} metal={0.73}/>
    <Batch items={screws.flatMap(([x,y,z])=>[[x,y,z+0.012,0.032,0.007,0.002,'#141416'],[x,y,z+0.012,0.007,0.032,0.002,'#141416']])}/>
    <Batch items={Array.from({length:spec.pcieSlots},(_,i)=>[-2.106,1.29+i*0.205,0.07,0.031,0.174,1.36,'#494b50'])}/>
    {spec.rearFan && <group position={[-2.106,h-0.81,0.16]} rotation={[0,Math.PI/2,0]}>
      <Blower size={1.2} run={run} lit={pop && run}/>
    </group>}
    <group position={[right-0.13,0,0]} rotation={[0,Math.PI/2,0]}>
      {[-1,1].map(a=><Solid key={a} p={[a*(side-0.054),h/2,0]} d={[0.105,h-0.1,0.25]} c="#17191e"/>)}
      {Array.from({length:spec.frontFans},(_,i)=><Blower key={i} size={size} run={run} lit={pop && run}
        p={[0,(h+lift)/2+(i-(spec.frontFans-1)/2)*size,-0.24]}/>)}
      <group position={[0,(h+lift-0.1)/2,0.014]}>
        <Screen width={w-0.18} height={h-lift-0.1} folded={spec.front==='facet'}/>
        {wood && Array.from({length:spec.frontFans===2?10:11},(_,i)=>{
          const count=spec.frontFans===2?10:11
          return <Solid key={i} p={[(i-(count-1)/2)*(w-0.22)/count,0,0.051]}
            d={[(w-0.22)/count*0.60,h-lift-0.1,0.087]} r={0.009}
            c={['#75452c','#946140','#825639','#6c412d'][i%4]} finish="walnut" m={0.02}/>
        })}
      </group>
      {pop && <Solid p={[0,0.478,0.045]} d={[w-0.18,0.725,0.108]} c="#24272a"/>}
    </group>
    <group position={[right-0.48,h+0.002,0.46]} rotation={[-Math.PI/2,0,0]}>
      <Batch round metal={0.78} items={[[0,0,0,0.16,0.16,0.018,wood?'#b88d52':'#696c73'],[0,0,0.01,0.13,0.13,0.008,'#28292b']]}/>
      <Batch items={[0.232,0.434].flatMap(y=>[[0,y,0,0.079,0.154,0.008,'#101013'],[0.014,y,0.005,0.022,0.121,0.006,'#4a687e']])}/>
    </group>
  </group>
}
