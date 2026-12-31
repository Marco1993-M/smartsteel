import {useMemo,useState,useRef,useEffect} from "react"
import {Maximize2,Minimize2} from "lucide-react"
import {smartModel} from "../../lib/smartModel.mjs"
import {directions,sectionRange} from "../../lib/modelSection.mjs"
import {exteriorFinishes,finishKey} from "../../lib/exteriorFinishes.mjs"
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

export default function Elevations({walls,roofs,doors,exterior,spec,expanded,expand,update}) {
  const [face,setFace]=useState("Front")
  const [focus,setFocus]=useState(null)
  const host=useRef(null)
  const [{width,height},resize]=useState({width:0,height:0})
  const {wings}=roofs
  const ready=!!wings.length
  useEffect(()=>{
    if(!ready) return
    const observer=new ResizeObserver(([entry])=>resize(entry.contentRect))
    observer.observe(host.current)
    return ()=>observer.disconnect()
  },[ready])
  const data=useMemo(()=>ready?smartModel({walls,roofs,doors,exterior,spec}):null,[ready,walls,roofs,doors,exterior,spec])
  const box=useMemo(()=>data&&bounds(data),[data])
  if(!ready) return <p className="my-6 text-sm">Close an exterior outline in Edit to draw elevations.</p>
  const {min,max,centre}=box
  const across=2-sectionRange(wings,face).axis
  const span=max[across]-min[across]
  const small=width<600
  const scale=Math.min(Math.max(60,width-(small?166:292))/span,(height-116)/(max[1]-min[1]))
  const projection={data,width,height,centre,scale,mid:width/2-(small?36:48),extent:span*scale,zero:height/2+centre[1]*1000*scale}
  const keyBox=[min[0],min[2],max[0]-min[0],max[2]-min[2]].join(" ")
  return <div className="mt-3 overflow-hidden rounded-xl border border-stone-200 text-xs">
    <div className="flex flex-wrap items-center gap-1 bg-stone-50 p-2 font-semibold">
      {Object.keys(directions).map(d=><button type="button" key={d} aria-pressed={d===face}
        className="rounded-lg px-3 py-2 hover:bg-white aria-pressed:bg-white aria-pressed:text-[#b53c20] aria-pressed:shadow-sm"
        onClick={()=>setFace(d)}>{d}</button>)}
      <button type="button" className="ml-auto p-2" aria-label={expanded?"Exit full screen":"Full screen"} onClick={()=>expand(!expanded)}>{expanded?<Minimize2 size={16}/>:<Maximize2 size={16}/>}</button>
    </div>
    <div ref={host} className="relative bg-[#f6f4eb]" style={{height:expanded?"max(340px,calc(100dvh - 270px))":"clamp(340px,52vh,780px)"}}>
      {width>0 && <ModelDrawing key={face} mode="Elevations" {...{face,projection,wings}}/>}
      <h3 className="absolute left-5 top-4 font-serif text-xl">{face} <i>elevation</i></h3>
      <p className="absolute bottom-4 left-5 text-stone-600">Levels in mm above finished floor · Front faces plan bottom</p>
    </div>
    <div className="flex flex-wrap items-center gap-4 bg-white p-4">
      <div className="flex items-center gap-3">
        <svg className="h-16 w-16" viewBox={keyBox} aria-label="Wing numbers in plan">
          {wings.map(({key,base:b,number})=><g key={key}>
            <rect x={b.x} y={b.y} width={b.w} height={b.h} fill={focus===key?"#ffd5c6":"#f6f4eb"} stroke="#555" vectorEffect="non-scaling-stroke"/>
            <text x={b.x+b.w/2} y={b.y+b.h/2} textAnchor="middle" dominantBaseline="central" fontSize={Math.min(b.w/1.5,b.h*.65,(max[2]-min[2])/7)}>{number}</text>
          </g>)}
        </svg>
        <strong>Exterior finishes</strong>
      </div>
      <div className="grid flex-1 gap-3" style={{gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,165px),1fr))",minWidth:"min(100%,190px)"}}>
        {wings.map(({key,number,config})=><label key={key} className="grid gap-1 font-medium text-slate-600"
          onMouseEnter={()=>setFocus(key)} onMouseLeave={()=>setFocus(null)} onFocus={()=>setFocus(key)} onBlur={()=>setFocus(null)}>
          Wing {number} · {config.roof}
          <select aria-label={"Wing "+number+" exterior finish"} className="w-full rounded-lg border border-slate-200 bg-white p-2 text-slate-900"
            value={finishKey(config.finish)} onChange={e=>update({finish:e.target.value},key)}>
            {Object.entries(exteriorFinishes).map(([value,[name]])=><option key={value} value={value}>{name}</option>)}
          </select>
        </label>)}
      </div>
    </div>
  </div>
}
