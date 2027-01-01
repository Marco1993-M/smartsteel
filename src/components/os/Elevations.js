import {useMemo,useState,useRef,useEffect} from "react"
import {Maximize2,Minimize2} from "lucide-react"
import {smartModel} from "../../lib/smartModel.mjs"
import {directions,sectionRange} from "../../lib/modelSection.mjs"
import {ModelDrawing} from "./ModelDrawing"

function bounds(data) {
  const min=[Infinity,Infinity,Infinity],max=min.map(()=>-Infinity)
  for(const layer of Object.values(data)) for(const tri of layer)
    for(const p of tri.points) p.forEach((v,i)=>{
      min[i]=Math.min(min[i],v)
      max[i]=Math.max(max[i],v)
    })
  return {min,max,centre:min.map((n,i)=>(n+max[i])/2000)}
}

export default function Elevations({walls,roofs,doors,exterior,spec,expanded,expand,interior,inspect,printFace}) {
  const [face,setFace]=useState(printFace||"Front")
  const [overlay,show]=useState(inspect)
  const host=useRef(null)
  const [{width,height},resize]=useState(printFace?{width:1200,height:550}:{width:0,height:0})
  const {wings}=roofs
  const ready=!!wings.length
  useEffect(()=>{
    if(!ready||printFace) return
    const observer=new ResizeObserver(([entry])=>resize(entry.contentRect))
    observer.observe(host.current)
    return ()=>observer.disconnect()
  },[ready,printFace])
  const data=useMemo(()=>ready?smartModel({walls,roofs,doors,exterior,spec}):null,[ready,walls,roofs,doors,exterior,spec])
  const box=useMemo(()=>data&&bounds(data),[data])
  if(!ready) return <p className="my-6 text-sm">Close an exterior outline in Edit to draw elevations.</p>
  const {min,max,centre}=box
  const across=2-sectionRange(wings,face).axis
  const span=max[across]-min[across]
  const small=width<600
  const scale=Math.min(Math.max(60,width-(small?166:292))/span,(height-116)/(max[1]-min[1]))
  const projection={data,width,height,centre,scale,mid:width/2-(small?36:48),extent:span*scale,zero:height/2+centre[1]*1000*scale}
  if(printFace)return <ModelDrawing mode="Elevations" {...{face,projection,wings,interior}}/>
  return <div className="mt-3 overflow-hidden rounded-xl border border-stone-200 text-xs">
    <div className="flex flex-wrap items-center gap-1 bg-stone-50 p-2 font-semibold">
      {Object.keys(directions).map(d=><button type="button" key={d} aria-pressed={d===face}
        className="rounded-lg px-3 py-2 hover:bg-white aria-pressed:bg-white aria-pressed:text-[#b53c20] aria-pressed:shadow-sm"
        onClick={()=>setFace(d)}>{d}</button>)}
      {!!interior?.boxes.length&&<button className="rounded-lg border px-3 py-2 aria-pressed:bg-orange-50 aria-pressed:text-orange-800" aria-pressed={overlay} onClick={()=>show(!overlay)}>{interior.datums.length?"Mezzanine":"Stair"} overlay</button>}
      <button type="button" className="ml-auto p-2" aria-label={expanded?"Exit full screen":"Full screen"} onClick={()=>expand(!expanded)}>{expanded?<Minimize2 size={16}/>:<Maximize2 size={16}/>}</button>
    </div>
    <div ref={host} className="relative bg-[#f6f4eb]" style={{height:expanded?"max(340px,calc(100dvh - 270px))":"clamp(340px,52vh,780px)"}}>
      {width>0 && <ModelDrawing key={face} mode="Elevations" {...{face,projection,wings,interior,overlay}}/>}
      <h3 className="absolute left-5 top-4 font-serif text-xl">{face} <i>elevation</i></h3>
      <p className="absolute bottom-4 left-5 text-stone-600">Levels in mm above finished floor · Front faces plan bottom</p>
    </div>
  </div>
}
