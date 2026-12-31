import * as T from "three"
import {FullScreenQuad} from "three/examples/jsm/postprocessing/Pass.js"

// Ink only visible depth breaks. Internal triangulation and edges behind
// the façade should not show up in an architectural elevation.
export function elevationInk(renderer) {
  const target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1)})
  const uniforms={surface:{value:target.texture},depths:{value:target.depthTexture},
    pixel:{value:new T.Vector2()},range:{value:1},section:{value:false}}
  const material=new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 uv0;
      void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 uv0;
      uniform sampler2D surface,depths;
      uniform vec2 pixel;
      uniform float range;
      uniform bool section;
      float depth(vec2 delta){return texture2D(depths,uv0+delta).r;}
      void main(){
        vec3 color=texture2D(surface,uv0).rgb;
        float z=depth(vec2(0.));
        vec2 dx=vec2(pixel.x,0.),dy=vec2(0.,pixel.y);
        float change=max(max(depth(dx),depth(-dx)),max(depth(dy),depth(-dy)))-z;
        float line=smoothstep(.09,.25,change*range);
        if(z<.99999){
          float distanceShade=clamp((z-.16667)*12.+.5,0.,1.);
          color=mix(color,vec3(.96,.945,.88),section?.57:.09+distanceShade*.21);
          color=mix(color,vec3(.028,.031,.024),line*(section?.49:.83));
        }
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  })
  const quad=new FullScreenQuad(material)
  return {
    draw(scene,camera) {
      const canvas=renderer.domElement
      const ratio=Math.min(2/renderer.getPixelRatio(),3072/Math.max(canvas.width,canvas.height))
      target.setSize(Math.max(1,Math.round(canvas.width*ratio)),Math.max(1,Math.round(canvas.height*ratio)))
      uniforms.pixel.value.set(renderer.getPixelRatio()/canvas.width,renderer.getPixelRatio()/canvas.height)
      uniforms.range.value=camera.far-camera.near
      uniforms.section.value=renderer.clippingPlanes.length>0
      renderer.setRenderTarget(target)
      renderer.render(scene,camera)
      renderer.setRenderTarget(null)
      quad.render(renderer)
    },
    dispose(){target.dispose();material.dispose();quad.dispose()}
  }
}
