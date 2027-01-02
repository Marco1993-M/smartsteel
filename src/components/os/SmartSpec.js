import {readiness} from "../../lib/specReadiness.mjs"
import SpecReview from "./SpecReview"
import {Assemblies,RoomBook} from "./SpecSchedule"
import SpecProducts,{ProductSelect} from "./SpecProducts"
import {starterProducts,claddingSelection} from "../../lib/specProducts.mjs"
import {standardWall,wallSchedule,trades} from "../../lib/smartSpec.mjs"
import WallAssembly from "./WallAssembly"
import {useState} from "react"
import {exteriorFinishes,finishKey} from "../../lib/exteriorFinishes.mjs"
import {finishes} from "./FloorFinishes"
import SmartTakeoff,{BuildingProperties} from "./SmartTakeoff"

const card="rounded-2xl border border-slate-200 bg-white p-5"
const coverings=["Standing seam","IBR","Tiles","Membrane"]
const facade=Object.entries(exteriorFinishes).map(([id,[name]])=>[id,name])
const floors=Object.keys(finishes).map(name=>[name,name])
const floorValue=name=>name?{type:name,...finishes[name]}:undefined

function Choice({label,value,options,change,inherit}) {
  return <label className="grid min-w-0 gap-1 font-medium text-slate-600">{label}
    <select aria-label={label} className="w-full rounded-lg border border-slate-200 bg-white p-2 text-sm text-slate-900"
      value={value??""} onChange={e=>change(e.target.value)}>
      {inherit && <option value="">{inherit}</option>}
      {options.map(([id,name])=><option key={id} value={id}>{name}</option>)}
    </select>
  </label>
}

function WingKey({wings,focus}) {
  const l=Math.min(...wings.map(w=>w.base.x)),t=Math.min(...wings.map(w=>w.base.y))
  const width=Math.max(...wings.map(w=>w.base.x+w.base.w))-l
  const height=Math.max(...wings.map(w=>w.base.y+w.base.h))-t
  return <svg className="h-52 w-full" viewBox={[l-150,t-150,width+300,height+300].join(" ")} aria-label="Wing numbers in plan">
    {wings.map(({key,base:b,number})=><g key={key}>
      <rect x={b.x} y={b.y} width={b.w} height={b.h} fill={focus===key?"#ffd5c6":"#f6f4eb"} stroke="#45433e" vectorEffect="non-scaling-stroke"/>
      <text x={b.x+b.w/2} y={b.y+b.h/2} textAnchor="middle" dominantBaseline="central" fontSize={Math.min(b.w/2,b.h/2,Math.max(width,height)/13)}>{number}</text>
    </g>)}
  </svg>
}

export default function SmartSpec({designName,walls,spaces,rooms,doors,exterior,tags,effectiveTags,roofs,changeRoof,spec,update,changeRoom,fits,catalog=[],saveCatalog}) {
  const [library,showLibrary]=useState(false)
  const products=[...catalog,...starterProducts]
  const [focus,setFocus]=useState(null)
  const [group,setGroup]=useState(-1)
  const [takeoff,showTakeoff]=useState(false)
  const wall=spec.wallAssembly??standardWall
  const {name,sections}=trades[group]??{}
  const [section,select]=useState(0)
  const [pending,filter]=useState(false)
  const [target,aim]=useState(null)
  function open(page,key=null){
    aim(key)
    if(key)requestAnimationFrame(()=>document.querySelector("[data-spec-target]")?.scrollIntoView({block:"start"}))
    showTakeoff(false)
    showLibrary(page==="library")
    if(page!=="library")setGroup(page)
  }
  const report=readiness({spec,wall,wings:roofs.wings,rooms,tags,fits,products,walls,exterior,doors})
  const summary=[
    ["Assemblies",report.assemblies,-1],["Rooms",rooms.length,-2],
    ["Selected products",report.products,"library"],["Open checks",report.outstanding,-3]
  ]
  const finish=finishKey(spec.finish),cover=spec.covering??coverings[0]
  const roofOptions=coverings.map(v=>[v,v])
  const total=rooms.reduce((n,r)=>n+r.area,0)
  return <div className="grid items-start gap-5 text-xs text-slate-600 lg:grid-cols-[228px_minmax(0,1fr)]">
    <nav aria-label="Specification groups" className={card+" !p-3 lg:sticky lg:top-3"}>
      {["Assemblies","Room schedule","Spec review"].map((label,i)=><button key={label} type="button"
        className="w-full rounded-lg px-3 py-3 text-left text-sm font-semibold hover:bg-stone-50 aria-pressed:bg-orange-50 aria-pressed:text-[#aa351e]"
        aria-pressed={group===-1-i&&!library&&!takeoff} onClick={()=>{filter(false);open(-1-i)}}>{label}</button>)}
      <p className="px-3 py-2 font-semibold uppercase tracking-widest text-slate-500">Work sections</p>
      <div className="grid grid-cols-2 gap-1 lg:grid-cols-1">
        {trades.map(({name,sections},i)=><button type="button" aria-pressed={group===i&&!takeoff&&!library} key={name}
          onClick={()=>open(i)} className="rounded-lg px-3 py-2.5 text-left hover:bg-slate-50 aria-pressed:bg-orange-50 aria-pressed:text-[#aa351e]">
          <strong className="block text-[13px]">{name}</strong>
          <span className="font-mono text-[11px] opacity-75">{sections.map(([code])=>code).join(" · ")}</span>
        </button>)}
      </div>
      <button type="button" aria-pressed={library} className="mt-2 w-full rounded-lg px-3 py-3 text-left text-sm font-semibold hover:bg-stone-50 aria-pressed:bg-orange-50 aria-pressed:text-[#aa351e]" onClick={()=>{showLibrary(true);showTakeoff(false)}}>Product library</button>
      <button type="button" className="mt-2 w-full border-t border-slate-200 px-3 pt-3 text-left text-sm font-semibold aria-pressed:text-[#aa351e]" aria-pressed={takeoff} onClick={()=>{showLibrary(false);showTakeoff(true)}}>Live quantities</button>
      <p className="px-3 py-2 text-[11px]">Trade references follow PW371-A. Section 00 is Pequeño’s own.</p>
    </nav>
    <div className="min-w-0 space-y-4">
    <section aria-label="Specification summary" className="rounded-2xl border border-stone-200 bg-[#faf9f5] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 px-2">
        <strong className="font-mono text-[11px] uppercase tracking-widest text-[#a1371c]">Specification · Ground floor</strong>
        <span>{designName||"Working draft"}</span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-1 sm:grid-cols-4">
        {summary.map(([label,value,page])=><button key={label} type="button" onClick={()=>{
          if(page===-3){
            filter(true)
            select(Math.max(0,report.groups.findIndex(([,rows])=>rows.some(r=>r.checks.length))))
          }
          open(page)
        }} className={"rounded-xl p-2 text-left hover:bg-white "+(page===-3&&value?"bg-orange-50 text-[#a1371c]":"text-stone-800")}>
          <span className="block font-serif text-3xl">{value}</span>{label} →
        </button>)}
      </div>
      {!rooms.length&&<p className="px-2 pt-2 text-amber-900">Draw enclosed rooms to check the room schedule.</p>}
    </section>
    {library?<SpecProducts {...{products,wall}} assemblies={spec.assemblies} wings={roofs.wings}
      save={item=>saveCatalog([item,...catalog.filter(p=>p.id!==item.id)])}
      back={()=>{showLibrary(false);setGroup(3)}}/>:takeoff?<SmartTakeoff {...{walls,spaces,rooms,doors,exterior,spec}} tags={effectiveTags} open/>:
      group===-3?<SpecReview groups={report.groups} {...{wall,rooms,open,designName,section,select,pending,filter}} wings={roofs.wings}/>:
      group===-1?<Assemblies entries={report.groups[0][1]} {...{target,spec,update,products,wall,open,rooms,tags,doors,exterior}} wings={roofs.wings}/>:
      group===-2?<RoomBook {...{target,rooms,tags,fits,spec,update,changeRoom,floors,floorValue}}/>:<>
    <h2 className="font-serif text-3xl text-slate-950">{name}</h2>
    {group===0 &&

    <section className={card}>
      <h3 className="text-base font-semibold text-slate-950">Building defaults</h3>
      <p className="mt-1">Changes apply to this design. Individual wing and room selections take priority.</p>
      <BuildingProperties {...{spec,update}}/>
      <div className="grid gap-4 sm:grid-cols-3">
        <Choice label="Exterior walls" value={finish} options={facade} change={finish=>update({...spec,finish})}/>
        <Choice label="Roof covering" value={cover} options={roofOptions} change={covering=>update({...spec,covering})}/>
        <Choice label="Floor finish" value={spec.floor?.type} options={floors} inherit="Unspecified" change={v=>update({...spec,floor:floorValue(v)})}/>
      </div>
    </section>}
    {group===3 && <>
    <div data-spec-target={target===wall.code?"":undefined} className="scroll-mt-24"><WallAssembly products={products} openLibrary={()=>showLibrary(true)} wall={wall} save={wallAssembly=>update({...spec,wallAssembly})}/></div>
    {roofs.wings.length>0?<section className={card}>
      <h3 className="text-base font-semibold text-slate-950">External walls and roofs by wing</h3>
      <div className="mt-3 grid items-center gap-5 xl:grid-cols-[160px_1fr]">
        <WingKey wings={roofs.wings} focus={focus}/>
        <div className="divide-y divide-slate-100">{roofs.wings.map(({key,number,config,area})=>{
          const own=spec.roofs?.[key]
          const {assigned,applied,review,mm,total}=wallSchedule(wall,{config})
          const facing=finishKey(config.finish)
          const product=config.cladding?.finish===facing?config.cladding.product:null
          const automatic=wallSchedule(wall,{config:{...config,assembly:undefined}}).assigned
          return <div key={key} data-spec-target={target==="Wing "+number?"":undefined} className="scroll-mt-24 grid items-center gap-3 py-3 sm:grid-cols-2 xl:grid-cols-[1fr_1.3fr_1fr_1.3fr]"
            onMouseEnter={()=>setFocus(key)} onMouseLeave={()=>setFocus(null)} onFocus={()=>setFocus(key)} onBlur={()=>setFocus(null)}>
            <div><strong className="text-sm text-slate-900">Wing {number} · {config.roof}</strong>
              <p className="mt-1">{config.height} mm plate · {area.toFixed(2)} m² roof</p></div>
            <Choice label={"Wing "+number+" exterior finish"} value={own?.finish} inherit={"Default · "+exteriorFinishes[finish][0]} options={facade}
              change={v=>changeRoof({finish:v||null},key)}/>
            <Choice label={"Wing "+number+" assembly"} value={own?.assembly} inherit={"Auto · "+(automatic==="pending"?"Review":automatic)}
              options={[[wall.code,wall.code],["pending","To specify"]]} change={v=>changeRoof({assembly:v||null},key)}/>
            <Choice label={"Wing "+number+" covering"} value={own?.covering} inherit={"Default · "+cover} options={roofOptions}
              change={v=>changeRoof({covering:v||null},key)}/>
            <div className="col-span-full flex flex-wrap items-center gap-3">
              {review?<span className="text-amber-800">{applied?assigned+" · ":""}Review {config.finish==="stone"?"stone support and fixings":"render substrate and build-up"} before using this assembly.</span>:applied?<><div className="w-full max-w-xs"><ProductSelect products={products} layer="cladding" finish={facing} selected={product} title={"Wing "+number+" cladding product"}
                change={p=>changeRoof({cladding:claddingSelection(facing,p,p?null:mm)},key)}/></div>
              <label>Cladding (mm)
                <input key={facing+(product?.id??"")+(product?.revision??0)} readOnly={!!product?.mm} type="number" className="ml-2 w-20 rounded-md border border-slate-200 px-2 py-1" aria-label={"Wing "+number+" cladding thickness"} min="0.1" max="500" step="any" placeholder="TBC" defaultValue={mm??""}
                  onBlur={e=>{
                    const input=e.target
                    if(!input.validity.valid){input.value=mm??"";return}
                    if(input.value!==(mm?.toString()??""))changeRoof({cladding:claddingSelection(facing,product,input.value?input.valueAsNumber:null)},key)
                  }} onKeyDown={e=>{if(e.key==="Enter")e.currentTarget.blur()}}/>
              </label>
              <span>{total?Number(total.toFixed(2))+" mm excluding membrane":"Thickness pending"}</span>
              {total>wall.nominal && <span className="text-amber-800">Exceeds drawing by {Number((total-wall.nominal).toFixed(2))} mm</span>}</>:<span>Wall assembly pending</span>}
            </div>
          </div>
        })}</div>
      </div>
    </section>:<p className={card}>Close an exterior outline in Smart Form to specify individual wings.</p>}
    </>}
    {group===4 && !!rooms.length && <section className={card}>
      <button className="float-right font-semibold text-[#ab3218]" onClick={()=>open(-2)}>Room schedule →</button><h3 className="text-base font-semibold text-slate-950">Room finishes</h3>
      <p className="mt-1">{rooms.length} spaces · {total.toFixed(2)} m² net floor area</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {rooms.map((r,i)=><Choice key={r.id??i} label={r.name+" · "+r.area.toFixed(2)+" m²"} options={floors}
          value={tags[i]?.floor?.type} inherit={"Default · "+(spec.floor?.type??"Unspecified")} change={v=>changeRoom(i,{floor:floorValue(v)})}/>)}
      </div>
    </section>}
    <section className={card}>
      <h3 className="text-base font-semibold text-slate-950">Project particulars</h3>
      <p className="mt-1 mb-3">Record scope, workmanship, drawing references and outstanding decisions. Verify applicable standards and editions before issue.</p>
      {sections.map(([code,title])=>{
        const entry=spec.trades?.[code]??{}
        const patch=changes=>update({...spec,trades:{...spec.trades,[code]:{...entry,...changes}}})
        return <details key={code} open={target===code||undefined} data-spec-target={target===code?"":undefined} className="scroll-mt-24 border-t border-slate-100 py-3">
          <summary className="cursor-pointer font-semibold text-slate-900"><span className="mr-3 font-mono text-[#ab3218]">{code}</span>{title}
            <span className="float-right font-normal text-slate-500">{entry.status||"Draft"}</span></summary>
          {code==="05" && <p className="mt-3">05.5 · Light steel frame building · {wall.code} · {wall.layers.find(l=>l.id==="frame").mm} mm frame · Review SANS 517 applicability.</p>}
          <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_160px]">
            <label>Project requirements<textarea aria-label={code+" requirements"} className="mt-1 block w-full rounded-lg border border-slate-200 p-2 text-sm" rows={3} value={entry.notes??""} onChange={e=>patch({notes:e.target.value,status:"Draft"})}/></label>
            <Choice label="Review status" options={["Draft","For review","Reviewed","Not applicable"].map(v=>[v,v])} value={entry.status??"Draft"} change={status=>patch({status})}/>
            {entry.status==="Reviewed"&&!entry.notes?.trim()&&<p className="text-amber-800">Add project requirements to complete this review.</p>}
          </div>
        </details>
      })}
    </section>
    </>}
    </div>
  </div>
}
