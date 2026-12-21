import * as T from 'three'
import { useMemo, useEffect } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

// Resolve the multisampled linear HDR buffer once. Sample opposing depths so
// tilted flat faces cancel out, preserving the narrow contact shadows.
const fragmentShader = `
varying vec2 uv0;
uniform sampler2D hdr;
uniform sampler2D depths;
uniform vec2 pixel;
uniform vec2 clip;
float zAt(vec2 p){
 float d=texture2D(depths,p).r;
 return clip.x*clip.y/(clip.y-d*(clip.y-clip.x));
}
float occlusion(float gap,float rad){
 return smoothstep(.001,.14*rad,gap)*(1.-smoothstep(rad,rad*3.,gap));
}
void main(){
 vec4 base=texture2D(hdr,uv0);
 float z=zAt(uv0);
 float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
 float a=noise*3.14;
 vec2 axis=vec2(cos(a),sin(a));
 vec3 glow=vec3(0.);
 float ao=0.;
 for(int i=0;i<12;i++){
   float f=(float(i)+.6)/12.;
   float rad=.009+.25*f*f;
   vec2 off=axis*pixel*clamp(rad/(.612*z*pixel.y),1.5,46.);
   if(base.a>.5){
    float u=z-zAt(uv0+off),v=z-zAt(uv0-off);
    ao+=max(0.,occlusion(u,rad)+occlusion(v,rad)-.92*occlusion(-min(u,v),rad));
   }
   vec2 b=axis*pixel*(1.+f*6.);
   vec3 light=max(textureLod(hdr,uv0+b,1.+3.*f).rgb,textureLod(hdr,uv0-b,1.+3.*f).rgb);
   glow+=max(light-vec3(.74),vec3(0.))*(1.-f*.52);
   axis=mat2(-.73737,.67549,-.67549,-.73737)*axis;
 }
 base.rgb*=exp(-ao*.094);
 base.rgb+=glow*.014;
 base.a=clamp(base.a+length(glow)*.011,0.,1.);
 gl_FragColor=base;
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`
export default function Finish() {
  const { gl, camera, size } = useThree()
  const { quad, target } = useMemo(() => {
    const target = new T.WebGLRenderTarget(1, 1, {
      type: T.HalfFloatType,
      generateMipmaps: true,
      minFilter: T.LinearMipMapLinearFilter,
      samples: Math.min(4, gl.capabilities.maxSamples),
      depthTexture: new T.DepthTexture(1, 1),
    })
    const quad = new FullScreenQuad(
      new T.ShaderMaterial({
        uniforms: {
          hdr: { value: target.texture },
          depths: { value: target.depthTexture },
          pixel: { value: new T.Vector2() },
          clip: { value: new T.Vector2(camera.near, camera.far) },
        },
        vertexShader: 'varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader,
        depthTest: false,
        depthWrite: false,
        blending: T.NoBlending,
      }),
    )
    return { target, quad }
  }, [gl, camera])
  useEffect(() => {
    const ratio = Math.min(gl.getPixelRatio(), 1750 / Math.max(size.width, size.height))
    const w = Math.max(1, Math.floor(size.width * ratio)),
      h = Math.max(1, Math.floor(size.height * ratio))
    target.setSize(w, h)
    quad.material.uniforms.pixel.value.set(1 / w, 1 / h)
  }, [gl, size, quad, target])
  useEffect(
    () => () => {
      target.dispose()
      quad.material.dispose()
      quad.dispose()
    },
    [quad, target],
  )
  useFrame(({ scene }) => {
    if (!gl.extensions.has('EXT_color_buffer_float')) {
      gl.render(scene, camera)
      return
    }
    gl.setRenderTarget(target)
    gl.render(scene, camera)
    gl.setRenderTarget(null)
    quad.render(gl)
  }, 1)
  return null
}
