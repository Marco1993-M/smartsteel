import ElevationDrawing from "./ElevationDrawing"
import {useMemo} from "react"
import {sectionRange,sliceSolids} from "../../lib/modelSection.mjs"

const accent="#e84623"
export function ModelDrawing({mode,face,at,wings,projection,interior,overlay}) {
  const {axis,sign}=sectionRange(wings,face)
  const {width,height,scale,zero,mid,centre,data,extent}=projection
  const section=mode==="Section"
  const polygons=useMemo(()=>section?sliceSolids(data,axis,at+sign*.01):[],[data,at,axis,sign,section])
  const x=value=>mid+(value-centre[2-axis]*1000)*scale*sign*(axis===0?-1:1)
  const y=value=>zero-value*scale
  const levels=new Map([[0,"FFL"]])
  for(const {config,rise,covered} of wings) {
    if(covered)continue
    levels.set(config.height,"Plate")
    if(config.roof==="Parapet") levels.set(Math.round(config.height+rise+config.parapet+53),"Coping")
    else if(["Gable","Hip"].includes(config.roof)) levels.set(Math.round(config.height+rise),"Ridge")
    else if(config.roof==="Mono-pitch") levels.set(Math.round(config.height+rise),"High")
  }
  for(const value of interior?.datums??[])levels.set(value,"Mezz.")
  for(const {ffl} of wings)if(ffl)levels.set(ffl,"FFL")
  const left=mid-extent/2,right=mid+extent/2
  const font=width<600?9:11
  const pad=font*9
  const leader=right+(section?4:width<600?19:70)
  const dim=left-(section?15:width<600?23:56)
  let last=20
  const labels=[...levels].sort(([a],[b])=>b-a).map(([value,label])=>{
    const actual=y(value)
    const baseline=Math.max(last,actual)
    last=baseline+font*1.65
    return {actual,baseline,label,value}
  })
  const cap=polygons.map(poly=>"M"+poly.map(([u,v])=>x(u)+","+y(v)).join("L")+"Z").join("")
  return <svg className="pointer-events-none absolute inset-0" width="100%" height="100%" aria-label="Architectural levels in millimetres">
    {!section && <ElevationDrawing {...{data,axis,sign,x,y,scale,left,right,zero,width,wings}}/>}
    {overlay&&!section&&<g data-mezzanine-overlay="" strokeLinejoin="round">
      <rect width="100%" height="100%" fill="#f6f4eb" opacity=".56"/>
      {["deck","riser","landing","tread","guard"].map(part=>{
        const paths=new Set()
        for(const box of interior.boxes)if(box.part===part) {
          const a=axis===0?box.y:box.x,b=a+(axis===0?box.h:box.w)
          const slope=box.slope??0
          if(slope&&box.axis===(axis===0?"y":"x"))
            paths.add(`M${x(a)} ${y(box.base)}L${x(b)} ${y(box.base+slope)}V${y(box.top+slope)}L${x(a)} ${y(box.top)}Z`)
          else paths.add(`M${x(a)} ${y(box.base+Math.min(0,slope))}H${x(b)}V${y(box.top+Math.max(0,slope))}H${x(a)}Z`)
        }
        const d=[...paths].join("")
        return <g key={part}>
          <path d={d} fill="#555" stroke="#252525" strokeWidth={part==="guard"?.7:1.6}/>
          {part!=="guard"&&<path d={d} fill={part==="tread"?"#555":"#dfdfdf"} strokeWidth=".35" stroke="#dfdfdf"/>}
        </g>
      })}
    </g>}
    <path d={`M${Math.max(8,left-24)} ${zero}H${right+15}`} stroke="#393a35" strokeWidth="1.5"/>
    {cap && <path data-cut="" d={cap} fill="#383b39" stroke="#212523" strokeWidth=".55"/>}
    <g fontFamily="monospace" fontSize={font} fill={accent}>
      {labels.map(({actual,baseline,label,value})=><g key={value}>
        <path d={`M${left-5} ${actual}H${leader}`} stroke={accent} strokeDasharray="5 5" opacity={section?".32":".18"} strokeWidth=".8"/>
        {!section && <path d={`M${right+3} ${actual}H${leader}`} stroke={accent} strokeWidth=".7" opacity=".65"/>}
        <path d={`M${leader} ${actual}l12 ${baseline-actual}h${pad}`} fill="none" stroke={accent} strokeWidth=".75"/>
        <circle cx={leader} cy={actual} r="2.2"/>
        <text x={leader+13} y={baseline-4}>{label.toUpperCase()} {value?"+"+value:"±0"}</text>
      </g>)}
      {!section && <path d={`M${dim} ${zero}H${left-4}M${dim} ${labels[0].actual}H${left-4}`} stroke={accent} strokeWidth=".7" opacity=".65"/>}
      <path d={`M${dim} ${zero}V${labels[0].actual}m-4 -4l8 8M${dim-4} ${zero-4}l8 8`} stroke={accent} fill="none"/>
      <text textAnchor="middle" transform={`translate(${dim-5} ${(zero+labels[0].actual)/2}) rotate(-90)`}>{labels[0].value} mm</text>
    </g>
  </svg>
}

export function CutControl({face,wings,at,change}) {
  const {axis,start,end}=sectionRange(wings,face)
  const x=Math.min(...wings.map(w=>w.base.x)),y=Math.min(...wings.map(w=>w.base.y))
  const w=Math.max(...wings.map(w=>w.base.x+w.base.w))-x,h=Math.max(...wings.map(w=>w.base.y+w.base.h))-y
  function drag(e) {
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(e.currentTarget.getScreenCTM().inverse())
    change(Math.max(start,Math.min(end,Math.round((axis===0?p.x:p.y)/10)*10)))
  }
  return <div className="flex items-center gap-4 border-t border-black/10 bg-white/40 px-5 py-2">
    <svg viewBox={`${x-500} ${y-500} ${w+1000} ${h+1000}`} className="h-20 w-24 touch-none cursor-crosshair" aria-label="Drag section line on plan"
      onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);drag(e)}} onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))drag(e)}}>
      {wings.map(({base:b,key})=><rect key={key} x={b.x} y={b.y} width={b.w} height={b.h} fill="#dedcd3" stroke="#4b514e" vectorEffect="non-scaling-stroke"/>)}
      <path d={axis===0?`M${at} ${y-500}v${h+1000}`:`M${x-500} ${at}h${w+1000}`} stroke="#ff5b36" strokeWidth="2" vectorEffect="non-scaling-stroke"/>
    </svg>
    <label className="flex-1 text-xs font-semibold">Cut from {axis===0?"left":"top"} wall axis · {Math.round(at-start)} mm
      <input aria-label="Section position" className="mt-2 block w-full accent-[#ff5b36]" type="range" min={start} max={end} step="10" value={at} onChange={e=>change(+e.target.value)}/>
    </label>
  </div>
}
