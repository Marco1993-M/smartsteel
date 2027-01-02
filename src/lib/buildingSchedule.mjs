import {contains,enclosed,solid} from "./freeform.mjs"
import {connectRooms} from "./freeformDoors.mjs"
import {manualLayout} from "./manualLounge.mjs"
import {deckReport} from "./formLevels.mjs"
import {stairFloor} from "./formStairs.mjs"
import {formChecks} from "./formChecks.mjs"
import {takeoff,buildingDefaults} from "./smartTakeoff.mjs"
import {roofPlan} from "./roofPlan.mjs"
import {library} from "./smartLayout.mjs"
import {mezzanineModel} from "./mezzanineModel.mjs"

const area=r=>r.w*r.h/1e6
const sum=rs=>rs.reduce((t,r)=>t+area(r),0)
const pad=b=>({x:b.x-75,y:b.y-75,w:b.w+150,h:b.h+150})
function overlap(a,b) {
  const x=Math.max(a.x,b.x),y=Math.max(a.y,b.y)
  const w=Math.min(a.x+a.w,b.x+b.w)-x,h=Math.min(a.y+a.h,b.y+b.h)-y
  return w>0&&h>0?{x,y,w,h}:null
}
// Split around each opening, so overlapping deductions can never be counted twice.
export function difference(rects,cuts) {
  return cuts.reduce((pieces,b)=>pieces.flatMap(a=>{
    const c=overlap(a,b)
    if(!c)return [a]
    const {x,y,w,h}=c
    return [{...a,w:x-a.x},{...a,x:x+w,w:a.x+a.w-x-w},
      {x,y:a.y,w,h:y-a.y},{x,y:y+h,w,h:a.y+a.h-y-h}].filter(r=>r.w>0&&r.h>0)
  }),rects)
}

function readPlan(saved) {
  const {walls}=saved,spec={...buildingDefaults,...saved.spec}
  const spaces=enclosed(walls)
  const tags=spaces.map(s=>saved.tags.find(t=>s.cells.some(c=>contains(c,t))))
  const ids=spaces.map((_,i)=>saved.ids?.[i]?.id??"room"+i)
  const plan=connectRooms(spaces,tags,ids,saved.connections,walls,saved.openings)
  plan.fits.forEach((fit,i)=>{
    const items=tags[i]?.furniture?.pieces
    if(items&&fit?.room.type==="living"){
      const dining=plan.fits.filter(f=>f?.layout.dining&&f.layout.placement).map(f=>f.layout.placement.access)
      fit.layout=manualLayout(fit.room,items,plan.exterior.doors,plan.exterior.openings,dining)
    }
  })
  const q=takeoff({...plan,spaces,walls},spec)
  const roofs=q?.roofPlan??roofPlan(walls,spec,plan.rooms)
  return {...plan,spec,walls,spaces,q,roofs,tags:tags.map(t=>t?.floor?t:{...t,floor:spec.floor})}
}

function classification(type) {
  if(type==="garage")return "Garage"
  if(type==="Artist’s atelier"||type==="Workshop")return type
  if(type==="passage")return "Circulation"
  if(["bath","suiteBath","halfBaths"].includes(type))return "Bathrooms & WC"
  if(!type)return "Unassigned"
  return library[type]?.[1]??"Other"
}

function measure(row) {
  const {report,level,plan}=row
  const mezz=level?.type==="mezzanine"
  const cuts=report?.stair?.valid?report.stair.cuts:[]
  const openings=[...(level?.voids||[]),...cuts]
  const deck=report?.cells.filter(c=>c.solid)??[]
  const pads=[]
  for(const w of plan.roofs.wings)pads.push(...difference([pad(w.base)],pads))
  const floor=mezz?deck:difference(pads,openings)
  const entries=[],roomAreas=[]
  const walls=plan.walls.map(solid)
  let remainder=mezz?difference(deck,walls):[]
  plan.rooms.forEach((room,i)=>{
    const cells=plan.spaces[i].cells
    const pieces=mezz?cells.flatMap(c=>deck.map(d=>overlap(c,d)).filter(Boolean)):difference(cells,openings)
    const net=mezz?sum(pieces):Math.max(0,room.area-sum(cells)+sum(pieces))
    if(mezz)remainder=difference(remainder,cells)
    roomAreas.push(net)
    if(net>0)entries.push({name:room.name,category:classification(room.type),area:net,floor:plan.tags[i]?.floor})
  })
  if(sum(remainder)>0)entries.push({name:"Open mezzanine",category:"Mezzanine",area:sum(remainder),floor:plan.spec.floor})
  const net=entries.reduce((t,e)=>t+e.area,0)
  const restricted=report?sum(difference(deck.filter(c=>c.low),walls)):null
  return {entries,roomAreas,net,restricted:restricted==null?null:Math.min(net,restricted),floor,
    stairArea:sum(cuts),gross:mezz?sum(deck):Math.max(0,(plan.q?.gross??0)-sum(openings))}
}

export function buildingSchedule(root) {
  const ground=readPlan(root)
  const rows=[{name:"Ground floor",id:"",ffl:0,plan:ground}]
  for(const saved of root.levels??[]){
    const plan=readPlan(saved)
    const wings=saved.type==="storey"?plan.roofs.wings.map(w=>({...w,config:{...w.config,height:w.config.height+saved.ffl}})):ground.roofs.wings
    const level=stairFloor(saved,wings)
    const report=level.deck?deckReport(level,wings):null
    rows.push({name:saved.name,id:saved.id,ffl:saved.ffl,level,plan,wings,report})
  }
  const issues=[],stack=[],wings=[],flues=[]
  const interior={datums:[],boxes:[],warnings:[]}
  const total={net:0,gross:ground.q?.gross??0,floor:ground.q?.floor??0,upper:0,roof:0,cladding:0,lining:0,
    windows:0,externalDoors:0,internalDoors:0,rails:0,stairs:0}
  const coverings={}
  for(const row of rows){
    const {plan,level,report,id,ffl,name}=row
    const mezz=level?.type==="mezzanine"
    Object.assign(row,measure(row))
    const add=issue=>issues.push({...issue,levelId:id,levelName:name})
    formChecks({...plan,level,report,wings:row.wings,groundPlan:ground}).forEach(add)
    for(const [i,fit] of plan.fits.entries()){
      if(fit?.room.type!=="living")continue
      const layout=fit.layout
      const fireplaces=(layout.placement?.pieces??[]).filter(p=>p.kind==="focus"&&(p.name??layout.focus)==="Fireplace")
      if(!fireplaces.length&&!layout.manual&&layout.focus==="Fireplace")
        add({group:"Fireplace",panel:"furniture",room:i,boxes:plan.spaces[i].cells,message:"No fireplace position found. Adjust furniture to show the flue."})
      for(const {box} of fireplaces){
        const x=(box.x+box.w/2)*1000,y=(box.y+box.h/2)*1000
        flues.push({x,y,ffl})
        if(rows.some(other=>other.ffl>ffl&&(other.level?.type==="storey"?other.plan.roofs.wings.some(w=>contains(w.base,{x,y})):
          other.report?.cells.some(c=>c.solid&&contains(c,{x,y})))))
          add({group:"Fireplace",panel:"furniture",room:i,boxes:plan.spaces[i].cells,message:"Review the proposed flue route through the floor above."})
      }
    }
    if(plan.q?.tooHigh)add({group:"Openings",panel:"opening",message:"Review opening above wall height"})
    if(level&&report){
      const inside=mezzanineModel([{...level,type:"mezzanine"}],row.wings)
      interior.boxes.push(...inside.boxes.filter(b=>mezz||b.part!=="deck"))
      if(mezz)interior.datums.push(ffl)
      for(const warning of inside.warnings){
        interior.warnings.push(warning)
        if(warning.includes("Guard intersects"))add({group:"Balustrades",panel:"guards",message:"Guard intersects roof",boxes:[level.deck]})
      }
      total.rails+=report.rails.reduce((n,r)=>n+(level.noRail?.includes(r.id)?0:r.hi-r.lo),0)/1000
      if(report.stair?.valid)total.stairs++
    }
    total.net+=row.net
    if(level)total.upper+=row.gross
    if(plan.q)for(const key of ["windows","externalDoors","internalDoors","lining"])total[key]+=plan.q[key]
    if(mezz){
      if(level.deck&&rows.some(r=>r.level?.type==="storey"&&r.plan.roofs.wings.some(w=>overlap(w.base,level.deck))))
        add({group:"Structure",message:"Mezzanine shares an upper floor footprint. Check vertical clearance.",panel:"level",boxes:[level.deck]})
      if(level.deck&&plan.spaces.some(s=>difference(s.cells,[level.deck]).length))add({group:"Layout",message:"Room extends beyond the mezzanine",panel:"level",boxes:[level.deck]})
      continue
    }
    if(level?.stair&&rows.some(r=>r.level?.type==="storey"&&r.ffl<ffl&&r.plan.roofs.wings.some(w=>report?.stair?.rectangles.some(rect=>overlap(w.base,rect)))))
      add({group:"Staircase",panel:"stairs",message:"Ground flight crosses an intermediate floor. Review access.",boxes:report.stair.rectangles})
    const above=rows.filter(r=>r.ffl>ffl&&r.level?.type==="storey").sort((a,b)=>a.ffl-b.ffl)
    const covers=above.flatMap(r=>r.plan.roofs.wings.map(w=>({...pad(w.base),base:w.base,z:r.ffl-ffl})))
    const local=plan.roofs.wings.map(w=>{
      const full=covers.find(c=>!difference([w.base],[c]).length)
      const partial=!full&&covers.some(c=>overlap(w.base,c.base))
      if(partial)add({group:"Roof",panel:"roof",key:w.key,boxes:[w.base],message:"Partial upper floor · Review roof junction and flashing"})
      const cells=full?[]:difference(w.cells,covers)
      const amount=sum(cells)*w.factor
      total.roof+=amount
      if(amount)coverings[w.config.covering]=(coverings[w.config.covering]||0)+amount
      const key=id?JSON.stringify([id,w.key]):w.key
      const config=full?{...w.config,height:full.z,roof:"Flat"}:w.config
      const wing={...w,key,cells,config,covered:!!full,under:full?[]:difference(w.under??[],covers)}
      wings.push({...wing,ffl,config:{...config,height:config.height+ffl}})
      return wing
    })
    if(plan.q){
      total.cladding+=plan.q.cladding-(local.every(w=>w.covered)?plan.q.gable:0)
      if(level&&plan.roofs.wings.some(w=>difference([w.base],ground.roofs.wings.map(g=>g.base)).length))
        add({group:"Structure",panel:"level",message:"Upper floor projects beyond ground footprint. Review support.",boxes:plan.roofs.wings.map(w=>w.base)})
    }
    stack.push({...plan,ffl,sourceJunctions:plan.roofs.junctions,roofs:{wings:local},covers,slab:level?row.floor:null,thickness:level?.thickness})
  }
  return {rows,total,issues,coverings,interior,structure:{...ground,roofs:{wings,stack,flues}}}
}
