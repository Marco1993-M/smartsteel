import { library } from "./smartLayout.mjs"
import { furnish } from "./bedroomFurniture.mjs"
import { bathroomLayout } from "./bathroomLayout.mjs"
import { freeformKitchen } from "./freeformIsland.mjs"
import { diningLayout, livingLayout } from "./socialFurniture.mjs"
import { contains } from "./freeform.mjs"

import { garageLayout } from "./garageLayout.mjs"

const planners={
  garage:garageLayout,
  main:furnish, bed:furnish, bath:bathroomLayout, suiteBath:bathroomLayout,
  halfBaths:bathroomLayout, kitchens:freeformKitchen,
  dining:(room,doors,config)=>diningLayout(room,doors,null,config),
  living:(room,doors,config)=>livingLayout(room,doors,null,config)
}

// Match by occupied floor area so settings follow moving walls, even when
// a partition passes over the old label. Never duplicate a tag after a split.
export function matchRooms(before,labels,after) {
  const matches=[]
  for(const old of before) {
    const tag=labels.find(t=>old.cells.some(c=>contains(c,t)))
    if(!tag) continue
    for(const s of after) {
      let overlap=0
      for(const a of old.cells) for(const b of s.cells)
        overlap+=Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*
          Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y))
      if(overlap) {
        const coverage=overlap/(Math.min(old.area,s.area)*1e6)
        const similarity=overlap/((old.area+s.area)*1e6-overlap)
        matches.push({tag,s,score:coverage+similarity})
      }
    }
  }
  const used=new Set(),result=new Map()
  for(const {tag,s} of matches.sort((a,b)=>b.score-a.score)) {
    if(used.has(tag)||result.has(s)) continue
    used.add(tag)
    result.set(s,{...tag,...s.anchor})
  }
  return after.map(s=>result.get(s))
}

export function fitSpace(space,tag,box,doors=[]) {
  const type=tag?.kind
  if(!planners[type] || !space.rectangular) return null
  // Convert finished faces to Pavilion metres. Never treat an irregular
  // room's bounding box as available floor or invent an entrance.
  const room=box || {type,name:library[type][0],area:space.area,
    x:(space.anchor.x-space.w/2)/1000,y:(space.anchor.y-space.h/2)/1000,
    w:space.w/1000,h:space.h/1000}
  const entry=doors.find(d=>!d.vertical && d.sides.includes(room) && d.sides.some(r=>r?.type==="passage"))
  let config=tag.furniture
  if(entry && (type==="main" || type==="bed")) {
    const right=entry.x>room.x+room.w/2
    config={wing:true,preferHead:right?90:270,preferBic:type==="main"?(right?270:90):
      (entry.y<room.y?0:180),...config}
  }
  return {room,layout:planners[type](room,doors,config)}
}
