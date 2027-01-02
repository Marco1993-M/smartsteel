import {assemblies,assemblyChecks,layerChecks,roofAssembly,roomSchedule} from "./specSchedule.mjs"
import {trades,wallSchedule} from "./smartSpec.mjs"
import {exteriorFinishes,finishKey} from "./exteriorFinishes.mjs"

export function readiness({spec,wall,wings,rooms,tags,fits,products,walls,exterior,doors}){
  const used=new Set(wings.map(w=>roofAssembly(w.config)))
  if(rooms.length&&spec.slab>0)used.add("FL-01")
  if(walls.some(w=>w.type==="partition"))used.add("IW-01")
  if(exterior.openings.length)used.add("WD-01")
  if(doors.some(d=>!["Open","Zone"].includes(d.kind)))used.add("ID-01")
  if(rooms.some((_,i)=>roomSchedule(spec,tags[i]).values.ceiling==="CL-01"))used.add("CL-01")
  const records=assemblies.map(template=>{
    const a=spec.assemblies?.[template.code]??template
    const checks=assemblyChecks(a,products)
    if(a.status==="Excluded"&&used.has(a.code))checks.push("In design · confirm exclusion or include assembly")
    return {...a,checks}
  })
  const elevations=wings.map(w=>{
    const {assigned,applied,review,total}=wallSchedule(wall,w)
    const finish=finishKey(w.config.finish)
    const product=w.config.cladding?.finish===finish?w.config.cladding.product:null
    const checks=[]
    if(!applied||review)checks.push("Review wall assignment")
    if(applied&&!total)checks.push("Cladding thickness missing")
    if(total>wall.nominal)checks.push("Build-up exceeds nominal wall")
    if(applied&&!review&&!product)checks.push("Select cladding product")
    if(product)checks.push(...layerChecks({product},products))
    return {code:"Wing "+w.number,name:assigned+" · "+exteriorFinishes[finish][0],checks,
      text:[product?.code,total?total+" mm":null,roofAssembly(w.config),w.config.roof,w.config.covering].filter(Boolean).join(" · ")}
  })
  const external={...wall,checks:wall.layers.flatMap(l=>{
    const product=wall.products?.[l.id]
    if(l.id==="cladding")return []
    const checks=product?layerChecks({product},products):["Select product"]
    if(l.id==="insulation"&&product?.mm>wall.layers.find(row=>row.id==="frame")?.mm)
      checks.push("Exceeds framing cavity")
    return checks.map(v=>l.name+" · "+v)
  }),layers:wall.layers.map(l=>({...l,detail:[l.mm&&l.mm+" mm",!wall.products?.[l.id]&&wall[l.id],l.note].filter(Boolean).join(" · "),product:wall.products?.[l.id]}))}
  const spaces=rooms.map((r,i)=>({...r,...roomSchedule(spec,tags[i],fits[i]?.layout)}))
  const work=trades.flatMap((g,i)=>g.sections.flatMap(([code,name])=>{
    const entry=spec.trades?.[code]
    if(!entry)return []
    const checks=[]
    if(entry.status!=="Not applicable"){
      if(!entry.notes?.trim())checks.push("Add project requirements")
      if(entry.status!=="Reviewed")checks.push("Review work section")
    }
    return [{code,name,i,...entry,checks}]
  }))
  const groups=[
    ["Assemblies & wings",[external,...records,...elevations]],
    ["Rooms",spaces.map(s=>({...s,checks:s.pending}))],
    ["Work sections",work]
  ]
  const selected=[...external.layers,...records.filter(r=>r.status!=="Excluded").flatMap(r=>r.layers)]
    .map(l=>l.product).filter(Boolean)
  for(const {config} of wings){
    if(config.cladding?.finish===finishKey(config.finish)&&config.cladding.product)selected.push(config.cladding.product)
  }
  const outstanding=groups.reduce((n,[,rows])=>n+rows.reduce((sum,r)=>sum+r.checks.length,0),0)
  return {groups,outstanding,products:new Set(selected.map(p=>p.id)).size,assemblies:records.length+1}
}

// An edit only reopens reviews that depend on the changed design input.
export function reopenReviews(before,after){
  const spec=after.spec
  if(!spec?.assemblies&&!spec?.trades)return after
  const affected=new Set(),sections=new Set()
  const changed=read=>JSON.stringify(read(before))!==JSON.stringify(read(after))
  function mark(codes,trades){
    codes.forEach(c=>affected.add(c))
    trades.forEach(c=>sections.add(c))
  }
  if(changed(p=>p.walls))mark(assemblies.map(a=>a.code),["01","02","05","06","07","08","09","10","12","13","14"])
  if(changed(p=>p.spec?.slab??100))mark(["FL-01"],["01","02"])
  if(changed(p=>p.openings??[]))mark(["WD-01"],["10","16","17"])
  if(changed(p=>[p.spec?.door??2100,p.connections??{}]))mark(["ID-01"],["10","16"])
  if(changed(p=>[p.spec?.roof,p.spec?.pitch,p.spec?.ridge,p.spec?.overhang,p.spec?.height,p.spec?.covering,p.spec?.roofBreaks,p.spec?.roofs]))
    mark(["RF-01","RF-02"],["05","06","07","08"])
  if(changed(p=>[p.spec?.finish,p.spec?.wallAssembly]))mark([],["05","06","07","09"])
  const finishes=p=>(p.tags??[]).map(t=>[t.x,t.y,t.roomSpec?.ceiling??p.spec?.roomDefaults?.ceiling,
    t.roomSpec?.ceilingPaint??p.spec?.roomDefaults?.ceilingPaint]).sort()
  if(changed(finishes))mark(["CL-01"],["09","14"])
  if(changed(p=>[p.spec?.floor,p.spec?.roomDefaults,(p.tags??[]).map(t=>[t.x,t.y,t.kind,t.floor,t.roomSpec,t.furniture]).sort()]))
    mark([],["08","09","11","12","13","14","15","18"])
  const next={...spec}
  for(const {code,group} of assemblies){
    const a=spec.assemblies?.[code]
    if(affected.has(code)&&a?.status==="Reviewed"){
      next.assemblies={...next.assemblies,[code]:{...a,status:"Draft"}}
    }
    if(changed(p=>p.spec?.assemblies?.[code]))trades[group].sections.forEach(([id])=>sections.add(id))
  }
  for(const id of sections){
    const entry=spec.trades?.[id]
    if(entry?.status==="Reviewed")next.trades={...next.trades,[id]:{...entry,status:"Draft"}}
  }
  return {...after,spec:next}
}
