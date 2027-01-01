import {useState} from "react"
import {ChevronDown,Layers} from "lucide-react"
import {finishGroups} from "./FloorFinishes"

const measure=(value,unit="m²")=>value==null?"—":value.toFixed(2)+" "+unit

function Breakdown({title,items}) {
  return <div className="space-y-1">
    <h4 className="mb-2 font-semibold text-slate-950">{title}</h4>
    {items.map(([name,value])=><div className="flex justify-between gap-2" key={name}><span>{name}</span><b>{value}</b></div>)}
  </div>
}

export default function BuildingAreas({building,active,select,children}) {
  const [tab,show]=useState("")
  const {total,rows,coverings}=building
  const entries=rows.flatMap(r=>r.entries)
  const categories=new Map()
  for(const e of entries)categories.set(e.category,(categories.get(e.category)||0)+e.area)
  const format=pairs=>Array.from(pairs,([k,v])=>[k,measure(v)])
  const toggle=label=><button type="button" aria-expanded={tab===label} onClick={()=>show(tab===label?"":label)}
    className="inline-flex items-center gap-1 rounded-lg px-2 py-2 font-semibold hover:bg-slate-100 aria-expanded:bg-orange-50 aria-expanded:text-orange-800">
    {label}<ChevronDown size={14} className={tab===label?"rotate-180":""}/></button>
  return <section aria-label="Building schedule" className="mt-2 rounded-xl border border-slate-200 bg-white p-2 text-xs tabular-nums text-slate-600">
    <div className="flex flex-wrap items-center gap-1">
      <Layers size={16} className="ml-2"/>{toggle("Area schedule")}{toggle("Building takeoff")}
      <div className="ml-auto flex flex-wrap gap-x-5 gap-y-1 px-2">
        <span>Net <b className="text-slate-950">{measure(total.net)}</b></span>
        <span>Footprint <b>{measure(total.gross)}</b></span>
        <span>Slab <b>{measure(total.floor,"m³")}</b></span>
        <span>Roof est. <b>{measure(total.roof)}</b></span>
      </div>
    </div>
    {tab==="Area schedule"&&<div className="grid gap-6 border-t border-slate-100 p-3 lg:grid-cols-[2fr_1fr]">
      <div className="min-w-0 overflow-auto">
        <table className="w-full text-right whitespace-nowrap [&_td]:p-2 [&_th]:p-2">
          <thead><tr className="text-slate-500"><th className="text-left">Level · mm</th><th>Net</th><th>At target</th><th>Below target</th><th>Stair cut</th></tr></thead>
          <tbody>{rows.map(r=><tr key={r.id} className={active===r.id?"bg-orange-50":"border-t border-slate-100"}>
            <td className="text-left"><button className="font-semibold text-[#ab3218] hover:underline" onClick={()=>select(r.id)}>{r.name} · {r.ffl?"+"+r.ffl:"±0"} ↗</button></td>
            <td className="font-semibold">{measure(r.net)}</td>
            <td>{measure(r.restricted==null?null:r.net-r.restricted)}</td><td>{measure(r.restricted)}</td><td>{measure(r.stairArea)}</td>
          </tr>)}</tbody>
          <tfoot><tr className="border-t border-slate-300 font-semibold text-slate-950"><td className="text-left">Scheduled net</td><td>{measure(total.net)}</td><td colSpan={3}>Stair cuts already deducted</td></tr></tfoot>
        </table>
        <p className="mt-2">Headroom uses each level’s target. A dash means unassessed. Select a level to edit it.</p>
      </div>
      <Breakdown title="Net by use" items={format(categories)}/>
    </div>}
    {tab==="Building takeoff"&&<div className="grid gap-5 border-t border-slate-100 p-3 md:grid-cols-3">
      <Breakdown title="Floor construction" items={[["Ground slab",measure(total.floor,"m³")],["Upper floors & decks",measure(total.upper)],["Staircases",total.stairs],["Balustrades",measure(total.rails,"m")]]}/>
      <Breakdown title="Walls & openings" items={[["Cladding est.",measure(total.cladding)],["Internal faces est.",measure(total.lining)],["Windows",total.windows],["Exterior doors",total.externalDoors],["Interior doors",total.internalDoors]]}/>
      <div className="space-y-4"><Breakdown title="Floor finishes" items={format(finishGroups(entries,entries))}/><Breakdown title="Roof covering" items={format(Object.entries(coverings))}/></div>
      <p className="md:col-span-3">Concept estimates across levels. Wall finishes use nominal heights. Check stepped roofs, junctions and unresolved openings before pricing. No waste allowance.</p>
      <div className="md:col-span-3">{children}</div>
    </div>}
  </section>
}
