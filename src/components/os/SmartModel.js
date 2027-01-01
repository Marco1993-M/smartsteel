import {exteriorFinishes,finishKey} from "../../lib/exteriorFinishes.mjs"
import {useEffect,useRef,useState} from "react"
import * as T from "three"
import {OrbitControls} from "three/examples/jsm/controls/OrbitControls.js"
import {elevationInk} from "./elevationInk"
import {EffectComposer} from "three/examples/jsm/postprocessing/EffectComposer.js"
import {RenderPass} from "three/examples/jsm/postprocessing/RenderPass.js"
import {GTAOPass} from "three/examples/jsm/postprocessing/GTAOPass.js"
import {OutputPass} from "three/examples/jsm/postprocessing/OutputPass.js"
import {directions,sectionRange} from "../../lib/modelSection.mjs"
import {ModelDrawing,CutControl} from "./ModelDrawing"
import {smartModel} from "../../lib/smartModel.mjs"
import {RotateCcw,Layers,Maximize2,Minimize2} from "lucide-react"

function mesh(triangles,glazing=false) {
  const vertices=[],colors=[],color=new T.Color()
  for(const face of triangles) {
    color.set(face.finish?exteriorFinishes[finishKey(face.finish)][1]:face.color)
    for(const p of face.points) {
      vertices.push(...p.map(v=>v/1000))
      if(glazing) {
        const mix=Math.min(1,p[1]/2900)
        colors.push(.074+.26*mix,.106+.30*mix,.118+.32*mix)
      } else colors.push(color.r,color.g,color.b)
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute("position",new T.Float32BufferAttribute(vertices,3))
  geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3))
  geometry.computeVertexNormals()
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:glazing?.19:.84,metalness:glazing?.14:0,side:T.DoubleSide})
  const object=new T.Mesh(geometry,material)
  object.castShadow=object.receiveShadow=true
  return object
}

const button="flex items-center gap-1.5 rounded-lg px-3 py-2 hover:bg-stone-100 aria-pressed:bg-orange-50 aria-pressed:text-[#ab3218]"
export default function SmartModel({walls,roofs,doors,exterior,spec,expanded,expand,interior,inspect,printView}) {
  const host=useRef(null),api=useRef(null)
  const hasDeck=!!interior?.boxes.length
  const [off,toggle]=useState(inspect&&hasDeck)
  const [isolate,solo]=useState(false)
  const [error,setError]=useState(false)
  const [view,setView]=useState(printView||(inspect&&hasDeck?"Mezzanine":"Courtyard"))
  const [mode,setMode]=useState("Model")
  const [face,setFace]=useState("Front")
  const [fraction,setFraction]=useState(.61)
  const [projection,project]=useState(null)
  const drawing=mode!=="Model",section=mode==="Section"
  const {axis,sign,start,end}=sectionRange(roofs.wings,face)
  const at=start+Math.round((end-start)*fraction)
  const ready=roofs.wings.length>0
  useEffect(()=>{
    if(!ready) return
    const node=host.current
    let renderer
    try {renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:!!printView})}
    catch {setError(true);return}
    renderer.setPixelRatio(printView?2:Math.min(devicePixelRatio,2))
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=T.PCFShadowMap
    node.appendChild(renderer.domElement)
    const scene=new T.Scene()
    scene.background=new T.Color("#f6f4eb")
    const camera=new T.OrthographicCamera()
    const controls=new OrbitControls(camera,renderer.domElement)
    controls.maxPolarAngle=Math.PI*.493
    controls.minZoom=.4;controls.maxZoom=12
    controls.screenSpacePanning=true
    const data=smartModel({walls,roofs,doors,exterior,spec,interior})
    const glazing=mesh(data.body.filter(f=>f.color==="#82979c"),true)
    glazing.castShadow=false
    const body=mesh(data.body.filter(f=>f.color!=="#82979c")),roof=mesh(data.roof)
    const floor=mesh((data.interior??[]).filter(t=>t.color!=="#82979c"))
    const glass=mesh((data.interior??[]).filter(t=>t.color==="#82979c"),true)
    glass.material.transparent=true
    glass.material.opacity=.32
    glass.material.depthWrite=false
    glass.castShadow=false
    const model=new T.Group()
    model.add(body,roof,glazing,floor,glass)
    const bounds=new T.Box3().setFromObject(model)
    const centre=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3())
    const span=size.length()
    model.position.copy(centre).negate()
    model.updateMatrixWorld(true)
    const ground=new T.Mesh(new T.PlaneGeometry(span*40,span*40),new T.ShadowMaterial({opacity:.145}))
    ground.rotation.x=-Math.PI/2
    ground.position.y=-size.y/2-.002
    ground.receiveShadow=true
    const sun=new T.DirectionalLight(0xfff7ed,2.25)
    sun.position.set(.8,1,-.55).multiplyScalar(span)
    sun.castShadow=true
    sun.shadow.mapSize.set(2048,2048)
    const d=span*.7
    Object.assign(sun.shadow.camera,{left:-d,right:d,bottom:-d,top:d,near:.1,far:span*3})
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.radius=3.5
    sun.shadow.normalBias=.012
    sun.shadow.bias=-.00008
    scene.add(model,ground,new T.HemisphereLight(0xf3f7ff,0xe4dfd6,1.85),sun)
    let name="Courtyard",active=false,frame=0
    const target=new T.WebGLRenderTarget(1,1,{samples:Math.min(renderer.capabilities.maxSamples,4)})
    const ink=elevationInk(renderer)
    const composer=new EffectComposer(renderer,target)
    const ao=new GTAOPass(scene,camera,1,1,undefined,{radius:.6,thickness:.7,samples:8})
    ao.blendIntensity=.42
    const output=new OutputPass()
    const pass=new RenderPass(scene,camera)
    composer.addPass(pass);composer.addPass(ao);composer.addPass(output)
    const draw=()=>{
      cancelAnimationFrame(frame)
      frame=requestAnimationFrame(()=>{
        if(directions[name]) {if(renderer.clippingPlanes.length) ink.draw(scene,camera)}
        else if(active || !renderer.extensions.has("EXT_color_buffer_float")) renderer.render(scene,camera)
        else composer.render()
        if(printView&&name===printView)renderer.domElement.dataset.ready="true"
      })
    }
    const fit=()=>{
      const width=node.clientWidth,height=node.clientHeight
      if(!width||!height) return
      renderer.setSize(width,height)
      composer.setSize(Math.floor(width*renderer.getPixelRatio()),Math.floor(height*renderer.getPixelRatio()))
      const aspect=width/height
      const side=directions[name]
      const across=side?.[0]?size.z:size.x
      const available=width-(width<600?146:202)
      const scale=Math.min(Math.max(100,available)/across,(height-116)/size.y)
      const h=side?height/(2*scale):Math.max(span*.37,span*.54/aspect)
      Object.assign(camera,{left:-h*aspect,right:h*aspect,top:h,bottom:-h,near:.01,far:span*12})
      if(side) {
        const shift=(width<600?34:44)/scale
        camera.left+=shift;camera.right+=shift
        project({width,height,scale:scale/1000,zero:height/2+centre.y*scale,
          mid:width/2-shift*scale,centre:centre.toArray(),data,extent:across*scale})
      }
      camera.updateProjectionMatrix()
      draw()
    }
    function orient(next) {
      name=next
      const side=directions[name]
      const dir=side||{Mezzanine:[.7,1.5,1],Courtyard:[.84,.62,1],Garage:[.65,.5,-1],Above:[0,1,.0001]}[name]
      controls.enabled=!side
      controls.maxPolarAngle=side?Math.PI/2:Math.PI*.493
      ground.visible=!side
      camera.position.set(...dir).normalize().multiplyScalar(span*2)
      controls.target.set(0,0,0)
      camera.zoom=name==="Above"?Math.min(span*.63/size.z,span*.92/size.x):1
      if(name==="Mezzanine"&&data.interior?.length) {
        const box=new T.Box3().setFromObject(floor)
        box.getCenter(controls.target)
        camera.position.add(controls.target)
        const extent=box.getSize(new T.Vector3()).length()
        camera.zoom=Math.min(6,span*.69/extent*Math.min(1,node.clientWidth/node.clientHeight))
      }
      controls.update()
      fit()
    }
    controls.addEventListener("change",draw)
    controls.addEventListener("start",()=>{active=true;setView("")})
    controls.addEventListener("end",()=>{active=false;draw()})
    const observer=new ResizeObserver(fit)
    observer.observe(node)
    api.current={orient,roof,body,glazing,draw,cut(axis,sign,at){
      const normal=new T.Vector3().setComponent(axis,-sign)
      renderer.clippingPlanes=at==null?[]:[new T.Plane(normal,sign*(at/1000-centre.getComponent(axis)))]
      sun.castShadow=at==null
      draw()
    }}
    orient("Courtyard")
    return ()=>{
      cancelAnimationFrame(frame)
      observer.disconnect()
      controls.dispose()
      for(const obj of [body,roof,glazing,ground,floor,glass]) {obj.geometry.dispose();obj.material.dispose()}
      sun.shadow.dispose()
      ink.dispose();ao.dispose();output.dispose();pass.dispose();composer.dispose()
      renderer.dispose()
      renderer.domElement.remove()
      api.current=null
    }
  },[ready,walls,roofs,doors,exterior,spec,interior,printView])
  useEffect(()=>{
    if(!api.current) return
    api.current.roof.visible=drawing||(!off&&!isolate)
    api.current.body.visible=api.current.glazing.visible=drawing||!isolate
    if(drawing||view) api.current.orient(drawing?face:view)
    else api.current.draw()
  },[view,off,roofs,drawing,face,isolate,interior])
  useEffect(()=>{api.current?.cut(axis,sign,section?at:null)},[axis,sign,section,at,roofs])
  if(!ready) return <p className="my-6 text-sm">Close an exterior outline in Edit to start Smart 3D.</p>
  if(printView)return error?<p role="alert">WebGL unavailable for 3D export.</p>:<div ref={host} style={{width:1280,height:960}}/>
  return <div className="mt-3 overflow-hidden rounded-xl border border-stone-200 bg-[#f6f4eb]">
    <div className="flex flex-wrap items-center gap-1 border-b border-black/5 bg-white/70 p-2 text-xs font-semibold">
      <div className="mr-2 flex rounded-lg bg-stone-100 p-0.5">
        {["Model","Section"].map(m=><button className={button+" aria-pressed:bg-white aria-pressed:shadow-sm"} key={m} aria-pressed={mode===m}
          onClick={()=>{setMode(m);if(m==="Model")setView("Courtyard")}}>{m}</button>)}
      </div>
      {drawing?Object.keys(directions).map(d=><button key={d} className={button} aria-pressed={d===face} onClick={()=>setFace(d)}>{d}</button>):<>
      {["Courtyard","Garage","Above"].map(v=><button className={button} key={v} aria-pressed={view===v}
        onClick={()=>{setView(v);api.current?.orient(v)}}>{v}</button>)}
      {hasDeck&&<>
        <button className={button} aria-pressed={view==="Mezzanine"} onClick={()=>{toggle(true);setView("Mezzanine");api.current?.orient("Mezzanine")}}>{interior.datums.length?"Mezzanine":"Stairs"}</button>
        <button className={button} aria-pressed={isolate} onClick={()=>{if(!isolate){toggle(true);setView("Mezzanine")}solo(!isolate)}}>{isolate?"Show building":"Isolate floor"}</button>
      </>}
      <button disabled={isolate} className={button+" ml-auto disabled:opacity-40"} aria-pressed={off} onClick={()=>toggle(!off)}><Layers size={15}/>{off?"Show roof":"Hide roof"}</button>
      <button className={button} aria-label="Reset 3D view" onClick={()=>{solo(false);toggle(false);setView("Courtyard");api.current?.orient("Courtyard")}}><RotateCcw size={15}/></button>
      </>}
      <button className={button+" ml-auto"} aria-label={expanded?"Exit full screen":"Full screen"} onClick={()=>expand(!expanded)}>{expanded?<Minimize2 size={15}/>:<Maximize2 size={15}/>}</button>
    </div>
    <div className="relative" style={{height:expanded?(section?"calc(100dvh - 290px)":"calc(100dvh - 180px)"):drawing?"clamp(340px,52vh,780px)":"clamp(390px,66vh,880px)"}}>
      <div ref={host} aria-label="Smart 3D model" className={drawing?"absolute inset-0":"absolute inset-0 cursor-grab active:cursor-grabbing"}/>
      {drawing && projection && <ModelDrawing {...{projection,mode,face,at,interior}} wings={roofs.wings}/>}
      {drawing && <div className="absolute left-5 top-4 font-serif text-xl">{face} <i>{section?"section":"elevation"}</i></div>}
      {error && <p className="absolute inset-8">WebGL is unavailable. Enable hardware acceleration or try another browser.</p>}
    </div>
    {section && <CutControl {...{face,at}} wings={roofs.wings} change={v=>setFraction((v-start)/(end-start))}/>}
    <div className="flex flex-wrap justify-between gap-2 px-5 py-3 text-xs text-stone-600">
      <span>{drawing?"Building levels · mm above finished floor · Front faces plan bottom":"Drag to orbit · Scroll to zoom · Right-drag to pan"}</span>
      <span>{roofs.wings.filter(w=>!w.covered).length} roof sections · {roofs.stack?.reduce((n,r)=>n+r.exterior.openings.length,0)??exterior.openings.length} exterior openings · Concept model</span>
    </div>
  </div>
}
