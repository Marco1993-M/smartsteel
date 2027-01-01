import {finishGroups} from "./FloorFinishes"
import {useMemo,useState} from "react"
import {takeoff} from "../../lib/smartTakeoff.mjs"

const quantity=(n,unit="m²")=>n.toFixed(2)+" "+unit
const input="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-900"
export function Property({label,value,options,min,max,onChange}) {
  return <label className="block">{label}
    {options?<select className={input} value={value} onChange={e=>onChange(e.target.value)}>
      {options.map(o=><option key={o}>{o}</option>)}
    </select>:<input key={value} type="number" className={input+" invalid:border-red-500"} defaultValue={value} required
      min={min} max={max} step="any" onKeyDown={e=>{if(e.key==="Enter") e.currentTarget.blur()}}
      onBlur={e=>{
        if(e.target.validity.valid) onChange(e.target.valueAsNumber)
        else e.target.value=value
      }}/>}
  </label>
}

export function RoofQuantities({plan}) {
  const names={ridge:"Ridge capping",barge:"Barge flashing",gutter:"Gutters",coping:"Parapet coping",
    abutment:"Abutment flashing",shared:"Other shared edges",gable:"Exposed gable infill"}
  return <div className="space-y-1 tabular-nums">
    {Object.entries(plan.coverings).map(([label,value])=><div key={label} className="flex justify-between gap-2">
      <span>{label}</span><b>{quantity(value)}</b></div>)}
    {Object.entries(names).map(([key,label])=><div key={key} className="flex justify-between gap-2">
      <span>{label}</span><b>{quantity(plan.totals[key],key==="gable"?"m²":"m")}</b></div>)}
    <p className="pt-1 text-slate-500">Gross covering. Coping follows exposed edges. Flashing at abutments uses plan length. Check valleys and drainage separately.</p>
  </div>
}

export default function SmartTakeoff({walls,spaces,rooms,doors,exterior,tags,spec,open=false,scoped=false}) {
  const [panel,setPanel]=useState(open?"Live takeoff":"")
  const q=useMemo(()=>takeoff({walls,spaces,rooms,doors,exterior},spec),[walls,spaces,rooms,doors,exterior,spec])
  const toggle=name=><button type="button" aria-expanded={panel===name} className="rounded-md px-2 py-1.5 font-semibold hover:bg-slate-100 aria-expanded:bg-orange-50 aria-expanded:text-orange-800"
    onClick={()=>setPanel(panel===name?"":name)}>{name} {panel===name?"−":"+"}</button>
  const invalid=exterior.invalid.length || exterior.unplaced.length
  return <section className="mt-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
    <div className="flex flex-wrap items-center gap-2">
      {toggle(scoped?"Ground floor detail":"Live takeoff")}
      {!scoped&&<div className="ml-auto flex flex-wrap gap-x-5 gap-y-1 tabular-nums">
        {q?<><span>Net <b>{quantity(q.net)}</b></span><span>Footprint <b>{quantity(q.gross)}</b></span>
          <span>Slab <b>{quantity(q.floor,"m³")}</b></span><span>Roof est. <b>{quantity(q.roof)}</b></span></>:"Close a wing to see quantities."}
      </div>}
    </div>
    {panel && q && <div className="mt-2 space-y-3 border-t border-slate-100 py-3">
      <div className="grid gap-5 md:grid-cols-3">
        {[
          ["Floor & roof",["Floor finish / flat ceiling",quantity(q.net)],["Slab area",quantity(q.gross)],["Slab concrete",quantity(q.floor,"m³")],["Roof covering · estimate",quantity(q.roof)]],
          ["Wall finishes",["Outside perimeter",quantity(q.perimeter,"m")],["Gable infill",quantity(q.gable)],["Net cladding",quantity(q.cladding)],["Internal wall faces",quantity(q.lining)]],
          ["Openings",["Windows",q.windows],["Exterior doors",q.externalDoors],["Interior doors",q.internalDoors],["Exterior deduction",quantity(q.outside)]]
        ].map(([title,...rows])=><div key={title}><strong className="text-slate-900">{title}</strong>
          {rows.map(([label,value])=><div key={label} className="mt-1 flex justify-between gap-2 tabular-nums"><span>{label}</span><b>{value}</b></div>)}
        </div>)}
      </div>
      <div className="border-t border-slate-100 pt-2">
        <strong className="text-slate-900">Net flooring by finish</strong>
        <div className="mt-1 grid gap-x-5 md:grid-cols-3">
          {finishGroups(rooms,tags).map(([name,total])=><div key={name} className="flex justify-between gap-2"><span>{name}</span><b>{quantity(total)}</b></div>)}
        </div>
      </div>
      {q.roofPlan.wings.some(w=>w.config.height!==spec.height) && <p className="text-orange-800">Wall quantities use the default {spec.height} mm height. Check raised wings separately.</p>}
      <p>{scoped?"Ground floor in isolation, before upper roof deductions.":"Concept quantities for the whole plan."} Finish all wings before measuring. Internal faces assume flat ceilings and deduct both sides of openings. Slab excludes footings. No waste allowance.</p>
      {!!q.roofPlan.wings.length && <section className="border-t border-slate-100 pt-2">
        <strong>Roof quantities · estimate</strong><RoofQuantities plan={q.roofPlan}/>
      </section>}
      {q.roofPlan.warnings.map(w=><p key={w} role="alert">{w}</p>)}
      {!!invalid && <p role="alert">Unplaced openings are excluded.</p>}
    </div>}
    {q?.tooHigh && <p role="alert" className="text-orange-800">An opening exceeds wall height. Check the wall and opening dimensions before using these quantities.</p>}
  </section>
}

export function BuildingProperties({spec,update,compact=false}) {
  const field=(key,label,min,max,options)=><Property label={label} value={spec[key]} min={min} max={max}
    options={options} onChange={v=>{if(v!==spec[key]) update({...spec,[key]:v})}}/>
  return <div className={compact?"grid grid-cols-2 gap-2":"mt-2 grid grid-cols-2 gap-3 border-t border-slate-100 py-3 md:grid-cols-4 xl:grid-cols-7"}>
      {field("height","Wall height (mm)",1000,12000)}
      {field("slab","Slab depth (mm)",1,1000)}
      {field("door","Internal opening (mm)",500,12000)}
      {field("roof","Roof type",null,null,["Gable","Flat"])}
      {spec.roof==="Gable" && field("ridge","Ridge direction",null,null,["Longest side","Horizontal","Vertical"])}
      {spec.roof==="Gable" && field("pitch","Pitch (°)",1,80)}
      {field("overhang","Overhang (mm)",0,3000)}
    </div>
}
