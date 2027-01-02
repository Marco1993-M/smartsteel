import {useState} from "react"
import {assemblies,editAssembly,fields,fixtures,roofAssembly,roomSchedule} from "../../lib/specSchedule.mjs"
import {trades} from "../../lib/smartSpec.mjs"
import {ProductSelect} from "./SpecProducts"

const card="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
const control="block mt-1 w-full min-w-0 rounded-lg border border-slate-200 bg-white p-2 text-sm text-slate-900"
const button="rounded-lg border border-slate-200 bg-white px-3 py-2 font-semibold hover:bg-stone-50"
const heading="font-serif text-2xl text-slate-950"
function Notes({value,save,label}){
  return <label className="block font-medium">{label}
    <textarea className={control} maxLength={2000} rows={2} value={value??""} onChange={e=>save(e.target.value)}/>
  </label>
}

export function Assemblies({entries,target,spec,update,products,wings,wall,open,rooms,tags,doors,exterior}){
  const [active,choose]=useState(target??"FL-01")
  const info={
    "FL-01":spec.slab+" mm slab",
    "IW-01":"Internal partitions",
    "CL-01":rooms.filter((_,i)=>roomSchedule(spec,tags[i]).values.ceiling==="CL-01").length+" rooms assigned",
    "WD-01":exterior.openings.length+" exterior openings",
    "ID-01":doors.filter(d=>!["Open","Zone"].includes(d.kind)).length+" internal doors"
  }
  const template=assemblies.find(a=>a.code===active)
  const current=spec.assemblies?.[active]??template
  const checks=entries.find(a=>a.code===active).checks
  const save=patch=>update(editAssembly(spec,active,patch))
  const roofs=wings.filter(w=>roofAssembly(w.config)===active)
  return <>
    <section className={card}>
      <h2 className={heading}>Construction assemblies</h2>
      <p>Design templates · Confirm the scope and products with your suppliers. Changes apply to this design only.</p>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {[wall,...assemblies].map(a=><button type="button" key={a.code} aria-pressed={active===a.code}
          className={button+" text-left aria-pressed:border-orange-300 aria-pressed:bg-orange-50"}
          onClick={()=>a===wall?open(3):choose(a.code)}>
          <span className="font-mono text-[#ab3218]">{a.code}</span>
          <strong className="block py-1 text-sm text-slate-950">{a.name}</strong>
          <span className="font-normal">{a===wall?"Wall editor →":spec.assemblies?.[a.code]?.status??"Template"}</span>
        </button>)}
      </div>
    </section>
    <section data-spec-target="" className={card+" scroll-mt-24"} key={active}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h3 className={heading}>{active} · {current.name}</h3>
          <p className="mt-1">{info[active]??(roofs.map(w=>"Wing "+w.number+" · "+(w.config.covering??spec.covering??"Standing seam")).join(" / ")||"No matching roof")}</p>
        </div>
        <label>Scope status<select className={control} value={current.status??""} onChange={e=>save({status:e.target.value})}>
          <option disabled value="">Template</option>
          {["Draft","For review","Reviewed","Excluded"].map(s=><option key={s}>{s}</option>)}
        </select></label>
      </div>
      {checks.length>0&&<details className="rounded-lg bg-orange-50 p-3 text-amber-900">
        <summary className="cursor-pointer font-semibold">{checks.length} checks · {current.status==="Reviewed"?"Review incomplete":"Show outstanding decisions"}</summary>
        <ul className="mt-2 list-inside list-disc leading-5">{checks.map(c=><li key={c}>{c}</li>)}</ul>
      </details>}
      <p>Measurement basis and unit appear below each layer. Add missing products in the library or enter a manual specification.</p>
      <div className="divide-y divide-slate-100 border-y border-slate-200">
        {current.layers.map((l,i)=>{
          const patch=change=>save({layers:current.layers.map(row=>row===l?{...row,...change}:row)})
          return <div key={l.id} className="grid items-start gap-3 py-4 md:grid-cols-[1fr_1.2fr_1.2fr]">
            <div><strong className="text-sm text-slate-950">{i+1} · {l.name}</strong>
              <p className="mt-1">{l.basis} · {l.unit}</p></div>
            <div>Product
              <ProductSelect title={active+" "+l.name} products={products} layer={l.id} selected={l.product}
                change={product=>patch({product:product??null})}/>
              {l.product&&l.product.unit!==l.unit&&<p className="text-amber-800">Review conversion from {l.unit} to {l.product.unit}</p>}
            </div>
            <label>Material / scope<input className={control} placeholder="Specify or note exclusion" maxLength={250}
              value={l.detail??""} onChange={e=>patch({detail:e.target.value})}/></label>
          </div>
        })}
      </div>
      <Notes label="Assembly notes" value={current.notes} save={notes=>save({notes})}/>
      <div className="flex flex-wrap justify-between gap-2">
        <button className={button} onClick={()=>open(template.group)}>{trades[template.group].name} →</button>
        <button className={button} onClick={()=>open("library")}>Product library →</button>
      </div>
    </section>
  </>
}

function Finishes({values,defaults,patch,wet=true}){
  return Object.entries(fields).map(([key,[label,...options]])=>{
    if(!wet&&["tile","waterproof"].includes(key))return null
    if(key==="ceilingPaint"&&(values.ceiling??defaults?.ceiling)==="None")return null
    return <label key={key}>{label}
      <select className={control} value={values[key]??""} onChange={e=>patch({[key]:e.target.value||undefined})}>
        <option value="">{defaults?"Default · "+(defaults[key]??"Unspecified"):"Unspecified"}</option>
        {options.map(o=><option key={o}>{o}</option>)}
      </select>
    </label>
  })
}

export function RoomBook({target,rooms,tags,fits,spec,update,changeRoom,floors,floorValue}){
  const [id,choose]=useState(target)
  const rows=rooms.map((r,i)=>roomSchedule(spec,tags[i],fits[i]?.layout))
  const i=Math.max(0,rooms.findIndex(r=>r.id===id))
  const r=rooms[i],row=rows[i],tag=tags[i],local=tag?.roomSpec??{}
  const patch=changes=>changeRoom(i,{roomSpec:Object.fromEntries(Object.entries({...local,...changes}).filter(([,v])=>v!==undefined))})
  const defaults=spec.roomDefaults??{}
  const floor=(value,change,empty)=><label>Floor finish
    <select className={control} value={value?.type??""} onChange={e=>change(floorValue(e.target.value))}>
      <option value="">{empty}</option>
      {floors.map(([key,name])=><option key={key}>{name}</option>)}
    </select>
  </label>
  return <>
    <section className={card}>
      <h2 className={heading}>Room schedule</h2>
      <p>Ground floor · {rooms.length} spaces · {rooms.reduce((n,b)=>n+b.area,0).toFixed(2)} m² · {rows.filter(b=>b.pending.length).length} to review</p>
      <details><summary className="cursor-pointer font-semibold text-slate-950">Design defaults</summary>
        <p className="mt-3">Room overrides take priority. Waterproofing and tile defaults apply to wet areas.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {floor(spec.floor,floor=>update({...spec,floor}),"Unspecified")}
          <Finishes values={defaults} patch={change=>update({...spec,roomDefaults:{...defaults,...change}})}/>
        </div>
      </details>
      <div className="divide-y divide-slate-100">{rooms.map((room,j)=>
        <button key={room.id} aria-pressed={i===j} onClick={()=>choose(room.id)}
          className="grid w-full grid-cols-2 items-center gap-2 rounded-lg px-3 py-3 text-left hover:bg-stone-50 aria-pressed:bg-orange-50 md:grid-cols-[1.2fr_1.2fr_1fr_1fr_auto]">
          <strong className="text-sm text-slate-950">{room.name}<span className="block text-xs font-normal">{room.area.toFixed(2)} m²</span></strong>
          <span>{rows[j].floor?.type??"Floor pending"}</span>
          <span>{rows[j].values.wall??"Walls pending"}</span>
          <span>{rows[j].values.ceiling??"Ceiling pending"}</span>
          <span className="font-medium text-[#ab3218]">{rows[j].pending.length?rows[j].pending.length+" to check":"Specified"} →</span>
        </button>)}</div>
      {!rooms.length&&<p>Enclose a room in Smart Form to begin.</p>}
    </section>
    {r&&<section data-spec-target="" className={card+" scroll-mt-24"} key={r.id}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className={heading}>{r.name} · {r.area.toFixed(2)} m²</h3>
        <button className={button} onClick={()=>changeRoom(i,{roomSpec:Object.fromEntries(Object.entries(local).filter(([key])=>!fields[key])),floor:undefined})}>Use default finishes</button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {floor(tag?.floor,floor=>changeRoom(i,{floor}),"Default · "+(spec.floor?.type??"Unspecified"))}
        <Finishes values={local} defaults={defaults} patch={patch} wet={row.wet}/>
      </div>
      <strong className="block text-sm text-slate-950">Fixtures</strong>
      <p>Suggested counts follow the furniture layout. Enter a quantity to override, including zero. Clear it to follow the plan. Overrides affect the specification only.</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {Object.entries(fixtures).map(([key,label])=><label key={key}>{label}
          <input type="number" min="0" max="99" step="1" className={control} placeholder={String(row.counts[key]??"—")}
            value={local.fixtures?.[key]??""} onChange={e=>{
              const input=e.target
              if(!input.validity.valid)return
              const next={...local.fixtures}
              if(input.value==="")delete next[key]
              else next[key]=input.valueAsNumber
              patch({fixtures:next,fixturesChecked:false})
            }}/>
          <span className="block pt-1">{local.fixtures?.[key]!=null?"Override":row.counts[key]!=null?"Suggested":"Unspecified"}</span>
        </label>)}
      </div>
      <label className="flex items-center gap-2"><input type="checkbox" checked={row.checked}
        onChange={e=>patch({fixturesChecked:e.target.checked?row.fixtureKey:undefined})}/>Fixture scope reviewed for this room</label>
      <Notes label="Room notes · colours, products and exceptions" value={local.notes} save={notes=>patch({notes})}/>
      {row.pending.length>0&&<p className="text-amber-800">Review · {row.pending.join(" · ")}</p>}
    </section>}
  </>
}
