import {roofPlan} from "./roofPlan.mjs"
import {solid} from "./freeform.mjs"

export const buildingDefaults={height:2700,slab:100,roof:"Gable",ridge:"Longest side",pitch:25,overhang:300,door:2100}

// Union of enclosed cells and square-capped walls. Count shared walls once,
// even where two wings meet along a nominal exterior wall.
function footprint(rects) {
  const cuts=(k,s)=>[...new Set(rects.flatMap(r=>[r[k],r[k]+r[s]]))].sort((a,b)=>a-b)
  const xs=cuts("x","w"),ys=cuts("y","h")
  const grid=ys.map(()=>new Uint8Array(xs.length))
  for(const r of rects) {
    const start=xs.indexOf(r.x),end=xs.indexOf(r.x+r.w)
    for(let j=ys.indexOf(r.y);ys[j]<r.y+r.h;j++) grid[j].fill(1,start,end)
  }
  let area=0,perimeter=0
  grid.forEach((row,j)=>row.forEach((filled,i)=>{
    if(!filled) return
    const w=xs[i+1]-xs[i],h=ys[j+1]-ys[j]
    area+=w*h
    if(!row[i-1]) perimeter+=h
    if(!row[i+1]) perimeter+=h
    if(!grid[j-1]?.[i]) perimeter+=w
    if(!grid[j+1]?.[i]) perimeter+=w
  }))
  const width=xs.at(-1)-xs[0],depth=ys.at(-1)-ys[0]
  return {area:area/1e6,perimeter:perimeter/1000,rectangle:area===width*depth,width:width/1000,depth:depth/1000}
}

export function takeoff({walls,spaces,rooms,doors,exterior},spec=buildingDefaults) {
  if(!spaces.length) return null
  const cells=spaces.flatMap(s=>s.cells)
  const shell=footprint([...cells,...walls.map(solid)])
  const net=rooms.reduce((sum,r)=>sum+r.area,0)
  // Open zones already extend to the former partition centre. Include
  // the two returns at its ends before subtracting the shared boundary.
  const inside=spaces.reduce((sum,s,i)=>sum+(s.rectangular?
    2*(rooms[i].w+rooms[i].h):footprint(s.cells).perimeter),0)
  const height=spec.height/1000
  const floor=spec.slab/1000*shell.area
  const e=spec.overhang/1000
  const angle=spec.roof==="Flat"?0:spec.pitch*Math.PI/180
  const plan=roofPlan(walls,spec,rooms)
  const roof=plan.wings.length?plan.area:(shell.area+shell.perimeter*e+4*e*e)/Math.cos(angle)
  const span=spec.ridge==="Horizontal"?shell.depth:spec.ridge==="Vertical"?shell.width:Math.min(shell.width,shell.depth)
  const gable=plan.wings.length?plan.totals.gable:
    spec.roof==="Gable" && shell.rectangle?span*span*Math.tan(angle)/2:0
  let outside=0,internal=0,windows=0,externalDoors=0,internalDoors=0,tooHigh=false
  for(const d of exterior.openings) {
    const o=d.opening
    if(o.kind==="Window") windows++
    else externalDoors++
    if(o.height+o.sill>spec.height) tooHigh=true
    outside+=d.len*o.height/1000
  }
  for(const d of doors) {
    if(d.kind!=="Zone" && d.kind!=="Open") internalDoors++
    if(d.kind!=="Zone" && spec.door>spec.height) tooHigh=true
    internal+=d.len*(d.kind==="Zone"?height:spec.door/1000)
  }
  const cladding=shell.perimeter*height+gable-outside
  const lining=inside*height-outside-2*internal
  return {net,gross:shell.area,perimeter:shell.perimeter,floor,roof,roofPlan:plan,gable,cladding,lining,
    windows,externalDoors,internalDoors,outside,complex:!shell.rectangle,tooHigh}
}
