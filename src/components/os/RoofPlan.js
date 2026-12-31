import {useId,useState} from "react"
import {Property,RoofQuantities} from "./SmartTakeoff"

import {tone,pens,planWidthMM} from "../../lib/drawingStandard.mjs"

const ink=tone.ink,accent="#c84121"
function Roof({wing,selected,choose,scale}) {
  const id=useId().replaceAll(":","")
  const {base,rect,vertical,config,number}=wing
  const {roof,pitch,reverse}=config
  const cx=base.x+base.w/2,cy=base.y+base.h/2
  const a=(vertical?base.h:base.w)/2,b=(vertical?base.w:base.h)/2
  const unit=scale*24000/planWidthMM
  const u=vertical?rect.y-cy:rect.x-cx,v=vertical?cx-rect.x-rect.w:rect.y-cy
  const width=vertical?rect.h:rect.w,height=vertical?rect.w:rect.h
  const from=wing.ridgeStart-(vertical?cy:cx),to=wing.ridgeEnd-(vertical?cy:cx)
  const step=config.covering==="IBR"?180:config.covering==="Tiles"?330:420
  const hip=roof==="Hip",mono=roof==="Mono-pitch"||roof==="Parapet",flat=roof==="Flat"

  const s=Math.min(scale,a/1500,b/1150)
  const arrow=(angle,offset)=><g transform={`rotate(${angle}) translate(0 ${offset}) scale(${s})`} stroke={accent} fill="none" strokeWidth="19">
    <path d="M0 -245V245M-105 105L0 245L105 105"/>
  </g>
  return <g data-roof={number} onClick={choose} className="cursor-pointer">
    <defs>
      <clipPath id={id}>{wing.cells.map((c,i)=><rect key={i} x={c.x} y={c.y} width={c.w} height={c.h}/>)}</clipPath>
      <pattern id={id+"seam"} width={step} height={step} patternUnits="userSpaceOnUse">
        {config.covering==="Membrane"?<circle cx={step/2} cy={step/2} r={unit*.095} fill="#ada799"/>:
          <path d={`M1 0V${step}`} stroke="#988f81" strokeWidth={unit*pens.hatch*1.6}/>}
        {config.covering==="Tiles" && <path d={`M0 1H${step}`} stroke="#827b71" strokeWidth={unit*pens.hatch}/>}
      </pattern>
    </defs>
    <g clipPath={`url(#${id})`}>
      <g transform={`translate(${cx} ${cy}) rotate(${vertical?90:0})`}>
        <rect x={u} y={v} width={width} height={height} fill={selected?"#faede1":"#eeede6"}/>
        {!flat && !mono && <path d={`M${u} ${v}H${u+width}L${to} 0H${from}Z`} fill="#514d43" opacity=".085"/>}
        <rect x={u} y={v} width={width} height={height} fill={`url(#${id}seam)`}/>
        {!mono && !flat && <path d={`M${from} 0H${to}`+(hip?`M${u} ${v}L${from} 0L${u} ${v+height}M${u+width} ${v}L${to} 0L${u+width} ${v+height}`:"")} stroke={ink} strokeWidth={unit*pens.frame} fill="none"/>}
        {!flat && <>
          {(!mono||!reverse)&&arrow(0,b*.57)}
          {(!mono||reverse)&&arrow(180,b*.57)}
          {hip && <>{arrow(90,a-b*.46)}{arrow(-90,a-b*.46)}</>}
        </>}
      </g>
      {roof==="Parapet" && <rect x={rect.x+75} y={rect.y+75} width={rect.w-150} height={rect.h-150} stroke={tone.wall} strokeWidth="150" fill="none"/>}
      {roof!=="Parapet" && <rect x={base.x-75} y={base.y-75} width={base.w+150} height={base.h+150} stroke="#736c62" strokeDasharray="110 80" strokeWidth={unit*pens.extension} fill="none"/>}
      <g transform={`translate(${cx} ${cy}) scale(${s})`}>
        <rect x="-590" y="-193" width="1180" height="386" rx="35" fill="#fffdf8" stroke={selected?accent:ink} strokeWidth="12"/>
        <text textAnchor="middle" y="66" fontFamily="monospace" fontSize="196" fontWeight="bold" fill={selected?accent:ink}>{number} · {flat?"FLAT":pitch+"°"}</text>
      </g>
    </g>
    <path d={wing.outline.join("")} fill="none" stroke={selected?accent:ink} strokeWidth={unit*(selected?pens.wall:pens.frame)} strokeLinecap="square"/>
  </g>
}

export function RoofDrawing({plan,active,select,scale,hand}) {
  return <g pointerEvents={hand?"none":"auto"}>{plan.wings.map(w=><Roof key={w.key} wing={w} selected={active===w} scale={scale} choose={()=>select(w.key)}/>)}
    <g fill="none" pointerEvents="none">
      <path d={plan.junctions.filter(j=>!j.abutment).map(j=>j.path).join("")} stroke={ink} strokeWidth={scale*19}/>
      <path data-abutments="" d={plan.junctions.filter(j=>j.abutment).map(j=>j.path).join("")} stroke={accent} strokeWidth={scale*24} strokeDasharray="125 55"/>
    </g></g>
}

export function RoofPanel({plan,active,select,update,splitRoof}) {
  const [show,setShow]=useState(false)
  if(!active) return <p>Close an exterior outline in Edit to create a roof.</p>
  const c=active.config
  const low=c.roof==="Parapet"
  const {whole,split}=active
  const axis=split?.axis??(whole.h>=whole.w?"Horizontal":"Vertical")
  const span=axis==="Horizontal"?whole.h:whole.w
  const start=direction=>splitRoof({axis:direction,offset:Math.round((direction==="Horizontal"?whole.h:whole.w)/2)})
  const field=(k,label,min,max,options)=><Property key={active.key+k} label={label} value={c[k]} min={min} max={max} options={options} onChange={v=>update({[k]:v})}/>
  return <div className="space-y-4 text-xs leading-5 text-slate-600">
    <div><h4 className="font-serif text-3xl text-slate-950">{plan.area.toFixed(2)} m²</h4>Estimated covering · {plan.wings.length} {plan.wings.length===1?"roof":"roofs"}</div>
    <div>{plan.wings.map(w=><button key={w.key} onClick={()=>select(w.key)} aria-pressed={active===w}
      className="flex w-full justify-between rounded-md px-2 py-1.5 hover:bg-slate-50 aria-pressed:bg-orange-50 aria-pressed:text-[#ab3218]">
      <span>{w.number} · {w.config.roof}</span><b>{w.area.toFixed(2)} m²</b></button>)}</div>
    {plan.warnings.map(w=><p key={w} role="alert" className="text-amber-800">{w}</p>)}
    <details><summary className="cursor-pointer font-semibold">Roof quantities</summary><RoofQuantities plan={plan}/></details>
    <div className="space-y-2 border-t border-slate-200 pt-3">
      <strong>Roof {active.number}</strong>
      {field("roof","Profile",0,0,["Gable","Mono-pitch","Hip","Flat","Parapet"])}
      {["Gable","Mono-pitch","Parapet"].includes(c.roof)&&field("ridge",c.roof==="Gable"?"Ridge direction":"Eave direction",0,0,["Longest side","Horizontal","Vertical"])}
      {(low||c.roof==="Mono-pitch") && <button className="font-semibold text-[#ab3218]" onClick={()=>update({reverse:!c.reverse})}>Reverse fall</button>}
      <div className="grid grid-cols-2 gap-2">
        {low?field("fall","Fall (°)",0.5,10):c.roof!=="Flat"&&field("pitch","Pitch (°)",1,80)}
        {field("height","Plate (mm)",1000,12000)}
        {low && field("parapet","Upstand (mm)",100,2000)}
      </div>
      {!low && <details key={active.key} className="rounded-lg border border-slate-200 p-2">
        <summary className="cursor-pointer font-semibold">Overhangs · mm</summary>
        <div className="mt-1 grid grid-cols-2 gap-2">
          {["top","bottom","left","right"].map(side=><Property key={side} label={side[0].toUpperCase()+side.slice(1)}
            min={0} max={3000} value={active.sides[side]} onChange={value=>update({[side]:value})}/>)}
        </div>
        <p className="mt-2">Plan sides. Shared edges stop at the adjoining wing.</p>
        <button className="font-semibold text-[#ab3218]" onClick={()=>update({top:null,bottom:null,left:null,right:null,eave:undefined,end:undefined})}>Use default overhangs</button>
      </details>}
      {field("covering","Covering",0,0,["Standing seam","IBR","Tiles","Membrane"])}
      <p>High point ≈ {Math.round(c.height+active.rise)} mm</p>
      {low && <p>Parapet top ≈ {Math.round(c.height+active.rise+c.parapet)} mm · upstand above high point</p>}
      <button className="font-semibold text-[#ab3218]" onClick={()=>update(null)}>Reset wing to building defaults</button>
    </div>
    <div className="space-y-2 border-t border-slate-200 pt-3">
      {split?<><Property label="Roof break" value={axis} options={["Horizontal","Vertical"].filter(d=>(d==="Horizontal"?whole.h:whole.w)>=1600)} onChange={start}/>
        <Property key={active.parent+axis} label={axis==="Horizontal"?"From top axis (mm)":"From left axis (mm)"} min={800} max={span-800} value={split.offset} onChange={offset=>splitRoof({axis,offset})}/>
        <button className="font-semibold" onClick={()=>splitRoof(null)}>Merge · keep first roof</button></>:
        span>=1600 && <button className="font-semibold" onClick={()=>start(axis)}>+ Split roof</button>}
    </div>
    <button className="font-semibold" onClick={()=>setShow(!show)}>Drawing notes {show?"−":"+"}</button>
    {show && <p>Grey dashed lines indicate walls below. Orange dashed lines indicate abutments. Arrows indicate falls. Hip ridges follow the longer side. Plate levels affect roof heights only. Flat roofs assume zero fall for quantities.</p>}
    <p>{plan.stepped?"Stepped outlines split into vertical bays. ":""}Concept only · overlapping areas counted once.</p>
  </div>
}
