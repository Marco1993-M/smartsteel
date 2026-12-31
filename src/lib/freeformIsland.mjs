import { kitchenLayout } from "./kitchenLayout.mjs"
import { doorZones, overlaps } from "./fixtureGeometry.mjs"

const clamp=(x,min,max)=>Math.max(min,Math.min(x,max))

// Keep the cabinet arrangement independent of island edits. Locations are
// relative to the finished room, so moving the wing carries the island.
export function freeformKitchen(room,doors,config={}) {
  const {shape}=config
  const straight=shape==="Island"
  if(!straight && shape!=="L-shaped + island") return kitchenLayout(room,doors,config)
  const base=kitchenLayout(room,doors,{...config,shape:straight?"Straight":"L-shaped"})
  const length=config.islandLength??2.1,depth=config.islandDepth??.9
  const angle=config.islandAngle??0
  const capacity=Math.min(8,Math.floor((length+.00001)/.6))
  const seats=Math.min(capacity,config.stools??3)
  const islandSpec={length,depth,angle,capacity,seats}
  const result={...base,shape,islandLength:length,islandSpec}
  if(!base.placement) return result
  const vertical=angle%180!==0
  const w=vertical?depth:length,h=vertical?length:depth
  const [dx,dy]=[[0,1],[-1,0],[0,-1],[1,0]][angle/90]
  const projection=seats?.43:0
  const footprintW=w+Math.abs(dx)*projection,footprintH=h+Math.abs(dy)*projection
  if(footprintW>room.w || footprintH>room.h)
    return {...result,islandWarning:"Island and stools exceed the kitchen zone. Reduce the size or rotate."}
  const {aisle}=base
  const obstacles=[...base.placement.runs.map(r=>r.box),...doorZones(room,doors.filter(d=>d.thickness>.001))]
  const open=doors.filter(d=>d.thickness===0 && d.sides.includes(room))
  const bounds={x:room.x,y:room.y,w:room.w,h:room.h}
  for(const d of open) {
    if(d.vertical) {if(d.x<room.x+room.w/2) bounds.x-=aisle; bounds.w+=aisle}
    else {if(d.y<room.y+room.h/2) bounds.y-=aisle; bounds.h+=aisle}
  }
  function place(x,y) {
    const cx=room.x+clamp(x,w/2+Math.max(0,-dx*projection),room.w-w/2-Math.max(0,dx*projection))
    const cy=room.y+clamp(y,h/2+Math.max(0,-dy*projection),room.h-h/2-Math.max(0,dy*projection))
    const box={x:cx-w/2,y:cy-h/2,w,h}
    const footprint={x:box.x+Math.min(0,dx*projection),y:box.y+Math.min(0,dy*projection),w:footprintW,h:footprintH}
    const access={x:footprint.x-aisle,y:footprint.y-aisle,w:footprintW+2*aisle,h:footprintH+2*aisle}
    const collision=obstacles.some(r=>overlaps(r,footprint))
    const tight=obstacles.some(r=>overlaps(r,access)) || access.x<bounds.x-1e-6 || access.y<bounds.y-1e-6 ||
      access.x+access.w>bounds.x+bounds.w+1e-6 || access.y+access.h>bounds.y+bounds.h+1e-6
    return {...islandSpec,cx,cy,box,access,collision,tight}
  }
  let island=place(config.islandPoint?.x??room.w/2,config.islandPoint?.y??room.h/2)
  if(!config.islandPoint && island.tight) {
    search: for(let step=1;step<=16;step++) for(const [a,b] of [[0,1],[0,-1],[1,0],[-1,0],[1,1],[-1,1],[1,-1],[-1,-1]]) {
      const candidate=place(room.w/2+a*step*.1,room.h/2+b*step*.1)
      if(!candidate.tight || (island.collision && !candidate.collision)) island=candidate
      if(!island.tight) break search
    }
  }
  result.placement={...base.placement,island}
  if(island.tight) result.islandWarning=island.collision?"Island or stools overlap cabinetry or a doorway.":"Check the working aisle around the island and stools."
  return result
}
